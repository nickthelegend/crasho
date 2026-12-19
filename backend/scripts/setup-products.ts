// Operator only. The sole argument is a path on the devnet host.
import { readFileSync } from 'node:fs';
import { Keypair } from '@solana/web3.js';
import { CrashoClient } from '../sdk/src/index.ts';
import { Rankings } from '../server/src/soar.ts';
import { Wen } from '../server/src/wen.ts';
import { diagnostic } from '../server/src/reliability.ts';

async function setup() {
  if (process.argv.length !== 3) throw Error('Usage: setup-products.ts HOST_KEYPAIR_PATH');
  let host: Keypair;
  try {
    host = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.argv[2], 'utf8'))));
  } catch {
    throw Error('Cannot read host keypair file');
  }
  const c = await CrashoClient.connect({
    baseUrl: 'https://rpc.magicblock.app/devnet',
    erUrl: 'https://devnet-tee.magicblock.app',
    wallet: host,
  });
  const cfg = await c.config();
  if (
    !cfg.host.equals(host.publicKey) ||
    (await c.base.getGenesisHash()) !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
  )
    throw Error('Expected Config host on devnet');
  const wen = new Wen(c, host, cfg.erValidator),
    soar = new Rankings(c, host);
  await wen.check(true);
  console.log('WEN mint', String(wen.mint));
  await soar.load(true);
  console.log(
    'SOAR game',
    String(soar.game),
    Array.from(soar.boards, ([n, b]) => [n, String(b)]),
  );
}
setup().catch((e) => {
  console.error(diagnostic(e));
  process.exitCode = 1;
});
