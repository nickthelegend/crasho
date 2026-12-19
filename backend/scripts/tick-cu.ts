// Samples recent keeper Tick transactions on the rollup and prints their compute use (p50/p90/max). Uses a throwaway
// keypair for the TEE auth token; the token is never printed.

import { Connection, Keypair } from '@solana/web3.js';
import nacl from 'tweetnacl';
import { getAuthToken } from '@magicblock-labs/ephemeral-rollups-sdk';
import { P } from '../sdk/src/index.ts';
const url = process.env.ER || 'https://devnet-tee.magicblock.app';
const kp = Keypair.generate();
const { token } = await getAuthToken(url, kp.publicKey, async (m: Uint8Array) => nacl.sign.detached(m, kp.secretKey));
const c = new Connection(`${url}?token=${token}`, 'confirmed');
let before: string | undefined; const cus: number[] = []; const fails: any[] = [];
for (let page = 0; page < 6; page++) {
  const sigs = await c.getSignaturesForAddress(P.keeper, { limit: 200, before }).catch((e) => { console.log('sigs error', String(e).replace(/token=[^&\s]+/g,'token=…').slice(0,200)); return []; });
  if (!sigs.length) break; before = sigs.at(-1)!.signature;
  for (const s of sigs.filter((_, i) => i % 4 === 0)) {
    const tx = await c.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null);
    const logs = tx?.meta?.logMessages ?? [];
    if (!logs.some((l) => l.includes('Instruction: Tick'))) continue;
    const m = logs.map((l) => l.match(/CF654PLX\w+ consumed (\d+) of/)).find(Boolean);
    if (m) (tx!.meta!.err ? fails : cus).push(+m[1]);
  }
  console.log('page', page, 'ticks sampled', cus.length, 'fails', fails.length);
}
cus.sort((a, b) => a - b);
const q = (p: number) => cus[Math.floor((cus.length - 1) * p)];
console.log(JSON.stringify({ n: cus.length, min: cus[0], p50: q(0.5), p90: q(0.9), p99: q(0.99), max: cus.at(-1), fails: fails.length, failCUs: fails.slice(0,5) }));
