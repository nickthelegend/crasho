import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP, type HomeState } from '../sdk/src/index.ts';
import { reactionMs, shielded, patrolPoint, lessonPad, raidWindow, riskRun } from '../server/src/bots.ts';

test('the chase starts late, in decimetres, and patrols leave the pad open', () => {
  assert.deepEqual([0, 80, 150, 280].map(reactionMs), [600, 600, 1160, 2200]);
  MAP.bases.forEach(([x, z], i) => {
    for (let n = 0; n < 8; ++n) {
      const [px, pz] = patrolPoint(i, n * 6);
      assert.ok(Math.hypot(px - x, pz - z) > 150);
    }
  });
});

test('only Solo shortens protection, with time to prepare before the first attack', () => {
  const solo = { mode: 'bots', started: 1000 } as const;
  const pvp = { ...solo, mode: 'pvp' } as const;
  const h = { shieldMs: 500000 };
  assert.ok(shielded(solo, h, 1089));
  assert.ok(!shielded(solo, h, 1090));
  assert.ok(shielded(pvp, h, 1190));
  assert.ok(!shielded(solo, { shieldMs: 0 }, 1001));
  assert.ok(!raidWindow(solo, 1111));
  assert.ok(raidWindow(solo, 1112));
  assert.ok(!raidWindow(pvp, 1200));
});

test('training raid waits for a legal pad, a downed lock and the robbed cooldown', () => {
  const p = { creature: 1, placedAt: 1000 };
  const h = { lockUntil: 0, robbedAt: 0, upgrades: [0,0,0,0],
    pads: [{...p, owned: true}, {...p, claim: 4}, {...p, lifted: 2}, p] } as unknown as HomeState;
  assert.equal(lessonPad(h, 1029), -1);
  assert.equal(lessonPad(h, 1030), 3);
  h.lockUntil = 1040;
  assert.equal(lessonPad(h, 1039), -1);
  h.robbedAt = 1035;
  assert.equal(lessonPad(h, 1054), -1);
  assert.equal(lessonPad(h, 1055), 3);
});

test('only loaded risk-takers gamble on the street', () => {
  assert.ok(riskRun('larry', 1, 0, 1));
  assert.ok(riskRun('carl', 2, 0, 0));
  assert.ok(!riskRun('sid', 1, 0, 1));
  assert.ok(!riskRun('larry', 0, 0, 1));
  assert.ok(!riskRun('larry', 1, MAP.streetTop + 10, 1));
});
