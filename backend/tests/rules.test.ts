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
