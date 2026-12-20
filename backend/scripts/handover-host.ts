/**
 * Moves the CRASHO host role (matchmaker, room host, bots) to a new public key, e.g. a wallet generated on the VPS that
 * never leaves it. The admin keeps every other config field. It also funds the new host for sponsored sessions and room
 * rent, and tops up its Magic Action escrow so the bell settlement it schedules can run.
 *
 *   CRASHO_ADMIN_KEY=<path> NEW_HOST=<pubkey> [FUND_SOL=3] npx tsx scripts/handover-host.ts
 */
import { createTopUpEscrowInstruction, escrowPdaFromEscrowAuthority } from '@magicblock-labs/ephemeral-rollups-sdk';
import { Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { CrashoClient, P } from '../sdk/src/index.ts';

const need = (k: string) => process.env[k] ?? (() => { throw new Error(`Setup required: set ${k}`); })();
const BASE_URL = process.env.CRASHO_BASE_URL ?? 'https://rpc.magicblock.app/devnet';
const ER_URL = process.env.CRASHO_ER_URL ?? 'https://devnet-tee.magicblock.app';
const admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(need('CRASHO_ADMIN_KEY'), 'utf8'))));
const next = new PublicKey(need('NEW_HOST'));
const fund = Math.round(Number(process.env.FUND_SOL ?? 3) * 1e9);

const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: admin });
const conf = await c.config();
if (!conf.admin.equals(admin.publicKey)) throw new Error(`CRASHO_ADMIN_KEY is not the config admin ${conf.admin.toBase58()}`);
const m = c.program.methods as any;
const tx = new Transaction();
if (!conf.host.equals(next))
  tx.add(await m.updateConfig(next, conf.erValidator, conf.vrfQueue, conf.erVrfQueue, conf.matchSecs, conf.slotMs, conf.devHour,conf.admin)
    .accountsPartial({ admin: admin.publicKey, config: P.config,pending:P.pending }).instruction());
const have = await c.base.getBalance(next);
if (have < fund) tx.add(SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: next, lamports: fund - have }));
const escrow = escrowPdaFromEscrowAuthority(next, 255);
if ((await c.base.getBalance(escrow)) < 0.02e9) tx.add(createTopUpEscrowInstruction(escrow, next, admin.publicKey, 0.05e9, 255));
if (tx.instructions.length) console.log('handover', await c.sendBase(tx, [admin]));
const after = await c.config();
console.log({ host: after.host.toBase58(), hostSol: (await c.base.getBalance(next)) / 1e9, escrowSol: (await c.base.getBalance(escrow)) / 1e9 });
