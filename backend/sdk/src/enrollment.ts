import { Buffer } from 'buffer';
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';

export const SOAR = new PublicKey('SoarNNzwQHMwcfdkdLc6kvbkoMSxcHy89gTHrjhJYkk');
const pda = (seed: string, ...keys: PublicKey[]) =>
  PublicKey.findProgramAddressSync([Buffer.from(seed), ...keys.map((k) => k.toBuffer())], SOAR)[0];

// Mirror only SOAR's two user-signed instructions. Never sign a server-supplied
// arbitrary instruction, metadata URI, token transfer or update authority.
export function validateEnrollment(tx: Transaction, owner: PublicKey) {
  if (tx.instructions.length === 1) return; // legacy sponsor
  const payer = tx.feePayer!;
  const player = pda('player', owner);
  const ixs = tx.instructions.slice(1);
  const expected = new Transaction({ feePayer: payer, recentBlockhash: tx.recentBlockhash }).add(
    tx.instructions[0],
  );
  function append(keys: PublicKey[], writable: PublicKey, data: Buffer) {
    expected.add(
      new TransactionInstruction({
        programId: SOAR,
        data,
        keys: [payer, owner, player, ...keys, SystemProgram.programId].map((pubkey) => ({
          pubkey,
          isSigner: pubkey.equals(payer) || pubkey.equals(owner),
          isWritable: pubkey.equals(payer) || pubkey.equals(writable),
        })),
      }),
    );
  }
  if (ixs[0]?.keys.length === 4) {
    ixs.shift();
    append(
      [],
      player,
      Buffer.concat([
        Buffer.from([79, 249, 88, 177, 220, 62, 56, 128, 6, 0, 0, 0]),
        Buffer.from('CRASHO'),
        PublicKey.default.toBuffer(),
      ]),
    );
  }
  if (!ixs.length || ixs.length > 2) throw Error('Unexpected SOAR enrollment count');
  for (const ix of ixs) {
    const game = ix.keys[3]?.pubkey,
      board = ix.keys[4]?.pubkey;
    if (!game || !board) throw Error('Missing SOAR game or leaderboard');
    const list = pda('player-scores-list', player, board);
    append([game, board, list], list, Buffer.from([242, 146, 194, 234, 234, 145, 228, 42]));
  }
  if (!tx.serializeMessage().equals(expected.serializeMessage()))
    throw Error('Unexpected SOAR enrollment instructions');
}
