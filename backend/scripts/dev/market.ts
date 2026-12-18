// The Market history on the rollup: per coin, the last recorded price and its age, plus the SOL ring fill:
//   npx tsx scripts/dev/market.ts
import { Connection } from '@solana/web3.js';
import { BorshAccountsCoder } from '@coral-xyz/anchor';
import idl from '../../sdk/src/idl/crasho.json' with { type: 'json' };
import { CATALOG, P } from '../../sdk/src/index.ts';

const er = new Connection(process.env.CRASHO_ER_URL ?? 'https://devnet-tee.magicblock.app', 'confirmed');
const info = await er.getAccountInfo(P.market);
if (!info) throw new Error(`Market ${P.market.toBase58()} not on the rollup (run scripts/setup.ts, then start the server)`);
const m = new BorshAccountsCoder(idl as any).decode('Market', info.data);
const now = Math.floor(Date.now() / 1000);
console.log(`market ${P.market.toBase58()} samples ${m.samples.toString()} sol-ring filled ${m.sol.filter((x: any) => !x.isZero()).length}/301`);
CATALOG.coins.forEach((c, i) => {
  const ts = Number(m.ts[i].toString());
  console.log(`${String(i).padStart(2)} ${c.symbol.padEnd(8)} px ${m.px[i].toString().padStart(16)}  age ${ts ? `${now - ts}s` : 'never'}`);
});
