import { hasLiveEntry } from '../server/src/rooms.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import {
  Challenge,
  verifySession,
  Offers,
  Budget,
  Journal,
  signedJoin,
  rescueReady,
  recoveryPhase,
  releasePlan,
} from '../server/src/trust.ts';
import {
  CrashoClient, decodeRoom,
  P,
  createSessionIx,
  queueMessage,
  PROGRAM_ID,
  DELEGATION_PROGRAM,
  weekOf,
} from '../sdk/src/index.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };
const evidence = (name: string) =>
  JSON.parse(readFileSync(new URL('../../qa/round13/chain/' + name + '.json', import.meta.url), 'utf8'));
const key = () => Keypair.generate();
const host = key(),
  owner = key(),
  signer = key();
const sign = (msg: Uint8Array) => bs58.encode(nacl.sign.detached(msg, signer.secretKey));
test('queue proof binds owner, key, mode, nonce and expires after one use', () => {
  const make = () => new Challenge(owner.publicKey, signer.publicKey, 'pvp', 1000);
  const d = make(),
    sig = sign(queueMessage(d.owner, d.signer, d.mode, d.nonce));
  d.check(sig, 2200);
  assert.throws(() => d.check(sig, 2200));
  assert.throws(() => make().check(sig, 2200));
  const e = make();
  assert.throws(() => e.check(sign(queueMessage(e.owner, e.signer, 'bots', e.nonce)), 1150));
  const expired = make();
  assert.throws(() =>
    expired.check(sign(queueMessage(expired.owner, expired.signer, expired.mode, expired.nonce)), 22000),
  );
});
test('real SessionTokenV2 account pairs its public owner and signer with the game and expiry', () => {
  const row = evidence('session'),
    o = new PublicKey(row.owner),
    s = new PublicKey(row.signer);
  const info = { owner: new PublicKey(row.program), data: Buffer.from(row.bytes, 'base64') };
  assert.equal(String(P.sessionToken(s, o)), row.token);
  verifySession(o, s, info, row.issued);
  assert.throws(() => verifySession(s, o, info, row.issued));
  assert.throws(() => verifySession(o, s, info, row.issued + 3600));
  assert.throws(() => verifySession(o, s, { ...info, owner: PROGRAM_ID }, row.issued));
});
test('session signer approves one canonical join only, with no third signer or wallet prompt', async () => {
  const c = await CrashoClient.connect({
    wallet: signer,
    baseUrl: 'https://rpc.magicblock.app/devnet',
    erUrl: 'https://devnet.magicblock.app',
  });
  const request = { id: 35, seat: 0, blockhash: String(key().publicKey) };
  const tx = await c.joinTransaction(
    request.id,
    request.seat,
    owner.publicKey,
    signer.publicKey,
    host.publicKey,
    request.blockhash,
  );
  const grant = {
    signer: signer.publicKey,
    sign: async () => sign(tx.serializeMessage()),
    charge: () => assert.fail(),
  };
  const signed = await signedJoin(c, host, owner.publicKey, request, grant);
  assert.equal(signed.instructions.length, 1);
  assert.equal(signed.signatures.length, 2);
  assert(signed.verifySignatures());
  assert(signed.serialize().length <= 1232);
  for (const change of [{ id: 36 }, { seat: 1 }, { blockhash: String(key().publicKey) }])
    await assert.rejects(signedJoin(c, host, owner.publicKey, { ...request, ...change }, grant));
  await assert.rejects(signedJoin(c, host, key().publicKey, request, grant));
});
test('only an issued session message signed by BOTH keys gets the host signature, exact retry is free', () => {
  const book = new Offers(),
    o = owner.publicKey,
    s = signer.publicKey;
  const tx = new Transaction({ feePayer: host.publicKey, recentBlockhash: String(key().publicKey) }).add(
    createSessionIx(P.sessionToken(s, o), s, host.publicKey, o, 3600),
  );
  const raw = book.offer(tx, o, s, 100);
  let charges = 0;
  const approve = (input: string) =>
    book.approve(
      input,
      host,
      () => {
        charges++;
      },
      101,
    );
  assert.throws(() => approve(raw));
  tx.partialSign(signer);
  const bytes = () => tx.serialize({ requireAllSignatures: false }).toString('base64');
  assert.throws(() => approve(bytes()));
  assert.equal(charges, 0);
  tx.partialSign(owner);
  const first = approve(bytes());
  assert(Transaction.from(Buffer.from(first, 'base64')).verifySignatures());
  assert.equal(approve(bytes()), first);
  assert.equal(charges, 1);
  tx.recentBlockhash = String(key().publicKey);
  tx.partialSign(signer, owner);
  assert.throws(() => approve(bytes()));
});
test('per-IP and aggregate lamport limits survive restart, owner cooldown crosses midnight', () => {
  const dir = mkdtempSync('../qa/round13/chain/budget-');
  try {
    const ledger = () => new Budget(dir, 20, 30);
    const midnight = 86400000 * 100;
    ledger().reserve('ip1', 18, owner.publicKey, midnight - 5000);
    assert.throws(() => ledger().reserve('ip1', 3, undefined, midnight - 3000), /limit/);
    assert.deepEqual(ledger().quota('ip1', 3, midnight - 3000), {
      ipRemaining: 2, dayRemaining: 12, roomLamports: 3, resetSeconds: 3, available: false,
    });
    assert.ok(ledger().quota('ip2', 12, midnight - 3000).available);
    ledger().reserve('ip2', 12, undefined, midnight - 2000);
    assert.equal(ledger().quota('ip3', 1, midnight - 1000).available, false);
    assert.equal(ledger().quota('ip1', 20, midnight).available, true);
    assert.throws(() => ledger().reserve('ip3', 1, undefined, midnight - 1000), /limit/);
    assert.throws(() => ledger().reserve('ip1', 18, owner.publicKey, midnight + 100), /10 minutes/);
    ledger().reserve('ip1', 18, owner.publicKey, midnight + 600000);
  } finally {
    unlinkSync(join(dir, 'sponsor.json'));
    rmdirSync(dir);
  }
});
test('recovery journal survives restart, plans release for every actual 32/33/35/38 binding and skips changed owners', () => {
  const dir = mkdtempSync('../qa/round13/chain/recovery-');
  const newJournal = () => new Journal<number[]>(dir, 'recovering');
  try {
    const a = evidence('scan').accounts;
    newJournal().save(a.map((r: any) => r.id));
    assert.deepEqual(newJournal().read([]), [32, 33, 35, 38]);
    for (const row of a) {
      const room = new PublicKey(row.room);
      const local = row.parts[0].owner === PROGRAM_ID.toBase58();
      const plan = recoveryPhase(local, local ? row.status : row.er, row.started);
      assert.equal(row.erOwner, PROGRAM_ID.toBase58());
      assert.equal(plan, row.id === 35 ? 'base' : row.id === 38 ? 'rollup' : 'wrap');
      assert.equal(row.delegated, 17);
      for (const acc of row.parts.filter((p: any) => p.home)) {
        assert.equal(releasePlan(room, new PublicKey(acc.home.baseBinding), new PublicKey(acc.owner)), 'release');
        assert.equal(releasePlan(room, room, PROGRAM_ID), 'unjoin');
        assert.equal(releasePlan(room, P.room(99), DELEGATION_PROGRAM), 'skip');
      }
    }
    assert.equal(recoveryPhase(false, 'open', 0), 'rollup');
    assert.equal(recoveryPhase(false, 'live', 1), 'wrap');
    assert.equal(recoveryPhase(true, 'settled', 0), 'close');
    newJournal().save([]);
    assert.deepEqual(newJournal().read([35]), []);
  } finally {
    unlinkSync(join(dir, 'recovering.json'));
    rmdirSync(dir);
  }
});
test('rescue respects elapsed time and fails closed on incomplete room clocks', () => {
  assert(!rescueReady('unknown', 100, 0, 10000));
  assert(!rescueReady('seeded', 100, 0, 699));
  assert(rescueReady('seeded', 100, 0, 700));
  assert(!rescueReady('live', 100, 400, 999));
  assert(rescueReady('live', 100, 400, 1000));
  assert(rescueReady('settled', 100, 400, 401));
});
test('actual IDL distinguishes reseed-capable tick from commit and includes a compulsory start Week', () => {
  const keys = (name: string) => idl.instructions.find((x) => x.name === name)!.accounts;
  const tick = keys('tick');
  assert(tick.find((k) => k.name === 'keeper')?.writable);
  assert(tick.find((k) => k.name === 'oracle_queue')?.writable);
  assert(!tick.some((k) => ['magic_fee_vault', 'magic_context'].includes(k.name)));
  assert(keys('bell').find((k) => k.name === 'magic_fee_vault')?.writable);
  assert(keys('start_room').some((k) => k.name === 'week'));
  const monday = 604800 * 3000 + 4 * 86400;
  assert.notEqual(String(P.week(weekOf(monday - 1))), String(P.week(weekOf(monday))));
  assert(keys('owner_release_home').some((k) => k.name === 'session_token'));
});

test('captured settlement uses the configured validator and delegation CPI at depth two', () => {
  const { message, inner } = evidence('magic-action');
  const { validator } = evidence('scan');
  const settle = idl.instructions.find((i) => i.name === 'settle_room')!;
  const group = inner.find((g: any) =>
    g.instructions.some(
      (ix: any) =>
        message.accountKeys[ix.programIdIndex] === String(PROGRAM_ID) &&
        ix.stackHeight === 2 &&
        ix.data === bs58.encode(Uint8Array.from(settle.discriminator)),
    ),
  );
  assert(group);
  const top = message.instructions[group.index];
  assert.equal(message.accountKeys[top.programIdIndex], String(DELEGATION_PROGRAM));
  assert(
    top.accounts.some((i: number) => i < message.header.numRequiredSignatures && message.accountKeys[i] === validator),
  );
});

test('liquidation scan skips armed, lifted and expired positions through the last pre-send check', () => {
  const pad = { creature: 42, lev: 10, levEntry: 1000, levUntil: 220, lifted: 0 };
  assert.equal(hasLiveEntry(pad, 219), true);
  assert.equal(hasLiveEntry(pad, 220), true);
  assert.equal(hasLiveEntry(pad, 221), false);
  assert.equal(hasLiveEntry({ ...pad, levEntry: 0 }, 119), false);
  assert.equal(hasLiveEntry({ ...pad, lifted: 2 }, 120), false);
});

test('deployed Room IDL reads both zero and populated Listing reserves through the SDK', async () => {
  const c = await CrashoClient.connect({wallet:key(),baseUrl:'http://localhost:8899',erUrl:'http://localhost:8898'});
  const data = Buffer.alloc(2160);
  data.set(idl.accounts.find(a => a.name === 'Room')!.discriminator);
  const read = () => decodeRoom(c.program, PublicKey.default, data);
  assert.equal(read().street[39].airdrop, false);
  assert.equal(read().credits![7][4].points, 0);
  const pos = 8 + 1048 + 39 * 16;
  data.writeBigInt64LE(1100n, pos);
  data.set([22, 7, 1, 4, 25, 0, 0, 0], pos + 8);
  data.writeUInt32LE(500, 8 + 1992 + 7 * 4);
  const r = read();
  assert.equal(r.street[39].listedAt, 1100);
  assert.equal(r.street[39].creature, 22);
  assert.equal(r.street[39].socket, 7);
  assert.equal(r.street[39].airdrop, true);
  assert.deepEqual(r.credits![7][4], {source:4,points:25});
  assert.equal(r.points[7], 500);
});
