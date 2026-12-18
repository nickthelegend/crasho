// Which of CRASHO's 33 oracle feeds exist on the rollup, and how fresh they are: npx tsx scripts/dev/feeds.ts
import { Keypair, PublicKey } from '@solana/web3.js';
import { CATALOG, CrashoClient } from '../../sdk/src/index.ts';
const c = await CrashoClient.connect({ baseUrl: 'https://rpc.magicblock.app/devnet', erUrl: 'https://devnet-tee.magicblock.app', wallet: Keypair.generate() });
const keys = CATALOG.coins.map((x: any) => new PublicKey(x.feed));
const infos = await c.er.getMultipleAccountsInfo(keys);
const now = Date.now() / 1000;
infos.forEach((info, i) => {
  const coin: any = CATALOG.coins[i];
  if (!info) return console.log(i, coin.ticker ?? coin.symbol ?? '', 'MISSING on rollup');
  // PriceUpdateV2: disc 8, write_authority 32, verification 1(+1), feed_id 32, price i64, conf u64, expo i32, publish_time i64
  const d = info.data;
  const off = d[40] === 1 ? 42 : 41;
  const price = d.readBigInt64LE(off + 32), expo = d.readInt32LE(off + 48), pt = Number(d.readBigInt64LE(off + 52));
  console.log(i, (coin.ticker ?? coin.symbol ?? '').padEnd(9), info.owner.toBase58().slice(0, 6), 'price', price.toString().padStart(14), 'expo', expo, 'age', Math.round(now - pt) + 's');
});
