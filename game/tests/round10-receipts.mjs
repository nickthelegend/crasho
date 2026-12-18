// Validate the browser's gameplay signatures against the confirmed ER status cache.
import { CrashoClient } from '../../backend/sdk/src/index.ts'
import { Keypair } from '@solana/web3.js'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
const { baseUrl, erUrl } = await (await fetch('http://127.0.0.1:8787/health')).json()
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: Keypair.generate() })
const out = (process.env.CRASHO_QA_OUT || '../qa/round10') + '/',
  file = out + 'receipts.json'
const seen = existsSync(file) ? JSON.parse(readFileSync(file)) : {}
const proofs = readFileSync(out + 'events.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map(JSON.parse)
  .filter((r) => r.event === 'proof' && !seen[r.sig])
for (let i = 0; i < proofs.length; i += 64) {
  const batch = proofs.slice(i, i + 64)
  const { value } = await c.er.getSignatureStatuses(
    batch.map((r) => r.sig),
    { searchTransactionHistory: true },
  )
  for (const [j, r] of batch.entries()) {
    if (!value[j]) continue
    const { slot, err, confirmationStatus } = value[j]
    seen[r.sig] = { room: r.room, i: r.i, action: r.cmd, slot, err, confirmationStatus }
  }
}
writeFileSync(file, JSON.stringify(seen, null, 2) + '\n')
console.log(
  'verified',
  Object.keys(seen).length,
  'missing',
  proofs.filter((r) => !seen[r.sig]).length,
  'errors',
  Object.values(seen).filter((r) => r.err).length,
)

// Keep a portable event record for selected UI actions even after ER history expires.
if (process.argv.length > 2) {
  const details = {}
  for (const prefix of process.argv.slice(2)) {
    const matches = Object.keys(seen).filter((sig) => sig.startsWith(prefix))
    if (matches.length !== 1) throw Error('Need one signature for ' + prefix)
    const signature = matches[0]
    const { result: r } = await c.er._rpcRequest('getTransaction', [
      signature,
      { encoding: 'json', maxSupportedTransactionVersion: 1, commitment: 'confirmed' },
    ])
    if (!r) {
      console.log('No historical transaction', prefix)
      continue
    }
    const logs = r.meta.logMessages
    const events = logs
      .filter((x) => x.startsWith('Program data: '))
      .map((x) => {
        try {
          return c.program.coder.events.decode(x.slice(14))
        } catch {
          return null
        }
      })
      .filter(Boolean)
    details[signature] = {
      slot: r.slot,
      err: r.meta.err,
      accountKeys: r.transaction.message.accountKeys,
      events,
      logs,
    }
    console.log(
      prefix,
      r.slot,
      events.map((e) => e.name),
    )
    await new Promise((resolve) => setTimeout(resolve, 140))
  }
  writeFileSync(out + 'instructions.json', JSON.stringify(details, null, 2) + '\n')
}
