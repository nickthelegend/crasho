// Offline scene for looking at the steal, the bonk and the Tolyscar drop. Fixture data, no rollup, never shipped.
import { Buffer } from 'buffer'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import '../src/style.css'
import '../src/online/online.css'
import '../src/ui/round14.css'
import '../src/ui/round33.css'
import raw from './round26-frame.json'
Object.assign(globalThis, { Buffer })
const { decodeRoom, decodeAvatar, decodeHome, MAP, rules } = await import('@crasho/sdk')
const { Program } = await import('@coral-xyz/anchor')
const { PublicKey } = await import('@solana/web3.js')
const { default: idl } = await import('../../backend/sdk/src/idl/crasho.json')
const { arena } = await import('../src/online/arena')
const program = new Program(idl, {}),
  key = PublicKey.default
const read = (kind, decode) => raw[kind].map((b) => decode(program, key, Buffer.from(b, 'hex')))
const [room] = read('room', decodeRoom),
  homes = read('home', decodeHome),
  av = read('avatar', decodeAvatar)
const stage = await arena()
const draw = stage.draw ?? stage
const now = () => Math.floor(Date.now() / 1000)
Object.assign(room, {
  status: 'live',
  crashAt: now() + 9999,
  crashEnd: 0,
  gateUntil: Array(8).fill(0),
  rainStart: 0,
})
room.runaways.forEach((o) => (o.creature = 0))
room.insider.creature = 0
room.street.forEach((l, i) =>
  Object.assign(l, { airdrop: false, listedAt: 0, socket: i, creature: i % 3 ? 0 : 1 + (i % 26) }),
)
homes.forEach((h, i) => {
  h.upgrades[2] = 0
  h.pads.forEach((p, j) =>
    Object.assign(p, { creature: j < 4 ? [15, 42, 7, 20][(i + j) % 4] : 0, lifted: 0, claim: 0 }),
  )
})
const base = MAP.bases[0]
av.forEach((a, i) =>
  Object.assign(a, {
    x: MAP.bases[i][0],
    z: MAP.bases[i][1],
    level: 0,
    carrying: 0,
    carry: [0, 0, 0],
    carryFrom: [0, 0, 0],
    carryPad: [0, 0, 0],
    tagSlots: Array(8).fill(0),
    respawns: 0,
    yoinkSeat: 0,
    bot: i > 0,
  }),
)
const script = {
  steal(t) {
    // Seat 2 lifts pad 1 at 1 s, runs, is caught at 2.6 s.
    const a = av[2]
    // Rivals arrive as rollup steps, five a second.
    const run = Math.floor(Math.max(0, Math.min(1.6, t - 1)) * 5) / 5
    Object.assign(a, { x: base[0] - 12 - run * 40, z: base[1] + 10 + run * 45 })
    const has = t >= 1 && t < 2.6
    a.carrying = +has
    a.carry = [has ? 15 : 0, 0, 0]
    a.carryFrom = [+has, 0, 0]
    homes[0].pads[0].lifted = has ? 3 : 0
    if (t >= 2.6) a.tagSlots[0] = 100
    const me = Math.max(0, Math.min(1.5, t - 1.1))
    Object.assign(av[0], { x: base[0] + 8 - me * 38, z: base[1] - 14 + me * 40 })
  },
  carry(t) {
    Object.assign(av[0], { x: 0, z: 200 - t * 60, carrying: 1, carry: [15, 0, 0] })
  },
  drop(t) {
    Object.assign(room.street[6], { airdrop: true, creature: 64, socket: 6, listedAt: start / 1000 + 4 })
    const [x, z] = rules.socketPos(6)
    Object.assign(av[0], { x: x + 40, z: z + 60 })
  },
}
const flat = () => Array(40).fill(0)
const market = {
  px: flat(),
  ts: flat(),
  bucketNo: Array.from({ length: 40 }, flat),
  bucket: Array.from({ length: 40 }, flat),
}
let start = Date.now()
let clock = 100
window.play = async (name, times, yaw) => {
  start = Math.ceil(Date.now() / 1000) * 1000
  const real = Date.now
  let t = 0
  window.frame = (until) => {
    while (t < until) {
      t += 1 / 60
      clock += 1 / 60
      Date.now = () => start + t * 1000
      script[name](t)
      draw(
        room,
        homes,
        market,
        av,
        0,
        { x: av[0].x, z: av[0].z, level: 0 },
        [],
        clock,
        yaw,
        0,
        null,
        0,
        false,
      )
    }
    Date.now = real
  }
}
window.ready = true
