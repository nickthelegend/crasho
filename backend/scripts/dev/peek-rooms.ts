// Where rooms are and in what state: npx tsx scripts/dev/peek-rooms.ts <fromId> [toId]
import { Keypair } from '@solana/web3.js';
import { CrashoClient, P } from '../../sdk/src/index.ts';

const from = Number(process.argv[2] ?? 0);
const to = Number(process.argv[3] ?? from);
const c = await CrashoClient.connect({ baseUrl: 'https://rpc.magicblock.app/devnet', erUrl: 'https://devnet-tee.magicblock.app', wallet: Keypair.generate() });
console.log('config.rooms', (await c.config()).rooms.toString());
for (let id = from; id <= to; id++) {
  const [base, er] = await Promise.all([c.room(P.room(id), 'base').catch(() => null), c.room(P.room(id), 'er').catch(() => null)]);
  const owner = (await c.base.getAccountInfo(P.room(id)))?.owner.toBase58().slice(0, 6) ?? '-';
  console.log(id, 'solana', base?.status ?? 'none', `(owner ${owner})`, 'rollup', er?.status ?? 'none', er ? `ends ${new Date(er.endsAt * 1000).toISOString().slice(11, 19)} points ${er.points.join(',')}` : '');
}
process.exit(0);
