import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { lessonProgress, grabPrompt } from '../src/game/guide'
import { keepRunnerInFrame } from '../src/render/boom'
import { SponsorLimit, sponsorCopy } from '../src/online/sponsor'
import { transient } from '../src/online/retry'

test('a nested sponsorship error beats transient RPC wording and never auto-retries', () => {
  const failure = Error(
    'Room failed: room 89 base-homes failed on attempt 1: Devnet sponsorship limit reached. Retry after midnight UTC.',
  )
  const limit = SponsorLimit.from(failure)
  assert.ok(limit instanceof SponsorLimit)
  assert.equal(limit.detail, failure.message)
  assert.doesNotMatch(limit.message, /attempt|base-homes/)
  assert.equal(transient(limit), false)
  assert.equal(transient('Network timeout: Devnet rooms rest until 00:00 UTC'), false)
  assert.equal(transient('Network timeout'), true)
  const q = { ipRemaining: 0, dayRemaining: 20, roomLamports: 10, resetSeconds: 32100, available: false }
  assert.match(sponsorCopy(q).card, /on this network.*00:00 UTC, in 8 h 55 m/)
  assert.match(sponsorCopy({ ...q, dayRemaining: 0 }).card, /for everyone/)
  assert.doesNotMatch(sponsorCopy().card, /on this network|for everyone/)
})
test('guide assist only resets after a full metre, then allows 30 seconds on the pad', () => {
  const step = lessonProgress()
  assert.equal(step('raid', 8, 0, false), false)
  assert.equal(step('raid', 7.3, 11999, false), false)
  assert.equal(step('raid', 7.2, 12000, false), true)
  assert.equal(step('raid', 7, 12100, false), false)
  assert.equal(step('raid', 7, 24099, false), false)
  assert.equal(step('raid', 7, 24100, false), true)
  assert.equal(step('raid', 1, 25000, true), false)
  assert.equal(step('raid', 0.6, 54999, true), false)
  assert.equal(step('raid', 0.2, 55000, true), true)
  assert.equal(step('home', 16, 55100, false), false)
  assert.equal(step('', 16, 105100, false), false)
})
test('grab prompt uses 30 cm of hysteresis inside actual grab range', () => {
  let show = false
  assert.deepEqual(
    [2.09, 1.9, 1.78, 1.9, 2.08, 2.09, 2].map((d) => (show = grabPrompt(d, show))),
    [false, false, true, true, true, false, false],
  )
})
test('a short camera boom keeps the runner inside a tall phone frustum', () => {
  const cam = new PerspectiveCamera(65, 390 / 844, 0.1, 200)
  cam.position.set(1.75, 2.4, 2)
  cam.lookAt(1.75, 1, 0)
  cam.updateMatrixWorld()
  const runner = new Vector3(0, 1.1, 0)
  assert.ok(Math.abs(runner.clone().project(cam).x) > 1)
  keepRunnerInFrame(cam, runner.x, runner.y, runner.z)
  const { x, y, z } = runner.project(cam)
  assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1)
})
