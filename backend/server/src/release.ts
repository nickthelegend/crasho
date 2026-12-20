import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { PublicKey } from '@solana/web3.js';
import { P, PROGRAM_ID, ER_VRF_QUEUE, VRF_QUEUE, FEEDS, type CrashoClient } from '../../sdk/src/index.ts';
import idl from '../../sdk/src/idl/crasho.json' with { type: 'json' };
export const hash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
export function executable(data: Buffer) {
  let end = data.length;
  while (end && !data[end - 1]) end--;
  if (data.readUInt32LE(0) !== 0x464c457f || data.readUInt32LE(48) !== 3) throw Error('Expected SBPF v3');
  return hash(data.subarray(0, end));
}
export const idlHash = hash(JSON.stringify(idl));
import { checkApproval, type Manifest } from '../../sdk/src/manifest.ts';
export type { Manifest };
export async function verifyRelease(c: CrashoClient) {
  const m: Manifest = JSON.parse(readFileSync(process.env.CRASHO_RELEASE || 'release.json', 'utf8'));
  if (
    m.program !== String(PROGRAM_ID) ||
    !Number.isSafeInteger(m.slot) ||
    m.slot <= 0 ||
    m.idlHash !== idlHash ||
    !/^[0-9a-f]{40}$/.test(m.commit)
  )
    throw Error('Invalid release manifest');
  const id = await PublicKey.createWithSeed(
    PublicKey.findProgramAddressSync([], PROGRAM_ID)[0],
    'anchor:idl',
    PROGRAM_ID,
  );
  const [published, config] = await Promise.all([c.base.getAccountInfo(id, 'finalized'), c.config()]);
  if (
    !published?.owner.equals(PROGRAM_ID) ||
    hash(
      JSON.stringify(
        JSON.parse(inflateSync(published.data.subarray(44, 44 + published.data.readUInt32LE(40))).toString()),
      ),
    ) !== idlHash
  )
    throw Error('Published IDL mismatch');
  if (
    !config.host.equals(c.wallet.publicKey) ||
    !config.vrfQueue.equals(VRF_QUEUE) ||
    !config.erVrfQueue.equals(ER_VRF_QUEUE) ||
    String(config.erValidator) !== 'MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo' ||
    config.matchSecs !== 300 ||
    config.slotMs !== 10 ||
    !config.solFeed.equals(FEEDS[0]) ||
    Number(config.maxPriceAge) !== 30 ||
    config.devHour
  )
    throw Error('Unexpected devnet Config');
  // Base layer: the upgradeable ProgramData is the source of truth (slot, bytes, signing authority).
  const a = await c.base.getAccountInfo(P.programData, 'finalized');
  if (
    !a ||
    String(a.owner) !== 'BPFLoaderUpgradeab1e11111111111111111111111' ||
    a.data.readUInt32LE() !== 3 ||
    Number(a.data.readBigUInt64LE(4)) !== m.slot ||
    executable(a.data.subarray(45)) !== m.programHash
  )
    throw Error('Runtime hash or deployment slot mismatch');
  if (a.data[12] !== 1) throw Error('Release authority unavailable');
  await checkApproval(c.base,m,a.data.subarray(13,45));
  // Rollup: MagicBlock loads the program into its bank as a LoaderV4 account holding the ELF. Its cloned
  // ProgramData copy is not what runs and can lag an upgrade, so hash the executable the rollup actually runs.
  const er = await c.er.getAccountInfo(PROGRAM_ID, 'confirmed');
  if (!er?.executable || String(er.owner) !== 'LoaderV411111111111111111111111111111111111' || executable(er.data) !== m.programHash)
    throw Error('Rollup executable does not match the signed release');
  return m;
}
