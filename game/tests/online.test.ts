import test from 'node:test'
import assert from 'node:assert/strict'
import { MAP, rules, CATALOG } from '@crasho/sdk'
import { cast } from '../src/game/cast'
import { limited, length, line, levels, type XY } from '../src/online/rules'

test('the 64 online IDs use the same portraits, names and coin symbols as Practice', () => {
  assert.equal(CATALOG.creatures.length, 64)
  for (const [i, c] of CATALOG.creatures.entries()) {
    assert.equal(c.name, cast[i + 1].name)
    assert.equal(c.tier, cast[i + 1].tier)
    assert.equal(c.look, cast[i + 1].look)
    assert.equal(c.line, cast[i + 1].line)
    const base = i === 14 ? 240 : i >= 37 ? 250 + 10 * (i - 37) : c.rate
    assert.equal(rules.creature(i + 1).rate, base)
    assert.equal(rules.sellValue(i + 1), 40 * base)
    assert.equal(c.symbol, cast[i + 1].coin)
  }
})
test('predicted steps respect speed, loot slowdown, stalls and arena bounds', () => {
  const { minX, maxX, minZ, maxZ } = MAP.bounds
  for (let lvl = 0; lvl <= levels[0]; lvl++)
    for (const loot of [false, true]) {
      for (const dt of [100, 124, 125, 166, 250, 505, 2000, 7500]) {
        for (const from of [
          [0, 0],
          [minX, minZ],
          [maxX, maxZ],
        ] as XY[]) {
          for (const dest of [
            [-9999, -9999],
            [9999, 9999],
            [3, 4],
            [0, 0],
            [-600, 1250],
          ] as XY[]) {
            const to = limited(from, dest, dt, lvl, loot)
            assert(length(from, to) <= 0.8 * rules.maxStep(dt, lvl, loot))
            assert(to[0] >= minX && to[0] <= maxX && to[1] >= minZ && to[1] <= maxZ)
          }
        }
      }
    }
})
test('Send It uses integer oracle units and rounds down to the liquidatable price', () => {
  assert.deepEqual(
    [2, 5, 10].map((l) => line(100000n, l)),
    [99500n, 99800n, 99900n],
  )
  assert.equal(line(10001n, 10), 9990n)
})

import { band, fresh, live, ranks, stride, refuges, sockets, mood, runaway } from '../src/online/rules'

test('the moving bear band leaves each point dry after its 2.5 second tail', () => {
  for (const crashKind of [0, 1, 2]) {
    const r = { crashKind, crashAt: 100, crashEnd: 140 }
    assert.equal(band(r, 104.999), null)
    assert.deepEqual(band(r, 105), [MAP.streetEnd, MAP.streetEnd])
    for (const z of [-920, -444, 0, 509]) {
      const arrival = 105 + rules.arrivalMs(z, crashKind)! / 1000
      assert(Math.abs(band(r, arrival)![0] - z) < 0.25)
      assert(Math.abs(band(r, arrival + 2.5)![1] - z) < 0.25)
    }
    assert.equal(band(r, 139), null)
    assert.equal(rules.arrivalMs(MAP.bases[0][1], crashKind), null)
  }
})
test('a full bank of stride is bounded, and loot slows credit accrual', () => {
  assert.equal(stride(0, 1000, 0, false), 80)
  assert.equal(stride(0, 1000, 0, true), 60)
  assert.equal(stride(75, 10000, 0, true), 115)
  for (let floor = 0; floor < 3; floor++) assert.equal(rules.lockSecs(floor, 1), 75 + floor * 30)
  assert.equal(sockets.length, 94)
  assert.equal(refuges.length, 26)
  assert(refuges.every((p) => rules.onHighGround(p)))
})
test('Send It tolerates one interior gap with real endpoints and a live price', () => {
  const t = 650
  const market = {
    px: [102],
    ts: [t],
    bucket: [Array(13).fill(100)],
    bucketNo: [Array.from({ length: 13 }, (_, i) => (i ? 117 + i : 130))],
  }
  assert(live(market, 0, t))
  assert(fresh(market, 0, t))
  assert(canSend(market, 0, t))
  assert(!canSend(market, 0, t + 3))
  const boundary = { ...market, ts: [t + 4] }
  assert(fresh(boundary, 0, t + 4))
  assert(!canSend(boundary, 0, t + 4))
  assert.equal(minuteChange(market, 0, t)?.toFixed(2), '2.00')
  assert.equal(minuteChange(boundary, 0, t + 5)?.toFixed(2), '2.00')
  assert.equal(minuteChange(market, 0, t + 4), null)
  assert.equal(mood(market, 0, t), 15000)
  market.bucketNo[0][7] -= 13
  assert(canSend(market, 0, t))
  assert.equal(minuteChange(market, 0, t)?.toFixed(2), '2.00')
  market.bucketNo[0][8] -= 13
  assert(!fresh(market, 0, t))
  assert.equal(minuteChange(market, 0, t), null)
  assert.equal(mood(market, 0, t), 10000)
  assert(!live(market, 0, t + 4))
})
test('the bell uses points, then deliveries, then seat order', () => {
  assert.deepEqual(
    ranks({ points: [2, 2, 3, 2], deliveries: [3, 4, 1, 3] }).map((a) => a.i),
    [2, 1, 0, 3],
  )
})
test('liquidated copies only become loose after crossing the street mouth', () => {
  const a = { start: 10, x: 0, z: 640, creature: 1, from: 0, id: 1 }
  assert(!runaway(a, 13).loose)
  assert.deepEqual(runaway(a, 14), { at: [0, 524], loose: true })
  assert(!runaway(a, 71).loose)
})

import { canSend, catchable, sweepDue, minuteChange } from '../src/online/rules'

test('catch and sweep guards account for a rollup second crossing in flight', () => {
  // Room 49, first runaway. Receipt landed on the following second.
  const o = { start: 1797625207, x: 168, z: 900, id: 1, creature: 12, from: 3 }
  const here = [0, 273] as const
  assert.equal(catchable(o, here, 1797625230100), true)
  assert.equal(catchable(o, here, 1797625230613), false)
  assert.equal(catchable(o, here, 1797625231000), false)
  const r = { crashAt: 1797625168, crashEnd: 1797625189, crashKind: 2 }
  const hit = (r.crashAt + MAP.crash.warn + Math.ceil(rules.arrivalMs(399, 2)! / 1000)) * 1000
  assert.equal(sweepDue(r, 399, hit - 500), false)
  assert.equal(sweepDue(r, 399, hit - 100), true)
  assert.equal(sweepDue(r, 640, hit), false)
  assert.equal(sweepDue(r, 399, hit + 3000), false)
})
