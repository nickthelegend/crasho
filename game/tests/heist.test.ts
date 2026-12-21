import test from 'node:test'
import assert from 'node:assert/strict'
import { apart, flightAt, knock, KNOCK } from '../src/render/heist'
import { moment } from '../src/ui/cues'

const flight = {
  id: 15,
  from: [0, 1, 0] as const,
  to: [10, 1, 0] as const,
  at: 5,
  secs: 1,
  height: 3,
  lands: 'pad:0:1',
  turns: 2,
}
test('a rescued brainrot arcs from the thief to its pad and then stops flying', () => {
  assert.equal(flightAt(flight, 4.9), null)
  assert.deepEqual([flightAt(flight, 5)!.x, flightAt(flight, 5)!.y], [0, 1])
  assert.ok(flightAt(flight, 5.3)!.y > 3.5)
  assert.ok(flightAt(flight, 5.98)!.x > 9.9)
  assert.equal(flightAt(flight, 6), null)
  // A rescue hangs over the thief before it speeds home.
  const rescue = { ...flight, hang: 0.4 }
  assert.ok(flightAt(rescue, 5.39)!.x < 0.01)
  assert.ok(flightAt(rescue, 5.4)!.y > 3.9)
  assert.ok(flightAt(rescue, 5.99)!.x > 9.5 && flightAt(rescue, 5.99)!.y < 1.3)
})
test('a bonked thief is thrown back, lands flat and gets up where the rollup has them', () => {
  assert.deepEqual(knock(-1), { out: 0, tip: 0, hop: 0 })
  assert.ok(knock(0.6).out > 1.8 && knock(0.6).tip > 1.4)
  assert.ok(knock(KNOCK - 0.001).out < 0.05)
  assert.deepEqual(knock(KNOCK), { out: 0, tip: 0, hop: 0 })
})
test('runners on one spot are drawn side by side and the local runner never moves', () => {
  const at = (x: number, z: number, level = 0, seen = true) => ({ x, z, level, seen })
  const same = [at(100, 900), at(100, 900), at(101, 900), at(400, 900)]
  const shift = apart(same, 0, [1, 0])
  assert.deepEqual(shift[0], [0, 0])
  assert.deepEqual(shift[3], [0, 0])
  for (const i of [1, 2]) {
    const x = same[i].x + shift[i][0] - 100
    assert.ok(Math.abs(x) >= 12, String(x))
  }
  assert.deepEqual(apart([at(0, 0), at(0, 0, 1)], 0, [1, 0])[1], [0, 0])
  assert.deepEqual(apart([at(0, 0), at(0, 0, 0, false)], 0, [1, 0])[1], [0, 0])
  // In line with the camera they still end up beside each other, not one behind the other.
  assert.ok(Math.abs(apart([at(0, 0), at(0, 8)], 0, [1, 0])[1][0]) > 3)
})
test('Mertpooh and The Tolyscar get their own cards', () => {
  assert.equal(moment({ kind: 'grab', msg: '', k: 15, i: 0 })?.[0], 'MERTPOOH!')
  assert.equal(moment({ kind: 'grab', msg: '', k: 1, i: 0 }), undefined)
  assert.equal(
    moment({ kind: 'gift', msg: 'You grabbed the Airdrop!', k: 64, i: 0 })?.[0],
    'THE TOLYSCAR!',
  )
  assert.equal(moment({ kind: 'incoming', msg: 'Drop', k: 64, i: 0 })?.[0], 'THE TOLYSCAR IS DROPPING!')
  assert.equal(moment({ kind: 'incoming', msg: 'Drop', k: 20, i: 0 }), undefined)
})
