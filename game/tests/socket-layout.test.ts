import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAP, rules } from '@crasho/sdk'
import { cast, create, dist, empty, refresh } from '../src/game/state'
import { groundedHeight, move, route } from '../src/game/physics'

const sockets = Array.from({ length: MAP.sockets }, (_, i) => {
  const [x, z] = rules.socketPos(i)
  return { x: x / 10, d: (MAP.streetTop - z) / 10 }
})
test('Practice rerolls use the SDK sockets and leave 12 m clear between sections', () => {
  const s = create(50, 0)
  assert.equal(MAP.crash.streetMm, 100 * (MAP.streetTop - MAP.streetEnd))
  assert.ok(MAP.blockLength - MAP.bandLength >= 12)
  for (let i = 0; i < 50; i++) {
    s.t += 3600
    refresh(s)
    const used = new Set<number>()
    for (const o of s.stock) {
      if (cast[o.item.k].tier > 4) continue
      const j = sockets.findIndex((a) => dist(a, o) === 0)
      assert.ok(j >= 0 && !used.has(j))
      used.add(j)
      if (j < MAP.blockStart[4]) assert.ok(o.d % MAP.blockLength < MAP.bandLength)
    }
  }
})
test('Each street socket can be approached from the plaza on foot', () => {
  for (const target of sockets) {
    const s = create(57, 0),
      p = s.ps[1]
    s.gate = 0
    Object.assign(p, { x: 0, d: -2 })
    assert.equal(groundedHeight(s, target), 0)
    for (s.t = 1; s.t < 3000 && dist(p, target) > 1; s.t++) {
      if (target.d > 240 && p.d > 232 && s.gate === 0) s.gate = s.t + 480
      const q = route(s, p, target),
        length = Math.max(0.1, dist(p, q))
      move(s, p, { ...empty(), x: (q.x - p.x) / length, d: (q.d - p.d) / length })
    }
    assert.ok(dist(p, target) <= 1, `Missed ${target.x},${target.d} at ${p.x},${p.d}`)
  }
})
