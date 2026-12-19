import { readFileSync } from 'node:fs';
import { Keypair, SystemProgram, Transaction } from '@solana/web3.js';
import { CORE, CrashoClient, P } from '../sdk/src/index.ts';
import { baseUrl } from './guest.ts';

if (!process.argv[2]) throw Error('Provide the Config admin keypair path.');
let admin: Keypair;
try {
  admin = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.argv[2], 'utf8'))));
} catch {
  throw Error('Cannot load admin keypair.');
}
const c = await CrashoClient.connect({ baseUrl, erUrl: baseUrl, wallet: admin });
if (!(await c.config()).admin.equals(admin.publicKey)) throw Error('Config admin required.');
if (!(await c.base.getAccountInfo(P.collection))) {
  const ix = await (c.program.methods as any)
    .createCollection()
    .accountsStrict({
      admin: admin.publicKey,
      config: P.config,
      collection: P.collection,
      core: CORE,
      systemProgram: SystemProgram.programId,
    })
    .instruction();
  console.log('Created', await c.sendBase(new Transaction().add(ix), [admin]));
}
const a = await c.base.getAccountInfo(P.collection);
if (!a?.owner.equals(CORE) || a.data[0] !== 5 || !a.data.subarray(1, 33).equals(P.collection.toBuffer()))
  throw Error('Collection verification failed');
console.log('CRASHO collection', String(P.collection));
