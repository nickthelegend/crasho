import { CrashoClient, P } from '../../backend/sdk/src/index.ts'
import { Keypair } from '@solana/web3.js'
import { writeFileSync } from 'node:fs'
const { baseUrl, erUrl } = await (await fetch('http://127.0.0.1:8787/health')).json()
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: Keypair.generate() })
const [id, seat, target] = process.argv.slice(2).map(Number)
const key =
  seat === 8
    ? P.room(id)
    : seat > 8
      ? (await c.room(P.room(id))).homes[seat - 10]
      : P.avatar(P.room(id), seat)
let sigs = await c.er.getSignaturesForAddress(key, { limit: 1000 }, 'confirmed')
for (let k = 0; k < 8 && target && sigs.length && sigs.at(-1).slot > target; k++) {
  const prev = await c.er.getSignaturesForAddress(
    key,
    { limit: 1000, before: sigs.at(-1).signature },
    'confirmed',
  )
  if (!prev.length || prev.at(-1).slot >= sigs.at(-1).slot) break
  sigs = prev
}
console.log('range', sigs.length, sigs[0]?.slot, sigs.at(-1)?.slot)
const rows = sigs
  .filter((r) => (target ? Math.abs(r.slot - target) < 125 : r.err))
  .sort((a, b) => Math.abs(a.slot - target) - Math.abs(b.slot - target))
for (const row of rows.slice(0, 15)) {
  const { result: r, error } = await c.er._rpcRequest('getTransaction', [
    row.signature,
    { encoding: 'json', maxSupportedTransactionVersion: 1, commitment: 'confirmed' },
  ])
  if (!r) {
    console.log(error?.message)
    continue
  }
  if (!r.transaction.message.accountKeys.includes(String(P.room(id)))) continue
  const logs = r.meta?.logMessages || []
  const names = logs.filter((x) => x.includes('Instruction: ')).map((x) => x.split('Instruction: ')[1])
  console.log(row.slot, row.err, names.slice(0, 2))
  const events = logs
    .filter((x) => x.startsWith('Program data: '))
    .map((x) => {
      try {
        return c.program.coder.events.decode(x.slice(14))
      } catch {
        return null
      }
    })
    .filter((x) => x != null)
  if (events.length || row.err || row.slot === target) {
    const accountKeys = r.transaction.message.accountKeys
    const avatarSeats = P.avatars(P.room(id)).flatMap((a, i) =>
      accountKeys.includes(String(a)) ? [i] : [],
    )
    const receipt = {
      room: id,
      roomKey: String(P.room(id)),
      ...row,
      events,
      logs,
      accountKeys,
      avatarSeats,
    }
    console.log(row.signature, events)
    writeFileSync(
      (process.env.CRASHO_QA_OUT || '../qa/round10') +
        '/pvp/rollup-' +
        id +
        '-' +
        row.slot +
        '-' +
        row.signature.slice(0, 6) +
        '.json',
      JSON.stringify(receipt, null, 2) + '\n',
    )
  }
}
