import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { MAP, type AvatarState, type HomeState, type RoomState } from '@crasho/sdk'
import { create, dist, home, make, empty, own, point, cast, wen, airdrop } from '../src/game/state'
import { tick } from '../src/game/tick'
import { context, eligible } from '../src/game/physics'
import { planDefence, ai } from '../src/game/bots'
import { raidTarget } from '../src/game/guide'
import { nearbyRaid } from '../src/online/rules'
import { springArm, stackLift } from '../src/render/boom'
import { restMessage, quotaError } from '../../backend/sdk/src/quota'
import { scoreLines } from '../src/ui/points'
import { appendSample, continuous, decode, type Quote } from '../src/market/oracle'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const fresh = () => create(73, 1797672000000)
test('quota copy counts to UTC midnight without room internals', () => {
  assert.equal(
    quotaError('room 90 base-profiles failed on attempt 1: Devnet sponsorship limit reached.', 16800),
    restMessage(16800),
  )
  assert.equal(restMessage(16800), 'Devnet rooms rest until 00:00 UTC (in 4 h 40 m) · Practice is open')
})
test('raid defers for Crash, keeps a loaded street runner beyond 20s, ends on lock', () => {
  const s = fresh()
  s.t = 39600
  s.wave.active = true
  for (const b of s.ps.slice(1)) Object.assign(b, point(0, 100 + b.i))
  const b = s.ps[3]
  Object.assign(b, point(-3, 13))
  b.bag.push(make(s, 6))
  planDefence(s)
  assert.equal(s.defence, null)
  s.wave.active = false
  s.wave.launch = 43000
  planDefence(s)
  const raid = s.defence as { thief: number; start: number } | null
  assert.equal(raid?.thief, 3)
  assert.equal(raid?.start, 39900)
  ai(s, b)
  assert.equal(b.route, 'Place all')
  s.t += 1212
  planDefence(s)
  assert.equal(s.defence, raid)
  s.ps[0].manual = s.t + 600
  planDefence(s)
  assert.ok(s.defended && !s.defence)
})
test('unassisted first 11 minutes yield a contested pickup, bank, hold and +80 recovery', () => {
  const s = fresh()
  let uid = 0,
    banked = false,
    hold = false,
    lifted = false
  while (s.t < 43000 && !s.defended) {
    tick(s)
    if (!uid) uid = s.stock.find((o) => o.landing)?.item.uid ?? 0
    if (uid && !banked) banked = s.ps.slice(1).some((b) => b.items.some((a) => a.uid === uid))
    if (s.defence) {
      const b = s.ps[s.defence.thief]
      hold ||= b.hold?.victim === 0
      lifted ||= b.bag.some((a) => a.from === 0)
    }
  }
  assert.ok(banked && hold && lifted && s.defended)
  assert.equal(s.ps[0].tags, 1)
  assert.ok(s.notices.some((n) => n.msg === '+80 · tag'))
})
test('one shared prize, above the weakest pad, requires a grab then placement, later stealable', () => {
  const s = fresh(),
    p = s.ps[0]
  for (let j = 0; j < 160; j++) {
    p.r = j % 2
    airdrop(s)
    const o = s.stock.pop()!
    assert.equal(cast[o.item.k].tier, cast[p.items[0].k].tier + 1)
  }
  s.t = 17399
  s.wave.launch = 20500
  tick(s)
  const o = s.stock.find((o) => o.landing)!
  assert.equal(o.landing, 18000)
  Object.assign(p, point(o.x, o.d))
  assert.notEqual(context(s, p).id, o.item.uid)
  s.t = 17999
  tick(s, { ...empty(), press: true })
  assert.equal(p.bag[0].uid, o.item.uid)
  assert.ok(!s.stock.some((a) => a.item.uid === o.item.uid))
  Object.assign(p, home(0))
  for (let i = 0; i < 16; i++) tick(s)
  tick(s, { ...empty(), press: true })
  const item = p.items.find((a) => a.uid === o.item.uid)!
  assert.ok(item.slot >= 0)
  s.t = 36000
  s.ps[1].up[0] = 1
  assert.ok(eligible(s, s.ps[1], p, item))
})
test('guided first bank includes 25 points and the bot waits until 6 m from the pad', () => {
  const s = fresh(),
    p = s.ps[0]
  s.lesson = 1
  s.ps[2].items[0].safe = 0
  s.auto = true
  let grace = 0,
    attempts = 0
  while (!p.steals && s.t < 2700) {
    tick(s)
    if (p.hold?.start === s.t) attempts++
    const b = s.ps.find((b) => b.lessonPad)
    if (b && dist(p, b.lessonPad!) < 6) {
      grace++
      const input = ai(s, b)
      assert.ok(!input.x && !input.d)
    }
  }
  assert.equal(attempts, 1)
  assert.ok(grace > 20 && p.steals === 1)
  assert.ok(s.notices.some((n) => n.msg === '+25 · steal banked'))
  assert.deepEqual(
    scoreLines(105, [
      { source: 5, points: 80 },
      { source: 4, points: 25 },
    ]),
    ['+80 · tag', '+25 · steal banked'],
  )
})
test('a dry player earns compressed Crash production once on clear', () => {
  const s = fresh(),
    p = s.ps[0]
  p.items = []
  for (let i = 0; i < 4; i++) own(s, p, make(s, 64))
  Object.assign(p, point(0, -18))
  const before = p.score
  s.wave.active = true
  s.wave.launch = -2000
  tick(s)
  tick(s)
  assert.equal(p.score - before, 20)
  assert.ok(s.notices.some((n) => n.msg === '+20 · Crash income'))
})
test('open nearby bases compete by income, full pads require improvement, Crash ranks absent guards', () => {
  const s = fresh(),
    p = s.ps[0]
  s.t = 2100
  for (const b of s.ps.slice(1)) b.items = []
  for (const [i, k] of [
    [1, 4],
    [2, 20],
    [4, 1],
    [7, 63],
  ]) {
    const a = make(s, k)
    own(s, s.ps[i], a)
    a.safe = 0
  }
  assert.equal(raidTarget(s)?.owner, 2)
  assert.equal(raidTarget(s, true), undefined)
  Object.assign(s.ps[1], point(0, 50))
  assert.equal(raidTarget(s, true)?.owner, 1)
  p.items = []
  for (let i = 0; i < 4; i++) own(s, p, make(s, 42))
  assert.equal(raidTarget(s), undefined)
  p.items[0].k = 1
  assert.equal(raidTarget(s)?.owner, 2)
  s.ps[2].manual = s.t + 1
  assert.notEqual(raidTarget(s)?.owner, 2)
  const av = MAP.bases.map(([x, z]) => ({ x, z })) as AvatarState[]
  const homes = av.map((_, i) => ({
    upgrades: [0, 0, 0],
    lockUntil: 0,
    robbedAt: 0,
    pads: [{ creature: i === 1 ? 20 : 1, placedAt: 0 }],
  })) as HomeState[]
  const r = { gateUntil: av.map(() => 0), crashEnd: 0, humans: 1 } as RoomState
  homes[0].pads[0].creature = 0
  const pick = () => nearbyRaid(r, av, homes, 0, MAP.bases[0], 100, () => false)
  assert.equal(pick()?.i, 1)
  r.crashEnd = 119
  av[2].z -= 400
  assert.equal(pick()?.i, 2)
})
test('spring arm keeps a minimum framing distance at all four lots and lifts each stack', () => {
  for (const i of [0, 2, 1, 6]) {
    const x = Math.sign(home(i).x) * 23,
      z = -home(i).d
    const arm = springArm([[x, z]], true)
    const eye = new Vector3(x + 3.94, 1, z + 2),
      cam = new Vector3(x + 3.94, 2, z + 9)
    arm(eye, cam, 0.016, () => 0)
    assert.ok(Math.abs(eye.distanceTo(cam) - 3.25) < 0.01)
  }
  assert.ok(stackLift(3) > stackLift(1) + 1.5 && stackLift(0) === 0)
})
test('far end of home stripe banks and teaches Collect once, a rival stripe does neither', () => {
  const s = fresh(),
    p = s.ps[0]
  Object.assign(p, home(2))
  p.pile = wen(12)
  tick(s)
  assert.equal(p.bank, 0n)
  Object.assign(p, home(0))
  p.d += 1.8
  tick(s)
  assert.ok(p.bank >= wen(12))
  assert.equal(p.pile, 0n)
  p.pile = wen(9)
  tick(s)
  assert.equal(s.notices.filter((n) => n.msg.startsWith('Collect ·')).length, 1)
})
test('real oracle capture stays ready through a missed 8s stretch, no synthetic observations', () => {
  const trace = JSON.parse(
    gunzipSync(readFileSync(new URL('quotes.json.gz', import.meta.url))).toString(),
  )
  let row: Quote[] = []
  for (const [ms, , raw] of trace.slice(0, 70)) row = appendSample(row, decode(raw), ms)
  const len = row.length
  row = appendSample(row, decode(trace[77][2]), trace[77][0])
  assert.equal(continuous(row).length, len + 1)
  assert.ok(len >= 61)
  row = appendSample(row, decode(trace[88][2]), trace[88][0])
  assert.equal(continuous(row).length, 1)
})
