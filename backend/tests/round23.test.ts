import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ComputeBudgetProgram, Keypair, Transaction, type TransactionInstruction } from '@solana/web3.js';
import {
  CrashoClient,
  P,
  MAGIC_CONTEXT,
  MAGIC_PROGRAM,
  ER_VRF_QUEUE,
  SYSVAR_INSTRUCTIONS_PUBKEY,
} from '../sdk/src/index.ts';
import { Offers } from '../server/src/trust.ts';

const key = () => Keypair.generate().publicKey;
const client = () =>
  CrashoClient.connect({
    baseUrl: 'http://localhost:8899',
    erUrl: 'http://localhost:8899',
    wallet: Keypair.generate(),
  });

test('the 8-seat start with VRF and a 1M compute budget, and the separate bell, each fit a legacy packet', async () => {
  const c = await client(),
    room = P.room(23),
    host = key();
  const seats = () =>
    [...P.avatars(room), ...Array.from({ length: 8 }, key)].map((pubkey) => ({ pubkey, isWritable: true, isSigner: false }));
  const start = await (c.program.methods as any)
    .startRoom()
    .accountsPartial({
      host, config: P.config, week: P.week(1), room, market: P.market, secret: P.secret(room), keeper: P.keeper,
      magicProgram: MAGIC_PROGRAM, instructions: SYSVAR_INSTRUCTIONS_PUBKEY, oracleQueue: ER_VRF_QUEUE,
    })
    .remainingAccounts(seats())
    .instruction();
  const bell = await (c.program.methods as any)
    .armBell()
    .accountsPartial({
      host, config: P.config, room, secret: P.secret(room), keeper: P.keeper, magicFeeVault: P.feeVault(key()),
      magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM, instructions: SYSVAR_INSTRUCTIONS_PUBKEY,
    })
    .remainingAccounts(seats())
    .instruction();
  const bytes = (...ixs: TransactionInstruction[]) =>
    new Transaction({ feePayer: host, recentBlockhash: String(key()) }).add(...ixs).serialize({ requireAllSignatures: false }).length;
  const startSize = bytes(ComputeBudgetProgram.setComputeUnitLimit({ units: 1_000_000 }), start);
  const bellSize = bytes(bell);
  assert.equal(start.keys.length, 30);
  assert(startSize <= 1232, `start ${startSize}`);
  assert(bellSize <= 1232, `bell ${bellSize}`);
  console.log('StartRoom + compute budget bytes', startSize, '· ArmBell bytes', bellSize);
});

test('the host co-signs one exact owner-approved claim and charges only once', async () => {
  const c = await client(),
    payer = Keypair.generate(),
    wallet = Keypair.generate(),
    owner = wallet.publicKey;
  const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: String(key()) }).add(
    await c.claimIx(owner, payer.publicKey, 12, 15, 0),
  );
  const claims = new Offers(),
    sessions = new Offers();
  const unsigned = claims.offer(tx, owner, owner);
  let charges = 0;
  const charge = () => {
    charges++;
  };
  assert.throws(() => claims.approve(unsigned, payer, charge));
  tx.partialSign(wallet);
  const signed = tx.serialize({ requireAllSignatures: false }).toString('base64');
  assert.throws(() => sessions.approve(signed, payer, charge));
  assert.equal(charges, 0);
  const receipt = claims.approve(signed, payer, charge);
  assert(Transaction.from(Buffer.from(receipt, 'base64')).verifySignatures());
  assert.equal(receipt, claims.approve(signed, payer, charge));
  assert.equal(charges, 1);
  tx.instructions[0].data[9] = 14;
  tx.partialSign(wallet);
  assert.throws(() =>
    claims.approve(tx.serialize({ requireAllSignatures: false }).toString('base64'), payer, charge),
  );
  assert.equal(charges, 1);
});

test('a changed sponsor message never reaches the owner prompt', async () => {
  const c = await client(),
    host = key(),
    owner = key();
  c.config = async () => ({ host });
  const tx = new Transaction({ feePayer: host, recentBlockhash: String(key()) }).add(
    await c.claimIx(owner, host, 1, 15, 0),
  );
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      Response.json({ tx: tx.serialize({ requireAllSignatures: false }).toString('base64') });
    await assert.rejects(
      c.sponsoredClaim('https://invalid.example', 0, 15, 0, {
        owner,
        async sign() {
          throw Error('prompted');
        },
      }),
      /Unexpected claim/,
    );
  } finally {
    globalThis.fetch = original;
  }
});
