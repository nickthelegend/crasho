// Local validator only. Preload one mature Home, then simulate a real Core CPI.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { strict as assert } from 'node:assert';
import { CORE, CrashoClient, P, PROGRAM_ID } from '../src/index.ts';
import idl from '../src/idl/crasho.json' with { type: 'json' };

const payer = Keypair.fromSeed(Buffer.alloc(32, 75));
const owner = payer.publicKey;
const [home, bump] = PublicKey.findProgramAddressSync([Buffer.from('home2'), owner.toBuffer()], PROGRAM_ID);
const asset = P.owned(owner, 0);
const dir = process.argv[2];
if (dir) {
  mkdirSync(dir, { recursive: true });
  const bytes = Buffer.alloc(912);
  bytes.set(idl.accounts.find((a) => a.name === 'Home')!.discriminator);
  bytes.set(owner.toBytes(), 8);
  bytes[8 + 160 + 32] = 15;
  bytes[8 + 893] = bump;
  for (const [pubkey, program, data] of [
    [home, PROGRAM_ID, bytes],
    [owner, SystemProgram.programId, Buffer.alloc(0)],
  ] as const) {
    writeFileSync(
      dir + '/' + pubkey + '.json',
      JSON.stringify({
        pubkey,
        account: {
          data: [data.toString('base64'), 'base64'],
          executable: false,
          owner: program,
          lamports: 1e9,
          rentEpoch: 0,
        },
      }),
    );
  }
} else {
  const url = 'http://127.0.0.1:18991';
  const c = await CrashoClient.connect({ wallet: payer, baseUrl: url, erUrl: url });
  const ix = await (c.program.methods as any)
    .claimOwned(0, 15, 0)
    .accountsStrict({
      owner,
      home,
      asset,
      core: CORE,
      systemProgram: SystemProgram.programId,
    })
    .instruction();
  const v = (await c.base.simulateTransaction(new Transaction().add(ix), [payer], [asset, home])).value;
  console.log(v.logs);
  assert.equal(v.err, null);
  const [mint, updated] = v.accounts!;
  assert.equal(mint.owner, String(CORE));
  const bytes = Buffer.from(mint.data[0], 'base64');
  assert.equal(bytes[0], 1);
  assert.deepEqual(bytes.subarray(1, 33), owner.toBuffer());
  assert.deepEqual(bytes.subarray(34, 66), asset.toBuffer());
  assert(bytes.includes('Mertpooh') && bytes.includes('https://crasho.vercel.app/owned/v1/15.json'));
  const after = Buffer.from(updated.data[0], 'base64');
  assert.equal(after[8 + 160 + 32], 0);
  assert.equal(after[8 + 160 + 48 * 10 + 39], 1);
  console.log({ asset: String(asset), owner: String(owner), cu: v.unitsConsumed, consumed: true, sequence: 1 });
}
