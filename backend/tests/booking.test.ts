import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Connection, Keypair, SystemProgram } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Bookings, payment, validatePayment, DEVNET, PRICE } from '../server/src/booking.ts';

function setup(t: any) {
  const dir = mkdtempSync(join(tmpdir(), 'nights-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const host = Keypair.generate(),
    user = Keypair.generate(),
    rpc = new Connection('http://localhost:8899');
  const nights = new Bookings(dir, rpc, host);
  const q = nights.quote(String(user.publicKey), 1, Math.floor(Date.now() / 1000) + 600);
  function receipt(signer = user, op = (tx: ReturnType<typeof payment>) => tx) {
    const tx = op(payment(q));
    tx.recentBlockhash = String(Keypair.generate().publicKey);
    tx.feePayer = signer.publicKey;
    tx.sign(signer);
    const sig = bs58.encode(tx.signature!);
    return {
      sig,
      tx: {
        slot: 100,
        meta: { err: null },
        blockTime: q.issued,
        transaction: { message: tx.compileMessage(), signatures: [sig] },
      },
    };
  }
  return { dir, host, user, rpc, nights, q, receipt };
}
test('only the exact signer, time window, successful transfer and single memo pass', (t) => {
  const { q, receipt, user } = setup(t);
  const { sig, tx } = receipt();
  validatePayment(q, sig, tx);
  for (const blockTime of [null, q.issued - 1, q.expires])
    assert.throws(() => validatePayment(q, sig, { ...tx, blockTime }));
  assert.throws(() => validatePayment(q, sig, { ...tx, meta: { err: 'failed' } }));
  assert.throws(() => validatePayment({ ...q, sponsor: String(Keypair.generate().publicKey) }, sig, tx));
  assert.throws(() => validatePayment({ ...q, treasury: String(Keypair.generate().publicKey) }, sig, tx));
  for (const mutate of [
    (x: any) => x.instructions[0].data.writeBigUInt64LE(BigInt(PRICE - 1), 4),
    (x: any) => x.instructions.pop(),
    (x: any) => x.instructions[1].data.fill(65),
    (x: any) =>
      x.add(SystemProgram.transfer({ fromPubkey: user.publicKey, toPubkey: user.publicKey, lamports: 1 })),
  ]) {
    const wrong = receipt(user, (x) => {
      mutate(x);
      return x;
    });
    assert.throws(() => validatePayment(q, wrong.sig, wrong.tx));
  }
});
test('finality, cluster, racing verifications, restart and cap', async (t) => {
  const { q, nights, rpc, host, dir, receipt } = setup(t);
  const { sig, tx } = receipt();
  rpc.getGenesisHash = async () => 'wrong';
  await assert.rejects(nights.verify(q.id, sig), /cluster/);
  rpc.getGenesisHash = async () => DEVNET;
  rpc.getTransaction = async () => null;
  await assert.rejects(nights.verify(q.id, sig), /finalization/);
  rpc.getTransaction = (async (_: string, opt: any) => {
    assert.equal(opt.commitment, 'finalized');
    return tx;
  }) as any;
  const attempts = await Promise.allSettled([nights.verify(q.id, sig), nights.verify(q.id, sig)]);
  assert.equal(attempts.filter((a) => a.status === 'fulfilled').length, 1);
  await assert.rejects(new Bookings(dir, rpc, host).verify(q.id, sig), /reused/);
  nights.invite(q.id, 'abcdef0123456');
  nights.invite(q.id, 'abcdef0123456');
  const roster = Array.from({ length: 4 }, () => {
    const wallet = Keypair.generate(),
      owner = String(wallet.publicKey);
    const proof = bs58.encode(
      nacl.sign.detached(Buffer.from('CRASHO night ' + q.id + ' ' + owner), wallet.secretKey),
    );
    nights.register(q.id, owner, owner, proof);
    return owner;
  });
  assert.throws(() => nights.schedule(q.id, roster, q.start - 1));
  nights.schedule(q.id, roster, q.start);
  nights.bind(q.id, 17, roster);
  assert.throws(() => nights.bind(q.id, 18, roster));
  assert.throws(() => nights.finish(q.id, 18, sig, []));
  nights.finish(
    q.id,
    17,
    sig,
    roster.map((owner, seat) => ({ owner, seat, attended: seat === 1 })),
  );
  assert.deepEqual(nights.recap(q.id).kpis, { inviteOpens: 1, joins: 4, qualified: 1, returns: 0 });
  assert.equal(nights.recap(q.id).bots, 4);
});
test('missing minimum goes straight to a refund and cannot bind', (t) => {
  const { q, nights } = setup(t);
  q.status = 'paid';
  nights.schedule(q.id, [], q.start);
  assert.equal(q.status, 'refund pending');
  assert.throws(() => nights.bind(q.id, 4, []));
});
