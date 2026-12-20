// Integration test against a disposable localhost validator with real Core and CRASHO programs.
// Usage: VALIDATOR=/path/to/solana-test-validator npx tsx scripts/core-local.ts crasho.so core.so
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { CrashoClient, CORE, P, PROGRAM_ID, VRF_QUEUE, ER_VRF_QUEUE } from '../sdk/src/index.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };
import { Offers } from '../server/src/trust.ts';
import { identity, sleep } from './guest.ts';

const so = resolve(process.argv[2]),
  core = resolve(process.argv[3]);
const dir = mkdtempSync(join(tmpdir(), 'crasho-core-'));
const admin = Keypair.generate(),
  user = Keypair.generate(),
  owner = user.publicKey;
const key = P.home(owner),
  bytes = Buffer.alloc(912);
bytes.set(idl.accounts.find((x) => x.name === 'Home')!.discriminator);
bytes.set(owner.toBytes(), 8);
bytes[8 + 893] = PublicKey.findProgramAddressSync([Buffer.from('home2'), owner.toBytes()], PROGRAM_ID)[1];
bytes[8 + 160 + 32] = 1;
const file = join(dir, 'home.json');
writeFileSync(
  file,
  JSON.stringify({
    pubkey: String(key),
    account: {
      owner: String(PROGRAM_ID),
      lamports: 10000000,
      executable: false,
      rentEpoch: 0,
      data: [bytes.toString('base64'), 'base64'],
    },
  }),
);
const port = 19832;
const node = spawn(
  process.env.VALIDATOR || 'solana-test-validator',
  [
    '--quiet',
    '--ledger',
    join(dir, 'ledger'),
    '--bind-address',
    '127.0.0.1',
    '--rpc-port',
    String(port),
    '--faucet-port',
    '19834',
    '--gossip-port',
    '19835',
    '--dynamic-port-range',
    '19840-19900',
    '--mint',
    String(admin.publicKey),
    '--upgradeable-program',
    String(PROGRAM_ID),
    so,
    String(admin.publicKey),
    '--upgradeable-program',
    String(CORE),
    core,
    'none',
    '--account',
    String(key),
    file,
  ],
  { cwd: dir, stdio: 'inherit' },
);
const closed = new Promise<void>((r) => node.once('close', () => r()));
try {
  const url = 'http://127.0.0.1:' + port;
  const c = await CrashoClient.connect({ baseUrl: url, erUrl: url, wallet: admin });
  for (let i = 0; ; i++) {
    if (node.exitCode !== null || i > 90) throw Error('Local validator failed to start');
    if ((await c.base.getSlot().catch(() => 0)) > 4) break;
    await sleep(500);
  }
  const m = c.program.methods as any;
  const init = await m
    .initialize(admin.publicKey, owner, VRF_QUEUE, ER_VRF_QUEUE, 300, 10)
    .accountsPartial({ admin: admin.publicKey, config: P.config, programData:P.programData })
    .instruction();
  const create = await m
    .createCollection()
    .accountsPartial({ admin: admin.publicKey, config: P.config, collection: P.collection, core: CORE })
    .instruction();
  await c.sendBase(new Transaction().add(init, create), [admin]);
  assert.equal(await c.base.getBalance(owner), 0);
  const claims = new Offers(),
    original = globalThis.fetch;
  let charges = 0;
  try {
    globalThis.fetch = async (url, options) => {
      if (String(url) !== 'http://localhost/claim') return original(url, options);
      const b = JSON.parse(String(options?.body));
      if (b.signed)
        return Response.json({
          tx: claims.approve(b.signed, admin, () => {
            charges++;
          }),
        });
      const tx = new Transaction({
        feePayer: admin.publicKey,
        recentBlockhash: (await c.base.getLatestBlockhash()).blockhash,
      }).add(await c.claimIx(new PublicKey(b.owner), admin.publicKey, b.src, b.id, b.seq));
      return Response.json({ tx: claims.offer(tx, owner, owner) });
    };
    await c.sponsoredClaim('http://localhost', 0, 1, 0, identity(user));
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(charges, 1);
  const asset = P.owned(owner, 0);
  const check = async (holder: PublicKey) => {
    const a = await c.base.getAccountInfo(asset);
    assert(a?.owner.equals(CORE) && a.data.subarray(1, 33).equals(holder.toBuffer()));
    assert(a.data[33] === 2 && a.data.subarray(34, 66).equals(P.collection.toBuffer()));
    for (const trait of ['catalog', 'v1', 'id', 'tier', 'Common', 'coin', 'BONK', 'rate'])
      assert(a.data.includes(Buffer.from(trait)));
  };
  await check(owner);
  assert.equal(await c.base.getBalance(owner), 0);
  assert.equal((await c.home(key))!.claimSeq, 1);
  console.log('Collection + sponsored claim to unfunded owner + Attributes passed');
  await c.sendBase(
    new Transaction().add(
      SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: owner, lamports: 2000000 }),
    ),
    [admin],
  );
  for (const cold of [false, true]) {
    const id = identity(user),
      src = cold ? 20 : 12;
    await c.importOwned(asset, 1, cold, id);
    await check(P.vault(owner));
    const h = (await c.home(key))!;
    assert.equal((cold ? h.cold : h.bench)[0], 129);
    await assert.rejects(c.importOwned(asset, 1, cold, id));
    await assert.rejects(c.withdrawOwned(asset, src, 2, id));
    await c.withdrawOwned(asset, src, 1, id);
    await check(owner);
    const after = (await c.home(key))!;
    assert.equal((cold ? after.cold : after.bench)[0], 0);
    console.log(
      cold ? 'Cold' : 'Bench',
      'import + duplicate/wrong-ID rejection + original asset withdrawal passed',
    );
  }
} finally {
  if (node.exitCode === null) node.kill('SIGTERM');
  await closed;
  rmSync(dir, { recursive: true, force: true });
}
