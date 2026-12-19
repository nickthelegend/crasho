// Two isolated localhost ledgers. Supply pre-upgrade and current CRASHO ELFs.
import { Products } from '../server/src/products.ts';
import { Rankings, currentWeek } from '../server/src/soar.ts';
import { Wen } from '../server/src/wen.ts';
import { SOAR, validateEnrollment } from '../sdk/src/enrollment.ts';
import { createSessionIx } from '../sdk/src/index.ts';
import { spawn, type ChildProcess } from 'node:child_process';
import { readdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { BN } from '@coral-xyz/anchor';
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { CrashoClient, P, PROGRAM_ID, VRF_QUEUE, ER_VRF_QUEUE } from '../sdk/src/index.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };
import { setTimeout as sleep } from 'node:timers/promises';

if (process.argv.length !== 4) throw Error('Supply the old and current CRASHO ELFs');
const dumps =
  process.env.MB_DUMPS || '/opt/homebrew/lib/node_modules/@magicblock-labs/ephemeral-validator/bin/local-dumps';
const erBinary =
  process.env.ER_BINARY ||
  '/opt/homebrew/lib/node_modules/@magicblock-labs/ephemeral-validator/node_modules/@magicblock-labs/ephemeral-validator-darwin-arm64/bin/ephemeral-validator';
const host = Keypair.generate(),
  guest = Keypair.generate(),
  user = guest.publicKey;
const baseUrl = 'http://127.0.0.1:19141',
  erUrl = 'http://127.0.0.1:19151';
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: host });
const m = c.program.methods as any;
for (const [index, so] of process.argv.slice(2, 4).entries()) {
  const dir = mkdtempSync(join(tmpdir(), 'runners-'));
  const processes: ChildProcess[] = [];
  function start(cmd: string, args: string[]) {
    const p = spawn(cmd, args, { cwd: dir, stdio: ['ignore', 'inherit', 'inherit'] });
    processes.push(p);
    return p;
  }
  try {
    const room = P.room(99),
      data = Buffer.alloc(2160);
    data.set(idl.accounts.find((a) => a.name === 'Room')!.discriminator);
    data[8 + 2131] = 1; // SEEDED
    data.set(user.toBytes(), 8 + 1704);
    writeFileSync(
      join(dir, 'seed.json'),
      JSON.stringify({
        pubkey: String(room),
        account: {
          owner: String(PROGRAM_ID),
          lamports: 30000000,
          executable: false,
          rentEpoch: 0,
          data: [data.toString('base64'), 'base64'],
        },
      }),
    );
    const node = start(process.env.VALIDATOR || 'solana-test-validator', [
      '--quiet',
      '--ledger',
      join(dir, 'ledger'),
      '--bind-address',
      '127.0.0.1',
      '--rpc-port',
      '19141',
      '--faucet-port',
      '19144',
      '--gossip-port',
      '19145',
      '--dynamic-port-range',
      '19200-19300',
      ...readdirSync(dumps)
        .filter((f) => f.endsWith('.json') || f.endsWith('.so'))
        .flatMap((f) => [f.endsWith('.so') ? '--bpf-program' : '--account', f.split('.')[0], join(dumps, f)]),
      '--upgradeable-program',
      String(PROGRAM_ID),
      resolve(so),
      'none',
      ...(process.env.SOAR_SO
        ? ['--upgradeable-program', String(SOAR), resolve(process.env.SOAR_SO), 'none']
        : []),
      '--account',
      String(room),
      join(dir, 'seed.json'),
    ]);
    for (let i = 0; (await c.base.getSlot().catch(() => 0)) < 5; i++) {
      if (i > 80 || node.exitCode !== null) throw Error('Local Solana unavailable');
      await sleep(400);
    }
    await c.base.requestAirdrop(host.publicKey, 2e9);
    for (let i = 0; (await c.base.getBalance(host.publicKey)) < 1e9; i++) {
      if (i > 20) throw Error('airdrop');
      await sleep(300);
    }
    const config = P.config,
      admin = host.publicKey,
      keeper = P.keeper;
    const init = await m
      .initialize(admin, user, VRF_QUEUE, ER_VRF_QUEUE, 300, 10)
      .accountsPartial({ admin, config })
      .instruction();
    const fund = await m.initKeeper(new BN(2e8)).accountsPartial({ admin, config, keeper }).instruction();
    await c.sendBase(new Transaction().add(init, fund), [host]);
    await sleep(1600);
    const open = await m
      .openRoom(new BN(0), 1, [user])
      .accountsPartial({ host: admin, config, room: P.room(0) })
      .instruction();
    if (!index)
      open.keys.splice(
        3,
        0,
        ...P.avatars(P.room(0)).map((pubkey) => ({ pubkey, isSigner: false, isWritable: true })),
      );
    const sig = await c.sendBase(new Transaction().add(open), [host]);
    const tx = await c.base.getTransaction(sig, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 });
    const meta = tx!.meta!;
    // Cross-check the actual debit against credits and the fee.
    const rent = meta.postBalances.slice(1).reduce((n, v, i) => n + v - meta.preBalances[i + 1], 0);
    assert.equal(meta.preBalances[0] - meta.postBalances[0], rent + meta.fee);
    console.log({
      version: index ? 'after' : 'before',
      rent,
      fee: meta.fee,
      hostDebit: rent + meta.fee,
      avatarRent: await c.base.getMinimumBalanceForRentExemption(362),
    });
    if (!index) continue;
    assert.equal((await c.room(room, 'base'))?.status, 'seeded');
    const er = start(erBinary, [
      '--remotes',
      baseUrl,
      '--remotes',
      'ws://127.0.0.1:19142',
      '--lifecycle',
      'ephemeral',
      '--storage',
      join(dir, 'er'),
      '--listen',
      '127.0.0.1:19151',
      '--no-tui',
    ]);
    for (let i = 0; !(await c.er.getSlot().catch(() => 0)); i++) {
      if (i > 60 || er.exitCode !== null) throw Error('Local ER unavailable');
      await sleep(400);
    }
    const identity = new PublicKey(
      (
        await fetch(erUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: 1, jsonrpc: '2.0', method: 'getIdentity', params: [] }),
        }).then((r) => r.json())
      ).result.identity,
    );
    const update = await m
      .updateConfig(admin, identity, VRF_QUEUE, ER_VRF_QUEUE, 300, 10, false)
      .accountsPartial({ admin, config })
      .instruction();
    const dk = await m.delegateKeeper().accountsPartial({ admin, config, keeper }).instruction();
    const dr = await m.delegateRoom(new BN(99)).accountsPartial({ host: admin, config, room }).instruction();
    await c.sendBase(new Transaction().add(update, dk), [host]);
    await c.sendBase(new Transaction().add(dr), [host]);
    await sleep(1500);
    const keys = P.avatars(room);
    const a = { host: admin, config, room, keeper, ...Object.fromEntries(keys.map((k, i) => ['a' + i, k])) };
    const run = async (name: string) =>
      c.sendEr(
        new Transaction().add(await (c.erProgram.methods as any)[name]().accountsPartial(a).instruction()),
        [host],
      );
    console.log('keeper', String((await c.er.getAccountInfo(keeper))?.owner));
    const before = await c.er.getBalance(keeper);
    await run('spawnRunners');
    const during = await c.er.getBalance(keeper);
    const runners = await c.avatars(room);
    assert.ok(runners.every((r, i) => r.seat === i && r.room.equals(room)));
    assert.ok(runners[0].authority.equals(user));
    await run('abortRoomBase');
    await run('despawnRunners');
    const after = await c.er.getBalance(keeper);
    console.log({ before, during, after, erRent: before - during });
    assert.equal(before, after);
    assert.ok((await c.er.getMultipleAccountsInfo(keys)).every((a) => !a?.lamports));
    if (process.env.SOAR_SO) {
      const ranks = new Rankings(c, host);
      await ranks.load(true);
      await ranks.load(false);
      const session = Keypair.generate(),
        signer = session.publicKey;
      const tx = new Transaction().add(createSessionIx(P.sessionToken(signer, user), signer, admin, user, 3600));
      await ranks.enroll(tx, user);
      tx.feePayer = admin;
      tx.recentBlockhash = (await c.base.getLatestBlockhash()).blockhash;
      validateEnrollment(Transaction.from(tx.serialize({ requireAllSignatures: false })), user);
      const sponsor = async () => c.base.getBalance(admin, 'confirmed');
      const beforeSession = await sponsor();
      await c.sendBase(tx, [host, guest, session]);
      console.log('Session + new SOAR player + Week entry debit', beforeSession - (await sponsor()));
      assert.ok(await ranks.ready(user));
      const n = currentWeek();
      await c.sendBase(
        (await ranks.sdk.submitScoreToLeaderBoard(user, admin, ranks.board(n), new BN(321))).transaction,
        [host],
      );
      const beforeUnlock = await sponsor();
      for (let i = 0; i < 5; i++) await ranks.unlock(user, n, i);
      console.log('Five SOAR unlocks debit', beforeUnlock - (await sponsor()));
      console.log('SOAR 5 unlocks', await ranks.top(n));
      assert.equal((await ranks.top(n)).rows[0].points, 321);
    }
    if (process.env.TEST_WEN) {
      const wen = new Wen(c, host, identity);
      await wen.check(true);
      await wen.check(false);
      if (process.env.SOAR_SO) {
        const worker = new Products(c, dir, identity);
        await worker.ranks.load();
        // Fixture for the host's durable post-settlement handler, independent of the abort above.
        const fixture = {
          ...(await c.room(P.room(0), 'base'))!,
          id: 99,
          key: room,
          status: 'settled' as const,
          started: Math.floor(Date.now() / 1000) - 300,
          endsAt: Math.floor(Date.now() / 1000),
          points: [123],
          badges: [15],
        };
        worker.enqueue(fixture);
        const beforePayout = await c.base.getBalance(admin, 'confirmed');
        await worker.flush();
        console.log(
          'SOAR submission + first WEN payout debit',
          beforePayout - (await c.base.getBalance(admin, 'confirmed')),
        );
        const sheet = worker.sheet(99);
        console.log('Worker', JSON.stringify(sheet));
        assert.equal(sheet.results?.[0].paid, true);
        assert.equal(sheet.results?.[0].ranked, true);
        assert.equal((await worker.ranks.top(currentWeek())).rows[0].points, 444);
        const restarted = new Products(c, dir, identity);
        restarted.enqueue(fixture);
        await restarted.flush();
        assert.deepEqual(restarted.sheet(99), sheet);
      } else await wen.pay(99, 0, user, 5, console.log);
      await wen.pay(99, 0, user, 5, console.log);
      console.log('WEN after retry', await wen.balance(user));
      assert.equal((await wen.balance(user)).amount, '5');
    }
  } finally {
    for (const p of processes.reverse())
      if (p.exitCode === null && p.signalCode === null) {
        const closed = new Promise((r) => p.once('close', r));
        p.kill('SIGINT');
        await closed;
      }
    rmSync(dir, { recursive: true, force: true });
  }
}
