// Is the local build (target/deploy/crasho.so) the program devnet and the rollup actually run? The rollup keeps its
// own copy of the program; a deploy from another checkout silently swaps it.   npx tsx scripts/dev/program-check.ts
import { Connection, PublicKey } from '@solana/web3.js';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const PID = new PublicKey('CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN');
const [pd] = PublicKey.findProgramAddressSync([PID.toBuffer()], new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111'));
const local = readFileSync('target/deploy/crasho.so');
const h = (b: Buffer) => createHash('sha256').update(b).digest('hex').slice(0, 16);
for (const [name, url] of [['devnet', 'https://rpc.magicblock.app/devnet'], ['rollup', 'https://devnet-tee.magicblock.app']]) {
  const info = await new Connection(url, 'confirmed').getAccountInfo(pd);
  console.log(name, 'slot', info!.data.readBigUInt64LE(4).toString(), 'v2 build live:', h(info!.data.subarray(45, 45 + local.length)) === h(local));
}
process.exit(0);
