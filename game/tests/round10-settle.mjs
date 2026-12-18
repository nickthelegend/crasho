// Look up the executed CRASHO settle instruction independently of the host receipt.
import { CrashoClient, P } from '../../backend/sdk/src/index.ts'
import { Keypair } from '@solana/web3.js'
import { writeFileSync } from 'node:fs'
const { baseUrl, erUrl } = await (await fetch('http://127.0.0.1:8787/health')).json()
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: Keypair.generate() })
for (const id of process.argv.slice(2).map(Number)) {
  const key = P.room(id)
  const all = await c.base.getSignaturesForAddress(key, { limit: 24 }, 'confirmed')
  console.log(id, String(key), all.length)
  for (const s of all) {
    if (s.err) continue
    const { result: r, error } = await c.base._rpcRequest('getTransaction', [
      s.signature,
      { encoding: 'json', maxSupportedTransactionVersion: 1, commitment: 'confirmed' },
    ])
    if (!r) {
      console.log(error?.message)
      continue
    }
    const logs = r.meta?.logMessages || []
    const names = logs.filter((x) => x.includes('Instruction: ')).map((x) => x.split('Instruction: ')[1])
    console.log(s.signature.slice(0, 7), names)
    if (
      !r.meta.err &&
      names.includes('SettleRoom') &&
      logs.some((x) => x.includes('Program ' + c.program.programId + ' success'))
    ) {
      const receipt = {
        room: id,
        key: String(key),
        signature: s.signature,
        slot: s.slot,
        blockTime: s.blockTime,
        err: r.meta.err,
        logs,
      }
      writeFileSync(
        (process.env.CRASHO_QA_OUT || '../qa/round10') + '/pvp/settle-' + id + '.json',
        JSON.stringify(receipt, null, 2) + '\n',
      )
      console.log(s.signature)
      break
    }
  }
}
