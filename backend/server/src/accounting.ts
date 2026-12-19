import { AsyncLocalStorage } from 'node:async_hooks';
import { PublicKey } from '@solana/web3.js';
import { type CrashoClient, P, DELEGATION_PROGRAM } from '../../sdk/src/index.ts';
import type { Budget, Roster } from './trust.ts';

// Keep concurrent room sends separate, including product retries after restart.
export const scope = new AsyncLocalStorage<{ roster?: Roster; id?: number; booking?: string }>();
export async function reconcile(c: CrashoClient, budget: Budget, id: number) {
  const h = budget.pending().find((h) => h.id === id);
  if (!h?.closed || !h.signatures.length) return;
  const room = P.room(id),
    payer = String(c.wallet.publicKey);
  const sigs = new Set(h.signatures);
  // Include validator-funded commit returns. A human Home may span many
  // matches, so only accept indirect transactions involving this room's PDAs.
  const keys = [
    room,
    P.secret(room),
    ...Array.from({ length: 8 - h.owners.length }, (_, i) => P.botHome(room, h.owners.length + i)),
  ];
  for (const key of keys) {
    const rows = await c.base.getSignaturesForAddress(key, { limit: 100 }, 'finalized');
    if (rows.length === 100) throw Error('Incomplete accounting history');
    for (const row of rows) sigs.add(row.signature);
  }
  // The validator credits delegation rent separately for each human Home.
  // Bound history to the host's own writes for this room (creation or
  // join through close). A previous room must not donate its credits.
  for (const owner of h.owners) {
    const home = P.home(new PublicKey(owner));
    const rows = await c.base.getSignaturesForAddress(home, { limit: 100 }, 'finalized');
    const own = rows.filter((row) => h.signatures.includes(row.signature));
    if (!own.length) continue;
    if (rows.length === 100 && own.length < 2) throw Error('Incomplete Home accounting history');
    for (const row of rows.slice(rows.indexOf(own[0]), rows.indexOf(own.at(-1)!))) {
      if (!row.err) sigs.add(row.signature);
    }
  }
  let debit = 0;
  for (const signature of sigs) {
    const res = await fetch(c.base.rpcEndpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(9000),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getTransaction',
        params: [signature, { commitment: 'finalized', maxSupportedTransactionVersion: 1 }],
      }),
    });
    const t = (await res.json()).result;
    if (!t?.meta || t.transaction.signatures[0] !== signature) throw Error('Unresolved signature');
    const keys = [...t.transaction.message.accountKeys, ...(t.meta.loadedAddresses?.writable ?? [])];
    const i = keys.indexOf(payer);
    if (!h.signatures.includes(signature) && !(i > 0 && keys.includes(String(DELEGATION_PROGRAM)))) continue;
    if (i >= 0) debit += t.meta.preBalances[i] - t.meta.postBalances[i];
  }
  budget.reconcile(id, Math.max(0, debit));
  console.log('Finalized room cost', id, 'humans', h.owners.length, 'lamports', debit);
}
