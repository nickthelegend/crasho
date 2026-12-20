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
  const q = nights.quote(String(user.publicKey), 1, Math.floor(Date.now() / 1000) + 600,undefined,null);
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

test('treasury alone reconstructs a paid order and journals surplus transfers once', async (t) => {
  const { dir, host, rpc, q, receipt } = setup(t);
  const receipts = [receipt(), receipt()];
  rpc.getGenesisHash = async () => DEVNET;
  rpc.getSignaturesForAddress = async () =>
    receipts.map((r) => ({ signature: r.sig, memo: '[312] ' + q.memo, slot: 100, err: null })).reverse();
  rpc.getTransaction = (async (sig: string) => {
    const { tx } = receipts.find((r) => r.sig === sig)!;
    const pos = tx.transaction.message.accountKeys.findIndex((k) => k.equals(host.publicKey));
    const postBalances = [0, 0, 0, 0];
    postBalances[pos] = PRICE;
    return { ...tx, meta: { err: null, preBalances: [0, 0, 0, 0], postBalances } };
  }) as any;
  rmSync(join(dir, 'bookings.json'));
  const recovered = new Bookings(dir, rpc, host);
  await recovered.scan();
  assert.equal(recovered.get(q.id).payment, receipts[0].sig);
  assert.equal(recovered.lookup(receipts[1].sig), q.id);
  assert.equal(recovered.liability(), 2 * (PRICE + 5000));
  const restart = new Bookings(dir, rpc, host);
  await restart.scan();
  assert.equal(restart.liability(), recovered.liability());
  assert.throws(() => restart.quote(q.sponsor, 0, q.start + 1), /reserved/);
  rpc.getSignaturesForAddress = async () => [];
  await assert.rejects(restart.scan(), /gap/);
});

test('refund keeps identical bytes across restart and rotates only after proven expiry', async (t) => {
  const { dir, host, rpc, q, nights, receipt } = setup(t);
  const { sig, tx } = receipt();
  rpc.getGenesisHash = async () => DEVNET;
  rpc.getTransaction = (async () => tx) as any;
  await nights.verify(q.id, sig);
  nights.schedule(q.id, [], q.start);
  rpc.getLatestBlockhashAndContext = async () => ({
    context: { slot: 101 },
    value: { blockhash: String(Keypair.generate().publicKey), lastValidBlockHeight: 122 },
  });
  rpc.getSignatureStatuses = async () => ({ context: { slot: 102 }, value: [null] });
  rpc.getBlockHeight = async () => 121;
  const sent: string[] = [];
  rpc.sendRawTransaction = async (raw) => {
    sent.push(Buffer.from(raw).toString('base64'));
    throw Error('lost response');
  };
  await assert.rejects(nights.refund(q.id), /lost/);
  const restart = new Bookings(dir, rpc, host);
  await assert.rejects(restart.refund(q.id), /lost/);
  assert.equal(sent[0], sent[1]);
  rpc.getBlockHeight = async () => 123;
  rpc.getTransaction = async () => null;
  rpc.getFirstAvailableBlock = async () => 200;
  await assert.rejects(restart.refund(q.id), /Pruned/);
  rpc.getFirstAvailableBlock = async () => 0;
  rpc.getSignaturesForAddress = async () => [];
  await restart.refund(q.id);
  assert.equal(restart.get(q.id).refund, undefined);
  rpc.getBlockHeight = async () => 121;
  await assert.rejects(restart.refund(q.id), /lost/);
  assert.notEqual(sent[1], sent[2]);
});

test('priority replacements, placement quorum and organizer-specific returns', (t) => {
  const { user, nights, q } = setup(t);
  const keys = Array.from({ length: 9 }, () => Keypair.generate()),
    at = Math.floor(Date.now() / 1000);
  const everyone = keys.map((k) => String(k.publicKey));
  for (const [i, sponsor] of [user, Keypair.generate(), user].entries()) {
    const order = i ? nights.quote(String(sponsor.publicKey), 0, q.start + 700 * i,undefined,null) : q;
    const { id } = order;
    order.status = 'paid';
    keys.forEach((k, j) => {
      const o = everyone[j],
        sig = bs58.encode(nacl.sign.detached(Buffer.from('CRASHO night ' + id + ' ' + o), k.secretKey));
      nights.register(id, o, o, sig);
      nights.register(id, o, o, sig);
      nights.checkIn(id, o, true);
    });
    assert.equal(nights.recap(id).waitlist, 1);
    nights.checkIn(id, everyone[0], false);
    assert.equal(nights.recap(id).ready, 8);
    const priority = bs58.encode(
      nacl.sign.detached(
        Buffer.from('CRASHO priority ' + id + ' ' + at + ' ' + everyone[8]),
        sponsor.secretKey,
      ),
    );
    nights.prioritize(id, [everyone[8]], at, priority);
    assert.throws(() => nights.prioritize(id, [everyone[8]], at, priority));
    const ready = everyone.slice(1).sort((a, b) => nights.order(id, a) - nights.order(id, b));
    assert.equal(ready[0], everyone[8]);
    nights.schedule(id, ready, order.start);
    nights.bind(id, i, ready);
    for (const j of [1, 1, 2]) {
      const msg = Buffer.from(['CRASHO placed', id, i, order.digest, everyone[j], 'browser'].join(' '));
      nights.placement(id, everyone[j], 'browser', bs58.encode(nacl.sign.detached(msg, keys[j].secretKey)));
    }
    nights.finish(
      id,
      i,
      'settled',
      ready.map((owner, seat) => ({ owner, seat, attended: true })),
    );
    const report = nights.recap(id);
    assert.equal(report.status, 'delivered');
    assert.equal(report.placements, 2);
    assert.equal(report.gameReturns, i ? 8 : 0);
    assert.equal(report.kpis.returns, i === 2 ? 8 : 0);
  }
});
