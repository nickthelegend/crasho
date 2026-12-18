import test from 'node:test'
import assert from 'node:assert/strict'
import { MAP, rules } from '@crasho/sdk'
import { nearestSpot, spotXZ, walkFloor, holdTicks, buildText } from '../src/game/home'
import { create, price, pad, empty, wen, houseLocal } from '../src/game/state'
import { action } from '../src/game/economy'
import { context } from '../src/game/physics'
import { tick } from '../src/game/tick'
import { formatPrice, sensible } from '../src/market/oracle'

test('every level buys four spots and the complete stair bays fit inside a base', () => {
  const s = create(5, Date.UTC(2026, 11, 18, 6)),
    p = s.ps[0]
  assert.deepEqual([0, 1, 2].map(rules.padCap), [4, 8, 12])
  assert.equal(buildText(0), 'Build floor 2 · 46,280 Wen')
  assert.equal(buildText(1), 'Build floor 3 · 303,301 Wen')
  for (const cost of [46280, 303301]) {
    assert.equal(price(p, 2), cost)
    p.bank = wen(cost - 1)
    assert(!action(s, p, 'upgrade', 2))
    p.bank += wen(1)
    assert(action(s, p, 'upgrade', 2))
    assert.equal(p.bank, 0n)
  }
  assert(!action(s, p, 'upgrade', 2))
  assert(Math.hypot(5.95, 4.35) * 10 < MAP.baseRadius)
  for (let j = 0; j < 12; j++) {
    const [x, z] = spotXZ(j)
    assert(Math.hypot(x, z) * 10 < MAP.baseRadius)
    for (let i = 0; i < 8; i++)
      assert(Math.hypot(...houseLocal(i, pad(i, j)).map((n, k) => n - [x, z][k])) < 1e-6)
    assert.equal(
      nearestSpot(2, () => false, x, z, rules.floorOf(j)),
      j,
    )
  }
  assert.equal(
    nearestSpot(2, () => true, 0, 0, 2),
    undefined,
  )
  assert.equal(
    nearestSpot(2, () => false, ...spotXZ(0), 1.5),
    8,
  )
})
test('stairs require an approach at the correct landing, and work in both directions', () => {
  let f = 0
  assert.equal(walkFloor(-4.9, -3, 2, f), 0)
  assert.equal(walkFloor(4.9, -3, 2, f), 0)
  for (const x of [4.9, -4.9]) {
    for (let j = 0; j <= 60; j++) f = walkFloor(x, 3 - j / 10, 2, f)
    assert.equal(f, x > 0 ? 1 : 2)
  }
  assert.equal(walkFloor(0, 0, 2, f), 2)
  assert.equal(walkFloor(0, 5, 2, f), 0)
  for (const x of [-4.9, 4.9]) for (let j = 0; j <= 60; j++) f = walkFloor(x, -3 + j / 10, 2, f)
  assert.equal(f, 0)
})
for (const [level, duration] of [90, 135, 180].entries())
  test('floor ' + (level + 1) + ' requires ' + duration + ' uninterrupted Practice ticks', () => {
    const s = create(8, Date.UTC(2026, 11, 18, 6)),
      [p, v] = s.ps,
      a = v.items[0]
    v.up[2] = level
    a.slot = level * 4
    a.safe = 0
    Object.assign(p, pad(v.i, a.slot))
    if (level) assert.notEqual(context(s, p).verb, 'Yoink')
    p.floor = level
    p.y = level * 3.7
    assert.equal(context(s, p).verb, 'Yoink')
    assert.equal(holdTicks(a.slot), duration)
    v.stun = 600
    const i = { ...empty(), press: true, e: true }
    for (let j = 1; j < duration; j++) {
      tick(s, i)
      i.press = false
    }
    assert.equal(p.bag.length, 0)
    assert.equal(p.hold?.uid, a.uid)
    tick(s, i)
    assert.equal(p.bag[0].uid, a.uid)
  })
test('oracle display is fixed above one dollar and four significant digits below', () => {
  assert.equal(formatPrice(55.32680764), '55.33')
  assert.equal(formatPrice(1), '1.00')
  assert.equal(formatPrice(0.00000191254), '0.000001913')
  assert.equal(formatPrice(0.04), '0.04000')
  for (const n of [0, NaN, Infinity, 5532680764, 0.00000055, 550]) assert(!sensible('SOL', n, 55.33))
  assert(sensible('SOL', 55.32855701, 55.3286606))
})

test('Practice siren, surge, hold and clearance stay in phase with the SDK', async () => {
  const { front, clearIn } = await import('../src/game/physics')
  const s = create(88, Date.UTC(2026, 11, 18, 6))
  const until = (t: number) => {
    while (s.t < t) tick(s)
  }
  const at = s.wave.launch
  until(at - 301)
  assert.equal(s.wave.active, false)
  until(at - 300)
  assert.equal(s.wave.active, true)
  until(at)
  assert.equal(front(s), 264)
  until(at + 120)
  assert.equal(front(s), 264 - (2 * rules.waveSpeed(s.wave.kind)) / 1000)
  const end = at + Math.ceil((264 / s.wave.speed + 2.5) * 60)
  until(end - 1)
  assert(clearIn(s) > 0)
  until(end)
  assert.equal(s.wave.active, false)
})
