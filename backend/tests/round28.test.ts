import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair, Transaction, SYSVAR_INSTRUCTIONS_PUBKEY } from '@solana/web3.js';
import { Budget, roomCost } from '../server/src/trust.ts';
import { CrashoClient, P } from '../sdk/src/index.ts';
import { Wen } from '../server/src/wen.ts';
import { results } from '../server/src/products.ts';
const key = () => Keypair.generate().publicKey;
test('atomic roster, exhausted later IP, restart, float, midnight and exactly one reconciliation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'room-holds-'));
  try {
    const load = () => new Budget(dir, 60e6, 100e6),
      a = { ip: 'a', wallet: key() },
      b = { ip: 'b', wallet: key() },
      now = 86400000 * 100 - 50;
    let budget = load();
    budget.reserve('b', 59e6, undefined, now);
    assert.throws(() => budget.reserveRoom(1, [a, b], 1e9, now), /limit/);
    assert.equal(load().quota('a', 1, now).ipRemaining, 60e6);
    assert.throws(() => budget.reserveRoom(1, [a], 60e6, now), /float/);
    budget.reserveRoom(1, [a], 1e9, now + 100);
    budget = load();
    assert.equal(budget.float(), roomCost(1).peak);
    assert.throws(() => budget.reserveRoom(2, [a], 1e9, now + 200));
    assert.throws(() => budget.reconcile(1, 0));
    budget.close(1);
    budget.reserve('b', 100, undefined, now + 86400100);
    budget.reconcile(1, 36_219_521);
    assert.equal(load().quota('b', 1, now + 86400100).dayRemaining, 100e6 - 100);
    assert.equal(load().float(), 0);
    assert.throws(() => load().reconcile(1, 0));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('eight humans and all per-owner weekly PDAs fit the manual settlement packet', async () => {
  const c = await CrashoClient.connect({
    wallet: Keypair.generate(),
    baseUrl: 'http://localhost:8899',
    erUrl: 'http://localhost:8899',
  });
  const host = c.wallet.publicKey,
    room = P.room(111),
    owners = Array.from({ length: 8 }, key);
  const keys = [...owners.map(P.profile), P.week(1), P.awards(room), ...owners.map((k) => P.total(k, 1))];
  const ix = await (c.program.methods as any)
    .settleRoom()
    .accountsPartial({ config: P.config, room, instructions: SYSVAR_INSTRUCTIONS_PUBKEY })
    .remainingAccounts([
      ...keys.map((pubkey) => ({ pubkey, isSigner: false, isWritable: true })),
      { pubkey: host, isSigner: true, isWritable: false },
    ])
    .instruction();
  const size = new Transaction({ feePayer: host, recentBlockhash: String(key()) })
    .add(ix)
    .serialize({ requireAllSignatures: false }).length;
  console.log('8-seat settlement bytes', size);
  assert(size <= 1232);
});
test('a pickup alone cannot win the human podium', () => {
  const r = {
    status: 'settled',
    id: 1,
    key: P.room(1),
    started: 1,
    endsAt: 301,
    humans: 3,
    players: [key(), key(), key()],
    points: [99, 5, 5],
    deliveries: [0, 0, 1],
    badges: [0, 8, 0],
    bots: 248,
  };
  assert.deepEqual(
    results(r as any).map((x) => [x.seat, x.prize, x.attended]),
    [
      [0, 0, false],
      [2, 5, true],
      [1, 3, false],
    ],
  );
});
import { legalStep } from '../server/src/bots.ts';
import { MAP } from '../sdk/src/index.ts';
test('movement checks own gate, level, vault, and exact stun boundary', () => {
  const a = { x: 0, z: 530, level: 0, seat: 0, sweptSlot: 100 } as any;
  const r = { gateUntil: [110], vaultOpenUntil: 99 } as any;
  const can = (z: number, level = 0, height = 220) => legalStep(a, r, [0, z], level, 100, height, 10);
  assert(!can(640));
  assert(!can(540, 1));
  assert(!can(MAP.vaultWallZ));
  assert(!can(540, 0, 219));
  assert(can(540));
  r.gateUntil[0] = 100;
  assert(can(640, 1));
  assert(!can(640, 2));
});

test('a failed preflight can unwind an unsent hold, an ambiguous send cannot', () => {
  const dir = mkdtempSync(join(tmpdir(), 'preflight-'));
  try {
    const budget = new Budget(dir),
      roster = [{ wallet: key(), ip: 'x' }];
    budget.reserveRoom(7, roster, 1e9);
    assert(budget.sent(7, 'test signature'));
    assert(!budget.sent(7, 'test signature'));
    budget.cancelUnsent(7);
    assert(budget.float() > 0);
    budget.rejected(7, 'test signature');
    budget.cancelUnsent(7);
    assert.equal(budget.float(), 0);
    budget.reserveRoom(7, roster, 1e9);
    assert.throws(() => budget.reserve('other', 10e6, roster[0].wallet), /limit/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

import { freshWindow } from '../server/src/bots.ts';
test('bot Send It requires both fresh endpoints and at most one interior gap', () => {
  const now = 1300;
  const m = {
    px: [4],
    ts: [now],
    bucket: [Array(13).fill(4)],
    bucketNo: [Array.from({ length: 13 }, (_, i) => (i ? 247 + i : 260))],
  };
  assert(freshWindow(m, 0, now));
  m.bucket[0][5] = 0;
  assert(freshWindow(m, 0, now));
  m.bucket[0][8] = 0;
  assert(!freshWindow(m, 0, now));
  m.bucket[0][8] = 4;
  m.ts[0] -= 5;
  assert(!freshWindow(m, 0, now));
  m.ts[0] = now;
  m.bucket[0][1] = 0;
  assert(!freshWindow(m, 0, now));
});

test('WEN checks the exact receipt before moving funds and skips redeemed seats', async () => {
  const owner = key(), room = P.room(7);
  const award = { owner, seat: 0, units: 5, consumed: 0 };
  const receipt = { room, policy: 1, awards: [award] };
  let found = false;
  const entitlements = { fetchNullable: async () => (found ? receipt : null) };
  const wen = new Wen({ program: { account: { entitlements } } } as any, Keypair.generate(), key());
  const links: string[] = [];
  const record = (label: string) => { links.push(label); };
  const denied = /settled WEN entitlement/;
  await assert.rejects(wen.pay(7, 0, owner, 5, record), denied);
  found = true;
  await assert.rejects(wen.pay(8, 0, owner, 5, record), denied);
  await assert.rejects(wen.pay(7, 0, key(), 5, record), denied);
  await assert.rejects(wen.pay(7, 1, owner, 5, record), denied);
  await assert.rejects(wen.pay(7, 0, owner, 3, record), denied);
  assert.equal(links.length, 0);
  award.consumed = 2;
  await wen.pay(7, 0, owner, 5, record);
  assert.match(links[0], /redeemed/);
});
