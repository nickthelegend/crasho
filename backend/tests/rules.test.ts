/**
 * The SDK's rule mirrors must predict exactly what the program accepts. The program's own numbers come from
 * `cargo test --lib rules_fixture_for_the_sdk` (target/rules-fixture.json); run `npm run test:unit` first.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { MAP, rules } from '../sdk/src/index.ts';

const file = new URL('../target/rules-fixture.json', import.meta.url);
if (!existsSync(file)) throw new Error('Setup required: run `npm run test:unit` (it writes target/rules-fixture.json)');
const fx = JSON.parse(readFileSync(file, 'utf8'));

test('street sockets match the program', () => {
  assert.equal(fx.sockets.length, 94);
  assert.equal(MAP.sockets, 94);
  for (let i = 0; i < MAP.sockets; i++) {
    const [x, z] = rules.socketPos(i);
    for (let j = 0; j < i; j++) {
      const [u, v] = rules.socketPos(j);
      assert.ok(Math.hypot(x - u, z - v) >= 80, `sockets ${i}/${j} closer than 8 m`);
    }
  }
  fx.sockets.forEach((p: number[], s: number) => assert.deepEqual(rules.socketPos(s), p, `socket ${s}`));
});

test('all 94 socket positions match the fixed Rust street layout', () => {
  // Copied from rules_fixture_for_the_sdk, in socket order (x, z in dm).
  const expected = [
    [-70, 528], [70, 528], [-200, 528], [200, 528],
    [-70, 400], [70, 400], [-200, 400], [200, 400],
    [-70, 320], [70, 320], [-200, 320], [200, 320],
    [-70, 240], [70, 240], [-200, 240], [200, 240],
    [-70, 160], [70, 160], [-200, 160], [200, 160],
    [-70, 72], [70, 72], [-200, 72], [200, 72],
    [-70, -72], [70, -72], [-200, -72], [200, -72],
    [-70, -200], [70, -200], [-200, -200], [200, -200],
    [-70, -280], [70, -280], [-200, -280], [200, -280],
    [-70, -360], [70, -360], [-200, -360], [200, -360],
    [-70, -440], [70, -440], [-200, -440], [200, -440],
    [-70, -528], [70, -528], [-200, -528], [200, -528],
    [-70, -672], [70, -672], [-200, -672], [200, -672],
    [-70, -800], [70, -800], [-200, -800], [200, -800],
    [-70, -880], [70, -880], [-200, -880], [200, -880],
    [-70, -960], [70, -960], [-200, -960], [200, -960],
    [-70, -1040], [70, -1040], [-200, -1040], [200, -1040],
    [-70, -1128], [70, -1128], [-200, -1128], [200, -1128],
    [-70, -1272], [70, -1272], [-200, -1272], [200, -1272],
    [-70, -1400], [70, -1400], [-200, -1400], [200, -1400],
    [-70, -1480], [70, -1480], [-200, -1480], [200, -1480],
    [-70, -1600], [70, -1600], [-200, -1600], [200, -1600],
    [-70, -1728], [70, -1728], [-200, -1728], [200, -1728],
    [-70, -2040], [70, -2040],
  ];
  assert.deepEqual(Array.from({ length: MAP.sockets }, (_, s) => rules.socketPos(s)), expected);
});

test('green candle decks match the program', () => {
  fx.refuges.forEach((p: number[], i: number) => {
    assert.deepEqual(rules.refugePoint(i, 1), p, `refuge ${i}`);
    assert.ok(rules.onHighGround(p as [number, number]), `refuge ${i} is high ground`);
  });
});

test('GD upgrade curves match the program', () => {
  fx.costs.forEach((levels: number[], kind: number) => {
    assert.equal(levels.length, rules.upgradeMax[kind]);
    levels.forEach((cost, l) => assert.equal(rules.upgradeCost(kind, l), cost, `kind ${kind} level ${l}`));
  });
});

test('the wave reaches the street when the program says', () => {
  for (const [z, k, ms] of fx.arrivals) assert.equal(rules.arrivalMs(z, k), ms, `z ${z} kind ${k}`);
  assert.equal(rules.arrivalMs(MAP.streetTop + 1, 0), null, 'homes and the plaza stay dry');
});

test('radii, the vault plate, insurance and the Moonswap fee match', () => {
  assert.deepEqual([...MAP.vaultPlate], fx.vault_plate);
  assert.equal(MAP.grabRadius, fx.grab);
  assert.equal(MAP.tagRadius, fx.tag);
  assert.equal(rules.premium(15), fx.premium15);
  assert.equal(rules.moonswapFee([1, 2, 3]), fx.fee_123);
  assert.deepEqual([0, 1, 2].flatMap((f) => [0, 1, 2, 3, 4].map((l) => rules.lockSecs(f, l))), fx.lock);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].flatMap((l) => [rules.runSpeed(l, false), rules.runSpeed(l, true)]), fx.speed);
});
