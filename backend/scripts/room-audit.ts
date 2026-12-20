import assert from 'node:assert/strict';
import { Connection, PublicKey } from '@solana/web3.js';
import { P, PROGRAM_ID, DELEGATION_PROGRAM, VRF_QUEUE } from '../sdk/src/index.ts';
import { verifyAwards } from '../sdk/src/awards.ts';
import { scopedEvents } from '../server/src/evidence.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };
import bs58 from 'bs58';
import { baseUrl, erUrl, sleep } from './guest.ts';

async function rpc(url: string, method: string, params: unknown[]) {
  for (let n = 0; n < 5; n++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
      });
      const t = (await res.json()).result;
      if (t) return t;
    } catch {}
    await sleep(500 * (n + 1));
  }
  throw Error('Unavailable history for ' + method);
}
async function signatures(url: string, address: PublicKey) {
  const rows = new Map<string, { slot: number; err: unknown }>();
  let before: string | undefined;
  for (;;) {
    const page = await rpc(url, 'getSignaturesForAddress', [
      String(address),
      { commitment: 'finalized', before, limit: 1000 },
    ]);
    assert(Array.isArray(page));
    const size = rows.size;
    for (const row of page) rows.set(row.signature, row);
    if (page.length < 1000) return rows;
    assert(rows.size > size, 'Stale cursor');
    before = page.at(-1).signature;
  }
}
async function receipt(url: string, sig: string) {
  const t = await rpc(url, 'getTransaction', [
    sig,
    { commitment: 'finalized', maxSupportedTransactionVersion: 1 },
  ]);
  assert(t.meta && t.transaction.signatures[0] === sig);
  return t;
}
export async function rate(id: number, url = erUrl) {
  assert(Number.isSafeInteger(id) && id >= 0);
  const all = await signatures(url, P.room(id)),
    total = all.size;
  assert(total, 'No room history');
  const byPayer: Record<string, number> = {},
    failures = [];
  let strayBaseCallbacks = 0;
  for (const [signature, row] of all)
    if (row.err) {
      const t = await receipt(url, signature),
        keys: string[] = t.transaction.message.accountKeys,
        payer = keys[0];
      // MagicBlock's oracle fires each Solana-queue VRF callback several times at once and also to the rollup.
      // One copy lands on Solana; a Solana-queue callback can never apply on the rollup. Count these apart.
      const stray = url === erUrl && keys.includes(String(VRF_QUEUE)) && /immutable/i.test(JSON.stringify(row.err));
      if (stray) strayBaseCallbacks++;
      byPayer[payer] = (byPayer[payer] ?? 0) + 1;
      failures.push({
        signature,
        slot: row.slot,
        payer,
        stray,
        error: row.err,
        logs: t.meta.logMessages?.slice(-4),
      });
    }
  const rollupTotal = total - strayBaseCallbacks,
    rollupFailed = failures.length - strayBaseCallbacks;
  return {
    id,
    total,
    failed: failures.length,
    percent: (100 * failures.length) / total,
    strayBaseCallbacks,
    rollupTotal,
    rollupFailed,
    rollupPercent: (100 * rollupFailed) / rollupTotal,
    underTarget: rollupFailed * 200 < rollupTotal,
    byPayer,
    failures,
  };
}
export async function auditRoom(id: number, seats: number) {
  const room = P.room(id),
    base = new Connection(baseUrl, 'finalized');
  const report = await rate(id);
  console.log('All finalized Room transactions', report);
  assert(report.underTarget);
  const [history, avatars, secret] = await Promise.all([
    signatures(baseUrl, room),
    signatures(erUrl, P.avatar(room, 0)),
    signatures(erUrl, P.secret(room)),
  ]);
  const defs = new Map(idl.instructions.map((x) => [Buffer.from(x.discriminator).toString('hex'), x]));
  const calls = async (url: string, s: string) => {
    const t = await receipt(url, s);
    const m = t.transaction.message,
      keys = m.accountKeys;
    const hits: string[] = [];
    for (const [i, parent] of m.instructions.entries()) {
      for (const ix of [
        parent,
        ...(t.meta.innerInstructions?.find((x: any) => x.index === i)?.instructions ?? []),
      ]) {
        if (keys[ix.programIdIndex] !== String(PROGRAM_ID)) continue;
        const def = defs.get(Buffer.from(bs58.decode(ix.data)).subarray(0, 8).toString('hex'));
        if (!def || keys[ix.accounts[def.accounts.findIndex((x) => x.name === 'room')]] !== String(room))
          continue;
        if (def.name === 'settle_room')
          assert(
            ix !== parent && keys[parent.programIdIndex] === String(DELEGATION_PROGRAM),
            'Expected settlement CPI',
          );
        hits.push(def.name);
      }
    }
    return { hits, events: scopedEvents(t.meta.logMessages, room), err: t.meta.err, s };
  };
  const settlements: string[] = [],
    bells: string[] = [];
  let ticks = 0,
    points: number[] = [],
    deliveries: number[] = [];
  for (const [s, row] of history)
    if (!row.err) {
      const t = await calls(baseUrl, s);
      for (const h of t.hits) if (h === 'settle_room') settlements.push(s);
    }
  const list = [...avatars.keys()];
  for (let i = 0; i < list.length; i += 6) {
    const batch = await Promise.all(list.slice(i, i + 6).map((s) => calls(erUrl, s)));
    for (const t of batch) {
      if (t.hits.includes('tick')) {
        assert(!t.err && secret.has(t.s), 'Rejected tick');
        ticks++;
      }
      if (!t.err && t.hits.includes('bell'))
        for (const e of t.events)
          if (e.name === 'GameOver') {
            assert.equal(e.body.length, 113);
            bells.push(t.s);
            deliveries = Array.from({ length: 8 }, (_, i) => e.body.readUInt16LE(97 + 2 * i));
            points = Array.from({ length: 8 }, (_, i) => e.body.readUInt32LE(1 + 4 * i));
          }
    }
  }
  assert.equal(settlements.length, 1);
  assert.equal(bells.length, 1);
  assert.equal(ticks, 600);
  const a = await base.getAccountInfo(P.awards(room));
  assert(a?.data[48] === 3);
  const awards = await verifyAwards(id, { points, deliveries }, Number(a.data.readBigUInt64LE(40)));
  assert.equal(awards.length, seats);
  const homes = await base.getMultipleAccountsInfo(awards.map((x) => P.home(new PublicKey(x.owner))));
  for (const [i, x] of awards.entries()) {
    const home = homes[i];
    assert(
      home?.owner.equals(PROGRAM_ID) &&
        home.data.subarray(8, 40).equals(new PublicKey(x.owner).toBuffer()) &&
        home.data.subarray(40, 72).equals(Buffer.alloc(32)),
    );
    assert(x.qualified && x.attended && x.ranked && (!x.units || x.paid) && x.delta === points[i]);
  }
  assert.deepEqual(
    awards
      .map((x) => x.units)
      .filter(Boolean)
      .sort(),
    [1, 3, 5],
  );
  return { report, ticks, bells, settlements, detached: homes.length, points, awards };
}
