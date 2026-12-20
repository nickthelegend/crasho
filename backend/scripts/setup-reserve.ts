// Explicit operator action, devnet only. Revocation is permanent.
import { readFileSync } from 'node:fs';
import { Keypair } from '@solana/web3.js';
import { CrashoClient } from '../sdk/src/index.ts';
import { Wen } from '../server/src/wen.ts';
import { baseUrl, erUrl } from './guest.ts';
import { DEVNET } from '../server/src/booking.ts';
import { diagnostic } from '../server/src/reliability.ts';

async function main() {
  if (process.argv.length !== 4 || process.argv[3] !== '--revoke-devnet-issuance')
    throw Error('Usage: setup-reserve.ts HOST_PATH --revoke-devnet-issuance');
  const host = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.argv[2], 'utf8'))));
  const c = await CrashoClient.connect({ wallet: host, baseUrl, erUrl });
  if ((await c.base.getGenesisHash()) !== DEVNET) throw Error('Devnet only');
  const config = await c.config();
  if (!config.host.equals(host.publicKey)) throw Error('Wrong operator');
  await new Wen(c, host, config.erValidator).bootstrap();
}
main().catch((e) => {
  console.error(diagnostic(e));
  process.exitCode = 1;
});
