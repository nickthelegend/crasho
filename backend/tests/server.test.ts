import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diagnostic, transientOpening } from '../server/src/reliability.ts';
import { beforeBotBell, runawayPos } from '../server/src/bots.ts';

test('room 55 Airdrops must stop before the bell even when the subscription still says live', () => {
  const end = 1797627580;
  assert.ok(beforeBotBell(end, end * 1000 - 1001));
  assert.equal(beforeBotBell(end, end * 1000 - 1000), false);
  assert.equal(beforeBotBell(end, end * 1000), false);
});

test('opening retries include the full room 45 preflight and VRF, but exclude unrelated simulation failures', () => {
  const failure = 'rollup rejected the transaction: Simulation failed. \nMessage: transaction verification error: Error processing Instruction 0: Account is immutable.';
  assert.equal(diagnostic(new Error(failure)), failure);
  assert.equal(diagnostic('https://rpc/?token=private&ok=1\nDetails'), 'https://rpc/?token=[redacted]&ok=1\nDetails');
  for (const message of [failure, 'Blockhash not found', 'BlockhashNotFound', 'blockhash-not-found',
    'A VRF request is already in flight', 'VrfInflight', 'VRF pending', 'SecretNotReady', 'custom program error: 0x178a']) {
    assert.ok(transientOpening(new Error(message)), message);
  }
  for (const message of ['Simulation failed.', 'WrongStatus', 'InvalidQueue', 'NotHost', 'WrongHome', 'NoPrice', 'Computational budget exceeded']) {
    assert.equal(transientOpening(message), false, message);
  }
});

test('runaway gate leg uses Rust signed truncation and excludes the exact street mouth', () => {
  assert.deepEqual(runawayPos([168, 900], -1), { at: [168, 900], loose: false });
  assert.deepEqual(runawayPos([168, 900], 1.9), { at: [156, 874], loose: false });
  assert.deepEqual(runawayPos([-168, 900], 1), { at: [-156, 874], loose: false });
  assert.deepEqual(runawayPos([0, 598], 2), { at: [0, 540], loose: false });
  assert.deepEqual(runawayPos([0, 540], 0), { at: [0, 540], loose: false });
  assert.deepEqual(runawayPos([0, 598], 3), { at: [0, 511], loose: true });
});

test('runaway matches the room 49 grab window, room 53 catch and extended street', () => {
  assert.deepEqual(runawayPos([168, 900], 23), { at: [0, 270], loose: true });
  assert.deepEqual(runawayPos([168, 900], 24), { at: [0, 241], loose: true });
  assert.deepEqual(runawayPos([168, 900], 15), { at: [0, 502], loose: true });
  assert.deepEqual(runawayPos([0, 550], 47), { at: [0, -813], loose: true });
  assert.deepEqual(runawayPos([0, 550], 48), { at: [0, -842], loose: true });
  // Geometry only. A normal runaway expires at 60 seconds.
  assert.deepEqual(runawayPos([0, 550], 80), { at: [0, -1770], loose: true });
  assert.deepEqual(runawayPos([0, 550], 81), { at: [0, -1761], loose: true });
});
