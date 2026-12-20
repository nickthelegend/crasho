import { Buffer } from 'buffer';
import {
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  Ed25519Program,
  SYSVAR_INSTRUCTIONS_PUBKEY,
} from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2';
import { PROGRAM_ID, P } from './index.ts';
import bs58 from 'bs58';

export type Order = {
  id: string;
  sponsor: string;
  treasury: string;
  start: number;
  expires: number;
  memo: string;
  room?: number;
  pair?: string;
  first?: number;
};
const disc = (name: string) => Buffer.from(sha256(Buffer.from('global:' + name))).subarray(0, 8);
const number = (v: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(v));
  return b;
};
const key = (pubkey: PublicKey, isWritable = false, isSigner = false) => ({ pubkey, isWritable, isSigner });
export const nightKey = (q: Pick<Order, 'id' | 'sponsor'>) =>
  PublicKey.findProgramAddressSync(
    [Buffer.from('night'), new PublicKey(q.sponsor).toBuffer(), Buffer.from(q.id, 'hex')],
    PROGRAM_ID,
  )[0];
const digest = (q: Order) => Buffer.from(sha256(Buffer.from(q.memo)));
export const placed = (q: Order, owner: string) =>
  Buffer.from(
    sha256(
      Buffer.concat([
        Buffer.from('crasho/placed/browser/v2'),
        nightKey(q).toBuffer(),
        P.room(q.room!).toBuffer(),
        digest(q),
        new PublicKey(owner).toBuffer(),
      ]),
    ),
  );
export function fund(q: Order) {
  const tx = new Transaction();
  const dates = q.pair
    ? [q, { ...q, id: q.pair, start: q.start === q.first ? q.first! + 604800 : q.first! }].sort(
        (x, y) => x.start - y.start,
      )
    : [q];
  for (const d of dates)
    tx.add(
      new TransactionInstruction({
        programId: PROGRAM_ID,
        keys: [
          key(new PublicKey(d.sponsor), true, true),
          key(new PublicKey(d.treasury)),
          key(nightKey(d), true),
          key(SystemProgram.programId),
        ],
        data: Buffer.concat([
          disc('fund_night'),
          Buffer.from(d.id, 'hex'),
          number(d.start),
          number(d.expires),
          digest(d),
        ]),
      }),
    );
  return tx.add(
    new TransactionInstruction({
      programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
      keys: [],
      data: Buffer.from(q.memo),
    }),
  );
}
export const refundNight = (q: Pick<Order, 'id' | 'sponsor'>) =>
  new Transaction().add(
    new TransactionInstruction({
      programId: PROGRAM_ID,
      keys: [key(nightKey(q), true), key(new PublicKey(q.sponsor), true)],
      data: disc('refund_night'),
    }),
  );
export function deliverNight(q: Order, reports: { owner: string; signer: string; signature: string }[]) {
  if (reports.length !== 2) throw Error('Two browser reports required');
  const tx = new Transaction();
  for (const r of reports)
    tx.add(
      Ed25519Program.createInstructionWithPublicKey({
        publicKey: new PublicKey(r.signer).toBytes(),
        signature: bs58.decode(r.signature),
        message: placed(q, r.owner),
      }),
    );
  return tx.add(
    new TransactionInstruction({
      programId: PROGRAM_ID,
      keys: [
        key(nightKey(q), true),
        key(new PublicKey(q.treasury), true),
        key(P.awards(P.room(q.room!))),
        ...reports.map((r) => key(P.sessionToken(new PublicKey(r.signer), new PublicKey(r.owner)))),
        key(SYSVAR_INSTRUCTIONS_PUBKEY),
      ],
      data: disc('deliver_night'),
    }),
  );
}
