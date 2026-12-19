import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { MAP } from '@crasho/sdk'
import { springArm } from '../src/render/boom'
import { aroundGates } from '../src/online/rules'
import { create, home, point, wen, atHome } from '../src/game/state'
import { tick } from '../src/game/tick'
import { lock } from '../src/game/economy'
import { waypoint } from '../src/game/guide'

test('the playable guide really delivers, raids and saves a carried brainrot within one minute', () => {
  const s = create(73, 1797672000000)
  s.lesson = 1
  s.ps[2].items[0].safe = 0
  s.auto = true
  let siren = 0
  const p = s.ps[0]
  for (let t = 1; t <= 3600; t++) {
    tick(s)
    if (s.notices.some((a) => a.kind === 'warning')) {
      assert(p.d >= 14 && p.bag.length)
      assert(p.deliveries && p.steals)
      siren = t
    }
    if (t % 60 === 0)
      assert.doesNotThrow(() => JSON.stringify(s, (_, v) => (typeof v === 'bigint' ? String(v) : v)))
    s.notices.length = 0
  }
  assert(siren > 0)
  assert.equal(s.lesson, 0)
  assert.equal(p.result, 'safe')
  assert(p.saved)
})
test('Practice owners cannot remote lock, including bots', () => {
  const s = create(3, 1797672000000)
  for (const p of s.ps) {
    p.bank = wen(500)
    Object.assign(p, point(0, 25))
    assert(!lock(s, p))
    assert.equal(p.bank, wen(500))
    Object.assign(p, home(p.i))
    assert(atHome(p))
    assert(lock(s, p))
  }
})
test('waypoints lead through gates, out of the street, and around locked circles', () => {
  const s = create(2, 1797672000000)
  Object.assign(s.ps[0], point(-23, -16))
  assert.equal(waypoint(s, home(0)).d, home(2).d)
  Object.assign(s.ps[0], point(1, 46))
  assert.equal(waypoint(s, home(0)).x, -3)
  const gates = MAP.bases.map(() => 0)
  gates[0] = 10
  const to = [130, 640] as const
  assert.notEqual(aroundGates([-130, 640], to, gates, 5)[1], 640)
  assert.deepEqual(aroundGates([-130, 640], to, gates, 10), to)
})
test('spring arm stops short of a post and a built ceiling and releases smoothly', () => {
  const collide = springArm([[0, 0]])
  const eye = new Vector3(3.76, 1, 0),
    cam = new Vector3(3.76, 2, 7)
  collide(eye, cam, 0.016, () => 0)
  assert(cam.z < 3.6)
  const previous = cam.z
  eye.x = 0
  cam.set(0, 2, 7)
  collide(eye, cam, 0.016, () => 0)
  assert(cam.z > previous && cam.z < 7)
  cam.set(0, 7, 2)
  collide(eye, cam, 0.016, () => 1)
  assert(cam.y < 3.35)
})
