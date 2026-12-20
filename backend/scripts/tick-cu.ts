// Samples recent keeper Tick transactions on the rollup and prints their compute use (p50/p90/max), with bell ticks
// (the ones that invoke the Magic program to commit the room) counted separately. Uses a throwaway keypair for the TEE
// auth token; the token is never printed. SINCE=<unix seconds> keeps only ticks at or after that time; EVERY=<n>
// samples every n-th signature (default 1).
import { Connection, Keypair } from '@solana/web3.js';
import nacl from 'tweetnacl';
import { getAuthToken } from '@magicblock-labs/ephemeral-rollups-sdk';
import { P } from '../sdk/src/index.ts';

const url = process.env.ER || 'https://devnet-tee.magicblock.app';
const since = Number(process.env.SINCE || 0);
const every = Math.max(1, Number(process.env.EVERY || 1));
const room = process.env.ROOM ? Number(process.env.ROOM) : undefined;
const address = room === undefined ? P.keeper : P.room(room);
const kp = Keypair.generate();
const { token } = await getAuthToken(url, kp.publicKey, async (m: Uint8Array) =>
  nacl.sign.detached(m, kp.secretKey),
);
const c = new Connection(`${url}?token=${token}`, 'confirmed');
// TEE also returns native version-1 receipts which the legacy web3.js message
// decoder cannot deserialize. CU and failures only need the raw receipt metadata.
type Receipt = { slot: number; blockTime: number; meta: { err: unknown; logMessages: string[] } };
async function receipt(signature: string): Promise<Receipt | null> {
  const res = await fetch(c.rpcEndpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getTransaction',
      params: [signature, { maxSupportedTransactionVersion: 1 }],
    }),
    signal: AbortSignal.timeout(12000),
  });
  return res.ok ? (await res.json()).result : null;
}
const rows: { slot: number; time: number; cu: number; bell: boolean; err: boolean; sig: string }[] = [];
const ticks: number[] = [],
  bells: number[] = [],
  fails: { cu: number; bell: boolean; sig: string }[] = [];
let unread = 0;
let before: string | undefined;
pages: for (let page = 0; page < 20; page++) {
  const sigs = await c.getSignaturesForAddress(address, { limit: 1000, before },'finalized');
  if (!sigs.length) break;
  before = sigs.at(-1)!.signature;
  const sample = sigs.filter((_, i) => !(i % every));
  for (let k = 0; k < sample.length; k += 8) {
    const chunk = sample.slice(k, k + 8);
    const txs = await Promise.all(
      chunk.map(async (s) => {
        for (let attempt = 0; attempt < 3; attempt++) {
          const tx = await receipt(s.signature).catch(() => null);
          if (tx?.meta) return tx;
          await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
        }
        return null;
      }),
    );
    for (const [i, s] of chunk.entries()) {
      if (since && s.blockTime && s.blockTime < since - 600) break pages; // the list's times run loose; stop well past
      const tx = txs[i];
      if (!tx?.meta) {
        unread++;
        continue;
      }
      if (since && (tx?.blockTime ?? 0) < since) continue;
      const logs = tx?.meta?.logMessages ?? [];
      if (!logs.some((l) => l.endsWith('Instruction: Tick') || l.endsWith('Instruction: Bell'))) continue;
      const m = logs.map((l) => l.match(/CF654PLX\w+ consumed (\d+) of/)).find(Boolean);
      if (!m && !tx.meta.err) {
        unread++;
        continue;
      }
      const cu = m ? +m[1] : 0;
      const bell = logs.some((l) => l.endsWith('Instruction: Bell'));
      if(bell&&!tx.meta.err&&room!==undefined&&!(await import('../server/src/evidence.ts')).scopedEvents(logs,P.room(room)).some(e=>e.name==='GameOver'))continue;
      rows.push({ slot: tx!.slot, time: tx!.blockTime ?? 0, cu, bell, err: !!tx!.meta!.err, sig: s.signature });
      if (tx!.meta!.err) fails.push({ cu, bell, sig: s.signature });
      else (bell ? bells : ticks).push(cu);
    }
  }
  if (sigs.length < 1000) break;
}
const stats = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y),
    q = (p: number) => s[Math.floor((s.length - 1) * p)];
  return { n: s.length, min: s[0], p50: q(0.5), p90: q(0.9), p99: q(0.99), max: s.at(-1) };
};
if (process.env.ROWS) (await import('node:fs')).writeFileSync(process.env.ROWS, JSON.stringify(rows));
export const result = {
  room,
  since,
  every,
  unread,
  failedTicks: fails.filter((f) => !f.bell).length,
  failedTickCu: stats(fails.filter((f) => !f.bell && f.cu).map((f) => f.cu)),
  ticks: stats(ticks),
  bells: stats(bells),
  failed: fails.length,
  fails: fails.slice(0, 5),
};
console.log(JSON.stringify(result));
