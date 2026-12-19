// Brings a room abandoned by a crashed server home: waits for its bell, settles, releases its Homes, avatars and
// secret, closes it.   CRASHO_HOST_KEY=.keys/devnet-host.json npx tsx scripts/dev/recover-room.ts <roomId>
import { Keypair } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { CrashoClient } from '../../sdk/src/index.ts';
import { Products } from '../../server/src/products.ts';
import { Host } from '../../server/src/host.ts';

const id = Number(process.argv[2]);
if (!Number.isInteger(id)) throw new Error('usage: recover-room.ts <roomId>');
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_HOST_KEY ?? '.keys/devnet-host.json', 'utf8'))));
const c = await CrashoClient.connect({
  baseUrl: process.env.CRASHO_BASE_URL ?? 'https://rpc.magicblock.app/devnet',
  erUrl: process.env.CRASHO_ER_URL ?? 'https://devnet-tee.magicblock.app',
  wallet: kp,
});
const products=new Products(c, process.env.CRASHO_DATA_DIR ?? './data', (await c.config()).erValidator);
await products.wen.check();
await products.ranks.load();
console.log('settled', await new Host(c, kp, products).recover(id));
await products.flush();
process.exit(0);
