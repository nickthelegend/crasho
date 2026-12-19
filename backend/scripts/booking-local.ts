// Isolated local ledgers. No existing signer files, faucet calls outside loopback,
// synthetic room state or replacement game programs.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { priceBridge } from './local-price.ts';
const bridge = priceBridge();
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { Keypair, PublicKey, Transaction, SystemProgram } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import assert from 'node:assert/strict';
import { CrashoClient, P, PROGRAM_ID, FEEDS } from '../sdk/src/index.ts';
import { Bookings, payment } from '../server/src/booking.ts';
import { BotSquad } from '../server/src/bots.ts';
import { check, parseTrace, rulesFor } from '../../game/src/replay/draw.ts';
import { Budget } from '../server/src/trust.ts';
import { reconcile } from '../server/src/accounting.ts';
import { Host, until } from '../server/src/host.ts';
import { Products } from '../server/src/products.ts';
import { SOAR } from '../sdk/src/enrollment.ts';
import { weekOf } from '../sdk/src/index.ts';
import {
  createTopUpEscrowInstruction,
  escrowPdaFromEscrowAuthority,
} from '@magicblock-labs/ephemeral-rollups-sdk';

const queues = {
  base: new PublicKey('GKE6d7iv8kCBrsxr78W3xVdjGLLLJnxsGiuzrsZCGEvb'),
  er: new PublicKey(process.env.ER_TEST_QUEUE || 'Sc9MJUngNbQXSXGP3F67KvKwVnhaYn6kcioxXNVowYT'),
};
const dir = mkdtempSync(join('/private/tmp', 'night-')),
  procs: ChildProcess[] = [];
const root = process.env.MB_ROOT || '/tmp/r28mb/node_modules/@magicblock-labs';
const dumps = process.env.MB_DUMPS || join(root, 'ephemeral-validator/bin/local-dumps');
const bin = (name: string) => join(root, name + '-darwin-arm64/bin', name);
const baseUrl = 'http://127.0.0.1:19141',
  erUrl = 'http://127.0.0.1:19151';
const host = Keypair.generate(),
  buyer = Keypair.generate(),
  players = Array.from({ length: Number(process.env.HUMANS || 4) }, () => Keypair.generate());
const admin = host.publicKey,
  config = P.config,
  keeper = P.keeper,
  market = P.market;
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: host }),
  m = c.program.methods as any;
const start = (cmd: string, args: string[], extra = {}) => {
  const p = spawn(cmd, args, {
    cwd: dir,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { PATH: process.env.PATH, HOME: dir, TMPDIR: dir, RUST_LOG: 'warn', ...extra },
  });
  procs.push(p);
  return p;
};
const send = async (...ixs: any[]) => c.sendBase(new Transaction().add(...(await Promise.all(ixs))), [host]);
const stop = async () => {
  for (const p of procs.reverse())
    if (p.exitCode === null && !p.signalCode) {
      const closed = new Promise((r) => p.once('close', r));
      p.kill('SIGTERM');
      const timeout = setTimeout(() => p.kill('SIGKILL'), 3500);
      await closed;
      clearTimeout(timeout);
    }
  bridge.closeAllConnections();
  bridge.close();
  rmSync(dir, { recursive: true, force: true });
};
process.once('SIGINT', () => void stop().then(() => process.exit(130)));
try {
  if (await c.base.getVersion().catch(() => null)) throw Error('Local validator port in use');
  // Use the original empty test queue from the 0.12.0 release. The
  // newer Sc9 dump is full. Only the account owner changed at delegation.
  // Preserve the test address and delegation. No callbacks are preloaded.
  const queueFile = join(dir, 'er-queue.json');
  const original = readFileSync(join(dumps, 'Sc9MJUngNbQXSXGP3F67KvKwVnhaYn6kcioxXNVowYT.json'), 'utf8');
  const empty = JSON.parse(readFileSync(process.env.MB_EMPTY_QUEUE || '/tmp/r28queues/0.12.0.json', 'utf8'));
  const delegated = JSON.parse(original);
  assert(empty.pubkey === delegated.pubkey && empty.account.lamports === delegated.account.lamports);
  writeFileSync(queueFile, original.replace(delegated.account.data[0], empty.account.data[0]));
  const base = start(process.env.LOCAL_VALIDATOR || 'solana-test-validator', [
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
      .filter((f) => /\.(so|json)$/.test(f))
      .flatMap((f) => [
        f.endsWith('.so') ? '--bpf-program' : '--account',
        f.split('.')[0],
        f.startsWith('Vrf1') && process.env.LOCAL_VRF_SO
          ? resolve(process.env.LOCAL_VRF_SO)
          : f.startsWith('Sc9MJU')
            ? queueFile
            : join(
                f.startsWith(String(queues.base)) ? join(root, 'ephemeral-validator/bin/local-dumps') : dumps,
                f,
              ),
      ]),
    '--upgradeable-program',
    String(PROGRAM_ID),
    resolve(process.env.CRASHO_SO || 'target/deploy/crasho.so'),
    'none',
    '--upgradeable-program',
    String(SOAR),
    resolve(process.env.SOAR_SO || '/tmp/cr24soar.so'),
    'none',
  ]);
  for (let i = 0; (await c.base.getSlot().catch(() => 0)) < 5; i++) {
    if (i > 80 || base.exitCode !== null) throw Error('Local validator failed');
    await sleep(400);
  }
  await c.base.requestAirdrop(admin, 5e9);
  await until('faucet', 10000, async () => (await c.base.getBalance(admin)) > 1e9);
  await send(SystemProgram.transfer({ fromPubkey: admin, toPubkey: buyer.publicKey, lamports: 100_000_000 }));
  const genesis = await c.base.getGenesisHash();
  const nights = new Bookings(dir, c.base, host, genesis);
  const now = Math.floor(Date.now() / 1000);
  const q = await nights.issue(
    String(buyer.publicKey),
    0,
    now + (process.env.REFUND_ONLY ? 18 : process.env.LOCAL_VALIDATOR ? 28 : 48),
  );
  console.log('QUOTE', JSON.stringify(q));
  const pay = await c.sendBase(payment(q), [buyer]);
  console.log('PAY', pay);
  await until('finalization', 35000, () => nights.verify(q.id, pay));
  console.log('VERIFIED', q.slot);
  await assert.rejects(nights.verify(q.id, pay));
  if (process.env.REFUND_ONLY) {
    await sleep(Math.max(0, q.start * 1000 - Date.now()));
    if (q.status === 'paid') nights.schedule(q.id, []);
    await until(
      'refund',
      50000,
      async () => {
        await nights.refund(q.id);
        return q.status === 'refunded';
      },
      1800,
    );
    console.log('REFUND', q.refund, await c.base.getBalance(buyer.publicKey));
  } else {
    await new Promise<void>((r) => bridge.listen(19161, '127.0.0.1', r));
    const v1 = process.env.LEGACY_ER;
    const er = start(
      v1 || bin('ephemeral-validator'),
      [
        ...(v1
          ? ['--lifecycle', process.env.ER_MODE || 'ephemeral', '--storage', join(dir, 'er'), '--no-tui']
          : []),
        '--remotes',
        'http://127.0.0.1:19161',
        '--remotes',
        'ws://127.0.0.1:19142',
        '--listen',
        '127.0.0.1:19151',
        ...(v1 ? [] : ['--metrics', '127.0.0.1:19159']),
      ],
      v1
        ? {}
        : {
            RUST_LOG: 'info',
            MBV_ENGINE__ACCOUNTSDB__DIRECTORY: dir + '/accountsdb',
            MBV_ENGINE__LEDGER__DIRECTORY: dir + '/er',
          },
    );
    for (let i = 0; !(await c.er.getSlot().catch(() => 0)); i++) {
      if (i > 60 || er.exitCode !== null) throw Error('Local ER failed');
      await sleep(400);
    }
    const identity = new PublicKey((await (c.er as any)._rpcRequest('getIdentity', [])).result.identity);
    console.log('ER identity', String(identity));
    for (const port of [19141, 19151])
      start(
        bin('vrf-oracle'),
        [
          '--rpc-url',
          'http://127.0.0.1:' + port,
          '--websocket-url',
          'ws://127.0.0.1:' + (port + 1),
          '--http-port',
          String(port + 6),
        ],
        { RUST_LOG: 'info' },
      );
    await send(
      m
        .initialize(admin, identity, queues.base, queues.er, 60, 50)
        .accountsPartial({ admin, config })
        .instruction(),
      m.initKeeper(new BN(5e8)).accountsPartial({ admin, config, keeper }).instruction(),
      m.initMarket().accountsPartial({ admin, config, market }).instruction(),
    );
    await send(
      m.delegateKeeper().accountsPartial({ admin, config, keeper }).instruction(),
      m.delegateMarket().accountsPartial({ admin, config, market }).instruction(),
    );
    for (const auth of [keeper, admin])
      await send(
        createTopUpEscrowInstruction(escrowPdaFromEscrowAuthority(auth, 255), auth, admin, 5e7, 255),
      );
    const products = new Products(c, dir, identity),
      h = new Host(c, host, products, queues);
    await h.ensureWeeks();
    const { ranks } = products;
    await until('new SOAR accounts', 12000, async () => {
      await ranks.load(true);
      return true;
    });
    const currentWeek = weekOf(Math.floor(Date.now() / 1000));
    await send(
      m
        .initPolicy(ranks.game, products.wen.mint, new BN(currentWeek), new BN(1))
        .accountsPartial({ admin, config, policy: P.policy })
        .instruction(),
    );
    const transfer = await ranks.sdk.updateGameAccount(ranks.game, admin, undefined, [P.policy]);
    await c.sendBase(transfer.transaction, [host]);
    await until('SOAR authority', 5000, async () => {
      await ranks.load();
      return true;
    });
    await ranks.checkPolicy(products.wen.mint);
    const sessionBefore = await c.base.getBalance(admin);
    const sessions = await Promise.all(players.map((p) => c.createSession(p, host)));
    console.log('Session debit', sessionBefore - (await c.base.getBalance(admin)));
    for (const [i, user] of players.entries()) {
      const enrollment = new Transaction();
      await ranks.enroll(enrollment, user.publicKey);
      await c.sendBase(enrollment, [host, user]);
      await until('SOAR enrollment', 5000, () => ranks.ready(user.publicKey));
      const owner = String(user.publicKey);
      nights.invite(q.id, crypto.randomUUID());
      nights.register(
        q.id,
        owner,
        String(sessions[i].signer.publicKey),
        bs58.encode(
          nacl.sign.detached(Buffer.from('CRASHO night ' + q.id + ' ' + owner), sessions[i].signer.secretKey),
        ),
      );
    }
    console.log('Sessions and SOAR enrollment debit', sessionBefore - (await c.base.getBalance(admin)));
    const roster = players.map((p) => String(p.publicKey));
    const grants = players.map((p, i) => ({
      signer: sessions[i].signer.publicKey,
      charge: () => {},
      sign: async (req: any) => {
        const tx = await c.joinTransaction(
          req.id,
          req.seat,
          p.publicKey,
          sessions[i].signer.publicKey,
          admin,
          req.blockhash,
        );
        tx.partialSign(sessions[i].signer);
        return bs58.encode(
          tx.signatures.find((a) => a.publicKey.equals(sessions[i].signer.publicKey))!.signature!,
        );
      },
    }));
    await sleep(Math.max(0, q.start * 1000 - Date.now()));
    nights.schedule(q.id, roster);
    const budget = new Budget(dir, 250_000_000, 1_000_000_000);
    h.reserve = async (id) => {
      budget.reserveRoom(
        id,
        players.map((p) => ({ wallet: p.publicKey, ip: '127.0.0.1' })),
        (await c.base.getBalance(admin)) - nights.liability(),
      );
      nights.bind(q.id, id, roster);
      c.beforeBaseSend = (sig) => budget.sent(id, sig);
      c.preflightRejected = (sig) => budget.rejected(id, sig);
    };
    const before = await c.base.getBalance(admin);
    const room = await h.prepare(
      players.map((p) => p.publicKey),
      'pvp',
      grants,
    );
    console.log(
      'ROOM',
      room.id,
      'bots',
      room.botSeats.length,
      'opening debit',
      before - (await c.base.getBalance(admin)),
    );
    const runners = await c.avatars(room.room);
    assert(runners.every((a, i) => a.seat === i && a.room.equals(room.room)));
    const spawn = products.sheet(room.id).links.find((l) => l.label.includes('Avatars'))!;
    const logs = await c.er.getTransaction(spawn.value, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });
    assert(logs?.meta?.logMessages?.length && !logs.meta.logMessages.some((l) => /deprecated/i.test(l)));
    console.log('SPAWN LOG', logs.meta.logMessages.filter((x) => x.includes('EphSystem')).slice(0, 3));
    console.log('AVATARS', runners.length, 'spawn', spawn.value);

    const ix = await (c.erProgram.methods as any)
      .marketTick()
      .accountsPartial({ market })
      .remainingAccounts([{ pubkey: FEEDS[0], isSigner: false, isWritable: false }])
      .instruction();
    const refresh = async () => {
      const sig = await c.sendEr(new Transaction().add(ix), [host]);
      const mkt = await (c.erProgram.account as any).market.fetch(market);
      console.log('Market tick', sig, mkt.ts[0].toString(), mkt.px[0].toString(), Date.now() / 1000);
    };
    if (process.env.PROBE_FEED) await refresh();
    const live = await h.start(room, undefined, refresh).catch(async (error) => {
      console.error('START FAILURE', String(error));
      const by = await h.recover(room.id);
      console.log('RECOVERY', by);
      if (by === 'never started') {
        const close = products.sheet(room.id).links.find((l) => l.label === 'Ephemeral Accounts · close')!;
        const tx = await c.er.getTransaction(close.value, {
          commitment: 'confirmed',
          maxSupportedTransactionVersion: 0,
        });
        assert(tx?.meta?.logMessages?.length && !tx.meta.logMessages.some((l) => /deprecated/i.test(l)));
        console.log('DESPAWN', close.value);
        console.log('Abort net cost', before - (await c.base.getBalance(admin)));
        nights.cancel(q.id);
        await until(
          'refund',
          50000,
          async () => {
            await nights.refund(q.id);
            return q.status === 'refunded';
          },
          1800,
        );
        console.log('CANCELLED RECAP', JSON.stringify(nights.recap(q.id)));
      }
      throw error;
    });
    console.log('LIVE', live.started, live.endsAt);
    const squad = new BotSquad(await c.fork(), host, room.room, room.homes, room.botSeats);
    try {
      await squad.run();
      await sleep(Math.max(0, (live.endsAt + 16) * 1000 - Date.now()));
    } finally {
      await squad.halt();
    }
    console.log('BOT STATS', JSON.stringify(squad.summary()));
    await h.endByHost(room);
    await h.wrapUp(room);
    const close = products.sheet(room.id).links.find((l) => l.label === 'Ephemeral Accounts · close')!;
    const closeTx = await c.er.getTransaction(close.value, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });
    assert(
      closeTx?.meta?.logMessages?.length && !closeTx.meta.logMessages.some((l) => /deprecated/i.test(l)),
    );
    console.log('DESPAWN', close.value);
    const seen = new Set<string>();
    let failed = 0,
      beforeSig: string | undefined;
    for (;;) {
      const page = await c.er.getSignaturesForAddress(
        room.room,
        { limit: 1000, before: beforeSig },
        'finalized',
      );
      for (const t of page) {
        if (seen.has(t.signature)) continue;
        seen.add(t.signature);
        if (t.err) failed++;
      }
      if (page.length < 1000) break;
      assert(page.at(-1)!.signature !== beforeSig);
      beforeSig = page.at(-1)!.signature;
    }
    console.log('ER FAILURES', failed, 'OF', seen.size);
    const history = await c.base.getSignaturesForAddress(room.room, {}, 'confirmed');
    const settlement = await until('settlement receipt', 30000, async () => {
      for (const row of history) {
        const t = await (c.base as any)._rpcRequest('getTransaction', [
          row.signature,
          { maxSupportedTransactionVersion: 1, commitment: 'finalized' },
        ]);
        if (
          t.result?.meta &&
          !t.result.meta.err &&
          t.result.meta.logMessages.includes('Program log: Instruction: SettleRoom')
        )
          return row.signature;
      }
      return false;
    });
    const awards = products.sheet(room.id).results!;
    await until(
      'SOAR jobs',
      12000,
      async () => awards.every((a) => a.ranked) || !!products.sheet(room.id).errors?.length,
      350,
    );
    console.log(
      'SOAR delivery',
      awards.map((a) => !!a.ranked),
      products.sheet(room.id).errors,
    );
    nights.finish(q.id, room.id, settlement, awards);
    console.log('RECAP', JSON.stringify({ ...nights.recap(q.id), awards }));
    const closure = products.sheet(room.id).links.find((l) => l.label === 'Solana close receipt')!;
    const closeBase = await c.base.getTransaction(closure.value, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });
    const log = closeBase?.meta?.logMessages?.find((l) => l.startsWith('Program data: Y3Jhc2hvLXYx '));
    assert(log);
    const bytes = Buffer.from(log.split(' ').at(-1)!, 'base64');
    const version = rulesFor(bytes);
    const outcome = check(parseTrace(bytes), bytes, version);
    console.log(
      'REPLAY',
      version,
      outcome.checks.length,
      JSON.stringify(outcome.checks.filter((x) => !x.ok)),
      outcome.waves,
    );
    console.log('CLOSE', closure.value);
    console.log(
      'SOAR',
      products
        .sheet(room.id)
        .links.filter((l) => l.label.includes('score'))
        .map((l) => l.value),
    );
    budget.close(room.id);
    await until(
      'finalized cost',
      35000,
      async () => {
        await reconcile(c, budget, room.id);
        return !budget.pending().length;
      },
      1200,
    );
    console.log('Net host movement', before - (await c.base.getBalance(admin)), 'week', weekOf(live.endsAt));
  }
} finally {
  await stop();
}
