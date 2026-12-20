// Read only. Either reconstruct the isolated historical control interval or
// export the explicitly journalled signature set for a new room.
import { Connection, PublicKey } from '@solana/web3.js';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { baseUrl } from './guest.ts';
import assert from 'node:assert/strict';
const date = /^[0-9a-f]{32}$/.test(process.argv[2] ?? '') ? process.argv[2] : undefined;
const id = date ? undefined : Number(process.argv[2]),
  dir = process.env.CRASHO_DATA_DIR ?? 'data';
const host = process.env.CRASHO_PAYER ?? 'BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx';
const rpc = new Connection(process.env.CRASHO_BASE_URL ?? baseUrl, 'finalized');
assert(
  date || (Number.isSafeInteger(id) && id! >= 0),
  'Usage: invoice.ts ROOM [RETIRED_OPENING_SIGNATURE] or invoice.ts BOOKING_ID',
);
let attempt = process.argv[3];
const control = id === 114 || id === 117;
const treasury = control ? host : process.env.CRASHO_TREASURY_ADDRESS;
assert(treasury, 'Pin CRASHO_TREASURY_ADDRESS');
const unmatchedApprovals: string[] = [],
  unresolvedApprovals: string[] = [];
let principal = 0,
  escrow: string | undefined,
  series: string | undefined;
const ordersForLedger: string[] = [],
  escrows: string[] = [],
  attempts: string[] = [];
const overhead = process.env.CRASHO_COST_FILE
  ? JSON.parse(readFileSync(process.env.CRASHO_COST_FILE, 'utf8'))
  : null;
const categories = ['sales', 'moderation', 'support', 'recovery', 'hosting', 'oracle', 'acquisition'];
if (overhead)
  for (const k of categories)
    assert(Number.isSafeInteger(overhead[k]) && overhead[k] >= 0, 'Missing lamport cost ' + k);
let expectedRoom: number | undefined;
const kinds = new Map<string, string>();
let booking: string | undefined, returns: number | undefined;
if (id === 117) {
  const start = '4aLB9xnjcxtnoYYYovxcMwAyk9f7Hd1A3u5i9aRzyhYpitGQ5Q5dFiZEahVi2obe3wKVsUTsGUq7qNF6VdqSyZnE';
  const end = '5g2kQJMfDdPcg8niQBuzaaxtSsmgr1BnGD5bf3YTw12E2pmt2yTK4HMmzzCmno9xVoS2TmcYreRjUJX1ygpzQpU7';
  const list = await rpc.getSignaturesForAddress(
    new PublicKey(host),
    { before: end, limit: 38 },
    'finalized',
  );
  assert.equal(list.at(-1)?.signature, start);
  booking = 'a249f9fe5441c4bf4d9743ca8b10e269';
  principal = 10000000;
  [...list.reverse().map((r) => r.signature), end].forEach((s, i) =>
    kinds.set(s, i === 0 ? 'payment' : i <= 4 ? 'session' : 'room'),
  );
} else if (id === 114) {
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
  const budget = date && !existsSync(join(dir, 'sponsor.json')) ? {} : load('sponsor');
  const include = (h: any) => {
    assert(h && h.actual !== undefined, 'Unreconciled attempt');
    expectedRoom = (expectedRoom ?? 0) + h.actual;
    if (h.opening?.signature) attempts.push(h.opening.signature);
    const retired = budget.holds?.[h.id] !== h;
    if (!retired || h.actual !== 0) for (const s of h.finalized ?? h.signatures) kinds.set(s, 'room');
    for (const [s, a] of Object.entries<any>(budget.approvals ?? {}))
      if (a.room === h.id && (a.opening ? a.opening === h.opening?.signature : !retired))
        kinds.set(s, a.kind);
  };
  if (date) booking = date;
  else {
    const h = attempt
      ? budget.retired?.find((r: any) => r.id === id && r.opening?.signature === attempt)
      : (budget.holds?.[id!] ?? budget.retired?.find((r: any) => r.id === id));
    include(h);
    booking = h.opening?.booking;
    attempt = h.opening?.signature;
  }
  if (booking) {
    const orders = Object.values<any>(load('bookings')).map((x) => x.q);
    const root = orders.find((o) => o.id === booking);
    assert(root?.payment, 'Missing order payment');
    series = root.series;
    const dates = (date && root.pair ? [root, orders.find((o) => o.id === root.pair)] : [root]).sort(
      (a, b) => a.start - b.start,
    );
    for (const q of dates) {
      assert.equal(q.treasury, treasury);
      assert.equal(q.payment, root.payment);
      assert.equal(q.sponsor, root.sponsor);
      ordersForLedger.push(q.id);
      if (q.escrow) escrows.push(q.escrow);
      if (date) {
        const holds = [...Object.values<any>(budget.holds ?? {}), ...(budget.retired ?? [])].filter(
          (h) => h.opening?.booking === q.id,
        );
        for (const h of holds) include(h);
        if (q.joined) assert(holds.length, 'Missing room ledger');
      }
      principal += q.price;
      kinds.set(q.payment, 'payment');
      if (q.release) kinds.set(q.release, 'release');
      if (q.refund) kinds.set(q.refund, 'refund');
      for (const [s, a] of Object.entries<any>(budget.approvals ?? {})) {
        if (a.booking === q.id && a.room === undefined) {
          kinds.set(s, 'unmatched ' + a.kind);
          unmatchedApprovals.push(s);
        }
      }
    }
    escrow = root.escrow;
    const last = dates.at(-1);
    const prior = new Set(
      orders
        .filter((o) => o.status === 'delivered' && o.series === root.series && o.start < last.start)
        .flatMap((o) => o.qualified ?? []),
    );
    returns = last.status === 'delivered' ? last.qualified?.filter((x: string) => prior.has(x)).length : 0;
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
  if (!t && kind !== 'room' && !['release', 'payment', 'refund'].includes(kind)) {
    unresolvedApprovals.push(signature);
    continue;
  }
  assert(t?.meta && t.transaction.signatures[0] === signature, 'Unresolved signature ' + signature);
  const m = t.meta,
    keys = [
      ...t.transaction.message.accountKeys,
      ...(m.loadedAddresses?.writable ?? []),
      ...(m.loadedAddresses?.readonly ?? []),
    ],
    i = keys.indexOf(host);
  const ti = keys.indexOf(treasury);
  const custody = ['payment', 'refund', 'release'].includes(kind);
  const delta = (idx: number) => (idx < 0 ? 0 : m.postBalances[idx] - m.preBalances[idx]);
  lines.push({
    treasuryDelta: treasury !== host || custody ? delta(ti) : 0,
    operatingDebit: treasury === host && custody ? 0 : -delta(i),
    escrowDelta: escrows.reduce((n, e) => n + delta(keys.indexOf(e)), 0),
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
  if (control && i) assert.equal(l.pre, lines[i - 1].post);
  net += l.operatingDebit;
  peak = Math.max(peak, net);
  if (l.operatingDebit < 0) credits -= l.operatingDebit;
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
const cost = net,
  treasuryNet = lines.reduce((s, l) => s + l.treasuryDelta, 0);
net -= treasuryNet;
if (id === 117)
  assert.deepEqual([room, cost, peak, net, fees], [65013871, 74735271, 79911601, 64735271, 230000]);
const contribution =
  overhead && !unresolvedApprovals.length ? -net - categories.reduce((a, k) => a + overhead[k], 0) : null;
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
      overhead,
      contribution,
      contributionPerReturn: returns && contribution !== null ? contribution / returns : null,
      treasury,
      treasuryNet,
      principal,
      escrow,
      unmatchedApprovals,
      unresolvedApprovals,
      complete: !unresolvedApprovals.length,
      series,
      ordersForLedger,
      attempts,
      receiptRent:
        lines.filter((l) => l.kind === 'payment').reduce((n, l) => n + l.escrowDelta, 0) -
        (escrows.length ? principal : 0),
      dispositionFees: lines
        .filter((l) => ['release', 'refund'].includes(l.kind))
        .map((l) => [l.kind, l.payer, l.fee]),
      operatingLedger: lines.filter((l) => l.operatingDebit).map((l) => [l.signature, l.operatingDebit]),
      treasuryLedger: lines
        .filter((l) => l.treasuryDelta || l.escrowDelta)
        .map((l) => [l.signature, l.treasuryDelta, l.escrowDelta]),
      laterCredits: lines.filter((l) => l.operatingDebit < 0).map((l) => [l.signature, -l.operatingDebit]),
      lines,
    },
    null,
    2,
  ),
);
