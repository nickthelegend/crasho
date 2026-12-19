import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landOnce, transientOpening } from '../server/src/reliability.ts';
import { crashStarted } from '../server/src/rooms.ts';

test('a Crash is read from the room counter: only a rise after the first reading counts', () => {
  assert.equal(crashStarted(-1, 3), false, 'the first reading of a room is not a new Crash');
  assert.equal(crashStarted(0, 0), false);
  assert.equal(crashStarted(0, 1), true);
  assert.equal(crashStarted(2, 2), false, 'the same siren seen twice (subscription and poll) counts once');
  assert.equal(crashStarted(3, 2), false, 'a stale read never counts');
});

test('the failure that lost rooms 79-81 is retried', () => {
  assert.ok(transientOpening(new Error('failed to get recent blockhash: TypeError: fetch failed')));
});

test('a step whose transaction landed but whose confirmation was lost is not sent again', async () => {
  let landed = false, sends = 0, reads = 0;
  await landOnce(1, 'base-open', async () => { reads++; return landed; }, async () => {
    sends++;
    landed = true; // the transaction lands...
    throw new Error('Solana rejected the transaction: fetch failed'); // ...but the confirmation is dropped
  });
  assert.equal(sends, 1);
  assert.equal(reads, 2);
});

test('a step that never got through is sent again after a dropped fetch', async () => {
  let sends = 0;
  const retries: string[] = [];
  await landOnce(2, 'base-join-0', async () => false, async () => {
    if (++sends === 1) throw new Error('failed to get recent blockhash: TypeError: fetch failed');
  }, (r) => retries.push(r.phase));
  assert.equal(sends, 2);
  assert.deepEqual(retries, ['base-join-0']);
});

test('a real program error is not retried', async () => {
  let sends = 0;
  await assert.rejects(landOnce(3, 'base-seat-0', async () => false, async () => {
    sends++;
    throw new Error('Solana rejected the transaction: custom program error: 0x1770');
  }), /base-seat-0 failed on attempt 1/);
  assert.equal(sends, 1);
});
