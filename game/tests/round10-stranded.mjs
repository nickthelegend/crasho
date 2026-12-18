import { CrashoClient, P } from '../../backend/sdk/src/index.ts'
import { Keypair } from '@solana/web3.js'
import { writeFileSync } from 'node:fs'
const id = Number(process.argv[2])
const { baseUrl, erUrl } = await (await fetch('http://127.0.0.1:8787/health')).json()
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: Keypair.generate() })
const r = await c.room(P.room(id))
const h = await Promise.all(r.homes.slice(0, 2).map((k) => c.home(k)))
const receipt = {
  at: new Date(),
  room: String(r.key),
  id: r.id,
  status: r.status,
  started: r.started,
  ticks: r.ticks,
  reseeds: r.reseeds,
  homes: h.map((x) => [String(x.owner), String(x.inRoom)]),
  host: await (await fetch('http://127.0.0.1:8787/rooms')).json(),
}
console.log(receipt)
writeFileSync(
  (process.env.CRASHO_QA_OUT || '../qa/round10') + '/room' + id + '.json',
  JSON.stringify(receipt, null, 2),
)
