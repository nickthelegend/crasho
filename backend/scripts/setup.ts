/**
 * One-time CRASHO setup on a cluster (idempotent):
 *   initialize config (host, rollup validator, VRF queues, match length, rollup slot time)
 *   create the crank keeper, fund it, delegate it to the rollup so it can schedule and pay for ticks
 *   create the Market (oracle history every room reads) and delegate it to the rollup (the server schedules its crank)
 *
 *   CRASHO_HOST_KEY=.keys/devnet-host.json npx tsx scripts/setup.ts
 */
import { createTopUpEscrowInstruction, escrowPdaFromEscrowAuthority } from '@magicblock-labs/ephemeral-rollups-sdk';
import { BN } from '@coral-xyz/anchor';
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { CrashoClient, ER_VRF_QUEUE, P, VRF_QUEUE } from '../sdk/src/index.ts';

const BASE_URL = process.env.CRASHO_BASE_URL ?? 'https://rpc.magicblock.app/devnet';
const ER_URL = process.env.CRASHO_ER_URL ?? 'https://devnet-tee.magicblock.app';
/** MagicBlock's devnet TEE validator (the rollup at devnet-tee.magicblock.app). */
const ER_VALIDATOR = new PublicKey(process.env.CRASHO_ER_VALIDATOR ?? 'MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo');
const MATCH_SECS = Number(process.env.CRASHO_MATCH_SECS ?? 300);
/** devnet-tee produces a block every ~10 ms (measured: 235 slots in 2.34 s). */
const SLOT_MS = Number(process.env.CRASHO_SLOT_MS ?? 10);

const host = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_HOST_KEY ?? '.keys/devnet-host.json', 'utf8'))));
const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: host });
const m = c.program.methods as any;

const cfg = await c.base.getAccountInfo(P.config);
if (!cfg) {
  const ix = await m.initialize(host.publicKey, ER_VALIDATOR, VRF_QUEUE, ER_VRF_QUEUE, MATCH_SECS, SLOT_MS)
    .accountsPartial({ admin: host.publicKey, config: P.config,programData:P.programData }).instruction();
  console.log('initialize', await c.sendBase(new Transaction().add(ix), [host]));
} else {
  const ix = await m.updateConfig(host.publicKey, ER_VALIDATOR, VRF_QUEUE, ER_VRF_QUEUE, MATCH_SECS, SLOT_MS, false,host.publicKey)
    .accountsPartial({ admin: host.publicKey, config: P.config,pending:P.pending }).instruction();
  console.log('proposed config, apply after 24h', await c.sendBase(new Transaction().add(ix), [host]));
}

const keeper = await c.base.getAccountInfo(P.keeper);
if (!keeper) {
  const ix = await m.initKeeper(new BN(0.2e9)).accountsPartial({ admin: host.publicKey, config: P.config, keeper: P.keeper }).instruction();
  console.log('init_keeper', await c.sendBase(new Transaction().add(ix), [host]));
}
const k2 = await c.base.getAccountInfo(P.keeper);
if (k2 && k2.owner.equals(c.program.programId)) {
  const ix = await m.delegateKeeper().accountsPartial({ admin: host.publicKey, config: P.config, keeper: P.keeper }).instruction();
  console.log('delegate_keeper', await c.sendBase(new Transaction().add(ix), [host]));
}
const market = await c.base.getAccountInfo(P.market);
if (!market) {
  const ix = await m.initMarket().accountsPartial({ admin: host.publicKey, config: P.config, market: P.market }).instruction();
  console.log('init_market', await c.sendBase(new Transaction().add(ix), [host]));
}
const m2 = await c.base.getAccountInfo(P.market);
if (m2 && m2.owner.equals(c.program.programId)) {
  const ix = await m.delegateMarket().accountsPartial({ admin: host.publicKey, config: P.config, market: P.market }).instruction();
  console.log('delegate_market', await c.sendBase(new Transaction().add(ix), [host]));
}
const t0 = Date.now();
while (Date.now() - t0 < 30_000) {
  const onEr = await c.er.getAccountInfo(P.keeper);
  if (onEr?.owner.equals(c.program.programId)) {
    console.log(`keeper ${P.keeper.toBase58()} live on the rollup with ${(onEr.lamports / 1e9).toFixed(3)} SOL`);
    break;
  }
  await new Promise((r) => setTimeout(r, 1000));
}
// Magic Action escrows: the settle action at the bell runs on Solana and is paid from the escrow of whoever schedules it
// (the keeper's crank, or the host's end_by_host). Without a balance the action never runs and settlement falls back to
// the server doing it by hand.
for (const auth of [P.keeper, host.publicKey]) {
  const escrow = escrowPdaFromEscrowAuthority(auth, 255);
  if ((await c.base.getBalance(escrow)) < 0.02e9) {
    const ix = createTopUpEscrowInstruction(escrow, auth, host.publicKey, 0.05e9, 255);
    console.log(`top_up_escrow ${auth.toBase58().slice(0, 6)}`, await c.sendBase(new Transaction().add(ix), [host]));
  }
}
const conf = await c.config();
console.log({
  program: c.program.programId.toBase58(), config: P.config.toBase58(), host: conf.host.toBase58(),
  erValidator: conf.erValidator.toBase58(), matchSecs: conf.matchSecs, slotMs: conf.slotMs, market: P.market.toBase58(),
  marketOnRollup: !!(await c.er.getAccountInfo(P.market))?.owner.equals(c.program.programId),
});
