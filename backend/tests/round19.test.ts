import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { Capacity } from '../server/src/capacity.ts';
import { CORE, CrashoClient, DELEGATION_PROGRAM, P, PROGRAM_ID, decodeHome } from '../sdk/src/index.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };

const key = () => Keypair.generate().publicKey;
const ticket = (ip: string, wallet = key(), mode: 'bots' | 'pvp' = 'bots') => ({ ip, wallet, mode, at: 1 });

test('a starting room reserves IP and owner, keeps blocked tickets queued and lets other networks through', () => {
  const slots = new Capacity();
  const first = ticket('a');
  const queue = [first, ticket('a'), ticket('b', first.wallet), ticket('c')];
  const take = () => slots.take(queue, 60, 10, 20);
  const starting = take();
  assert.deepEqual(starting, [first]);
  assert.equal(take()[0].ip, 'c');
  assert.deepEqual(take(), []);
  assert.equal(queue.length, 2);
  slots.release(starting);
  assert.equal(take()[0].ip, 'a');
  assert.equal(take()[0].ip, 'b');
});

test('PvP permits sharing a network in one room and never seats an owner twice', () => {
  const slots = new Capacity();
  const player = ticket('a', key(), 'pvp');
  const queue = [player, { ...player }, ticket('a', key(), 'pvp')];
  assert.equal(slots.take(queue, 20, 10, 20).length, 2);
  assert.equal(queue.length, 1);
  assert(slots.blocked(ticket('a')));
  assert(slots.blocked(queue[0]));
});

const client = () =>
  CrashoClient.connect({
    wallet: Keypair.generate(),
    baseUrl: 'http://localhost:8899',
    erUrl: 'http://localhost:8898',
  });
test('deployed zero Home and split journal bytes decode at the frozen offsets', async () => {
  const c = await client();
  const data = Buffer.alloc(912);
  data.set(idl.accounts.find((a) => a.name === 'Home')!.discriminator);
  const read = () => decodeHome(c.program, key(), data);
  assert.equal(read().claimSeq, 0);
  assert.equal(read().botCount, 0);
  [3, 0x34, 0x12, 0, 1, 2, 3, 4].forEach((v, i) => {
    const k = i + 28;
    data[8 + 160 + 48 * Math.floor(k / 3) + 37 + (k % 3)] = v;
  });
  assert.equal(read().claimSeq, 0x04030201);
  assert.equal(read().botDay, 0x1234);
  assert.equal(read().botCount, 3);
});

test('base rescue rejects a delegated clock, accepts a closed room only on base and checks the timeout', async () => {
  const c = await client();
  const home = { inRoom: key() } as any;
  const data = Buffer.alloc(2160);
  data.set(idl.accounts.find((a) => a.name === 'Room')!.discriminator);
  const room = { owner: PROGRAM_ID, data };
  let account: any = null;
  c.base.getAccountInfo = c.er.getAccountInfo = async () => account;
  assert(await c.rescueReady(home, false, 1000));
  assert(!(await c.rescueReady(home, true, 1000)));
  account = { ...room, owner: DELEGATION_PROGRAM };
  assert(!(await c.rescueReady(home, false, 1000)));
  account = room;
  const fields = idl.types.find((t) => t.name === 'Room')!.type.fields;
  const at = fields.findIndex((f) => f.name === 'created');
  assert(fields.slice(0, at).every((f) => f.type === 'u64' || f.type === 'i64'));
  data.writeBigInt64LE(400n, 8 + at * 8);
  assert(!(await c.rescueReady(home, false, 999)));
  assert(await c.rescueReady(home, false, 1000));
});

test('claim and base unjoin pin the signer, program and asset before wallet approval', async () => {
  const c = await client(),
    owner = key(),
    room = key();
  c.base.getLatestBlockhash = async () => ({ blockhash: String(key()), lastValidBlockHeight: 10 });
  const inspect = (keys: PublicKey[]) => ({
    owner,
    async sign(tx: Transaction): Promise<Transaction> {
      assert(tx.feePayer!.equals(owner));
      const [ix] = tx.instructions;
      assert(ix.programId.equals(PROGRAM_ID));
      assert(ix.keys[0].isSigner);
      assert.deepEqual(
        ix.keys.map((k) => String(k.pubkey)),
        keys.map(String),
      );
      throw Error('reviewed offline');
    },
  });
  await assert.rejects(c.unjoinHome(room, inspect([owner, P.config, room, P.home(owner)])), /reviewed offline/);
  await assert.rejects(
    c.claimOwned(0, 15, 3, inspect([owner, owner, P.home(owner), P.owned(owner, 3), P.collection, CORE, PublicKey.default])),
    /reviewed offline/,
  );
});
