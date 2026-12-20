import { Buffer } from 'buffer';
import nacl from 'tweetnacl';
import bs58 from 'bs58';
export type Manifest = {
  program: string;
  slot: number;
  programHash: string;
  idlHash: string;
  commit: string;
  flags: string;
  signature: string;
};
export function releaseMessage(m: Omit<Manifest, 'signature'>) {
  return Buffer.from(
    JSON.stringify(['CRASHO release v1', m.program, m.slot, m.commit, m.programHash, m.idlHash, m.flags]),
  );
}
export function checkSignature(m: Manifest, authority: Uint8Array) {
  if (
    !/^[0-9a-f]{40}$/.test(m.commit) ||
    !m.flags ||
    !m.signature ||
    !nacl.sign.detached.verify(releaseMessage(m), bs58.decode(m.signature), authority)
  )
    throw Error('Invalid release signature');
}

import { PublicKey, type Connection } from '@solana/web3.js';
import { sha256 } from '@noble/hashes/sha2';
import { P, PROGRAM_ID } from './index.ts';
export const releaseDigest = (m: Manifest) => Buffer.from(sha256(releaseMessage(m)));
export async function checkApproval(
  rpc: Connection,
  m: Manifest,
  authority?: Uint8Array,
  interval?: { id: number; open: number; settle: number; release: string },
) {
  const digest = releaseDigest(m),
    key = P.release(digest);
  const [release, receipt] = await rpc.getMultipleAccountsInfo(
    [key, ...(interval ? [P.awards(P.room(interval.id))] : [])],
    'finalized',
  );
  const b = release?.data;
  if (
    !b ||
    b.length !== 168 ||
    !release.owner.equals(PROGRAM_ID) ||
    !b.subarray(0, 8).equals(Buffer.from(sha256(Buffer.from('account:Release'))).subarray(0, 8)) ||
    !b.subarray(8, 40).equals(digest) ||
    Number(b.readBigUInt64LE(40)) !== m.slot ||
    m.program !== String(PROGRAM_ID)
  )
    throw Error('Release approval unavailable');
  const start = Number(b.readBigUInt64LE(56)),
    end = Number(b.readBigUInt64LE(64));
  if (
    !start ||
    start < m.slot ||
    (!interval && end) ||
    (authority && !b.subarray(136, 168).equals(Buffer.from(authority)))
  )
    throw Error('Inactive release');
  if (interval) {
    const a = receipt?.data;
    if (
      !a ||
      a.length !== 545 ||
      !receipt.owner.equals(PROGRAM_ID) ||
      !a.subarray(8, 40).equals(P.room(interval.id).toBuffer()) ||
      !a.subarray(0, 8).equals(Buffer.from(sha256(Buffer.from('account:Entitlements'))).subarray(0, 8)) ||
      ![3, 4].includes(a[48]) ||
      String(key) !== interval.release ||
      !a.subarray(497, 529).equals(digest) ||
      Number(a.readBigUInt64LE(529)) !== interval.open ||
      Number(a.readBigUInt64LE(537)) !== interval.settle ||
      interval.open < start ||
      interval.settle < interval.open ||
      (end && interval.settle >= end)
    )
      throw Error('Room spans an unapproved release');
  }
  // An off-curve governance PDA cannot sign a detached message. Its release
  // is identified by the threshold-approved digest and loader authority.
  if (PublicKey.isOnCurve(b.subarray(136, 168))) checkSignature(m, b.subarray(136, 168));
  return { start, end };
}
