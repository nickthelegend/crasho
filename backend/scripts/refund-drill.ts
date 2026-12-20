// Operator only. Set CRASHO_REFUND_DRILL=1 on booking-devnet.ts for an isolated
// missed-start run, or resume from its one saved payment intent below.
import { Connection, Keypair, PublicKey, Transaction } from '@solana/web3.js';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { nightKey, refundNight } from '../sdk/src/night.ts';
import { PROGRAM_ID } from '../sdk/src/index.ts';
import { DEVNET, PRICE, type Booking, validatePayment } from '../server/src/booking.ts';
import { server, baseUrl, sleep } from './guest.ts';
export async function drill(
  q: Booking,
  rpc: Connection,
  buyer: Keypair,
  dir: string,
  read: () => Promise<any>,
) {
  assert.equal(await rpc.getGenesisHash(), DEVNET);
  assert(
    q.rehearsal &&
      !q.pair &&
      q.sponsor === String(buyer.publicKey) &&
      q.treasury === process.env.CRASHO_TREASURY_ADDRESS,
  );
  const key = nightKey(q);
  assert.equal(q.escrow, String(key));
  assert.equal(q.deadline, q.start + 1200);
  const { signature } = JSON.parse(readFileSync(dir + '/intent.json', 'utf8'));
  validatePayment(q, signature, await rpc.getTransaction(signature, { commitment: 'finalized' }));
  const state = async () => {
    const info = await rpc.getAccountInfo(key, 'finalized');
    assert(
      info?.owner.equals(PROGRAM_ID) &&
        info.data.length === 145 &&
        info.data.subarray(8, 40).equals(buyer.publicKey.toBuffer()),
    );
    assert.equal(Number(info.data.readBigInt64LE(104)), q.start);
    assert(info.data.subarray(112, 144).equals(PublicKey.default.toBuffer()), 'Unexpected room binding');
    return info.data[144];
  };
  const make = async () => {
    const tx = refundNight(q);
    tx.feePayer = buyer.publicKey;
    tx.recentBlockhash = (await rpc.getLatestBlockhash()).blockhash;
    tx.sign(buyer);
    return tx;
  };
  const now = async () => (await rpc.getBlockTime(await rpc.getSlot('finalized'))) ?? 0;
  if (!(await state()) && (await now()) < q.deadline! - 30)
    assert((await rpc.simulateTransaction(await make())).value.err, 'Early refund accepted');
  while ((await now()) < q.deadline!) {
    await sleep(5000);
  }
  if (!(await state())) {
    const tx = await make();
    writeFileSync(dir + '/reclaim-wire.json', JSON.stringify({ wire: tx.serialize().toString('base64') }), {
      flush: true,
    });
    // Intentionally discard the RPC response. A racing operator can win.
    await rpc.sendRawTransaction(tx.serialize()).catch(() => {});
  }
  for (let i = 0; i < 90 && !(await state()); i++) await sleep(2000);
  assert.equal(await state(), 2, 'Unconfirmed. Resume with this same intent directory');
  const dispositions = [];
  for (const row of await rpc.getSignaturesForAddress(key, {}, 'finalized')) {
    if (row.err || row.signature === signature) continue;
    const t = await rpc.getTransaction(row.signature, {
      commitment: 'finalized',
      maxSupportedTransactionVersion: 0,
    });
    assert(t?.meta);
    const keys = t.transaction.message.staticAccountKeys,
      i = keys.findIndex((k) => k.equals(key)),
      j = keys.findIndex((k) => k.equals(buyer.publicKey));
    if (i < 0 || t.meta.preBalances[i] - t.meta.postBalances[i] !== PRICE) continue;
    assert(j >= 0);
    assert.equal(t.meta.postBalances[j] - t.meta.preBalances[j] + (j === 0 ? t.meta.fee : 0), PRICE);
    dispositions.push({ signature: row.signature, fee: t.meta.fee, feePayer: String(keys[0]), slot: t.slot });
  }
  assert.equal(dispositions.length, 1);
  const duplicate = (await rpc.simulateTransaction(await make())).value;
  assert(duplicate.err && duplicate.logs?.some((s) => s.includes('RefundNight')));
  const recap = await read().catch(() => null);
  writeFileSync(
    dir + '/refund.json',
    JSON.stringify(
      {
        order: q.id,
        payment: signature,
        escrow: String(key),
        sponsor: q.sponsor,
        principal: PRICE,
        dispositions,
        duplicate: duplicate.err,
        recap,
      },
      null,
      2,
    ),
  );
  console.log('Finalized missed-start refund', dispositions[0]);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , dir, path] = process.argv;
  assert(
    dir && path && process.env.CRASHO_REFUND_DRILL === '1',
    'Enable the isolated refund drill and pass EVIDENCE_DIR BUYER_PATH',
  );
  const { q } = JSON.parse(readFileSync(dir + '/intent.json', 'utf8'));
  const buyer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
  await drill(q, new Connection(baseUrl, 'confirmed'), buyer, dir, () =>
    fetch(server + '/booking/' + q.id).then((r) => r.json()),
  );
}
