// Schedules (or tops up) the 1 Hz market crank on the rollup and opens the season Weeks, as the server does at start:
//   CRASHO_HOST_KEY=.keys/devnet-host.json npx tsx scripts/dev/market-crank.ts [--force]
import { Keypair } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { CrashoClient } from '../../sdk/src/index.ts';
import { Host } from '../../server/src/host.ts';

const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_HOST_KEY ?? '.keys/devnet-host.json', 'utf8'))));
const c = await CrashoClient.connect({
  baseUrl: process.env.CRASHO_BASE_URL ?? 'https://rpc.magicblock.app/devnet',
  erUrl: process.env.CRASHO_ER_URL ?? 'https://devnet-tee.magicblock.app',
  wallet: kp,
});
const h = new Host(c, kp);
console.log(await h.ensureMarketCrank(process.argv.includes('--force')));
await h.ensureWeeks();
process.exit(0);
