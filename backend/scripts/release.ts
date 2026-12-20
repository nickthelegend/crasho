// Offline. Supply the FINALIZED upgrade slot and the reviewed build's full commit.
import { readFileSync } from 'node:fs';
import { executable, idlHash } from '../server/src/release.ts';
import { PROGRAM_ID } from '../sdk/src/index.ts';
import { releaseMessage } from '../sdk/src/manifest.ts';
const [slot, commit, signature] = process.argv.slice(2);
if (!/^[1-9]\d+$/.test(slot) || !/^[0-9a-f]{40}$/.test(commit))
  throw Error('Usage: release.ts SLOT FULL_COMMIT');
const manifest = {
  program: String(PROGRAM_ID),
  slot: Number(slot),
  commit,
  idlHash,
  programHash: executable(readFileSync('target/deploy/crasho.so')),
  flags: 'platform-tools v1.56 --arch v3 -Zremap-cwd-prefix= -C link-arg=-z -C link-arg=defs',
};
if (signature) console.log(JSON.stringify({ ...manifest, signature }, null, 2));
else process.stdout.write(releaseMessage(manifest));
