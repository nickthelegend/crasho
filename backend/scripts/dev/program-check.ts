// Is the program devnet runs our local build (target/deploy/crasho.so)? And does the rollup run a build that knows
// v2's instructions? (The rollup's copy of the program-data account can show old bytes while it executes the new
// program, so the rollup is checked by behaviour, the same check the server runs at startup.)
//   CRASHO_HOST_KEY=<path> npx tsx scripts/dev/program-check.ts
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { CrashoClient } from '../../sdk/src/index.ts';
import { Host } from '../../server/src/host.ts';
const PID = new PublicKey('CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN');
const [pd] = PublicKey.findProgramAddressSync([PID.toBuffer()], new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111'));
const local = readFileSync('target/deploy/crasho.so');
const h = (b: Buffer) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const info = await new Connection('https://rpc.magicblock.app/devnet', 'confirmed').getAccountInfo(pd);
console.log('devnet: deployed slot', info!.data.readBigUInt64LE(4).toString(), '| matches local build:', h(info!.data.subarray(45, 45 + local.length)) === h(local));
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_HOST_KEY ?? '.keys/devnet-host.json', 'utf8'))));
const c = await CrashoClient.connect({ baseUrl: 'https://rpc.magicblock.app/devnet', erUrl: 'https://devnet-tee.magicblock.app', wallet: kp });
await new Host(c, kp).checkProgramBuild().then(() => console.log('rollup: knows v2 instructions')).catch((e) => console.log('rollup:', e.message));
process.exit(0);
