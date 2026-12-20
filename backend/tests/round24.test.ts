import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair, Transaction, SystemProgram, PublicKey } from '@solana/web3.js';
import { CrashoClient, P, createSessionIx, decodeRoom, type RoomState } from '../sdk/src/index.ts';
import { validateEnrollment, SOAR } from '../sdk/src/enrollment.ts';
import { Products, results } from '../server/src/products.ts';
import { Rankings, currentWeek } from '../server/src/soar.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };

const key = () => Keypair.generate().publicKey;
const client = () =>
  CrashoClient.connect({
    baseUrl: 'http://localhost:8899',
    erUrl: 'http://localhost:8899',
    wallet: Keypair.generate(),
  });
const fixture = () =>
  ({
    id: 5,
    key: P.room(5),
    status: 'settled',
    started: 100,
    endsAt: 400,
    players: Array.from({ length: 8 }, key),
    bots: 224,
    humans: 5,
    points: [6, 7, 6, 7, 0, 500, 600, 700],
    deliveries: [2, 2, 3, 2, 0],
    badges: [8, 1, 2, 4, 0],
  }) as RoomState;

test('WEN follows human points, then deliveries, then seat, and skips zero scores and aborts', () => {
  const r = fixture();
  assert.deepEqual(
    results(r).map((x) => [x.seat, x.prize]),
    [
      [1, 5],
      [3, 3],
      [2, 1],
      [0, 0],
      [4, 0],
    ],
  );
  r.points.fill(0);
  assert.ok(results(r).every((x) => !x.prize));
  assert.throws(() => results({ ...r, status: 'ended' }));
  assert.throws(() => results({ ...r, started: 0 }));
  assert.throws(() => results({ ...r, key: P.room(6) }));
});

test('deployed 2160-byte room decodes eight independent achievement masks and ignores other padding', async () => {
  const c = await client(),
    bytes = Buffer.alloc(2160);
  bytes.set(idl.accounts.find((a) => a.name === 'Room')!.discriminator);
  assert.deepEqual(decodeRoom(c.program, P.room(1), bytes).badges, Array(8).fill(0));
  for (let i = 0; i < 8; i++) bytes.writeUInt16LE(0xff00 + i + 1, 8 + 856 + i * 24 + 22);
  const r = decodeRoom(c.program, P.room(1), bytes);
  assert.deepEqual(r.badges, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(r.runaways[7].creature, 0);
  assert.equal(r.street[0].creature, 0);
  assert.ok(!idl.instructions.find((ix) => ix.name === 'open_room')!.accounts.some((a) => a.name === 'a0'));
});

test('SOAR enrollment verifies exact registration and rejects wallet changes, extra transfers and metadata', async () => {
  const c = await client(),
    payer = c.wallet.publicKey,
    owner = key(),
    signer = key(),
    sdk = new Rankings(c, c.wallet).sdk;
  const tx = new Transaction({ feePayer: payer, recentBlockhash: String(key()) })
    .add(createSessionIx(P.sessionToken(signer, owner), signer, payer, owner, 3600))
    .add((await sdk.initializePlayerAccount(owner, 'CRASHO', PublicKey.default)).transaction);
  const game = key(),
    board = key();
  tx.add(
    await sdk.program.methods
      .registerPlayer()
      .accounts({
        payer,
        user: owner,
        playerAccount: sdk.utils.derivePlayerAddress(owner)[0],
        game,
        leaderboard: board,
        newList: sdk.utils.derivePlayerScoresListAddress(owner, board)[0],
        systemProgram: SystemProgram.programId,
      })
      .instruction(),
  );
  assert.ok(tx.instructions[1].programId.equals(SOAR));
  const copy = () => Transaction.from(tx.serialize({ requireAllSignatures: false }));
  validateEnrollment(copy(), owner);
  assert.throws(() => validateEnrollment(copy(), key()));
  const bad = copy();
  bad.instructions[1].data[13] ^= 1;
  assert.throws(() => validateEnrollment(bad, owner));
  const extra = copy().add(SystemProgram.transfer({ fromPubkey: owner, toPubkey: payer, lamports: 1 }));
  assert.throws(() => validateEnrollment(extra, owner));
});

test('a failed payout persists without replaying an already ranked result after restart', async () => {
  const c = await client(),
    dir = mkdtempSync(join(tmpdir(), 'crasho-products-'));
  try {
    const p = new Products(c, dir, key()),
      r = fixture();
    r.humans=2;
    r.points[1]=4;
    p.enqueue(r);
    for(const row of p.sheet(r.id).results!)row.ranked=true;
    p.sheet(r.id).results![1].paid=true;
    p.wen.pay = async () => {
      throw Error('eSPL unavailable');
    };
    await p.flush();
    assert.match(p.sheet(5).errors![0], /WEN payout failed/);
    const restarted = new Products(c, dir, key());
    restarted.enqueue({ ...r, points: [999] });
    let calls = 0;
    restarted.wen.pay = async (id, seat, user, units) => {
      calls++;
      assert.equal(units, 5);
      assert.ok(user.equals(r.players[0]));
    };
    await restarted.flush();
    await restarted.flush();
    assert.equal(calls, 1);
    assert.equal(restarted.sheet(5).results![0].points, 6);
    assert.deepEqual(restarted.sheet(5).errors, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Magic Router backs public reads with a direct fallback, without sending bearer tokens', async () => {
  const c = await CrashoClient.connect({
    baseUrl: 'https://rpc.magicblock.app/devnet',
    erUrl: 'http://localhost:8899',
    wallet: Keypair.generate(),
  });
  const board = P.week(currentWeek());
  let count = 0;
  (c.router as any).getAccountInfoAndContext = async (k:PublicKey) => {
    count++;
    assert.ok(k.equals(board));
    throw Error('unsupported');
  };
  c.base.getAccountInfoAndContext = async () => ({context:{slot:123},value:null});
  assert.equal(await c.week(currentWeek()), null);
  assert.equal(count, 1);
});

test('a sponsored Core claim waits for chain success and Core ownership before SOAR credit', async () => {
  const c = await client(),
    dir = mkdtempSync(join(tmpdir(), 'crasho-claim-')),
    owner = Keypair.generate();
  try {
    const p = new Products(c, dir, key()),
      r = fixture();
    r.players[0] = owner.publicKey;
    r.humans = 1;
    p.enqueue(r);
    Object.assign(p.sheet(5).results![0], { ranked: true, paid: true });
    const tx = new Transaction({ feePayer: c.wallet.publicKey, recentBlockhash: String(key()) }).add(
      await c.claimIx(owner.publicKey, c.wallet.publicKey, 0, 1, 2),
    );
    tx.sign(c.wallet, owner);
    p.claim(tx.serialize().toString('base64'));
    const unlocked: number[] = [];
    p.ranks.unlock = async (user, n, i) => {
      assert.ok(user.equals(owner.publicKey));
      unlocked.push(i);
      return String(key());
    };
    c.base.getSignatureStatuses = async () => ({ context: { slot: 1 }, value: [null] });
    await p.flush();
    assert.equal(unlocked.length, 0);
    c.base.getSignatureStatuses = async () => ({
      context: { slot: 1 },
      value: [{ err: null, slot: 1, confirmations: 1, confirmationStatus: 'confirmed' }],
    });
    c.base.getAccountInfo = async () => null;
    await p.flush();
    assert.equal(unlocked.length, 0);
    const { CORE } = await import('../sdk/src/index.ts');
    c.base.getAccountInfo = async () => ({ owner: CORE, data: Buffer.alloc(1), lamports: 1, executable: false });
    await p.flush();
    await p.flush();
    assert.deepEqual(unlocked, [3, 4]);
    assert.ok(p.sheet(5).links.some((l) => l.value === String(P.owned(owner.publicKey, 2))));
    assert.equal(p.health().pendingClaims, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
