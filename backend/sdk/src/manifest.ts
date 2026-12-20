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
