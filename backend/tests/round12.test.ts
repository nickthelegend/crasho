import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transientOpening } from '../server/src/reliability.ts';
import { runawayPos, interceptionPoint } from '../server/src/bots.ts';

test('room 68 dispatches during approach and meets the first legal street position', () => {
  assert.equal(runawayPos([119, 781], 9).loose, false);
  assert.deepEqual(interceptionPoint([119, 781]), [0, 518]);
  assert.deepEqual(runawayPos([119, 781], 10), { at: [0, 518], loose: true });
  // Exactly at the mouth is still the approach, even for a multiple of 29 dm.
  assert.deepEqual(interceptionPoint([0, 598]), [0, 511]);
});

test('temporary RPC outages permit another state read, permanent program errors do not', () => {
  for (const s of ['fetch failed: connect ECONNREFUSED 127.0.0.1:4198', 'ECONNRESET', 'ETIMEDOUT']) {
    assert.equal(transientOpening(new Error(s)), true);
  }
  assert.equal(transientOpening(new Error('WrongHome')), false);
});
