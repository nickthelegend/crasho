/**
 * End-to-end on MagicBlock devnet, no mocks: starts the real game server, then headless players queue over the
 * matchmaking WebSocket exactly like the game client will.
 *   - PvP room: 2 humans (+6 bots fill)       - Solo room: 1 human vs 7 bots
 * Each human signs one session-key transaction on Solana, then plays gasless on the rollup with the session key:
 * claims the first-join Airdrop (rollup VRF), runs to a street socket, grabs, runs home, climbs to the ground floor,
 * places, banks the pile, repeat (the program checks every step's speed and height). After the bell it checks on
 * Solana: room settled (by the Magic Action or the host), each player's Profile and persistent Home updated (season
 * points, Airdrop, out of the room), the season Week holds their points, rent reclaimed.
 *
 *   npx tsx scripts/e2e-devnet.ts            (writes evidence/e2e-devnet-<time>.json)
 */
import { Keypair, PublicKey } from '@solana/web3.js';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';
import { CrashoClient, MAP, P, rules, weekOf, type AvatarState, type RoomState, type Seat, type Session } from '../sdk/src/index.ts';

const BASE_URL = process.env.CRASHO_BASE_URL ?? 'https://rpc.magicblock.app/devnet';
const ER_URL = process.env.CRASHO_ER_URL ?? 'https://devnet-tee.magicblock.app';
const PORT = Number(process.env.PORT ?? 8799);
const host = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_HOST_KEY ?? '.keys/devnet-host.json', 'utf8'))));
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 23), ...a);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Result = {
  name: string; wallet: string; mode: string; roomId?: number; room?: string; seat?: number; matchedInMs?: number;
  sessionSig?: string; steps: number; rejectedSteps: number; resyncs: number; grabs: number; places: number; airdrops: number;
  collects: number; errors: string[]; over?: unknown; profile?: unknown; home?: unknown; weekPoints?: number;
};

async function player(name: string, mode: 'pvp' | 'bots'): Promise<Result> {
  const kp = Keypair.generate();
  const res: Result = { name, wallet: kp.publicKey.toBase58(), mode, steps: 0, rejectedSteps: 0, resyncs: 0, grabs: 0, places: 0, airdrops: 0, collects: 0, errors: [] };
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/mm`);
  await new Promise((r, j) => { ws.once('open', r); ws.once('error', j); });
  const t0 = Date.now();
  ws.send(JSON.stringify({ type: 'queue', mode, wallet: kp.publicKey.toBase58(), name }));
  const match: any = await new Promise((resolve, reject) => {
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      log(`[${name}]`, m.type, m.status ?? m.message ?? m.roomId ?? '');
      if (m.type === 'match') resolve(m);
      if (m.type === 'error') reject(new Error(m.message));
    });
  });
  res.matchedInMs = Date.now() - t0;
  res.roomId = match.roomId;
  res.room = match.room;
  res.seat = match.seat;
  let failed: string | null = null;
  const overP = new Promise((resolve) => ws.on('message', (raw) => {
    const m = JSON.parse(String(raw));
    if (m.type === 'error') failed = m.message;
    if (m.type === 'over' || m.type === 'error') resolve(m);
  }));

  const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: kp });
  // one wallet signature: a MagicBlock session key for this match (the matchmaker's host pays the token's rent)
  const s: Session = await c.createSession(kp, host, 1800);
  res.sessionSig = 'created';
  const room = new PublicKey(match.room);
  const seat: number = match.seat;
  const homeKey = new PublicKey(match.home);
  const me: Seat = { room, seat, home: homeKey, session: s };
  let r: RoomState | null = await c.room(room);
  const avatars: (AvatarState | null)[] = Array(8).fill(null);
  (await c.avatars(room)).forEach((a) => (avatars[a.seat] = a));
  const stop = c.watch(room, [homeKey], (u) => { if (u.room) r = u.room; if (u.avatar) avatars[u.avatar.seat] = u.avatar; });
  // also poll once a second: the chain is the truth (sweeps teleport us home; a refused step leaves us behind)
  const poll = setInterval(async () => {
    const [nr, me] = await Promise.all([c.room(room).catch(() => null), c.avatar(room, seat).catch(() => null)]);
    if (nr) r = nr;
    if (me) {
      avatars[seat] = me;
      if (me.respawns !== respawns || Math.hypot(me.x - pos[0], me.z - pos[1]) > 80) { respawns = me.respawns; pos = [me.x, me.z]; level = me.level; res.resyncs++; }
    }
  }, 1000);
  let pos: [number, number] = [...MAP.bases[seat]] as [number, number];
  let respawns = avatars[seat]!.respawns;
  let level = avatars[seat]!.level;

  // wait for the host to start the match
  while (r?.status !== 'live') {
    if (failed) { clearInterval(poll); stop(); throw new Error(failed); }
    await sleep(300);
    r = await c.room(room).catch(() => r);
  }
  log(`[${name}] live in room ${match.roomId} seat ${seat}`);
  // first join: an Airdrop is due (MagicBlock rollup VRF rolls it, the callback places it)
  await c.claimAirdrop(me).then(() => res.airdrops++).catch((e) => res.errors.push(`airdrop: ${(e as Error).message.split('\n')[0]}`));
  /** One step toward `to` at height `want` (0 street, 1 = the ground floor inside the base). */
  const walk = async (to: readonly [number, number], want = 0) => {
    const a = avatars[seat]!;
    if (a.respawns !== respawns) { respawns = a.respawns; pos = [a.x, a.z]; level = a.level; }
    const change = want !== level;
    const max = Math.floor((rules.maxStep(250, 0, false) - 25) * 0.8) - (change ? 22 : 0);
    const d = Math.hypot(to[0] - pos[0], to[1] - pos[1]);
    if (d < 6 && !change) return true;
    const k = d < 1 ? 1 : Math.min(1, Math.max(max, 0) / d);
    pos = [Math.round(pos[0] + (to[0] - pos[0]) * k), Math.round(pos[1] + (to[1] - pos[1]) * k)];
    if (change) level = want >= 1 && !rules.atBase(pos, seat) ? 0 : level + Math.sign(want - level);
    res.steps++;
    await c.step(me, pos[0], pos[1], level).catch(async (e) => {
      res.rejectedSteps++;
      if (res.errors.length < 8) res.errors.push(`step: ${(e as Error).message.split('\n')[0]}`);
      const a = await c.avatar(room, seat).catch(() => null);
      if (a) { avatars[seat] = a; pos = [a.x, a.z]; respawns = a.respawns; level = a.level; }
    });
    return k >= 1 && level === want;
  };
  while (r && r.status === 'live') {
    const t = Date.now();
    try {
      const a = avatars[seat]!;
      const now = Math.floor(Date.now() / 1000);
      const crashNear = now >= r.crashAt - 4 && now <= r.crashAt + 30;
      if (a.carrying > 0 || crashNear) {
        // home (the plaza ring is above the wave), up to the ground floor, place what we carry
        if (rules.atBase(pos, seat) && (await walk(MAP.bases[seat], a.carrying > 0 ? 1 : 0)) && a.carrying > 0) {
          await c.place(me, 255); res.places++;
          if (res.places % 2 === 0) { await c.collect(me); res.collects++; }
        } else await walk(MAP.bases[seat], rules.atBase(pos, seat) && a.carrying > 0 ? 1 : 0);
      } else if (level !== 0) {
        await walk(pos, 0);
      } else {
        // nearest listing in the first two blocks (skip the Rug Vault behind its door)
        const listed = r.street.map((l, i) => ({ i, at: rules.socketPos(l.socket), l })).filter(({ l }) => l.creature && l.socket < 48);
        const best = listed.sort((x, y) => Math.hypot(x.at[0] - pos[0], x.at[1] - pos[1]) - Math.hypot(y.at[0] - pos[0], y.at[1] - pos[1]))[0];
        if (best) {
          if (rules.within(pos, best.at, MAP.grabRadius - 6)) { await c.grab(me, best.i); res.grabs++; }
          else await walk(best.at);
        } else await walk(MAP.bases[seat]);
      }
    } catch (e) {
      if (res.errors.length < 8) res.errors.push((e as Error).message.split('\n')[0]);
    }
    await sleep(Math.max(0, 250 - (Date.now() - t)));
  }
  clearInterval(poll);
  await stop();
  log(`[${name}] bell: steps ${res.steps} (resyncs ${res.resyncs}), grabs ${res.grabs}, places ${res.places}`);
  res.over = await overP;
  ws.close();
  const prof = await c.profile(kp.publicKey);
  res.profile = prof && { games: prof.games, wins: prof.wins, bestWorth: prof.bestWorth.toString(), totalWorth: prof.totalWorth.toString(), yoinks: prof.yoinks };
  const h = await c.home(homeKey);
  res.home = h && { inRoom: h.inRoom.toBase58(), cash: h.cash, seasonPoints: h.seasonPoints, airdrops: h.airdrops, discovered: h.discovered.toString(2).split('1').length - 1, pads: h.pads.filter((p) => p.creature).length, bench: h.bench.filter((x) => x).length };
  const endsAt = (r as RoomState | null)?.endsAt ?? Math.floor(Date.now() / 1000);
  const w = await c.week(weekOf(endsAt));
  res.weekPoints = w?.top.find((e) => e.owner.equals(kp.publicKey))?.points ?? 0;
  return res;
}

const server = spawn('npx', ['tsx', 'server/src/index.ts'], {
  env: { ...process.env, PORT: String(PORT), CRASHO_PVP_WAIT_MS: '3000', CRASHO_DEBUG: process.env.CRASHO_DEBUG ?? '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const serverLog: string[] = [];
server.stdout.on('data', (d) => { const t = String(d); serverLog.push(t); process.stdout.write(`  server| ${t}`); });
server.stderr.on('data', (d) => { const t = String(d); if (!/DeprecationWarning|trace-deprecation/.test(t)) { serverLog.push(t); process.stdout.write(`  server! ${t}`); } });
const kill = () => { try { server.kill('SIGTERM'); } catch {} };
process.on('exit', kill);
process.on('SIGINT', () => { kill(); process.exit(1); });

try {
  for (let i = 0; i < 60 && !serverLog.join('').includes('CRASHO server on'); i++) await sleep(500);
  if (!serverLog.join('').includes('CRASHO server on')) throw new Error(`server did not start:\n${serverLog.join('')}`);
  // every player's outcome is recorded, even if one room fails
  const names: [string, 'pvp' | 'bots'][] = [['alice', 'pvp'], ['bob', 'pvp'], ['carol', 'bots']];
  const settled = await Promise.allSettled(names.map(([n, m]) => player(n, m)));
  const results: Result[] = settled.map((x, i) => x.status === 'fulfilled' ? x.value
    : { name: names[i][0], wallet: '', mode: names[i][1], steps: 0, rejectedSteps: 0, resyncs: 0, grabs: 0, places: 0, airdrops: 0, collects: 0, errors: [String((x.reason as Error).message).split('\n')[0]] });
  const rooms = await (await fetch(`http://127.0.0.1:${PORT}/rooms`)).json();
  const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: host });
  const closed = await Promise.all(results.filter((r) => r.room).map(async (r) => ({ room: r.room, onSolana: !!(await c.base.getAccountInfo(new PublicKey(r.room!))) })));
  const evidence = { at: new Date().toISOString(), program: c.program.programId.toBase58(), baseUrl: BASE_URL, erUrl: ER_URL.split('?')[0], results, rooms, closed };
  mkdirSync('evidence', { recursive: true });
  const file = `evidence/e2e-devnet-${Date.now()}.json`;
  writeFileSync(file, JSON.stringify(evidence, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
  log('evidence written to', file);
  const ok = results.every((r) => {
    const h = r.home as any;
    return (r.profile as any)?.games === 1 && r.places > 0 && h && h.inRoom === PublicKey.default.toBase58() && h.seasonPoints > 0 && h.airdrops >= 1 && (r.weekPoints ?? 0) > 0;
  });
  log(ok ? 'E2E PASS' : 'E2E FAIL');
  kill();
  process.exit(ok ? 0 : 1);
} catch (e) {
  log('E2E ERROR', (e as Error).message);
  kill();
  process.exit(1);
}
