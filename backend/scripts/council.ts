// Offline instruction export. No RPC, wallet, blockhash or transaction submission.
import { readFileSync } from 'node:fs';
import { BorshInstructionCoder, BN, type Idl } from '@coral-xyz/anchor';
import { PublicKey, SystemProgram } from '@solana/web3.js';
import { P, PROGRAM_ID } from '../sdk/src/index.ts';
import { releaseDigest, type Manifest } from '../sdk/src/manifest.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };
import assert from 'node:assert/strict';
const [operation, ...args] = process.argv.slice(2);
const coder = new BorshInstructionCoder(idl as Idl);
function emit(name: string, keys: PublicKey[], data: object) {
  const def = idl.instructions.find((x) => x.name === name)!;
  assert.equal(keys.length, def.accounts.length);
  console.log(
    JSON.stringify(
      {
        programId: String(PROGRAM_ID),
        name,
        keys: def.accounts.map((a, i) => ({
          name: a.name,
          pubkey: String(keys[i]),
          isSigner: 'signer' in a && a.signer === true,
          isWritable: !keys[i].equals(PROGRAM_ID) && 'writable' in a && a.writable === true,
        })),
        dataBase64: coder.encode(name, data).toString('base64'),
      },
      null,
      2,
    ),
  );
}
if (operation === 'init') {
  assert.equal(args.length, 4, 'init ADMIN REVIEWER1 REVIEWER2 REVIEWER3');
  const [admin, ...reviewers] = args.map((s) => new PublicKey(s));
  assert.equal(new Set(reviewers.map(String)).size, 3);
  emit('init_council', [admin, P.config, P.council, SystemProgram.programId], { reviewers });
} else {
  const m: Manifest = JSON.parse(readFileSync(args.shift()!, 'utf8'));
  assert(
    m.program === String(PROGRAM_ID) &&
      Number.isSafeInteger(m.slot) &&
      m.slot > 0 &&
      /^[a-f0-9]{40}$/.test(m.commit),
  );
  const digest = releaseDigest(m),
    release = P.release(digest);
  if (operation === 'approve') {
    assert.equal(args.length, 4, 'approve MANIFEST PAYER REVIEWER1 REVIEWER2 TARGET_LOADER_AUTHORITY');
    const authority = new PublicKey(args.pop()!);
    assert.notEqual(args[1], args[2]);
    emit(
      'approve_release',
      [...args.map((s) => new PublicKey(s)), P.council, P.programData, release, SystemProgram.programId],
      { digest: [...digest], slot: new BN(m.slot), authority },
    );
  } else {
    assert(operation === 'activate' && args.length <= 1, 'activate MANIFEST [PREVIOUS_RELEASE_PDA]');
    emit(
      'activate_release',
      [P.council, release, P.programData, args.length ? new PublicKey(args[0]) : PROGRAM_ID],
      {},
    );
  }
}
