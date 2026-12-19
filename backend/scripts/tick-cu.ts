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
const kp = Keypair.generate();
const { token } = await getAuthToken(url, kp.publicKey, async (m: Uint8Array) => nacl.sign.detached(m, kp.secretKey));
const c = new Connection(`${url}?token=${token}`, 'confirmed');
const rows: { slot: number; time: number; cu: number; bell: boolean; err: boolean; sig: string }[] = [];
const ticks: number[] = [], bells: number[] = [], fails: { cu: number; bell: boolean; sig: string }[] = [];
let before: string | undefined;
pages: for (let page = 0; page < 20; page++) {
  const sigs = await c.getSignaturesForAddress(P.keeper, { limit: 200, before });
  if (!sigs.length) break;
  before = sigs.at(-1)!.signature;
  for (const [i, s] of sigs.entries()) {
    if (since && s.blockTime && s.blockTime < since - 600) break pages; // the list's times run loose; stop well past
    if (i % every) continue;
    const tx = await c.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null);
    if (since && (tx?.blockTime ?? 0) < since) continue;
    const logs = tx?.meta?.logMessages ?? [];
    if (!logs.some((l) => l.includes('Instruction: Tick'))) continue;
    const m = logs.map((l) => l.match(/CF654PLX\w+ consumed (\d+) of/)).find(Boolean);
    if (!m) continue;
    const bell = logs.some((l) => l.startsWith('Program Magic1111'));
    rows.push({ slot: tx!.slot, time: tx!.blockTime ?? 0, cu: +m[1], bell, err: !!tx!.meta!.err, sig: s.signature });
    if (tx!.meta!.err) fails.push({ cu: +m[1], bell, sig: s.signature });
    else (bell ? bells : ticks).push(+m[1]);
  }
}
const stats = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y), q = (p: number) => s[Math.floor((s.length - 1) * p)];
  return { n: s.length, min: s[0], p50: q(0.5), p90: q(0.9), p99: q(0.99), max: s.at(-1) };
};
if (process.env.ROWS) (await import('node:fs')).writeFileSync(process.env.ROWS, JSON.stringify(rows));
console.log(JSON.stringify({ since, ticks: stats(ticks), bells: stats(bells), failed: fails.length, fails: fails.slice(0, 5) }));
