// Groups a room's recent failed rollup transactions by instruction + error and prints one log per group:
//   npx tsx scripts/dev/er-logs.ts <roomId> [limit]
import { Keypair } from '@solana/web3.js';
import { CrashoClient, P } from '../../sdk/src/index.ts';
const id = Number(process.argv[2] ?? 3);
const c = await CrashoClient.connect({ baseUrl: 'https://rpc.magicblock.app/devnet', erUrl: 'https://devnet-tee.magicblock.app', wallet: Keypair.generate() });
const sigs = await c.er.getSignaturesForAddress(P.room(id), { limit: Number(process.argv[3] ?? 1000) });
const failed = sigs.filter((s) => s.err);
console.log(`room ${id}: ${sigs.length} recent rollup txs, ${failed.length} failed`);
const groups = new Map<string, { n: number; logs: string[]; sig: string }>();
for (let i = 0; i < failed.length; i += 25) {
  const txs = await Promise.all(failed.slice(i, i + 25).map((s) => c.er.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null)));
  txs.forEach((tx, k) => {
    const logs = tx?.meta?.logMessages ?? [];
    const ix = logs.find((l) => l.startsWith('Program log: Instruction:')) ?? '?';
    const err = [...logs].reverse().find((l) => /Error|failed/.test(l)) ?? JSON.stringify(failed[i + k].err);
    const key = `${ix} :: ${err.slice(0, 160)}`;
    const g = groups.get(key) ?? { n: 0, logs: logs.filter((l) => !/consumed|success$/.test(l)), sig: failed[i + k].signature };
    g.n++;
    groups.set(key, g);
  });
}
for (const [key, g] of groups) {
  console.log(`\n=== x${g.n} ${key}\n    e.g. ${g.sig}`);
  if (!/Place|Grab|Step|Yoink|Tag/.test(key)) console.log(g.logs.slice(-18).map((l) => '    ' + l).join('\n'));
}
