// Isolated local ledgers. No existing signer files, faucet calls outside loopback,
// synthetic room state or replacement game programs.
import { createHash } from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { priceBridge, priceSubscriptions } from './local-price.ts';
import { localAdmission } from './local-admission.ts';
import { qualify } from './qualify.ts';
import { oracleGate } from './oracle-gate.ts';
const gate = oracleGate();
const bridge = priceBridge();
let unsubscribe: (() => void) | undefined;
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { Keypair, PublicKey, Transaction, SystemProgram, TransactionInstruction } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import assert from 'node:assert/strict';
import { CrashoClient, P, PROGRAM_ID, FEEDS, SESSION_PROGRAM } from '../sdk/src/index.ts';
import { Bookings, payment } from '../server/src/booking.ts';
import { BotSquad } from '../server/src/bots.ts';
import { check, parseTrace, rulesFor, verifyWindow } from '../../game/src/replay/draw.ts';
import { Budget } from '../server/src/trust.ts';
import { reconcile, openingStatus } from '../server/src/accounting.ts';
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
  unsubscribe?.();
  gate.closeAllConnections();
  gate.close();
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
  trial: {
    const base = start(process.env.LOCAL_VALIDATOR || 'solana-test-validator', [
      ...localAdmission(dir, admin),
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
                  f.startsWith(String(queues.base))
                    ? join(root, 'ephemeral-validator/bin/local-dumps')
                    : dumps,
                  f,
                ),
        ]),
      '--upgradeable-program',
      String(PROGRAM_ID),
      resolve(process.env.CRASHO_SO || 'target/deploy/crasho.so'),
      String(admin),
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
    await send(
      SystemProgram.transfer({ fromPubkey: admin, toPubkey: buyer.publicKey, lamports: 100_000_000 }),
    );
    const genesis = await c.base.getGenesisHash();
    const nights = new Bookings(dir, c.base, host, genesis);
    const now = Math.floor(Date.now() / 1000);
    const q = await nights.issue(
      String(buyer.publicKey),
      0,
      now + (process.env.REFUND_ONLY ? 18 : process.env.LOCAL_VALIDATOR ? 28 : 48),
    );
    console.log('QUOTE', JSON.stringify(q));
    const signed = payment(q);
    signed.feePayer = buyer.publicKey;
    signed.recentBlockhash = (await c.base.getLatestBlockhash()).blockhash;
    signed.sign(buyer);
    const pay = await c.base.sendRawTransaction(signed.serialize());
    console.log('PAY', pay);
    await until('browserless treasury recovery', 35000, async () => {
      await nights.scan();
      return q.payment === pay;
    });
    console.log('VERIFIED', q.slot);
    await assert.rejects(nights.verify(q.id, pay));
    if (process.env.REFUND_ONLY) {
      await sleep(Math.max(0, q.start * 1000 - Date.now()));
      if (q.status === 'paid') nights.schedule(q.id, []);
      await until(
        'refund',
        1350000,
        async () => {
          await nights.refund(q.id);
          return q.status === 'refunded';
        },
        1800,
      );
      console.log('REFUND', q.refund, await c.base.getBalance(buyer.publicKey));
    } else {
      await new Promise<void>((r) => bridge.listen(19161, '127.0.0.1', r));
      if (process.env.REPEAT) unsubscribe = priceSubscriptions();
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
          process.env.REPEAT ? 'ws://127.0.0.1:19163' : 'ws://127.0.0.1:19142',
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
      await new Promise<void>((r) => gate.listen(19162, '127.0.0.1', r));
      for (const port of [19141, 19151])
        start(
          bin('vrf-oracle'),
          [
            '--rpc-url',
            'http://127.0.0.1:' + (port === 19151 && !process.env.UNPACED ? 19162 : port),
            '--websocket-url',
            'ws://127.0.0.1:' + (port + 1),
            '--http-port',
            String(port + 6),
          ],
          { RUST_LOG: 'info' },
        );
      await send(
        m
          .initialize(admin, identity, queues.base, queues.er, Number(process.env.SECONDS_PER_ROOM ?? 60), 50)
          .accountsPartial({ admin, config, programData: P.programData })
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
      h.night = () => q.escrow;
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
      const spl = await import('@solana/spl-token');
      const { productKey } = await import('../server/src/soar.ts');
      const mint = await spl.createMint(c.base, host, admin, null, 0, productKey(host, 'wen'));
      const vault = await spl.getOrCreateAssociatedTokenAccount(c.base, host, mint, P.policy, true);
      await spl.mintTo(c.base, host, mint, vault.address, host, 1000);
      await spl.setAuthority(c.base, host, mint, host, spl.AuthorityType.MintTokens, null);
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
        nights.rsvp(
          q.id,
          owner,
          bs58.encode(
            nacl.sign.detached(Buffer.from('CRASHO RSVP ' + q.id + ' ' + owner), players[i].secretKey),
          ),
        );
        nights.register(
          q.id,
          owner,
          String(sessions[i].signer.publicKey),
          bs58.encode(
            nacl.sign.detached(
              Buffer.from('CRASHO night ' + q.id + ' ' + owner),
              sessions[i].signer.secretKey,
            ),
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
      h.reserve = async (id, tx, slot) => {
        budget.reserveRoom(
          id,
          players.map((p) => ({ wallet: p.publicKey, ip: '127.0.0.1' })),
          (await c.base.getBalance(admin)) - nights.liability(),
        );
        budget.opening(id, tx, slot, q.id);
        nights.bind(q.id, id, roster);
        c.beforeBaseSend = (sig) => budget.sent(id, sig);
        c.preflightRejected = (sig) => budget.rejected(id, sig);
      };
      if (['before', 'after'].includes(process.env.INTERRUPT_OPEN ?? '')) {
        const sendOpening = process.env.INTERRUPT_OPEN === 'after';
        const reserve = h.reserve;
        h.reserve = async (id, tx, slot) => {
          await reserve(id, tx, slot);
          if (sendOpening) await c.base.sendRawTransaction(tx.serialize());
          throw Error('Operator interruption');
        };
        await assert.rejects(
          h.prepare(
            players.map((p) => p.publicKey),
            'pvp',
            grants,
          ),
          /Operator interruption/,
        );
        const restored = new Budget(dir, 250_000_000, 1_000_000_000);
        const [hold] = restored.pending();
        const client = await c.fork();
        assert(hold.opening);
        const outcome = await until(
          'finalized opening status',
          220000,
          async () => {
            const status = await openingStatus(client, hold.opening!, hold.id);
            return status === 'pending' ? false : { status };
          },
          1500,
        );
        console.log('OPENING', hold.opening.signature, hold.id, outcome.status);
        if (sendOpening) {
          assert.equal(outcome.status, 'landed');
          client.beforeBaseSend = (s) => restored.sent(hold.id, s);
          assert.equal(await new Host(client, host, products, queues).recover(hold.id), 'never started');
          restored.close(hold.id);
          await until('final debit', 60000, async () => {
            await reconcile(client, restored, hold.id);
            return !restored.pending().length;
          });
        } else {
          assert.equal(outcome.status, 0);
          restored.retire(hold.id, hold.opening.signature, 0);
          assert.equal(Number((await client.config()).rooms), hold.id);
        }
        assert(!(await client.base.getAccountInfo(P.room(hold.id), 'confirmed')));
        nights.cancel(q.id, !sendOpening);
        console.log('INTERRUPTION RECOVERED', process.env.INTERRUPT_OPEN, hold.id);
        break trial;
      }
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
      // Drop the starting worker after StartRoom. A new client reads the marker
      // before arming and a second retry must leave exactly one task.
      const replacement = await c.fork();
      replacement.beforeBaseSend = c.beforeBaseSend;
      replacement.preflightRejected = c.preflightRejected;
      const fresh = new Host(replacement, host, products, queues);
      h.arm = async (p) => {
        assert.equal((await c.room(p.room))?.winner, 255);
        await fresh.arm(p);
        await fresh.arm(p);
        console.log('RESTART armed once', p.id);
      };
      if (process.env.MISS_BELL === '1') {
        // Omit scheduling after a real StartRoom, leave the host offline until owner timeout.
        h.arm = async () => {
          throw Error('Unarmed drill');
        };
        await assert.rejects(h.start(room, undefined, refresh), /Unarmed drill/);
        const live = await c.room(room.room);
        assert(live?.status === 'live' && live.winner === 255);
        await sleep(Math.max(0, (live.endsAt + 605) * 1000 - Date.now()));
        const other = await CrashoClient.connect({ baseUrl, erUrl, wallet: players[0] });
        await other.ownerReleaseHome(room.room);
        await until(
          'timeout settlement',
          90000,
          async () => (await other.room(room.room, 'base'))?.status === 'settled',
        );
        await fresh.wrapUp(room);
        const home = await other.home(P.home(players[0].publicKey), 'base');
        assert(home?.inRoom.equals(PublicKey.default));
        nights.cancel(q.id);
        const requeue = new Host(replacement, host, products, queues);
        replacement.beforeBaseSend = undefined;
        replacement.preflightRejected = undefined;
        const session = await c.createSession(players[0], host);
        const again = await requeue.prepare([players[0].publicKey], 'bots', [
          {
            signer: session.signer.publicKey,
            charge: () => {},
            sign: async (req) => {
              const tx = await c.joinTransaction(
                req.id,
                req.seat,
                players[0].publicKey,
                session.signer.publicKey,
                admin,
                req.blockhash,
              );
              tx.partialSign(session.signer);
              return bs58.encode(
                tx.signatures.find((a) => a.publicKey.equals(session.signer.publicKey))!.signature!,
              );
            },
          },
        ]);
        assert(again.id > room.id);
        assert.equal(await requeue.recover(again.id), 'never started');
        console.log('TIMEOUT SETTLEMENT AND REQUEUE', room.id, again.id);
        break trial;
      }
      if (process.env.ABORT) {
        assert.equal(await fresh.recover(room.id), 'never started');
        budget.close(room.id);
        await until(
          'finalized abort cost',
          35000,
          async () => {
            await reconcile(c, budget, room.id);
            return !budget.pending().length;
          },
          1200,
        );
        const debit = before - (await c.base.getBalance(admin));
        assert.equal(
          JSON.parse(readFileSync(join(dir, 'sponsor.json'), 'utf8')).holds[room.id].actual,
          debit,
        );
        const rate = await (await import('./room-audit.ts')).rate(room.id, erUrl);
        console.log('Abort debit and all ER attempts', debit, rate.failed, rate.total);
        nights.cancel(q.id);
        await until(
          'cancelled event refund',
          1350000,
          async () => {
            await nights.refund(q.id);
            return q.status === 'refunded';
          },
          1800,
        );
        assert.equal(nights.recap(q.id).started, false);
        assert.equal(nights.recap(q.id).bots, null);
        console.log('Cancelled event refund', q.refund);
        assert(rate.underTarget);
      } else {
        const live = await h.start(room, undefined, refresh).catch(async (error) => {
          console.error('START FAILURE', String(error));
          const by = await h.recover(room.id);
          console.log('RECOVERY', by);
          if (by === 'never started') {
            const close = products
              .sheet(room.id)
              .links.find((l) => l.label === 'Ephemeral Accounts · close')!;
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
              1350000,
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
        // Exercise the signed report channel separately from visual evidence.
        // This local validator has no renderer, so it must trigger a make-good.
        const squad = new BotSquad(await c.fork(), host, room.room, room.homes, room.botSeats);
        try {
          await squad.run();
          if (!process.env.IDLE) {
            const games = sessions.map((session, seat) => ({
              c,
              me: { room: room.room, seat, session, home: room.homes[seat] },
            }));
            await qualify(games, live.endsAt)
              .then((actions) => console.log('QUALIFIED ACTIONS', actions))
              .catch((e) => console.error(e.message));
          }
          await sleep(Math.max(0, (live.endsAt + 16) * 1000 - Date.now()));
        } finally {
          await squad.halt();
        }
        console.log('BOT STATS', JSON.stringify(squad.summary()));
        await fresh.endByHost(room);
        if (process.env.INDEPENDENT) {
          const other = await CrashoClient.connect({ baseUrl, erUrl, wallet: buyer });
          await until(
            'independent settlement',
            25000,
            async () => (await other.room(room.room, 'base'))?.status === 'settled',
          );
          const sends = await other.releaseSettled(room.id);
          assert.equal(sends.length, 3);
          await until('independent return', 25000, async () =>
            (await other.base.getMultipleAccountsInfo([...room.homes, P.secret(room.room)])).every((a) =>
              a?.owner.equals(PROGRAM_ID),
            ),
          );
          console.log('Independent release', sends);
        }
        const flush = products.flush.bind(products);
        if (process.env.RESERVE_DRILL === '1') products.flush = async () => {};
        await fresh.wrapUp(room);
        if (process.env.RESERVE_DRILL === '1') {
          const { reserveQuote, claimPrize } = await import('../sdk/src/claim.ts');
          const winner = products.sheet(room.id).results!.find((x) => x.prize);
          assert(winner, 'Need two qualifiers');
          const player = new PublicKey(winner.owner);
          const read = () => reserveQuote(c, room.id, winner.seat, buyer.publicKey);
          const initial = await until('settled reserve', 45000, read);
          assert(!initial.tx && initial.pending === winner.prize && initial.now < initial.unlockAt);
          const reserve = async () => (await spl.getAccount(c.base, vault.address, 'finalized')).amount;
          const target = new PublicKey(initial.destination);
          const balance = async () => {
            const account = await c.base.getAccountInfo(target, 'finalized');
            return account ? spl.unpackAccount(target, account).amount : 0n;
          };
          const simulate = async () => {
            const t = await claimPrize(c, room.id, winner.seat, player, buyer.publicKey, mint);
            t.feePayer = buyer.publicKey;
            t.recentBlockhash = (await c.base.getLatestBlockhash()).blockhash;
            const result = (await c.base.simulateTransaction(t, [buyer])).value;
            assert(result.err && result.logs?.some((l) => l.includes('Instruction: Redeem')));
          };
          await simulate();
          const [held, prior] = await Promise.all([reserve(), balance()]);
          const due = await until(
            'permissionless release',
            760000,
            async () => {
              const quote = await read();
              return quote.tx ? quote : false;
            },
            1500,
          );
          assert('lastValidBlockHeight' in due && typeof due.lastValidBlockHeight === 'number');
          const t = Transaction.from(Buffer.from(due.tx!, 'base64'));
          t.sign(buyer);
          const signature = await c.base.sendRawTransaction(t.serialize());
          const outcome = await c.base.confirmTransaction(
            { signature, blockhash: t.recentBlockhash!, lastValidBlockHeight: due.lastValidBlockHeight! },
            'finalized',
          );
          assert(!outcome.value.err && (await read()).pending === 0);
          assert.equal(held - (await reserve()), BigInt(winner.prize));
          assert.equal((await balance()) - prior, BigInt(winner.prize));
          await simulate();
          products.flush = flush;
          await flush();
          assert(winner.paid && (await balance()) - prior === BigInt(winner.prize));
          console.log('Independent WEN, duplicate rejected, worker resumed', signature);
        }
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
            if (t.err) {
              failed++;
              const tx = (
                await (c.er as any)._rpcRequest('getTransaction', [
                  t.signature,
                  { maxSupportedTransactionVersion: 1 },
                ])
              ).result;
              console.log(
                'FAILED ER',
                t.slot,
                t.signature,
                tx?.transaction.message.accountKeys[0],
                JSON.stringify(t.err),
                tx?.meta.logMessages?.slice(-2),
              );
            }
          }
          if (page.length < 1000) break;
          assert(page.at(-1)!.signature !== beforeSig);
          beforeSig = page.at(-1)!.signature;
        }
        console.log('ER FAILURES', failed, 'OF', seen.size);
        const { Proofs } = await import('../server/src/proofs.ts');
        const proof = await new Proofs(dir, c.base.rpcEndpoint, c.er.rpcEndpoint).build(room.id);
        assert(proof.bell && proof.arm && proof.settlement && proof.joins?.length === players.length);
        const windows: Buffer[] = [];
        for (const signature of [...proof.sirens!, ...proof.windows!]) {
          const t = (
            await (c.er as any)._rpcRequest('getTransaction', [
              signature,
              { maxSupportedTransactionVersion: 1 },
            ])
          ).result;
          for (const line of t.meta.logMessages)
            if (line.startsWith('Program data: Y3Jhc2hvLXNvbC12NA== '))
              windows.push(Buffer.from(line.split(' ').at(-1), 'base64'));
        }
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
          30000,
          async () =>
            awards.every((a) => a.ranked && (!a.prize || a.paid)) || !!products.sheet(room.id).errors?.length,
          350,
        );
        console.log(
          'SOAR delivery',
          awards.map((a) => !!a.ranked),
          products.sheet(room.id).errors,
        );
        nights.finish(q.id, room.id, settlement, awards);
        assert.equal(q.status, 'refund pending');
        assert(awards.every((a) => a.ranked && (!a.prize || a.paid)));
        const winner = awards.find((a) => a.prize);
        if (winner) {
          const { claimPrize } = await import('../server/src/wen.ts');
          const duplicate = await claimPrize(
            c,
            room.id,
            winner.seat,
            new PublicKey(winner.owner),
            admin,
            mint,
          );
          duplicate.add((await import('../server/src/wen.ts')).memo('Duplicate redemption check'));
          await assert.rejects(
            c.sendBase(duplicate, [host]),
            /WrongStatus|wrong status|custom program error/i,
          );
          console.log('Duplicate payout rejected');
        }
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
        assert(outcome.checks.every((x) => x.ok));
        for (const w of outcome.waveProofs) {
          const verify = (sample: typeof w.sample, span: 60 | 300) => {
            const data = windows.find((b) => requireDigest(b) === sample!.digest);
            assert(data);
            verifyWindow(sample!, data, span, sample?.v);
          };
          function requireDigest(b: Buffer) {
            return createHash('sha256').update(b).digest('hex');
          }
          verify(w.sample, 60);
          if (w.trigger) verify({ ...w.sample!, ...w.trigger }, 300);
        }
        console.log('SOL windows verified', windows.length);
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
        const net = before - (await c.base.getBalance(admin));
        console.log('Net host movement', net, 'week', weekOf(live.endsAt));
        assert.equal(JSON.parse(readFileSync(join(dir, 'sponsor.json'), 'utf8')).holds[room.id].actual, net);
        assert(failed * 200 < seen.size);
        if (!process.env.IDLE) assert.equal(q.qualified?.length, players.length);
        await until(
          'placement refund',
          1350000,
          async () => {
            await nights.refund(q.id);
            return q.status === 'refunded';
          },
          1800,
        );
        console.log('Placement refund', q.refund);
        if (process.env.REPEAT) {
          c.beforeBaseSend = undefined;
          c.preflightRejected = undefined;
          h.reserve = undefined;
          h.night = undefined;
          const session = await c.createSession(players[0], host);
          const revoke = new TransactionInstruction({
            programId: SESSION_PROGRAM,
            keys: [session.token, admin, session.owner, SystemProgram.programId].map((pubkey, i) => ({
              pubkey,
              isWritable: i < 2,
              isSigner: i === 2,
            })),
            data: createHash('sha256').update('global:revoke_session_v2').digest().subarray(0, 8),
          });
          await c.sendBase(new Transaction().add(revoke), [host, players[0]]);
          assert.equal(await c.base.getAccountInfo(session.token), null);
          const denied = async (id: number, s: typeof session) => {
            const tx = await c.joinTransaction(
              id,
              0,
              s.owner,
              s.signer.publicKey,
              admin,
              (await c.base.getLatestBlockhash()).blockhash,
            );
            await assert.rejects(
              c.sendBase(tx, [host, s.signer]),
              /AccountNotInitialized|custom program error/i,
            );
          };
          await denied(0, sessions[0]);
          const grant = grants[0].sign;
          grants[0].sign = async (req) => {
            if (req.id === 1) {
              await denied(req.id, session);
              console.log('Stale room and revoked signer rejected');
            }
            return grant(req);
          };
          replacement.beforeBaseSend = undefined;
          replacement.preflightRejected = undefined;
          products.flush = async () => {};
          const startBalance = await c.base.getBalance(admin);
          for (const id of [1, 2]) {
            const next = await h.prepare(
              players.map((p) => p.publicKey),
              'pvp',
              grants,
            );
            const state = await h.start(next, undefined, refresh);
            await qualify(
              sessions.map((s, seat) => ({
                c,
                me: { room: next.room, seat, session: s, home: next.homes[seat] },
              })),
              state.endsAt,
            );
            await sleep(Math.max(0, (state.endsAt + 8) * 1000 - Date.now()));
            assert.equal(await fresh.wrapUp(next), 'magic action');
            const rate = await (await import('./room-audit.ts')).rate(id, erUrl);
            console.log('Repeat rate', id, rate.failed, rate.total);
            assert(rate.underTarget);
          }
          const later = products.sheet(2),
            entry = later.results!.find((x) => x.seat === 0)!;
          assert.equal(entry.sequence, 3);
          await assert.rejects((products as any).score(later, entry), /WrongStatus|custom program error/i);
          const restored = new Products(c, dir, identity);
          await restored.ranks.load();
          await restored.flush();
          for (const id of [1, 2])
            assert(restored.sheet(id).results!.every((x) => x.ranked && (!x.prize || x.paid)));
          console.log(
            'Out of order SOAR rejected, restart delivered both rooms. Combined repeat debit',
            startBalance - (await c.base.getBalance(admin)),
          );
        }
      }
    }
  }
} finally {
  await stop();
}
