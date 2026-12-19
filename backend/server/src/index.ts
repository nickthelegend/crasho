/**
 * CRASHO game server: real-time matchmaking (WebSocket), the bots, and a small read API.
 *
 *   ws  /mm        {type:'queue', mode:'pvp'|'bots', wallet, name?}  ->  queued ... match {room, seat, erUrl, baseUrl}
 *   POST /session {owner, signer, secs?} -> {tx}: a create-session transaction the host already paid for; the wallet signs
 *   GET /health    /rooms    /rooms/:id    /profile/:wallet    /home/:wallet    /week[/:n]    /leaderboard
 *
 * PvP: the queue waits up to CRASHO_PVP_WAIT_MS for more humans once two are in (up to 8), and a lone player gets bots
 * after CRASHO_LONE_WAIT_MS. Solo: one human and seven bots, at once. Every room runs on MagicBlock: VRF seed on
 * Solana, the hidden street seeded by the rollup VRF in a private TEE account, the match on an Ephemeral Rollup ticked
 * by a MagicBlock crank, prices recorded by a second crank from MagicBlock's oracle, settlement (profiles + the season
 * Week) by a Magic Action.
 */
import { Keypair, PublicKey } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { Transaction } from '@solana/web3.js';
import { CrashoClient, P, createSessionIx, weekOf } from '../../sdk/src/index.ts';
import { Host, log } from './host.ts';
import { diagnostic, transportFailure } from './reliability.ts';
import { RoomRunner, type RoomInfo } from './rooms.ts';

const env = (k: string, d?: string) => {
  const v = process.env[k] ?? d;
  if (v === undefined) throw new Error(`Setup required: set ${k}`);
  return v;
};
const BASE_URL = env('CRASHO_BASE_URL', 'https://rpc.magicblock.app/devnet');
const ER_URL = env('CRASHO_ER_URL', 'https://devnet-tee.magicblock.app');
const HOST_KEY = env('CRASHO_HOST_KEY', '.keys/devnet-host.json');
const PORT = Number(env('PORT', '8787'));
const PVP_WAIT_MS = Number(env('CRASHO_PVP_WAIT_MS', '8000'));
const LONE_WAIT_MS = Number(env('CRASHO_LONE_WAIT_MS', '25000'));
const MAX_ROOMS = Number(env('CRASHO_MAX_ROOMS', '4'));

const hostKp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(HOST_KEY, 'utf8'))));
const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: hostKp });
const cfg = await c.config().catch(() => null);
if (!cfg) throw new Error(`Setup required: CRASHO is not initialised on ${BASE_URL} (run scripts/setup.ts)`);
if (!cfg.host.equals(hostKp.publicKey)) throw new Error(`Setup required: ${HOST_KEY} is not the configured host ${cfg.host.toBase58()}`);
const host = new Host(c, hostKp);
await host.ensureWeeks();
log('market crank', await host.ensureMarketCrank());
// the market crank is scheduled for 24 h at a time: top it up when SOL goes stale
await host.checkProgramBuild();
setInterval(() => host.checkProgramBuild().catch((e) => log(`PROGRAM BUILD: ${(e as Error).message}`)), 60_000);
setInterval(() => host.ensureMarketCrank().catch((e) => log(`market crank: ${(e as Error).message.split('\n')[0]}`)), 60_000);
// CRASHO_DEBUG: every 5 s, event-loop lag and rollup latency on the host's client vs a fresh one
if (process.env.CRASHO_DEBUG) {
  const probe = await c.fork();
  let last = Date.now();
  setInterval(async () => {
    const lag = Date.now() - last - 5_000;
    last = Date.now();
    const time = async (cl: CrashoClient) => { const t = Date.now(); try { await cl.er.getLatestBlockhash(); return Date.now() - t; } catch { return -1; } };
    const [mine, fresh] = await Promise.all([time(c), time(probe)]);
    if (lag > 200 || mine > 1_000 || fresh > 1_000) log(`probe: loop lag ${lag} ms, rollup host client ${mine} ms, fresh client ${fresh} ms`);
  }, 5_000);
}
setInterval(() => host.ensureWeeks().catch((e) => log(`weeks: ${(e as Error).message.split('\n')[0]}`)), 3_600_000);

type Ticket = { ws: WebSocket; wallet: PublicKey; name: string; mode: 'pvp' | 'bots'; at: number };
const queue: Ticket[] = [];
const rooms = new Map<number, RoomRunner>();
const history: RoomInfo[] = [];
// Keep unresolved releases addressable even after the 50-room history rolls over.
const recovering = new Map<number, RoomInfo>();
function remember(info: RoomInfo) {
  history.unshift(info);
  history.splice(50);
}
let starting = 0;

const send = (ws: WebSocket, m: unknown) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));

async function launch(tickets: Ticket[], mode: 'pvp' | 'bots') {
  starting++;
  const players = tickets.map((t) => t.wallet);
  tickets.forEach((t) => send(t.ws, { type: 'matched', players: players.map((p) => p.toBase58()), bots: 8 - players.length, status: 'opening room on Solana + VRF seed' }));
  const runner = new RoomRunner(host, c, players, mode);
  let registered = false;
  const over = (info: RoomInfo) => tickets.forEach((t) => send(t.ws, {
    type: 'over', roomId: info.id, winner: info.winner, points: info.points, ranks: info.ranks, settledBy: info.settledBy,
  }));
  try {
    const { id, room } = await runner.prepare();
    rooms.set(id, runner);
    registered = true;
    starting--;
    tickets.forEach((t, seat) => send(t.ws, { type: 'match', roomId: id, room: room.toBase58(), seat, mode, players: players.map((p) => p.toBase58()), erUrl: ER_URL, baseUrl: BASE_URL, avatar: P.avatar(room, seat).toBase58(), home: P.home(t.wallet).toBase58() }));
    const info = await runner.play();
    remember(info);
    over(info);
  } catch (e) {
    const info = runner.info;
    const { id } = info;
    const msg = diagnostic(e);
    log(`room ${id} failed: ${msg}`);
    info.error = msg;
    if (id >= 0) {
      info.release = 'recovering';
      recovering.set(id, info);
      rooms.delete(id);
    }
    remember(info);
    tickets.forEach((t) => send(t.ws, { type: 'error', roomId: id, release: info.release, message: 'Room failed: ' + msg }));
    if (id >= 0) {
      // A network partition can outlast both retry windows. Keep the alert
      // visible and give only transport failures one final delayed pass.
      for (let pass = 0; pass < 2; pass++) {
        try {
          const by = await host.recover(id, runner.observe, runner.snapshot);
          info.release = 'released';
          recovering.delete(id);
          if (by !== 'never started') {
            info.status = 'closed';
            info.settledBy = by;
            delete info.error;
            over(info);
          }
          log(`room ${id} recovered (${by}), release verified`);
          break;
        } catch (err) {
          info.release = 'escalated';
          info.recoveryError = diagnostic(err);
          const retry = pass === 0 && transportFailure(err);
          log(`ALERT: room ${id} RELEASE UNVERIFIED. ${retry ? 'Final recovery in 12 s' : 'Operator intervention required'}: ${info.recoveryError}`);
          tickets.forEach(t => send(t.ws, { type: 'error', roomId: id, release: info.release, message: info.recoveryError }));
          if (!retry) break;
          await new Promise(resolve => setTimeout(resolve, 12_000));
          info.release = 'recovering';
          log('room', id, 'resuming recovery after escalation');
        }
      }
    }
  } finally {
    if (!registered) starting--;
    rooms.delete(runner.info.id);
  }
}

function matchmake() {
  if (rooms.size + starting >= MAX_ROOMS) return;
  const now = Date.now();
  const solo = queue.findIndex((t) => t.mode === 'bots');
  if (solo >= 0) return void launch(queue.splice(solo, 1), 'bots');
  const pvp = queue.filter((t) => t.mode === 'pvp');
  if (pvp.length === 0) return;
  const oldest = pvp[0].at;
  const full = pvp.length >= 8;
  const ready = pvp.length >= 2 && now - pvp[1].at >= PVP_WAIT_MS;
  const lone = pvp.length === 1 && now - oldest >= LONE_WAIT_MS;
  if (full || ready || lone) {
    const take = pvp.slice(0, 8);
    take.forEach((t) => queue.splice(queue.indexOf(t), 1));
    void launch(take, 'pvp');
  }
}
setInterval(matchmake, 500);

const json = (res: import('node:http').ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(body, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
};

const readBody = (req: import('node:http').IncomingMessage) => new Promise<any>((resolve, reject) => {
  let b = '';
  req.on('data', (d) => { b += d; if (b.length > 4096) reject(new Error('body too large')); });
  req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { reject(new Error('bad JSON')); } });
});
/** Session sponsorship: one per wallet per 10 minutes (the host pays ~0.002 SOL of devnet rent per token). */
const sponsored = new Map<string, number>();

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type' });
    return res.end();
  }
  try {
    if (url.pathname === '/session' && req.method === 'POST') {
      const b = await readBody(req);
      let owner: PublicKey, signer: PublicKey;
      try { owner = new PublicKey(b.owner); signer = new PublicKey(b.signer); } catch { return json(res, 400, { error: 'owner and signer must be base58 public keys' }); }
      const last = sponsored.get(owner.toBase58()) ?? 0;
      if (Date.now() - last < 600_000) return json(res, 429, { error: 'one sponsored session per wallet per 10 minutes' });
      sponsored.set(owner.toBase58(), Date.now());
      const secs = Math.min(Math.max(Number(b.secs) || 3600, 300), 4 * 3600);
      const tx = new Transaction().add(createSessionIx(P.sessionToken(signer, owner), signer, hostKp.publicKey, owner, secs));
      tx.feePayer = hostKp.publicKey;
      tx.recentBlockhash = (await c.base.getLatestBlockhash('confirmed')).blockhash;
      tx.partialSign(hostKp);
      return json(res, 200, { tx: tx.serialize({ requireAllSignatures: false }).toString('base64') });
    }
    if (url.pathname === '/health') return json(res, 200, { ok: true, host: hostKp.publicKey.toBase58(), program: c.program.programId.toBase58(), baseUrl: BASE_URL, erUrl: ER_URL.replace(/token=[^&]+/, 'token=…'), queue: queue.length, live: rooms.size });
    if (url.pathname === '/rooms') return json(res, 200, { live: [...rooms.values()].map((r) => r.info), recent: history, recovering: [...recovering.values()] });
    const m = url.pathname.match(/^\/rooms\/(\d+)$/);
    if (m) {
      const r = rooms.get(Number(m[1]));
      if (!r) {
        const info = recovering.get(Number(m[1])) ?? history.find(row => row.id === Number(m[1]));
        return info ? json(res, 200, { info }) : json(res, 404, { error: 'no such room' });
      }
      return json(res, 200, { info: r.info, room: r.room, avatars: r.squad?.avatars, homes: r.homes, bots: r.squad?.summary(), events: r.events.slice(-50) });
    }
    const pm = url.pathname.match(/^\/profile\/(\w{32,44})$/);
    if (pm) {
      const p = await c.profile(new PublicKey(pm[1]));
      return p ? json(res, 200, p) : json(res, 404, { error: 'no profile yet' });
    }
    const hm = url.pathname.match(/^\/home\/(\w{32,44})$/);
    if (hm) {
      const h = await c.home(P.home(new PublicKey(hm[1])));
      return h ? json(res, 200, h) : json(res, 404, { error: 'no Home yet: it is created on first play' });
    }
    const wm = url.pathname.match(/^\/week(?:\/(\d+))?$/);
    if (wm) {
      const n = wm[1] ? Number(wm[1]) : weekOf(Math.floor(Date.now() / 1000));
      const w = await c.week(n);
      return w ? json(res, 200, w) : json(res, 404, { error: `week ${n} not opened` });
    }
    if (url.pathname === '/leaderboard') {
      const all = await (c.program.account as any).profile.all();
      const rows = all.map((a: any) => ({ owner: a.account.owner.toBase58(), name: Buffer.from(a.account.name).toString().replace(/\0+$/, ''), wins: a.account.wins, games: a.account.games, best: a.account.bestWorth.toString(), yoinks: a.account.yoinks }));
      rows.sort((a: any, b: any) => b.wins - a.wins || Number(BigInt(b.best) - BigInt(a.best)));
      return json(res, 200, rows.slice(0, 50));
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, 500, { error: (e as Error).message });
  }
});

const wss = new WebSocketServer({ server, path: '/mm' });
wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let m: any;
    try { m = JSON.parse(String(raw)); } catch { return send(ws, { type: 'error', message: 'bad JSON' }); }
    if (m.type === 'queue') {
      let wallet: PublicKey;
      try { wallet = new PublicKey(m.wallet); } catch { return send(ws, { type: 'error', message: 'wallet must be a base58 public key' }); }
      if (m.mode !== 'pvp' && m.mode !== 'bots') return send(ws, { type: 'error', message: "mode must be 'pvp' or 'bots'" });
      if (queue.some((t) => t.wallet.equals(wallet))) return send(ws, { type: 'error', message: 'already queued' });
      queue.push({ ws, wallet, name: String(m.name ?? 'degen').slice(0, 16), mode: m.mode, at: Date.now() });
      send(ws, { type: 'queued', mode: m.mode, position: queue.filter((t) => t.mode === m.mode).length });
    } else if (m.type === 'leave') {
      const i = queue.findIndex((t) => t.ws === ws);
      if (i >= 0) queue.splice(i, 1);
    }
  });
  ws.on('close', () => {
    const i = queue.findIndex((t) => t.ws === ws);
    if (i >= 0) queue.splice(i, 1);
  });
});

server.listen(PORT, () => log(`CRASHO server on :${PORT} · host ${hostKp.publicKey.toBase58()} · rollup ${ER_URL.split('?')[0]}`));
