import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import type { PublicKey } from '@solana/web3.js';
import { P, PROGRAM_ID, VRF_QUEUE } from '../../sdk/src/index.ts';
const erUrl = 'https://devnet-tee.magicblock.app';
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
export async function signatures(url: string, address: PublicKey) {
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
export async function receipt(url: string, sig: string) {
  const t = await rpc(url, 'getTransaction', [
    sig,
    { commitment: 'finalized', maxSupportedTransactionVersion: 1 },
  ]);
  assert(t.meta && t.transaction.signatures[0] === sig);
  return t;
}
export function strayCallback(t: any, room: string) {
  const m = t.transaction.message,
    k = m.accountKeys,
    err = t.meta.err?.InstructionError;
  if (
    !err ||
    err[1] !== 'Immutable' ||
    k[0] !== 'vrfkfM4uoisXZQPrFiS2brY4oMkU9EWjyvmvqaFd5AS' ||
    !m.header.numRequiredSignatures
  )
    return false;
  const ix = m.instructions[err[0]],
    a = ix?.accounts.map((i: number) => k[i]);
  return (
    k[ix?.programIdIndex] === 'Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz' &&
    a[0] === k[0] &&
    a[3] === String(VRF_QUEUE) &&
    a[4] === String(PROGRAM_ID) &&
    a[5] === room
  );
}
export function thresholds(total: number, failed: number, stray: number) {
  const adjusted = total - stray,
    errors = failed - stray;
  return {
    rawThresholdPercent: 0.5,
    adjustedThresholdPercent: 0.5,
    comparison: 'strictly below',
    rawPass: total > 0 && failed * 200 < total,
    adjustedPass: adjusted > 0 && errors * 200 < adjusted,
    rawFraction: [failed, total],
    adjustedFraction: [errors, adjusted],
  };
}
export async function rate(id: number, url = erUrl, network: 'rollup' | 'base' = 'rollup') {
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
      // Only classify the observed base-queue Immutable fingerprint on a configured rollup.
      const stray = network === 'rollup' && strayCallback(t, String(P.room(id)));
      if (stray) strayBaseCallbacks++;
      byPayer[payer] = (byPayer[payer] ?? 0) + 1;
      failures.push({
        signature,
        slot: row.slot,
        payer,
        stray,
        link:
          'https://explorer.solana.com/tx/' +
          signature +
          (network === 'rollup'
            ? '?cluster=custom&customUrl=' + encodeURIComponent(erUrl)
            : '?cluster=devnet'),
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
    rollupPercent: rollupTotal ? (100 * rollupFailed) / rollupTotal : null,
    ...thresholds(total, failures.length, strayBaseCallbacks),
    underTarget: failures.length * 200 < total,
    byPayer,
    failures,
  };
}
