// Isolated validator genesis fixture only. Never used by admission or as governance evidence.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { P, PROGRAM_ID } from '../sdk/src/index.ts';
import type { PublicKey } from '@solana/web3.js';
export function localAdmission(dir: string, admin: PublicKey) {
  const digest = createHash('sha256').update('localhost only').digest(),
    release = P.release(digest);
  const fixture = (name: string, pubkey: PublicKey, size: number, fill: (data: Buffer) => void) => {
    const data = Buffer.alloc(size),
      file = join(dir, name + '.json');
    createHash('sha256')
      .update('account:' + name)
      .digest()
      .copy(data, 0, 0, 8);
    fill(data);
    writeFileSync(
      file,
      JSON.stringify({
        pubkey: String(pubkey),
        account: {
          owner: String(PROGRAM_ID),
          executable: false,
          lamports: 5000000,
          rentEpoch: 0,
          data: [data.toString('base64'), 'base64'],
        },
      }),
    );
    return ['--account', String(pubkey), file];
  };
  return [
    ...fixture('Council', P.council, 136, (b) => release.toBuffer().copy(b, 104)),
    ...fixture('Release', release, 168, (b) => {
      digest.copy(b, 8);
      b.writeBigUInt64LE(1n, 56);
      admin.toBuffer().copy(b, 136);
    }),
  ];
}
