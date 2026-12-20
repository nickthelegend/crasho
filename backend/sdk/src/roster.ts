import { Buffer } from 'buffer';
import { Message, PublicKey } from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { P, PROGRAM_ID } from './index.ts';

export function tieRanks(room: PublicKey, output: Buffer) {
  const seed = sha256(Buffer.concat([Buffer.alloc(32), output])),
    r = [0, 1, 2, 3, 4, 5, 6, 7];
  let n = 8;
  for (let i = 0; i < 256; i++) {
    for (const v of sha256(
      Buffer.concat([Buffer.from('crasho/tie/v5'), room.toBuffer(), seed, Buffer.from([i])]),
    )) {
      if (v >= 256 - (256 % n)) continue;
      const j = v % n;
      [r[n - 1], r[j]] = [r[j], r[n - 1]];
      if (--n === 1) return r;
    }
  }
  throw Error('Invalid shuffle');
}
const tag = (name: string) => Buffer.from(sha256(Buffer.from('global:' + name))).subarray(0, 8);
export function roster(id: number, txs: any[], legacy = false) {
  const room = String(P.room(id));
  const calls = txs.flatMap((t) => {
    if (!t?.meta || t.meta.err) return [];
    const m = t.transaction.message;
    return [...m.instructions, ...(t.meta.innerInstructions ?? []).flatMap((g: any) => g.instructions)]
      .filter((ix) => m.accountKeys[ix.programIdIndex] === String(PROGRAM_ID))
      .map((ix) => ({
        t,
        m,
        keys: ix.accounts.map((i: number) => m.accountKeys[i]),
        b: Buffer.from(bs58.decode(ix.data)),
      }));
  });
  const find = (name: string, at: number) =>
    calls.filter((x) => x.keys[at] === room && x.b.subarray(0, 8).equals(tag(name)));
  const opens = find('open_room', 2),
    settled = find('settle_room', 2),
    joins = find('join_home', 3);
  if (opens.length !== 1 || settled.length !== 1) throw Error('Incomplete opening or settlement evidence');
  const { b, keys, t } = opens[0],
    n = b.readUInt32LE(17);
  if (
    n < 1 ||
    n > 8 ||
    b.length !== 21 + n * 32 ||
    b.readBigUInt64LE(8) !== BigInt(id) ||
    settled[0].t.slot <= t.slot
  )
    throw Error('Incorrect opening');
  const owners = Array.from({ length: n }, (_, i) => bs58.encode(b.subarray(21 + i * 32, 53 + i * 32)));
  if (new Set(owners).size !== n || joins.length !== n) throw Error('Incomplete roster');
  const signers: string[] = [];
  for (const j of joins) {
    const i = j.b[16],
      signer = j.keys[0],
      owner = new PublicKey(owners[i]);
    if (
      i >= n ||
      signers[i] ||
      j.b.readBigUInt64LE(8) !== BigInt(id) ||
      j.keys[1] !== keys[0] ||
      j.keys[4] !== String(P.home(owner)) ||
      j.t.slot < t.slot ||
      j.t.slot > settled[0].t.slot ||
      (signer !== owners[i] && j.keys[5] !== String(P.sessionToken(new PublicKey(signer), owner)))
    )
      throw Error('Join does not match seat');
    for (const who of [signer, keys[0]]) {
      const k = j.m.accountKeys.indexOf(who);
      if (
        k < 0 ||
        k >= j.m.header.numRequiredSignatures ||
        !nacl.sign.detached.verify(
          new Message(j.m).serialize(),
          bs58.decode(j.t.transaction.signatures[k]),
          bs58.decode(who),
        )
      )
        throw Error('Join signature missing');
    }
    signers[i] = signer;
  }
  if (!legacy && !settled[0].keys.includes(String(P.awards(P.room(id)))))
    throw Error('Settlement omits awards');
  return { owners, signers, open: t, settlement: settled[0].t, release: keys[9], host: keys[0] };
}
