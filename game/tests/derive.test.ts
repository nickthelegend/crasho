import test from 'node:test'
import assert from 'node:assert/strict'
import { rules } from '@crasho/sdk'
import { PublicKey } from '@solana/web3.js'
import { deriveEvents, EventLedger, type Snapshot } from '../src/online/derive'

const key = new PublicKey(new Uint8Array(32).fill(1))
const zeros = (n: number) => Array<number>(n).fill(0)
const seats = <T>(fn: (seat: number) => T) => zeros(8).map((_, i) => fn(i))
// Select only decoded fields used by the differ. Seat indices are zero-based,
// claim/lifted/carryFrom/yoinkSeat use 0 for absent and seat + 1 otherwise.
function state(): Snapshot {
  return {
    r: {
      key,
      id: 77,
      status: 'live',
      street: [{ creature: 1, listedAt: 10, socket: 4 }],
      nextListing: 70,
      rainStart: 0,
      rainBits: ['0', '0'],
      points: zeros(8),
      score: zeros(8),
      winner: 255,
    },
    av: seats((seat) => ({
      seat,
      yoinkSeat: 0,
      yoinkPad: 0,
      yoinkSlot: 0,
      yoinkBounty: 0,
      carrying: 0,
      carry: zeros(3),
      carryFrom: zeros(3),
      carryPad: zeros(3),
      carryFlags: zeros(3),
      losses: seats(() => ({ at: 0, pending: 0, tier: 0, insured: false, revengeUsed: false })),
      respawns: 0,
      sweptSlot: 0,
      tagSlots: zeros(8),
    })),
    homes: seats((seat) => ({
      inRoom: key,
      seat,
      robbedAt: 0,
      robbedBy: 0,
      airdrops: 0,
      activeS: 50,
      vrfKind: 0,
      bench: zeros(8),
      timesYoinked: zeros(64),
      pads: zeros(12).map((_, i) => ({
        creature: i === 5 ? 15 : 0,
        placedAt: i === 5 ? 45 : 0,
        lev: 0,
        levEntry: 0,
        levUntil: 0,
        lifted: 0,
        insuredUntil: 0,
        claim: 0,
      })),
    })),
  } as unknown as Snapshot
}

function one(prev: Snapshot, next: Snapshot, name: string, fields: Record<string, unknown>, seat = 0) {
  const events = deriveEvents(seat, prev, next)
  assert.deepEqual(
    events.map((e) => e.name),
    [name],
  )
  const { data } = events[0]
  for (const [k, v] of Object.entries(fields)) assert.deepEqual(data[k], v, k)
  const { stateId, ...log } = data
  assert.ok(stateId)
  for (const logFirst of [true, false]) {
    const ledger = new EventLedger()
    if (logFirst) assert.ok(ledger.accept(name, log))
    assert.equal(ledger.accept(name, data), !logFirst)
    const replay = deriveEvents(seat, prev, next)[0]
    assert.equal(ledger.accept(replay.name, replay.data), false)
    if (!logFirst) assert.equal(ledger.accept(name, log), false)
  }
}
test('listing tick, not grab, ordinary refresh or initial baseline', () => {
  const p = state(),
    n = state()
  n.r.street[0].creature = 0
  assert.deepEqual(deriveEvents(0, p, n), [])
  n.r.nextListing = 130
  n.r.street[0] = { creature: 42, listedAt: 70, socket: 2 }
  one(p, n, 'listed', { creatures: [42], sockets: [2] })
  const ledger = new EventLedger()
  assert.ok(ledger.accept('listed', deriveEvents(0, p, n)[0].data))
  const later = state()
  later.r.nextListing = 190
  assert.ok(ledger.accept('listed', deriveEvents(0, n, later)[0].data))
  p.r.status = 'seeded'
  assert.deepEqual(deriveEvents(0, p, n), [])
})
function hold() {
  const n = state()
  n.homes[0].pads[5].claim = 3
  Object.assign(n.av[2], { yoinkSeat: 1, yoinkPad: 5, yoinkSlot: 400, yoinkBounty: 1 })
  return n
}
function lift() {
  const n = state()
  n.homes[0].pads[5].lifted = 3
  Object.assign(n.av[2], {
    yoinkSlot: 400,
    carrying: 1,
    carry: [15, 0, 0],
    carryFrom: [1, 0, 0],
    carryPad: [5, 0, 0],
  })
  return n
}
test('split deliveries of claim, hold, lift and tag on the second floor', () => {
  const p = state(),
    n = hold(),
    l = lift()
  const homeFirst = { ...p, homes: n.homes }
  assert.deepEqual(deriveEvents(0, p, homeFirst), [])
  one(homeFirst, n, 'yoinkAlert', { thief: 2, victim: 0, pad: 5, holdMs: 2250, bounty: true })
  one(n, l, 'yoinked', { thief: 2, victim: 0, creature: 15 })
  assert.deepEqual(deriveEvents(2, n, l), [])
  const t = state()
  t.av[2].tagSlots![0] = 490
  for (const i of [0, 2]) one(l, t, 'tagged', { thief: 2, owner: 0, creature: 15 }, i)
  assert.deepEqual(deriveEvents(4, l, t), [])
  one(p, t, 'tagged', { thief: 2, owner: 0 }, 0)
})
test('only ejection proves a broken hold, not a cancel, sweep or lift', () => {
  const p = hold(),
    n = state()
  assert.deepEqual(deriveEvents(2, p, n), [])
  n.av[2].respawns++
  one(p, n, 'yoinkBroken', { thief: 2, victim: 0, pad: 5 }, 2)
  n.av[2].sweptSlot = 430
  assert.deepEqual(deriveEvents(2, p, n), [])
})
test('robbery receipt works for victim and thief even when avatar arrived first', () => {
  const p = lift(),
    n = state(),
    h = n.homes[0]
  h.robbedAt = 90
  h.robbedBy = 3
  h.timesYoinked[14]++
  h.pads[5].creature = 0
  for (const seat of [0, 2])
    one({ ...p, av: n.av }, n, 'rugged', { creature: 15, thief: 2, victim: 0 }, seat)
  assert.deepEqual(deriveEvents(4, p, n), [])
})
test('VRF counter, bench ownership bit, full inventory and release reset', () => {
  const p = state(),
    n = state()
  n.homes[0].airdrops = 1
  n.homes[0].pads[0].creature = 57
  one(p, n, 'airdropLanded', { seat: 0, n: 1, creature: 57, to: 0 })
  n.homes[0].pads[0].creature = 0
  one(p, n, 'airdropLanded', { seat: 0, n: 1, creature: undefined })
  n.homes[0].airdrops = 0
  p.homes[0].vrfKind = 1
  n.homes[0].bench[2] = 128 + 42
  one(p, n, 'moonswapLanded', { seat: 0, creature: 42, to: 14 })
  n.homes[0].inRoom = PublicKey.default
  assert.deepEqual(deriveEvents(0, p, n), [])
})
test('Send It arms once, filling or rebasing entry is not another arm', () => {
  const p = state(),
    n = state(),
    filled = state()
  Object.assign(n.homes[0].pads[5], { lev: 5, levUntil: 220 })
  one(p, n, 'sentIt', { seat: 0, pad: 5, lev: 5, entry: 0 })
  Object.assign(filled.homes[0].pads[5], { lev: 5, levUntil: 222, levEntry: 500 })
  assert.deepEqual(deriveEvents(0, n, filled), [])
  one(p, filled, 'sentIt', { entry: 500 })
})
test('rain uses both exact bit words and refuses ambiguous recipients', () => {
  const p = state(),
    n = state()
  n.r.rainStart = p.r.rainStart = 130
  n.r.rainBits = [String(1n << 63n), '0']
  n.r.points[0] = 1
  one(p, n, 'rainCoin', { seat: 0, value: 400, coin: 63 })
  n.r.rainBits = ['0', '2']
  one(p, n, 'rainCoin', { seat: 0, value: 50, coin: 65 })
  n.r.points[3] = 1
  assert.deepEqual(deriveEvents(0, p, n), [])
})
test('bell even if polling skips ended, never twice at settlement', () => {
  const p = state(),
    n = state(),
    final = state()
  n.r.status = 'ended'
  final.r.status = 'settled'
  for (const end of [n, final]) {
    end.r.winner = 2
    one(p, end, 'gameOver', { winner: 2, points: end.r.points, wen: end.r.score })
  }
  assert.deepEqual(deriveEvents(0, n, final), [])
})

test('banking bonus needs the original carry flags, insurance and revenge history', () => {
  const p = lift(),
    n = state()
  const h = n.homes[0]
  h.robbedAt = 150
  h.robbedBy = 3
  h.timesYoinked[14]++
  h.pads[5].creature = 0
  p.av[2].carryFlags[0] = 1
  const price = rules.sellValue(15)
  one(p, n, 'rugged', { bonus: price / 4 }, 2)
  Object.assign(p.av[2].losses![0], { at: 100, tier: rules.tier(15) })
  one(p, n, 'rugged', { bonus: price * 2 + price / 4 }, 2)
  p.homes[0].pads[5].insuredUntil = 200
  one(p, n, 'rugged', { bonus: 0 }, 2)
  one({ ...p, av: n.av }, n, 'rugged', { bonus: undefined }, 2)
})

test('same thief, pad and victim in another slot is a new hold even across an unseen cancellation', () => {
  const p = state(),
    a = hold(),
    b = hold()
  b.av[2].yoinkSlot = 800
  const first = deriveEvents(0, p, a)[0],
    second = deriveEvents(0, a, b)[0]
  const ledger = new EventLedger()
  const log = { victim: 0, thief: 2, pad: 5, bounty: true, holdMs: 2250 }
  assert.ok(ledger.accept(first.name, log))
  assert.equal(ledger.accept(first.name, first.data), false)
  assert.ok(ledger.accept(second.name, second.data))
  assert.equal(ledger.accept(second.name, log), false)
  assert.equal(ledger.accept(first.name, first.data), false)
})

test('release and sale cannot look like recovery, a new listing or a VRF callback', () => {
  const p = lift(),
    n = state()
  n.homes[0].pads[5].creature = 0
  assert.deepEqual(deriveEvents(0, p, n), [])
  p.homes[0].vrfKind = 2
  n.homes[0].inRoom = PublicKey.default
  assert.deepEqual(deriveEvents(0, p, n), [])
  n.r.id++
  n.r.nextListing += 60
  assert.deepEqual(deriveEvents(0, p, n), [])
})

test('VRF promotion identifies the stronger arrival rather than the displaced Bench copy', () => {
  const p = state(),
    n = state()
  n.homes[0].airdrops = 1
  Object.assign(n.homes[0].pads[5], { creature: 42, placedAt: 105 })
  n.homes[0].bench[0] = 15
  one(p, n, 'airdropLanded', { seat: 0, n: 1, creature: 42, to: 5 })
})
