/**
 * End-to-end on MagicBlock devnet, no mocks: starts the real game server, then headless players queue over the
 * matchmaking WebSocket exactly like the game client will.
 *   - PvP room: 2 humans (+6 bots fill)       - Solo room: 1 human vs 7 bots
 * Each human signs one session-key transaction on Solana, then plays gasless on the rollup with the session key: runs
 * to a street pad, grabs, runs home, places, repeat (the program checks every step's speed). After the bell it checks
 * on Solana: room settled (by the Magic Action or the host), each player's Profile updated, rent reclaimed.
 *
 *   npx tsx scripts/e2e-devnet.ts            (writes evidence/e2e-devnet-<time>.json)
 */
import { Keypair, PublicKey } from '@solana/web3.js';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';
import { CrashoClient, MAP, P, rules, type AvatarState, type RoomState, type Session } from '../sdk/src/index.ts';

const BASE_URL = process.env.CRASHO_BASE_URL ?? 'https://rpc.magicblock.app/devnet';
const ER_URL = process.env.CRASHO_ER_URL ?? 'https://devnet-tee.magicblock.app';
const PORT = Number(process.env.PORT ?? 8799);
const host = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_HOST_KEY ?? '.keys/devnet-host.json', 'utf8'))));
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 23), ...a);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Result = {
  name: string; wallet: string; mode: string; roomId?: number; room?: string; seat?: number; matchedInMs?: number;
  sessionSig?: string; steps: number; rejectedSteps: number; resyncs: number; grabs: number; places: number; errors: string[];
  over?: unknown; profile?: unknown;
};

async function player(name: string, mode: 'pvp' | 'bots'): Promise<Result> {
  const kp = Keypair.generate();
  const res: Result = { name, wallet: kp.publicKey.toBase58(), mode, steps: 0, rejectedSteps: 0, resyncs: 0, grabs: 0, places: 0, errors: [] };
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
  const overP = new Promise((resolve) => ws.on('message', (raw) => { const m = JSON.parse(String(raw)); if (m.type === 'over' || m.type === 'error') resolve(m); }));

  const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: kp });
  // one wallet signature: a MagicBlock session key for this match (the matchmaker's host pays the token's rent)
  const s: Session = await c.createSession(kp, host, 1800);
  res.sessionSig = 'created';
  const room = new PublicKey(match.room);
  const seat: number = match.seat;
  let r: RoomState | null = await c.room(room);
  const avatars: (AvatarState | null)[] = Array(8).fill(null);
  (await c.avatars(room)).forEach((a) => (avatars[a.seat] = a));
  const stop = c.watch(room, (u) => { if (u.room) r = u.room; if (u.avatar) avatars[u.avatar.seat] = u.avatar; });
  // also poll once a second: the chain is the truth (sweeps teleport us home; a refused step leaves us behind)
  const poll = setInterval(async () => {
    const [nr, me] = await Promise.all([c.room(room).catch(() => null), c.avatar(room, seat).catch(() => null)]);
    if (nr) r = nr;
    if (me) {
      avatars[seat] = me;
      if (me.respawns !== respawns || Math.hypot(me.x - pos[0], me.z - pos[1]) > 80) { respawns = me.respawns; pos = [me.x, me.z]; res.resyncs++; }
    }
  }, 1000);
  let pos: [number, number] = [...MAP.bases[seat]] as [number, number];
  let respawns = avatars[seat]!.respawns;

  // wait for the host to start the match
  while (r?.status !== 'live') { await sleep(300); r = await c.room(room); }
  log(`[${name}] live in room ${match.roomId} seat ${seat}`);
  const walk = async (to: readonly [number, number]) => {
    const me = avatars[seat]!;
    if (me.respawns !== respawns) { respawns = me.respawns; pos = [me.x, me.z]; }
    const max = Math.floor((rules.maxStep(250, r!.bases[seat].upgrades[0], false) - 25) * 0.8);
    const d = Math.hypot(to[0] - pos[0], to[1] - pos[1]);
    if (d < 6) return true;
    const k = Math.min(1, max / d);
    pos = [Math.round(pos[0] + (to[0] - pos[0]) * k), Math.round(pos[1] + (to[1] - pos[1]) * k)];
    res.steps++;
    await c.step(room, seat, pos[0], pos[1], false, s).catch(async (e) => {
      res.rejectedSteps++;
      if (res.errors.length < 8) res.errors.push(`step: ${(e as Error).message.split('\n')[0]}`);
      const a = await c.avatar(room, seat).catch(() => null);
      if (a) { avatars[seat] = a; pos = [a.x, a.z]; respawns = a.respawns; }
    });
    return k >= 1;
  };
  while (r && r.status === 'live') {
    const t = Date.now();
    try {
      const me = avatars[seat]!;
      if (me.carrying > 0) {
        if (rules.atBase(pos, seat) && (await walk(MAP.bases[seat]))) {
          await c.place(room, seat, s); res.places++;
        } else await walk(MAP.bases[seat]);
      } else {
        // nearest listed brainrot on the upper street (skip the Rug Vault)
        const slots = r.street.map((l, i) => ({ i, l })).filter(({ i, l }) => l.creature && i !== MAP.vaultSlot);
        const best = slots.sort((a, b) => Math.hypot(MAP.slots[a.i][0] - pos[0], MAP.slots[a.i][1] - pos[1]) - Math.hypot(MAP.slots[b.i][0] - pos[0], MAP.slots[b.i][1] - pos[1]))[0];
        if (best) {
          const at = MAP.slots[best.i];
          if (rules.within(pos, at, MAP.grabRadius - 10)) { await c.grab(room, seat, best.i, s); res.grabs++; }
          else await walk(at);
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
  const results = await Promise.all([player('alice', 'pvp'), player('bob', 'pvp'), player('carol', 'bots')]);
  const rooms = await (await fetch(`http://127.0.0.1:${PORT}/rooms`)).json();
  const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: host });
  const closed = await Promise.all(results.map(async (r) => ({ room: r.room, onSolana: !!(await c.base.getAccountInfo(new PublicKey(r.room!))) })));
  const evidence = { at: new Date().toISOString(), program: c.program.programId.toBase58(), baseUrl: BASE_URL, erUrl: ER_URL.split('?')[0], results, rooms, closed };
  mkdirSync('evidence', { recursive: true });
  const file = `evidence/e2e-devnet-${Date.now()}.json`;
  writeFileSync(file, JSON.stringify(evidence, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
  log('evidence written to', file);
  const ok = results.every((r) => (r.profile as any)?.games === 1 && r.places > 0);
  log(ok ? 'E2E PASS' : 'E2E FAIL');
  kill();
  process.exit(ok ? 0 : 1);
} catch (e) {
  log('E2E ERROR', (e as Error).message);
  kill();
  process.exit(1);
}
