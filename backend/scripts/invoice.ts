// Read only. Either reconstruct the isolated historical control interval or
// export the explicitly journalled signature set for a new room.
import { Connection, PublicKey } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseUrl } from './guest.ts';
import assert from 'node:assert/strict';
const id = Number(process.argv[2]),
  dir = process.env.CRASHO_DATA_DIR ?? 'data';
const host = process.env.CRASHO_PAYER ?? 'BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx';
const rpc = new Connection(process.env.CRASHO_BASE_URL ?? baseUrl, 'finalized');
assert(Number.isSafeInteger(id) && id >= 0, 'Usage: invoice.ts ROOM [RETIRED_OPENING_SIGNATURE]');
const attempt = process.argv[3];
let expectedRoom: number | undefined;
const kinds = new Map<string, string>();
let booking: string | undefined, returns: number | undefined;
if (id === 114) {
  const start = 'idmr44z2wb6SZCRzmHgGUhaaoaCqesCgKCBcUcgMNB41MkvEZcMVCRMM2UFLJro264q9921XpkVqMRVe9pD7FC1';
  const end = '2ocdEBNZSgtuD4g7CGxgFFBpQW82BNh9T1gs2575Mv8qcqQbXmpM3G4Sve34Er5yagEPEHTrVoXB4HUeW5WmETku';
  const list = await rpc.getSignaturesForAddress(
    new PublicKey(host),
    { before: end, limit: 23 },
    'finalized',
  );
  assert.equal(list.at(-1)?.signature, start);
  for (const s of [...list.reverse().map((r) => r.signature), end])
    kinds.set(s, s === start ? 'session' : 'room');
} else {
  const load = (name: string) => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'));
  const budget = load('sponsor'),
    h = attempt
      ? budget.retired?.find((r: any) => r.id === id && r.opening?.signature === attempt)
      : (budget.holds?.[id] ?? budget.retired?.find((r: any) => r.id === id));
  assert(h && h.actual !== undefined, 'Pending or missing room cost');
  expectedRoom = h.actual;
  booking = h.opening?.booking;
  const retired = budget.holds?.[id] !== h;
  // A proven non-landing has no transaction or fee to fetch.
  if (!retired || h.actual !== 0) for (const s of h.finalized ?? h.signatures) kinds.set(s, 'room');
  for (const [s, a] of Object.entries<any>(budget.approvals ?? {}))
    if (a.room === id && (a.opening ? a.opening === h.opening?.signature : !retired)) kinds.set(s, a.kind);
  if (booking) {
    const orders = Object.values<any>(load('bookings')).map((x) => x.q),
      q = orders.find((o) => o.id === booking);
    assert(q);
    if (q.payment) kinds.set(q.payment, 'payment');
    if (q.refund) kinds.set(q.refund, 'refund');
    const prior = new Set(
      orders
        .filter((o) => o.status === 'delivered' && o.series === q.series && o.start < q.start)
        .flatMap((x) => x.qualified ?? []),
    );
    returns = q.qualified?.filter((x: string) => prior.has(x)).length;
  }
}
const lines = [];
for (const [signature, kind] of kinds) {
  const t = (
    await (rpc as any)._rpcRequest('getTransaction', [
      signature,
      { commitment: 'finalized', maxSupportedTransactionVersion: 1 },
    ])
  ).result;
  assert(t?.meta && t.transaction.signatures[0] === signature, 'Unresolved signature ' + signature);
  const m = t.meta,
    keys = [
      ...t.transaction.message.accountKeys,
      ...(m.loadedAddresses?.writable ?? []),
      ...(m.loadedAddresses?.readonly ?? []),
    ],
    i = keys.indexOf(host);
  lines.push({
    signature,
    kind,
    slot: t.slot,
    payer: keys[0],
    fee: m.fee,
    err: m.err,
    pre: m.preBalances[i],
    post: m.postBalances[i],
    debit: i < 0 ? 0 : m.preBalances[i] - m.postBalances[i],
    memo: t.meta.logMessages?.find((l: string) => l.includes('Memo (')),
    instructions: t.meta.logMessages?.filter((l: string) => l.includes('Instruction: ')),
    movements: keys.flatMap((address: string, j: number) =>
      m.postBalances[j] === m.preBalances[j]
        ? []
        : [{ address, delta: m.postBalances[j] - m.preBalances[j] }],
    ),
  });
}
lines.sort((a, b) => a.slot - b.slot);
let peak = 0,
  net = 0,
  room = 0,
  credits = 0,
  fees = 0;
for (const [i, l] of lines.entries()) {
  if (id === 114 && i) assert.equal(l.pre, lines[i - 1].post);
  net += l.debit;
  peak = Math.max(peak, net);
  if (l.debit < 0) credits -= l.debit;
  if (l.payer === host) fees += l.fee;
  if (l.kind === 'room') room += l.debit;
}
if (id === 114) assert.equal(room, 42602921);
if (expectedRoom !== undefined) assert.equal(room, expectedRoom, 'Journal and finalized room debit differ');
const movements = new Map<string, number>();
for (const l of lines)
  for (const x of l.movements) movements.set(x.address, (movements.get(x.address) ?? 0) + x.delta);
const remainingBalances = Object.fromEntries(
  [...movements].filter(([address, delta]) => address !== host && delta !== 0),
);
const cost = lines
  .filter((l) => !['payment', 'refund'].includes(l.kind))
  .reduce((sum, l) => sum + l.debit, 0);
console.log(
  JSON.stringify(
    {
      id,
      host,
      booking,
      net,
      room,
      peak,
      fees,
      credits,
      returns,
      attempt,
      costExcludingBookingTransfers: cost,
      netPerReturn: returns ? cost / returns : null,
      remainingBalances,
      failedSignatures: lines.filter((l) => l.err).map((l) => l.signature),
      labor: null,
      hosting: null,
      externalKeeperAndOracleCharges: null,
      lines,
    },
    null,
    2,
  ),
);
