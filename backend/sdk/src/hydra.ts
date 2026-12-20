import { Buffer } from 'buffer';
import { PublicKey } from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2';
import bs58 from 'bs58';
import { P, PROGRAM_ID } from './index.ts';
const hydra = new PublicKey('eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf');
const executor = 'EMArtfJE1Za1Ta9tjjCdXXWQjWnn3E8HmTaf7Lbhtgce';
export function execution(t: any, room: PublicKey, index: number, name: string) {
  const m = t.transaction.message,
    k = m.accountKeys,
    ix = m.instructions[index],
    trigger = m.instructions[index - 1];
  if (
    t.meta.err ||
    !ix ||
    k[ix.programIdIndex] !== String(PROGRAM_ID) ||
    k[ix.accounts[name === 'start_room' ? 3 : 2]] !== String(room)
  )
    return;
  const data = Buffer.from(bs58.decode(ix.data));
  if (!data.subarray(0, 8).equals(Buffer.from(sha256(Buffer.from('global:' + name))).subarray(0, 8))) return;
  if (['start_room', 'arm_bell', 'end_room', 'request_reseed'].includes(name))
    return ix.accounts[0] < m.header.numRequiredSignatures ? 'host' : undefined;
  if (
    !['tick', 'bell', 'crank_reseed'].includes(name) ||
    !trigger ||
    k[ix.accounts[0]] !== String(P.keeper) ||
    k[trigger.programIdIndex] !== String(hydra) ||
    trigger.accounts[1] >= m.header.numRequiredSignatures ||
    k[trigger.accounts[1]] !== executor ||
    !Buffer.from(bs58.decode(trigger.data)).equals(Buffer.from([1]))
  )
    return;
  const source =
    name === 'tick'
      ? room.toBuffer()
      : name === 'bell'
        ? P.secret(room).toBuffer()
        : Buffer.from(sha256(Buffer.concat([Buffer.from('reseed'), room.toBuffer(), data.subarray(8, 10)])));
  const task = Buffer.from(source.subarray(0, 8));
  task[7] &= 127;
  const seed = sha256(Buffer.concat([P.keeper.toBuffer(), task]));
  const address = PublicKey.findProgramAddressSync([Buffer.from('crank'), seed], hydra)[0];
  if (k[trigger.accounts[0]] === String(address)) return 'eHydra';
}
