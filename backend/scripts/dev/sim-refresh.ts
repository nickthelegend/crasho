// Simulates refresh_prices on the rollup for a room and prints the logs: npx tsx scripts/dev/sim-refresh.ts <roomId> <coin,...>
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { CATALOG, CrashoClient, P } from '../../sdk/src/index.ts';
const host = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync('.keys/devnet-host.json', 'utf8'))));
const c = await CrashoClient.connect({ baseUrl: 'https://rpc.magicblock.app/devnet', erUrl: 'https://devnet-tee.magicblock.app', wallet: host });
const room = P.room(Number(process.argv[2] ?? 4));
const coins = (process.argv[3] ?? '1,2').split(',').map(Number);
const ix = await (c.erProgram.methods as any).refreshPrices().accountsPartial({ room })
  .remainingAccounts(coins.map((i) => ({ pubkey: new PublicKey(CATALOG.coins[i].feed), isSigner: false, isWritable: false }))).instruction();
const tx = new Transaction().add(ix);
tx.feePayer = host.publicKey;
tx.recentBlockhash = (await c.er.getLatestBlockhash()).blockhash;
tx.sign(host);
const sim = await c.er.simulateTransaction(tx);
console.log(JSON.stringify(sim.value.err), '\n' + (sim.value.logs ?? []).join('\n'));
