import { AsyncLocalStorage } from 'node:async_hooks';
import idl from '../../sdk/src/idl/crasho.json' with { type: 'json' };
import { PublicKey } from '@solana/web3.js';
import { type CrashoClient, P, DELEGATION_PROGRAM } from '../../sdk/src/index.ts';
import type { Budget, Roster } from './trust.ts';

// Keep concurrent room sends separate, including product retries after restart.
export const scope = new AsyncLocalStorage<{ roster?: Roster; id?: number; booking?: string }>();
export async function reconcile(c: CrashoClient, budget: Budget, id: number, relays: PublicKey[] = []) {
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
    P.awards(room),
    ...relays,
    ...Array.from({ length: 8 - h.owners.length }, (_, i) => P.botHome(room, h.owners.length + i)),
  ];
  const candidates: string[] = [];
  for (const key of keys) {
    const rows = await c.base.getSignaturesForAddress(key, { limit: 100 }, 'finalized');
    if (rows.length === 100) throw Error('Incomplete accounting history');
    for (const row of rows) {
      sigs.add(row.signature);
      if (key.equals(room) && !row.err) candidates.push(row.signature);
    }
  }
  // An independent recovery worker may have closed the room without our
  // AsyncLocalStorage context. Authenticate that exact close before using
  // it as the upper bound of the Home rent-credit interval.
  const trusted = new Set(h.signatures);
  const def = idl.instructions.find((x) => x.name === 'close_room')!;
  for (const sig of candidates) {
    if (trusted.has(sig)) break;
    const tx = await c.base
      .getTransaction(sig, { commitment: 'finalized', maxSupportedTransactionVersion: 0 })
      .catch(() => null);
    const message = tx?.transaction.message;
    if (!message || !tx?.meta || tx.meta.err || !message.staticAccountKeys[0]?.equals(c.wallet.publicKey))
      continue;
    const pos = def.accounts.findIndex((a) => a.name === 'room');
    if (
      message.compiledInstructions.some(
        (ix) =>
          message.staticAccountKeys[ix.programIdIndex]?.equals(c.program.programId) &&
          message.staticAccountKeys[ix.accountKeyIndexes[pos]]?.equals(room) &&
          Buffer.from(ix.data).subarray(0, 8).equals(Buffer.from(def.discriminator)),
      )
    )
      trusted.add(sig);
  }
  // The validator credits delegation rent separately for each human Home.
  // Bound history to the host's own writes for this room (creation or
  // join through close). A previous room must not donate its credits.
  for (const owner of h.owners) {
    const home = P.home(new PublicKey(owner));
    const rows = await c.base.getSignaturesForAddress(home, { limit: 100 }, 'finalized');
    const own = rows.filter((row) => trusted.has(row.signature));
    if (!own.length) continue;
    if (rows.length === 100 && own.length < 2) throw Error('Incomplete Home accounting history');
    for (const row of rows.slice(rows.indexOf(own[0]), rows.indexOf(own.at(-1)!))) {
      if (!row.err) sigs.add(row.signature);
    }
  }
  const finalized: string[] = [];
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
    if (!trusted.has(signature) && !(i > 0 && keys.includes(String(DELEGATION_PROGRAM)))) continue;
    finalized.push(signature);
    if (i >= 0) debit += t.meta.preBalances[i] - t.meta.postBalances[i];
  }
  budget.reconcile(id, Math.max(0, debit), finalized);
  console.log('Finalized room cost', id, 'humans', h.owners.length, 'lamports', debit);
}

// A missing status alone is not evidence of expiry. Require retained ledger
// coverage and finalized address history through the signing slot as well.
export async function absentThrough(rpc: CrashoClient['base'], key: PublicKey, sig: string, slot: number) {
  if ((await rpc.getFirstAvailableBlock()) > slot) throw Error('Pruned signature history');
  let before: string | undefined;
  for (let page = 0; page < 100; page++) {
    const rows = await rpc.getSignaturesForAddress(key, { before, limit: 1000 }, 'finalized');
    if (rows.some((r) => r.signature === sig)) return false;
    if (rows.length < 1000 || rows.at(-1)!.slot < slot) return true;
    if (rows.at(-1)!.signature === before) break;
    before = rows.at(-1)!.signature;
  }
  throw Error('Incomplete signature history');
}
export async function openingStatus(
  c: CrashoClient,
  a: { signature: string; height: number; slot: number },
  id: number,
) {
  const room = P.room(id),
    rpc = c.base;
  if (await rpc.getAccountInfo(room, 'finalized')) return 'landed';
  const tx = await rpc.getTransaction(a.signature, {
    commitment: 'finalized',
    maxSupportedTransactionVersion: 0,
  });
  if (tx?.meta) {
    if (
      !tx.meta.err ||
      tx.transaction.signatures[0] !== a.signature ||
      !tx.transaction.message.staticAccountKeys[0].equals(c.wallet.publicKey)
    )
      throw Error('Unexpected opening history');
    return tx.meta.fee;
  }
  if ((await rpc.getBlockHeight('finalized')) <= a.height) return 'pending';
  if (
    (await rpc.getSignatureStatuses([a.signature], { searchTransactionHistory: true })).value[0] ||
    !(await absentThrough(rpc, room, a.signature, a.slot)) ||
    Number((await (c.program.account as any).config.fetch(P.config, 'finalized')).rooms) !== id
  )
    throw Error('Unresolved finalized opening');
  return 0;
}
