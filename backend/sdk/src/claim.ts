import { Buffer } from 'buffer';
import { Transaction, PublicKey, SYSVAR_CLOCK_PUBKEY } from '@solana/web3.js';
import {
  createAssociatedTokenAccountIdempotentInstruction as createAta,
  getAssociatedTokenAddressSync as ata,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import { sha256 } from '@noble/hashes/sha2';
import { P, PROGRAM_ID, type CrashoClient } from './index.ts';
// Anyone can pay fees after the ten-minute head start. The program derives the
// actual recipient, mint, amount and consumption bit from the settled record.
export async function claimPrize(
  c: CrashoClient,
  id: number,
  seat: number,
  player: PublicKey,
  payer: PublicKey,
  mint: PublicKey,
) {
  const target = ata(mint, player);
  const redeem = await (c.program.methods as any)
    .redeem(seat, true)
    .accountsPartial({ payer, policy: P.policy, receipt: P.awards(P.room(id)) })
    .remainingAccounts(
      [ata(mint, P.policy, true), target, P.policy, TOKEN_PROGRAM_ID, P.pool, P.config].map((pubkey, i) => ({
        pubkey,
        isSigner: false,
        isWritable: i < 2 || i === 4,
      })),
    )
    .instruction();
  return new Transaction().add(createAta(payer, target, player, mint), redeem);
}

export async function reserveQuote(
  c: CrashoClient,
  id: number,
  seat: number,
  feePayer?: PublicKey,
  includeTransaction = true,
) {
  if (!Number.isSafeInteger(id) || id < 0 || !Number.isInteger(seat) || seat < 0 || seat > 7)
    throw Error('Invalid seat');
  const room = P.room(id),
    receipt = P.awards(room);
  const [a, p, clock] = await c.base.getMultipleAccountsInfo(
    [receipt, P.policy, SYSVAR_CLOCK_PUBKEY],
    'finalized',
  );
  const header = (name: string) => Buffer.from(sha256(Buffer.from('account:' + name))).subarray(0, 8);
  if (
    !a?.owner.equals(PROGRAM_ID) ||
    !p?.owner.equals(PROGRAM_ID) ||
    !clock ||
    !a.data.subarray(0, 8).equals(header('Entitlements')) ||
    !p.data.subarray(0, 8).equals(header('Policy')) ||
    a.data.length < 489 ||
    a.data[48] !== 3 ||
    !a.data.subarray(8, 40).equals(room.toBuffer())
  )
    throw Error('No settled reserve');
  const award = a.data.subarray(49 + 54 * seat),
    owner = new PublicKey(award.subarray(0, 32)),
    mint = new PublicKey(p.data.subarray(40, 72));
  if (owner.equals(PublicKey.default) || award[32] !== seat) throw Error('Unknown beneficiary');
  const payer = feePayer ?? owner;
  if (!PublicKey.isOnCurve(payer.toBytes())) throw Error('Invalid fee payer');
  const unlockAt = Number(a.data.readBigInt64LE(481)),
    now = Number(clock.data.readBigInt64LE(32)),
    pending = award[53] & 2 ? 0 : award[50];
  const result = {
    id,
    seat,
    receipt: String(receipt),
    owner: String(owner),
    payer: String(payer),
    mint: String(mint),
    vault: String(ata(mint, P.policy, true)),
    destination: String(ata(mint, owner)),
    pending,
    unlockAt,
    now,
    label: 'Devnet WEN · no cash value',
  };
  if (!includeTransaction || !pending || now < unlockAt) return { ...result, tx: null };
  const t = await claimPrize(c, id, seat, owner, payer, mint);
  const recent = await c.base.getLatestBlockhash('confirmed');
  t.feePayer = payer;
  t.recentBlockhash = recent.blockhash;
  return {
    ...result,
    ...recent,
    tx: t.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64'),
  };
}
