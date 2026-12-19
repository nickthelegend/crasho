import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { MAP, rules, type HomeState, type RoomState, type AvatarState, type Pad } from '@crasho/sdk'
import { cast, create, airdrop, make, home, pad, point, rate, dist } from '../src/game/state'
import { tick } from '../src/game/tick'
import { eligible, context, rideCandle } from '../src/game/physics'
import { raidTarget } from '../src/game/guide'
import { deliver } from '../src/game/economy'
import { planDefence } from '../src/game/bots'
import { bankMessage, pointLane, rankGain, scoreLines } from '../src/ui/points'
import { clampLabel } from '../src/ui/lane'
import { followYaw, steering, holdView } from '../src/render/boom'
import {
  roomOnly,
  airBag,
  context as onlineAction,
  eligible as onlineEligible,
  rideGoal,
  padQuote,
  type Market,
} from '../src/online/rules'

const fresh = () => create(73, 1797672000000)
test('01 · Speed, Carry and Cycle gate Larry while the guide prefers a step within 10x', () => {
  const s = fresh(),
    [p, larry, sid] = s.ps
  s.t = 2100
  for (const b of s.ps) b.items = []
  const item = (k: number) => ({ ...make(s, k), slot: 0 })
  p.items = [item(1)]
  larry.items = [item(48)]
  sid.items = [item(19)]
  const mythic = larry.items[0]
  Object.assign(p, pad(1, 0))
  assert.equal(context(s, p).verb, 'Need Speed 3')
  p.up[0] = 1
  p.up[1] = 1
  assert.ok(!eligible(s, p, larry, mythic))
  p.r = 1
  assert.ok(eligible(s, p, larry, mythic))
  Object.assign(p, home(0))
  assert.equal(raidTarget(s)?.owner, 2)
  sid.manual = s.t + 100
  assert.equal(raidTarget(s)?.owner, 1)
  const target = { pads: [{ creature: 48, placedAt: 0 }], lockUntil: 0, robbedAt: 0 } as HomeState
  const viewer = { upgrades: [1, 1], cycle: 0 } as HomeState
  assert.equal(onlineEligible(target, 0, 100, 0, viewer), false)
  viewer.cycle++
  assert.ok(onlineEligible(target, 0, 100, 0, viewer))
  for (let id = 54; id <= 62; id++) {
    assert.equal(cast[id].base, rules.rate(id))
    assert.ok(300 * rules.rate(id) <= 147000)
  }
})
test('02 · fourth bot copy banks even when full, humans and the new UTC day stay permanent', () => {
  const r = { humans: 2 } as RoomState
  const h = {
    botDay: 4,
    botCount: 3,
    pads: Array(12).fill({ creature: 1 }),
    bench: Array(8).fill(1),
    upgrades: [0, 0, 0],
  } as HomeState
  const t = 4 * 86400 + 123
  assert.ok(roomOnly(r, h, 3, t))
  assert.ok(!roomOnly(r, h, 2, t))
  assert.ok(!roomOnly(r, h, 3, 5 * 86400))
  const a = {
    x: MAP.bases[0][0],
    z: MAP.bases[0][1],
    level: 1,
    carrying: 1,
    carryFrom: [3],
  } as AvatarState
  assert.deepEqual(onlineAction(r, [a], 0, t, [h]), { cmd: 'place', label: 'Bank · Room only' })
  h.botCount = 2
  assert.equal(onlineAction(r, [a], 0, t, [h]).label, 'Base full')
})
test('03 · weakest occupied pad sets the drop, the Cycle cap starts above Legendary', () => {
  const s = fresh(),
    p = s.ps[0]
  for (const [id, cycle, tier] of [
    [0, 0, 1],
    [1, 0, 1],
    [19, 0, 2],
    [31, 0, 3],
    [48, 0, 3],
    [48, 3, 4],
    [48, 4, 5],
  ]) {
    p.items = id ? [{ ...make(s, id), slot: 0 }, { ...make(s, 62), slot: 1 }, make(s, 1)] : []
    p.r = cycle
    airdrop(s)
    assert.equal(cast[s.stock.pop()!.item.k].tier, tier)
  }
})
test('03 · no landing within 20 seconds of launch and touch transfers exactly one courier bag', () => {
  const s = fresh(),
    [p, b] = s.ps
  s.t = 17399
  s.wave.launch = 18000
  tick(s)
  assert.ok(s.nextDrop - 18000 >= 1200)
  const prize = make(s, 32)
  b.bag = [prize]
  b.airBag = prize.uid
  Object.assign(p, point(0, 13))
  Object.assign(b, point(0, 13))
  tick(s)
  tick(s)
  assert.deepEqual(
    p.bag.map((a) => a.uid),
    [prize.uid],
  )
  assert.equal(b.bag.length, 0)
  assert.equal(airBag({ carrying: 2, carryPad: [255, 255], carryFrom: [2, 0] } as AvatarState), 1)
})
test('04 · bank receipts value the copy, reward the leader once and name an actual overtaken rival', () => {
  const s = fresh(),
    [p, b] = s.ps
  b.score = 2000
  const rob = () => {
    p.bag = [{ ...make(s, 19), from: 1 }]
    deliver(s, p)
  }
  rob()
  rob()
  const lines = s.notices.filter((n) => n.kind === 'points').map((n) => n.msg)
  assert.equal(lines.filter((x) => x === '+100 · robbed #1').length, 1)
  assert.equal(lines.filter((x) => x === '+258 · heist').length, 1)
  assert.equal(lines.filter((x) => x === '+25 · steal banked').length, 2)
  assert.deepEqual(scoreLines(100, [{ source: 24, points: 100 }]), ['+100 · robbed #1'])
  assert.equal(rankGain([3, 2, 1, 0], [2, 0, 1, 3], 0, ['You', 'A', 'B', 'C']), 'You passed C → #2')
  assert.equal(rankGain([], [0], 0, ['You']), undefined)
})
test('05 · passive points coalesce for five seconds, flush on exit, and never delay heists', () => {
  const out: string[] = [],
    report = pointLane((line) => out.push(line))
  for (let i = 0; i < 42; i++) report(100 * i, true, '+1 · collected Wen')
  report(4900, true, '+25 · steal banked')
  assert.deepEqual(out, ['+25 · steal banked'])
  report(5000, true)
  report(5010, true, '+2 · collected Wen')
  report(5030, false)
  assert.deepEqual(out.slice(1), ['+42 · collected Wen', '+2 · collected Wen'])
})
test('06 · rival quotes use the viewer Cycle and exclude the owner’s 10x', () => {
  const s = fresh(),
    [p, b] = s.ps,
    a = b.items[0]
  p.r = 1
  b.r = 3
  assert.equal(rate(s, p, { ...a, slot: 0 }), cast[a.k].base * 1.5)
  const pad = { creature: 48, lev: 10, levEntry: 1, levUntil: 125 } as Pad
  const m = { px: [], ts: [], bucket: [], bucketNo: [] } as Market
  const c = rules.creature(48).coin
  m.px[c] = 1
  m.ts[c] = 100
  m.bucket[c] = []
  m.bucketNo[c] = []
  const h = { cycle: 1 } as HomeState
  assert.equal(padQuote(m, pad, 100, h, false), 350 * rules.cycleMult(1))
  assert.equal(padQuote(m, pad, 100, h, true), 3500 * rules.cycleMult(1))
})
test('07 · the best two eligible pads draw distinct distant raiders with a two-minute cooldown', () => {
  const s = fresh(),
    p = s.ps[0]
  s.t = 54000
  s.wave.launch = 59999
  p.items = [1, 26, 20].map((k, slot) => ({ ...make(s, k), slot }))
  for (const b of s.ps.slice(1)) Object.assign(b, point(0, 15 + b.i))
  Object.assign(s.ps[1], home(0))
  planDefence(s)
  const raids = [s.defence!, s.flank!]
  assert.deepEqual(
    raids.map((a) => a.uid),
    [p.items[1].uid, p.items[2].uid],
  )
  assert.notEqual(raids[0].thief, raids[1].thief)
  assert.ok(raids.every((r) => dist(s.ps[r.thief], home(0)) >= 20))
  p.manual = s.t + 120
  s.t += 12
  planDefence(s)
  assert.equal(s.saves, 2)
  s.t = 61188
  planDefence(s)
  assert.equal(s.attempts, 2)
  s.t += 12
  planDefence(s)
  assert.equal(s.attempts, 4)
})
test('08 · holding S stays straight through camera follow, pad fills the center, labels stay inside 390px', () => {
  const snap = steering()
  let yaw = 0
  for (let i = 0; i < 90; i++) {
    assert.equal(snap(0, -1, yaw), 0)
    yaw = followYaw(yaw, Math.PI, 1 / 60)
  }
  assert.ok(Math.abs(Math.PI - yaw) < 0.01)
  const cam = new PerspectiveCamera(55, 390 / 844, 0.1, 100)
  assert.ok(holdView(cam, 2, 3, 2, 3, 0, 1))
  cam.updateMatrixWorld()
  const aim = new Vector3(2, 1.15, 3).project(cam)
  assert.ok(Math.abs(aim.x) + Math.abs(aim.y) < 0.01)
  assert.deepEqual(
    [-48, 125, 366].map((x) => clampLabel(x, 170, 390)),
    [6, 125, 214],
  )
})
test('09 · no zero, undefined or string zero bonus reaches the toast', () => {
  for (const amount of [0, 0n, '0', undefined]) assert.equal(bankMessage(amount), 'Yoink banked!')
  assert.equal(bankMessage(320), 'Yoink banked! +320 Wen bonus')
})
test('10 · optional ride requires enough time to exit the lot and climb, including stolen slowdown', () => {
  const s = fresh(),
    p = s.ps[0]
  s.wave.launch = s.t + 540
  Object.assign(p, home(0))
  assert.ok(rideCandle(s))
  Object.assign(p, pad(7, 0))
  p.bag = [{ ...make(s, 1), from: 1 }]
  assert.equal(rideCandle(s), undefined)
  assert.ok(rideGoal(MAP.bases[0], 0, false, 10))
  assert.equal(rideGoal(MAP.bases[7], 0, true, 3), undefined)
})
