// Optional independent witness, run with node --import tsx while round16a.mjs plays.
// Only reads live accounts, no program log subscription or game transactions.
import { Keypair, PublicKey } from '@solana/web3.js'
import { CrashoClient } from '@crasho/sdk'
import { deriveEvents, EventLedger } from '../src/online/derive.ts'
import { readFileSync, writeFileSync } from 'node:fs'
const out = '../qa/round16a/'
const { room, seat } = JSON.parse(readFileSync(out + 'room.json', 'utf8')).find(
  (row) => row.type === 'match',
).details
const { baseUrl, erUrl } = await fetch('https://crasho.201-18-198-162.sslip.io/health').then((r) =>
  r.json(),
)
const client = await CrashoClient.connect({ baseUrl, erUrl, wallet: Keypair.generate() })
const key = new PublicKey(room)
const r = await client.room(key)
if (!r) throw Error('Room no longer available')
let prev = { r, homes: await client.homes(r.homes), av: await client.avatars(key) }
const ledger = new EventLedger(),
  events = []
function write(type, data) {
  const row = { at: new Date().toISOString(), type, data }
  events.push(row)
  writeFileSync(out + 'accounts.json', JSON.stringify(events, null, 2) + '\n')
  console.log(type, JSON.stringify(row).slice(0, 150))
}
const status = ({ r, homes }) => ({
  room,
  seat,
  tick: r.ticks,
  status: r.status,
  nextListing: r.nextListing,
  points: r.points,
  shieldMs: homes[seat].shieldMs,
  airdrops: homes[seat].airdrops,
  pads: homes[seat].pads.filter((p) => p.creature).map((p) => [p.creature, p.lev, p.levUntil]),
  rugged: r.rugged,
  yoinks: r.yoinks,
  crashes: r.crashes,
  rainStart: r.rainStart,
  swept: r.swept,
  liquidated: r.liquidated,
})
write('baseline', status(prev))
let count = 0
const stop = client.watch(key, r.homes, (s) => {
  count++
  const next = { r: s.room ?? prev.r, av: prev.av.slice(), homes: prev.homes.slice() }
  if (s.avatar) next.av[s.avatar.seat] = s.avatar
  if (s.home) next.homes[r.homes.findIndex((k) => k.equals(s.home.key))] = s.home
  for (const { name, data } of deriveEvents(seat, prev, next))
    if (ledger.accept(name, data)) write(name, data)
  prev = next
})
try {
  while (Date.now() / 1000 < r.endsAt + 18 && prev.r.status === 'live')
    await new Promise((done) => setTimeout(done, 1000))
  write('last', { count, ...status(prev) })
} finally {
  await stop()
}
