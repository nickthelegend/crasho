// Magic Action escrows (who pays for the settle action on Solana): balance per authority, optional top-up.
//   npx tsx scripts/dev/escrow.ts                     show the keeper's and the host's escrows
//   CRASHO_HOST_KEY=.keys/devnet-host.json npx tsx scripts/dev/escrow.ts --top-up 0.05
import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from '@solana/web3.js';
import { createTopUpEscrowInstruction, escrowPdaFromEscrowAuthority } from '@magicblock-labs/ephemeral-rollups-sdk';
import { readFileSync } from 'node:fs';
import { P } from '../../sdk/src/index.ts';

const base = new Connection(process.env.CRASHO_BASE_URL ?? 'https://rpc.magicblock.app/devnet', 'confirmed');
const HOST = new PublicKey('4H2h46CbM1TqEFwro6U3N2Dih7BiaZeqxf6LeJ32MFFg');
const who: [string, PublicKey][] = [['keeper', P.keeper], ['host', HOST]];
const i = process.argv.indexOf('--top-up');
const top = i > 0 ? Number(process.argv[i + 1]) : 0;
const payer = top ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_HOST_KEY ?? '.keys/devnet-host.json', 'utf8')))) : null;
for (const [name, auth] of who) {
  const escrow = escrowPdaFromEscrowAuthority(auth, 255);
  let bal = await base.getBalance(escrow);
  if (payer && bal < (top * 1e9) / 2) {
    const sig = await sendAndConfirmTransaction(base, new Transaction().add(createTopUpEscrowInstruction(escrow, auth, payer.publicKey, Math.round(top * 1e9), 255)), [payer], { commitment: 'confirmed' });
    console.log(`${name}: topped up ${top} SOL (${sig.slice(0, 12)}…)`);
    bal = await base.getBalance(escrow);
  }
  console.log(`${name} ${auth.toBase58()} escrow ${escrow.toBase58()} ${(bal / 1e9).toFixed(4)} SOL`);
}
process.exit(0);
