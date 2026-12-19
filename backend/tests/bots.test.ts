import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PublicKey } from '@solana/web3.js';
import { MAP, type HomeState, type RoomState, type AvatarState } from '../sdk/src/index.ts';
import { BotSquad, reactionMs, shielded, patrolPoint, lessonPad, raidWindow, riskRun } from '../server/src/bots.ts';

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

test('Solo sends one five-second warning, keeps its loaded runner and resolves on tag', () => {
  const key = PublicKey.default;
  // Scheduling only. No wallet, client, timer or transaction is used.
  const squad = new BotSquad(null!, null!, key, MAP.bases.map(() => key), [1, 2]);
  const room = { started: 1000, mode: 'bots', gateUntil: Array(8).fill(0) } as RoomState;
  squad.homes[0] = { shieldMs: 0, lockUntil: 0, robbedAt: 0, upgrades: [0,0,0],
    pads: [{ creature: 9, owned: true }, { creature: 5, placedAt: 1000 }] } as unknown as HomeState;
  for (const seat of [1,2]) {
    squad.avatars[seat] = { carrying: 1, carryFrom: [0], yoinkSeat: 0, tagSlots: [0] } as AvatarState;
    squad.homes[seat] = { bench: [0] } as HomeState;
  }
  squad.bots[0].pos = [0, MAP.streetEnd];
  squad.bots[1].pos = [0, MAP.streetTop - 100];
  const calls: number[][] = [];
  squad.onRaid = (...args) => calls.push(args);
  const target = (n: number, wave = false) => squad['challengeTarget'](room, n, wave);
  assert.equal(target(1112, true), undefined);
  const start = Date.now(), raid = target(1113)!;
  assert.equal(raid.seat, 2);
  assert.equal(raid.pad, 1);
  assert.ok(raid.start >= start + 5000 && raid.start <= Date.now() + 5000);
  assert.equal(target(1145), raid);
  squad.avatars[2]!.carryFrom[0] = 1;
  squad.homes[0]!.pads[1].lifted = 3;
  assert.equal(target(1146), raid);
  squad.avatars[2]!.tagSlots![0] = 45;
  assert.equal(target(1147), undefined);
  assert.deepEqual(calls, [[2,1,raid.start],[-1,-1,0]]);
  squad.avatars[2]!.carryFrom[0] = 0;
  squad.homes[0]!.pads[1].lifted = 0;
  assert.equal(target(1232), undefined);
  assert.equal(target(1233)?.seat, 2);
});

test('Solo targets the most valuable pad the raider can actually lift', () => {
  const h = {lockUntil: 0, robbedAt: 0, upgrades: [0,0,0], pads:
    [1,48,25,62].map(creature => ({creature, placedAt: 0}))} as HomeState;
  const thief = {cycle: 0, upgrades: [0,0]} as HomeState;
  assert.equal(lessonPad(h, 100, thief), 2);
  thief.upgrades[0] = 3;
  assert.equal(lessonPad(h, 100, thief), 1);
  h.pads[1].owned = true;
  assert.equal(lessonPad(h, 100, thief), 2);
});
