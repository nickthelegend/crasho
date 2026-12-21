import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Connection, Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { Program, type Idl } from '@coral-xyz/anchor';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { Bookings, DEVNET, payment, validatePayment } from '../server/src/booking.ts';
import { recapPage, orderPage, artOf } from '../server/src/pages.ts';
import { CATALOG } from '../sdk/src/catalog.ts';
import { Budget } from '../server/src/trust.ts';
import { tieRanks } from '../sdk/src/roster.ts';
import { deliverNight, refundNight, nightKey, placed } from '../sdk/src/night.ts';
import { thresholds } from '../scripts/room-audit.ts';
import { reserveQuote } from '../sdk/src/claim.ts';
import { P, PROGRAM_ID } from '../sdk/src/index.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };
const wallet = (n: number) => Keypair.fromSeed(Buffer.alloc(32, n));
const sign = (i: number, s: string | Buffer) =>
  bs58.encode(nacl.sign.detached(Buffer.from(s), wallet(i).secretKey));
const key = (i: number) => String(wallet(i).publicKey);
function setup(t: any) {
  const dir = mkdtempSync(join(tmpdir(), 'r32-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const rpc = new Connection('http://localhost:8899'),
    treasury = wallet(2);
  const nights = new Bookings(dir, rpc, treasury);
  const now = Math.floor(Date.now() / 1000),
    q = nights.quote(key(1), 1, now + 600, now, { pair: true, crew: 'Hat Crew', rehearsal: true });
  return { nights, q, dir, rpc, treasury, now };
}
test('fixed VRF vector and stable raw and adjusted denominators', () => {
  assert.deepEqual(tieRanks(PublicKey.default, Buffer.alloc(32)), [2, 6, 7, 1, 3, 0, 5, 4]);
  assert.deepEqual(thresholds(706, 5, 5).adjustedFraction, [0, 701]);
  assert.deepEqual(thresholds(706, 5, 5).rawFraction, [5, 706]);
  assert(!thresholds(200, 1, 0).rawPass && thresholds(201, 1, 0).rawPass);
  assert(!thresholds(1, 1, 1).adjustedPass);
});
test('two escrow PDAs in one signed order survive journal loss with zero treasury movement', async (t) => {
  const { nights, q, dir, rpc, treasury } = setup(t),
    mate = nights.get(q.pair!);
  assert.equal(mate.start - q.start, 604800);
  assert.equal(mate.pair, q.id);
  assert.notEqual(q.escrow, mate.escrow);
  assert.equal(nights.reserved().length, 2);
  assert.throws(() => nights.quote(key(3), 0, q.start + 1));
  const tx = payment(q);
  tx.feePayer = wallet(1).publicKey;
  tx.recentBlockhash = key(7);
  tx.sign(wallet(1));
  assert(tx.serialize().length <= 1232);
  assert.equal(tx.instructions.length, 3);
  const signature = bs58.encode(tx.signature!),
    m = tx.compileMessage();
  const receipt = {
    slot: 123,
    blockTime: q.issued,
    transaction: { message: m, signatures: [signature] },
    meta: { err: null, preBalances: m.accountKeys.map(() => 0), postBalances: m.accountKeys.map(() => 0) },
  };
  validatePayment(mate, signature, receipt);
  assert.throws(() => validatePayment({ ...q, pair: undefined }, signature, receipt));
  rpc.getGenesisHash = async () => DEVNET;
  rpc.getTransaction = async () => receipt as any;
  rpc.getSignaturesForAddress = async () => [
    { signature, memo: '[' + q.memo.length + '] ' + q.memo, err: null, slot: 123 },
  ];
  const restored = new Bookings(join(dir, 'restore'), rpc, treasury);
  await restored.scan();
  for (const date of [q, mate]) {
    assert.equal(restored.get(date.id).payment, signature);
    assert.equal(restored.get(date.id).status, 'paid');
    const ix = refundNight(date).instructions[0];
    assert.equal(String(ix.keys[0].pubkey), date.escrow);
    assert.equal(String(ix.keys[1].pubkey), key(1));
    assert(ix.keys.every((k) => !k.isSigner));
  }
  assert.equal(restored.liability(), 0);
});
test('free RSVP, ordered replacements, disconnect, capacity filtering, signed browser proof and independent cancellation', (t) => {
  const { q, nights, now } = setup(t);
  q.payment = 'test';
  q.status = 'paid';
  const seats = Array.from({ length: 11 }, (_, i) => key(10 + i));
  seats.forEach((o, i) => {
    assert.equal(nights.rsvp(q.id, o, sign(10 + i, 'CRASHO RSVP ' + q.id + ' ' + o)), i < 10);
    if (i >= 9) return;
    nights.register(q.id, o, key(i + 30), sign(i + 30, 'CRASHO night ' + q.id + ' ' + o));
    nights.checkIn(q.id, o, true);
  });
  const priorities = [seats[8], seats[7]];
  nights.prioritize(q.id, priorities, now, sign(1, ['CRASHO priority', q.id, now, ...priorities].join(' ')));
  assert.deepEqual(nights.recap(q.id).selected.slice(0, 2), priorities);
  nights.checkIn(q.id, seats[8], false);
  assert.equal(nights.recap(q.id).selected[0], seats[7]);
  nights.checkIn(q.id, seats[8], true);
  nights.blocked = (_, o) => o === seats[2];
  const { selected, blocked } = nights.recap(q.id);
  assert.deepEqual(blocked, [seats[2]]);
  nights.schedule(q.id, selected, q.start);
  nights.bind(q.id, 31, selected);
  const reports = priorities.map((o) => {
    const i = seats.indexOf(o),
      signature = sign(i + 30, placed(q, o));
    nights.placement(q.id, o, 'browser', signature);
    nights.placement(q.id, o, 'browser', signature);
    return { owner: o, signer: key(i + 30), signature };
  });
  assert.equal(nights.recap(q.id).evidence.length, 2);
  const tx = deliverNight(q, reports);
  assert.equal(tx.instructions.length, 3);
  assert.deepEqual(
    [...tx.instructions[0].data.subarray(0, 16)],
    [1, 0, 48, 0, 255, 255, 16, 0, 255, 255, 112, 0, 32, 0, 255, 255],
  );
  assert.equal(tx.instructions[0].data.length, 144);
  assert.equal(String(tx.instructions[2].keys[0].pubkey), String(nightKey(q)));
  assert.notDeepEqual(placed(q, priorities[0]), placed({ ...q, room: 32 }, priorities[0]));
  const mate = nights.get(q.pair!);
  mate.status = 'paid';
  nights.schedule(mate.id, [], mate.start);
  assert.equal(mate.status, 'refund pending');
  assert.equal(q.status, 'bound');
});
test('same-order cohort, voluntary renewal, attendance pennant and safe contact rendering', (t) => {
  const { q, nights } = setup(t),
    mate = nights.get(q.pair!);
  q.status = mate.status = 'delivered';
  q.payment = 'test';
  q.qualified = [key(1), key(4)];
  mate.qualified = [key(4), key(5)];
  q.roster = q.qualified;
  const at = Date.now(),
    message = 'CRASHO equip ' + q.id + ' 0 ' + at;
  nights.attest(q.id, key(1), 'equip', 0, at, sign(1, message));
  assert.throws(() => nights.attest(q.id, key(9), 'equip', 0, at, sign(9, message)));
  assert.equal(nights.pennant(key(1))?.equippedAt, at);
  const recap = nights.recap(q.id);
  assert.equal(recap.cohort.rate, 0.5);
  assert.equal(recap.cohort.packagePerReturn, 20000000);
  assert.equal(recap.cohort.commercial, false);
  assert.equal(nights.interest(q.id).ref, nights.interest(q.id).ref);
  assert.match(recapPage(recap), /Request another two dates/);
  assert.match(orderPage(), /replay\/117/);
});
test('the recap card tells the podium, the revenge and the paid prizes, and escapes the crew', (t) => {
  const { q, nights } = setup(t);
  for (const c of CATALOG.creatures)
    assert.ok(existsSync(new URL('../../game/public' + artOf(c.id), import.meta.url)), artOf(c.id));
  Object.assign(q, { status: 'delivered', room: 7, settlement: 'settled', release: 'released' });
  const html = recapPage(
    { ...nights.recap(q.id), settled: true, started: true, sponsoredBy: '<b>Crew</b>' },
    [
      { seat: 2, points: 900, prize: 5, paid: true },
      { seat: 0, points: 400, prize: 3, paid: false },
    ],
    [
      { slot: 2, thief: 0, victim: 6, creature: 12, sig: 'later' },
      { slot: 1, thief: 6, victim: 0, creature: 25, sig: 'first' },
    ],
  );
  assert.match(html, /Room 7 · Final/);
  assert.match(html, /class="first">.*?Seat 2<.*?900 pts.*?5 WEN<i>paid/s);
  assert.match(html, /3 WEN<i>pending/);
  assert.match(html, /1 of 2<\/b><span>Prizes paid/);
  assert.match(html, /Seat 6 \(bot\) stole.*?TAOtally Sure Parrot.*?Seat 0 stole.*?Ethena Depegasus.*?Revenge!/s);
  for (const sig of ['first', 'later', 'settled', 'released']) assert.match(html, new RegExp('/tx/' + sig));
  assert.match(html, /cannot prove a human viewed the banner/);
  assert.doesNotMatch(html, /<b>Crew|undefined|NaN|—/);
});
test('quotes do not mutate shared-network or daily budgets', (t) => {
  const { dir } = setup(t),
    b = new Budget(dir, 180000000, 180000000);
  const players = Array.from({ length: 8 }, (_, i) => ({ ip: 'a', wallet: wallet(10 + i).publicKey }));
  const q = () => b.quoteRoom(5, players, 1e9, Date.now(), 8 * 4176200);
  assert.deepEqual(q(), q());
  assert(q().available);
  b.reserve('a', 10_000_000, wallet(25).publicKey);
  assert(!q().available);
  assert(b.quoteRoom(6, players.slice(0, 1), 1e9).available);
});
test('unsigned reserve builder honors exact unlock, destination, and competing consumption', async () => {
  const base = new Connection('http://localhost:8899'),
    program = new Program(idl as Idl, { connection: base });
  const mock = { base, program } as any;
  const data = Buffer.alloc(545),
    policy = Buffer.alloc(88),
    clock = Buffer.alloc(40),
    room = P.room(120);
  createHash('sha256').update('account:Entitlements').digest().copy(data, 0, 0, 8);
  createHash('sha256').update('account:Policy').digest().copy(policy, 0, 0, 8);
  room.toBuffer().copy(data, 8);
  data[48] = 3;
  wallet(1).publicKey.toBuffer().copy(data, 49);
  data[99] = 5;
  data.writeBigInt64LE(100n, 481);
  wallet(3).publicKey.toBuffer().copy(policy, 40);
  base.getMultipleAccountsInfo = async () =>
    [data, policy, clock].map((data) => ({ data, owner: PROGRAM_ID })) as any;
  base.getLatestBlockhash = async () => ({ blockhash: key(8), lastValidBlockHeight: 123 });
  clock.writeBigInt64LE(99n, 32);
  assert.equal((await reserveQuote(mock, 120, 0)).tx, null);
  clock.writeBigInt64LE(100n, 32);
  const summary = await reserveQuote(mock, 120, 0, undefined, false);
  assert.equal(summary.pending, 5);
  assert.equal(summary.tx, null);
  const quote = await reserveQuote(mock, 120, 0, wallet(4).publicKey);
  const tx = Transaction.from(Buffer.from(quote.tx!, 'base64'));
  assert.equal(String(tx.feePayer), key(4));
  assert(!tx.signature);
  assert.equal(quote.pending, 5);
  assert.equal(quote.owner, key(1));
  assert.notEqual(quote.destination, quote.vault);
  assert.equal(String(tx.instructions[0].keys[2].pubkey), key(1));
  data[102] = 2;
  assert.equal((await reserveQuote(mock, 120, 0)).tx, null);
});

import { execution } from '../sdk/src/hydra.ts';
import evidence from './archives/hydra117.json' with { type: 'json' };
import { checkApproval, releaseDigest } from '../sdk/src/manifest.ts';
import { createHash } from 'node:crypto';

test('room 117 checks keeper, executor and task on each sample and separates host ArmBell', () => {
  for (const t of evidence) {
    const m = t.transaction.message;
    const i = m.instructions.findIndex((ix) => m.accountKeys[ix.programIdIndex] === String(PROGRAM_ID));
    const room = P.room(117);
    assert.equal(execution(t, room, i, t.name), t.name === 'arm_bell' ? 'host' : 'eHydra');
    assert.equal(execution(t, P.room(118), i, t.name), undefined);
    if (t.name === 'arm_bell') continue;
    for (const keyIndex of [
      m.instructions[i - 1].accounts[0],
      m.instructions[i - 1].accounts[1],
      m.instructions[i].accounts[0],
    ]) {
      const wrong = structuredClone(t);
      wrong.transaction.message.accountKeys[keyIndex] = String(P.config);
      assert.equal(execution(wrong, room, i, t.name), undefined);
    }
  }
});
test('governance PDA approval survives rotation only for intervals wholly covered by this release', async () => {
  const id = 120,
    digestHeader = (s: string) =>
      createHash('sha256')
        .update('account:' + s)
        .digest()
        .subarray(0, 8);
  const m = {
    program: String(PROGRAM_ID),
    slot: 100,
    programHash: '1'.repeat(64),
    idlHash: '2'.repeat(64),
    commit: '3'.repeat(40),
    flags: 'test',
    signature: 'PDA',
  };
  const digest = releaseDigest(m),
    b = Buffer.alloc(168),
    a = Buffer.alloc(545);
  digestHeader('Release').copy(b);
  digest.copy(b, 8);
  b.writeBigUInt64LE(100n, 40);
  b.writeBigUInt64LE(200n, 56);
  P.council.toBuffer().copy(b, 136);
  digestHeader('Entitlements').copy(a);
  P.room(id).toBuffer().copy(a, 8);
  a[48] = 3;
  digest.copy(a, 497);
  a.writeBigUInt64LE(201n, 529);
  a.writeBigUInt64LE(270n, 537);
  const rpc = {
    getMultipleAccountsInfo: async () => [b, a].map((data) => ({ data, owner: PROGRAM_ID })),
  } as any;
  const interval = { id, open: 201, settle: 270, release: String(P.release(digest)) };
  await checkApproval(rpc, m, P.council.toBytes());
  await assert.rejects(checkApproval(rpc, m, P.keeper.toBytes()));
  b.writeBigUInt64LE(271n, 64);
  await assert.rejects(checkApproval(rpc, m));
  await checkApproval(rpc, m, undefined, interval);
  b.writeBigUInt64LE(270n, 64);
  await assert.rejects(checkApproval(rpc, m, undefined, interval));
  await assert.rejects(checkApproval(rpc, { ...m, slot: 101 }, undefined, interval));
});

import { catalogDigest, parseTrace, prefix, rulesFor } from '../../game/src/replay/draw.ts';
test('v5 commits drop identity and listing while forbidding a trace-selected seat', () => {
  function trace(suffix: number[], drop = [5, 90, 0, 0, 0, 1, 1, 2, 6, 19, 1, 4]) {
    const bytes = Buffer.concat([
      Buffer.alloc(prefix + 2),
      Buffer.from([255, 5]),
      catalogDigest,
      Buffer.from([...drop, ...suffix]),
    ]);
    bytes.writeUInt16LE(bytes.length - prefix - 2, prefix);
    return bytes;
  }
  assert.equal(rulesFor(trace([])), 5);
  assert.deepEqual(parseTrace(trace([]))[0], {
    kind: 'drop',
    time: 90,
    weakest: 1,
    cycle: 1,
    tier: 2,
    socket: 6,
    creature: 19,
    dropId: 1,
    listing: 4,
  });
  assert.throws(() => parseTrace(trace([6, 2])), /Unbound/);
  // Tag 16 is the later rule: the drop is always The Tolyscar, and the claim still comes from action receipts.
  const award = parseTrace(trace([], [16, 90, 0, 0, 0, 1, 1, 7, 6, 64, 1, 4]))[0];
  assert.ok(award.kind === 'drop' && award.award === true && award.creature === 64 && award.tier === 7);
  assert.throws(() => parseTrace(trace([6, 2], [16, 90, 0, 0, 0, 1, 1, 7, 6, 64, 1, 4])), /Unbound/);
});
test('renewal binds the old series without carrying its qualifiers into the new order', (t) => {
  const { q, nights, now } = setup(t);
  const mate = nights.get(q.pair!);
  q.status = mate.status = 'delivered';
  q.payment = mate.payment = 'test';
  q.qualified = mate.qualified = [key(1)];
  const options = { pair: true, renews: q.id };
  assert.throws(() => nights.quote(key(4), 1, now + 3600, now, options));
  const repeat = nights.quote(key(1), 1, now + 3600, now, options);
  assert.notEqual(repeat.series, q.series);
  assert(repeat.memo.includes('1200s ' + q.id + ' '));
  assert.equal(nights.recap(repeat.id).kpis.returns, 0);
});
