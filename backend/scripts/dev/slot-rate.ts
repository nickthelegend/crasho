// Rollup slot rate as seen by one avatar's transactions: npx tsx scripts/dev/slot-rate.ts <roomId> <seat>
import { Keypair } from '@solana/web3.js';
import { CrashoClient, P } from '../../sdk/src/index.ts';
const [id, seat] = [Number(process.argv[2] ?? 4), Number(process.argv[3] ?? 0)];
const c = await CrashoClient.connect({ baseUrl: 'https://rpc.magicblock.app/devnet', erUrl: 'https://devnet-tee.magicblock.app', wallet: Keypair.generate() });
const sigs = (await c.er.getSignaturesForAddress(P.avatar(P.room(id), seat), { limit: 200 })).reverse();
const ok = sigs.filter((s) => !s.err);
console.log(`avatar ${seat} of room ${id}: ${sigs.length} txs, ${sigs.length - ok.length} failed`);
for (let i = 1; i < Math.min(ok.length, 25); i++) {
  console.log(`slot +${ok[i].slot - ok[i - 1].slot}  time +${(ok[i].blockTime ?? 0) - (ok[i - 1].blockTime ?? 0)}s`);
}
const span = ok.at(-1)!, first = ok[0];
console.log(`overall: ${span.slot - first.slot} slots over ${(span.blockTime ?? 0) - (first.blockTime ?? 0)} s`);
const failedSeq = sigs.map((s) => (s.err ? 'x' : '.')).join('');
console.log(failedSeq);
