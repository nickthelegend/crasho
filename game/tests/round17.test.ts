import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAP, type AvatarState, type HomeState, type RoomState } from '@crasho/sdk'
import {
  create,
  point,
  empty,
  make,
  own,
  undoPromotion,
  income,
  home,
  pad,
  dist,
} from '../src/game/state'
import { tick } from '../src/game/tick'
import { move } from '../src/game/physics'
import { lessonTarget, escapeTimes, waypoint, destination } from '../src/game/guide'
import { jukeReady, protection, raidGoal, bagEscape } from '../src/online/rules'
import { appendSample, continuous, change, type Quote } from '../src/market/oracle'
const fresh = () => create(73, 1797672000000)

test('the raid lesson waits for a bank, even after 30 seconds and a street grab', () => {
  const s = fresh(),
    p = s.ps[0]
  s.t = 2400
  s.lesson = 4
  Object.assign(p, point(0, 30))
  p.bag.push(make(s, 2))
  tick(s)
  assert.equal(s.lesson, 4)
  assert.equal(s.wave.active, false)
  p.bag = []
  for (const v of s.ps.slice(1)) Object.assign(v, home(v.i))
  assert.equal(lessonTarget(s), undefined)
  const sid = s.ps[2]
  Object.assign(sid, point(0, 25))
  const goal = lessonTarget(s)!
  assert.equal(goal.v, sid)
  assert.ok(dist(goal.v, home(2)) > 15)
  Object.assign(p, point(0, -5))
  assert.equal(waypoint(s, pad(2, 0)).d, home(2).d)
})

test('Space boosts a stolen bag once and rearms only after the loot is gone', () => {
  const s = fresh(),
    p = s.ps[0],
    i = { ...empty(), jump: true, d: 1 }
  Object.assign(p, point(0, 30))
  p.bag.push({ ...make(s, 2), from: 3 })
  for (let n = 0; n < 75; n++) {
    s.t++
    move(s, p, i)
  }
  assert.equal(p.jukeUntil, 73)
  assert.equal(p.juked, true)
  assert.equal(s.notices.filter((a) => a.kind === 'juke').length, 1)
  p.bag = []
  move(s, p, empty())
  assert.ok(!p.juked)
  const av = { carrying: 1, carryFrom: [4], carryFlags: [1] } as AvatarState
  assert.ok(jukeReady(av))
  av.carryFlags[0] = 3
  assert.ok(!jukeReady(av))
})

test('early bag warning beats the fixed seven-second warning in both maps', () => {
  const s = fresh(),
    p = s.ps[0]
  s.ps[0].bag.push(make(s, 3))
  Object.assign(p, point(0, 164))
  Object.assign(s.wave, { active: true, launch: s.t, speed: 10 })
  s.waveStart = 264
  assert.equal(escapeTimes(s)?.wave, 10)
  assert.match(destination(s)![1], /Climb, then home/)
  const a = {
    seat: 0,
    carrying: 1,
    carryFrom: [0],
    x: 0,
    z: MAP.streetEnd + 20,
    level: 0,
  } as AvatarState
  const r = { crashKind: 0, crashAt: 103, crashEnd: 160 } as RoomState
  const info = bagEscape(r, a, 0, 100)!
  assert.ok(info.home > info.wave && info.wave > 7)
  a.level = 4
  assert.equal(bagEscape(r, a, 0, 100), undefined)
})

test('auto-promotion increases production, keeps the displaced copy, and undo is reversible only once', () => {
  const s = fresh(),
    p = s.ps[0]
  p.items = []
  for (const k of [1, 10, 18, 30]) own(s, p, make(s, k))
  const before = income(s, p)
  own(s, p, make(s, 42))
  const u = s.promotion!
  assert.equal(u.pad, 0)
  assert.equal(income(s, p) - before, u.gain)
  assert.equal(p.items[0].slot, -1)
  assert.ok(undoPromotion(s))
  assert.equal(income(s, p), before)
  assert.equal(p.items.length, 5)
  assert.ok(!undoPromotion(s))
})
test('single missed poll retains history, a long gap isolates history, 60 seconds unlocks the minute quote', () => {
  let q: Quote[] = []
  function sample(ms: number) {
    q = appendSample(q, { price: 10, exp: 0, conf: '0', raw: '10', time: Math.floor(ms / 1000) }, ms)
  }
  sample(0)
  sample(2000)
  sample(13500)
  assert.equal(q.length, 3)
  assert.ok(q[2].gap)
  assert.equal(continuous(q).length, 1)
  for (let i = 1; i <= 60; i++) sample(13100 + i * 1000)
  assert.equal(change(continuous(q)), null)
  sample(74000)
  assert.equal(change(continuous(q)), 0)
})

test('Solo protection is capped on the HUD and first-raid routing skips close owners and shut gates', () => {
  const shield = { shieldMs: 540000 }
  assert.equal(protection({ mode: 'bots', started: 10 }, shield, 99), 1)
  assert.equal(protection({ mode: 'pvp', started: 10 }, shield, 99), 540)
  const av = MAP.bases.map(([x, z]) => ({ x, z })) as AvatarState[]
  const homes = av.map(() => ({
    shieldMs: 0,
    robbedAt: 0,
    lockUntil: 0,
    pads: [{ creature: 1, placedAt: 1 }],
  })) as HomeState[]
  const pick = () => raidGoal(av, homes, 0, MAP.bases[0], 100, (i) => i === 2)
  av[2].x += 200
  av[3].x += 150
  assert.equal(pick(), undefined)
  av[3].x++
  assert.equal(pick()?.i, 3)
})

test('24 fresh Practice seeds bank a guided steal in at most two holds without a guaranteed tag exemption', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const s = create(seed, 1797672000000)
    s.lesson = 1
    s.ps[2].items[0].safe = 0 // same first-profile start as play()
    s.auto = true
    const p = s.ps[0]
    let attempts = 0
    while (!p.steals && s.t < 3600) {
      tick(s)
      if (p.hold?.start === s.t) attempts++
      s.notices.length = 0
    }
    assert.equal(p.steals, 1, 'seed ' + seed)
    assert.ok(attempts > 0 && attempts <= 2, 'seed ' + seed)
    assert.equal(s.lesson, 5)
  }
})

test('Practice delays the challenge through a lock and selects a legal pad only when open', () => {
  const s = fresh(),
    p = s.ps[0]
  p.manual = 39624
  s.t = 39599
  s.wave.launch = 42000 // isolate the lock from Crash deferral
  for (let i = 0; i < 24; i++) {
    tick(s)
    assert.equal(s.defence, null)
  }
  tick(s)
  assert.equal(s.defence?.uid, p.items[0].uid)
  assert.equal(s.notices.filter((a) => a.kind === 'raid').length, 1)
  assert.equal(p.tags, 0)
})

test('a swept street copy survives an immediate stock reroll and can actually be picked up', () => {
  const s = fresh(),
    b = s.ps[1],
    p = s.ps[0]
  s.t = 3598
  const a = make(s, 9)
  b.bag.push(a)
  Object.assign(b, point(0, 100))
  Object.assign(s.wave, { active: true, launch: 3599, speed: 10, h: 3 })
  s.waveStart = 100
  tick(s)
  assert.equal(b.result, 'washed')
  assert.equal(b.bag.length, 0)
  for (let i = 0; i < 155; i++) tick(s)
  const washed = s.stock.find((o) => o.item.uid === a.uid)!
  assert.ok(washed)
  Object.assign(p, point(washed.x, washed.d))
  tick(s, { ...empty(), press: true })
  assert.equal(p.bag[0].uid, a.uid)
  assert.ok(!s.stock.includes(washed))
})
