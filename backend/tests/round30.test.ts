import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { Keypair, Transaction, SystemProgram } from '@solana/web3.js';
import { Budget } from '../server/src/trust.ts';
import { openingStatus } from '../server/src/accounting.ts';
import { CrashoClient, P, PROGRAM_ID, DELEGATION_PROGRAM } from '../sdk/src/index.ts';
import { verifyWindow } from '../../game/src/replay/draw.ts';
import { executable } from '../server/src/release.ts';

test('restart with signed opening, late finalization, failure, expiry and ID reuse', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'opening-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const payer = Keypair.generate(),
    roster = [{ wallet: Keypair.generate().publicKey, ip: 'shared' }];
  const read = () => new Budget(dir, 500000000, 1000000000);
  const b = read();
  b.reserveRoom(4, roster, 1e9);
  const tx = new Transaction({
    feePayer: payer.publicKey,
    blockhash: String(Keypair.generate().publicKey),
    lastValidBlockHeight: 60,
  }).add(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: P.room(4), lamports: 1 }));
  tx.sign(payer);
  b.opening(4, tx, 40);
  const restart = read(),
    a = restart.pending()[0].opening!;
  assert.equal(a.bytes, tx.serialize().toString('base64'));
  restart.cancelUnsent(4);
  assert.throws(() => restart.reserveRoom(4, roster, 1e9));
  const rpc: any = {
    getAccountInfo: async () => null,
    getBlockHeight: async () => 60,
    getTransaction: async () => null,
    getFirstAvailableBlock: async () => 0,
    getSignaturesForAddress: async () => [],
    getSignatureStatuses: async () => ({ value: [null] }),
  };
  const c: any = {
    base: rpc,
    wallet: payer,
    program: { account: { config: { fetch: async () => ({ rooms: 4 }) } } },
  };
  assert.equal(await openingStatus(c, a, 4), 'pending');
  rpc.getAccountInfo = async () => ({ owner: PROGRAM_ID });
  assert.equal(await openingStatus(c, a, 4), 'landed');
  rpc.getAccountInfo = async () => null;
  rpc.getTransaction = async () => ({
    transaction: { signatures: [a.signature], message: tx.compileMessage() },
    meta: { err: 'failed', fee: 5000 },
  });
  assert.equal(await openingStatus(c, a, 4), 5000);
  rpc.getTransaction = async () => null;
  rpc.getBlockHeight = async () => 61;
  rpc.getFirstAvailableBlock = async () => 50;
  await assert.rejects(openingStatus(c, a, 4), /Pruned/);
  rpc.getFirstAvailableBlock = async () => 0;
  assert.equal(await openingStatus(c, a, 4), 0);
  restart.retire(4, a.signature, 0);
  read().reserveRoom(4, roster, 1e9);
});
test('router reports source and rechecks delegation on the way home', async () => {
  const key = P.config;
  const values = [PROGRAM_ID, DELEGATION_PROGRAM, DELEGATION_PROGRAM, DELEGATION_PROGRAM, PROGRAM_ID];
  const row = (owner: any, slot: number) => ({ value: { owner }, context: { slot } });
  const c: any = {
    router: {
      getAccountInfoAndContext: async () => {
        throw Object.assign(Error(), { code: -32604 });
      },
    },
    base: { getAccountInfoAndContext: async () => row(values.shift(), 42) },
    er: { getAccountInfoAndContext: async () => row(PROGRAM_ID, 55) },
  };
  const read = () => CrashoClient.prototype.publicRead.call(c, key);
  assert.equal((await read()).source, 'Direct base');
  const delegated = await read();
  assert.equal(delegated.slot, 55);
  assert.equal(delegated.reason, 'Router -32604');
  assert.equal((await read()).reason, 'Delegation returned');
  c.router.getAccountInfoAndContext = async () => row(PROGRAM_ID, 99);
  assert.equal((await read()).source, 'Router');
});
test('committed 61-close windows distinguish gaps, flat, volatility and substitutions', () => {
  const data = Buffer.alloc(492);
  data.writeUInt32LE(1234);
  const sample = () => ({
    end: 1234,
    px: data.readBigUInt64LE(484),
    bp: 0,
    digest: createHash('sha256').update(data).digest('hex'),
  });
  for (let i = 0; i <= 60; i++) data.writeBigUInt64LE(10000n, i * 8 + 4);
  const flat = sample();
  assert.equal(verifyWindow(flat, data, 60, 0), 0);
  data.writeBigUInt64LE(10001n, 4);
  assert.throws(() => verifyWindow(flat, data, 60, 0));
  assert.equal(verifyWindow(sample(), data, 60, 166), 166);
  data.writeBigUInt64LE(0n, 4);
  assert.equal(verifyWindow(sample(), data, 60, 65535), 65535);
  data.writeBigUInt64LE(0n, 476);
  assert.throws(() => verifyWindow(sample(), data, 60, 65535));
  assert.equal(verifyWindow({ ...sample(), bp: -2147483648 }, data, 60, 65535), 65535);
});
test('release hashes reject other SBPF versions and ignore loader padding', () => {
  const elf = Buffer.alloc(64);
  elf.writeUInt32LE(0x464c457f);
  elf.writeUInt32LE(3, 48);
  assert.equal(executable(elf), executable(Buffer.concat([elf, Buffer.alloc(8192)])));
  elf[48] = 2;
  assert.throws(() => executable(elf));
});

import { check, type RecordV1 } from '../../game/src/replay/draw.ts';
test('delayed reseed does not relabel earlier waves and two draws share one callback', () => {
  const records: RecordV1[] = [
    { kind: 'seed', output: Buffer.alloc(32, 1) },
    {
      kind: 'listing',
      mode: 0,
      mega: false,
      stocked: false,
      ids: Array(40).fill(0),
      sockets: Array(40).fill(0),
    },
    { kind: 'siren', mega: false },
    { kind: 'siren', mega: false },
    { kind: 'seed', output: Buffer.alloc(32, 2) },
    { kind: 'siren', mega: false },
    { kind: 'seed', output: Buffer.alloc(32, 3) },
  ];
  const { waveProofs } = check(records, Buffer.alloc(248), 2);
  assert.deepEqual(
    waveProofs.map((w) => w.seedIndex),
    [0, 0, 1],
  );
  assert(waveProofs[1].draw > waveProofs[0].draw);
});
