import { Keypair } from '@solana/web3.js';
import { CrashoClient, P } from '../../sdk/src/index.ts';
const c = await CrashoClient.connect({ baseUrl: 'https://rpc.magicblock.app/devnet', erUrl: 'https://devnet-tee.magicblock.app', wallet: Keypair.generate() });
for (const id of [0, 1]) {
  const info = await c.base.getAccountInfo(P.room(id));
  if (!info) { console.log(id, 'none'); continue; }
  const r: any = c.program.coder.accounts.decode('room', info.data);
  console.log(id, 'len', info.data.length, 'keys', Object.keys(r).join(','));
  console.log(' status', r.status, 'vrfPending', r.vrfPending, 'seed', Buffer.from(r.seed).toString('hex').slice(0, 16));
}
