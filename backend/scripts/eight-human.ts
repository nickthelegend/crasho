// One hosted PvP match, eight independent guest sessions, no operator signer.
// Fill all unlocked pads, then arm one 2x Send It per seat in the same window.
import { readFileSync, realpathSync } from 'node:fs';
import { Keypair, PublicKey } from '@solana/web3.js';
import {
  CrashoClient,
  MAP,
  P,
  decodeAvatar,
  decodeHome,
  decodeRoom,
  rules,
  type AvatarState,
} from '../sdk/src/index.ts';
import { baseUrl, guest, join, server, sleep } from './guest.ts';

const now = () => Math.floor(Date.now() / 1000);
const clean = (e: unknown) =>
  String(e)
    .split('\n')[0]
    .replace(/token=[^&\s]+/g, 'token=…')
    .slice(0, 180);
async function run() {
  const quota = await (await fetch(server + '/quota')).json();
  if (!quota.eightFreshLamports || Math.min(quota.ipRemaining, quota.dayRemaining) < quota.eightFreshLamports)
    throw Error('Insufficient sponsorship for eight fresh guests.');
  // A new Home has four unlocked pads. For a 96-pad stress run accept eight
  // pre-played disposable wallets and require twelve occupied pads on each.
  const paths = process.argv.slice(2);
  if (paths.length && paths.length !== 8) throw Error('Supply either zero or eight disposable wallet paths.');
  let keys = Array.from({ length: 8 }, () => Keypair.generate());
  if (paths.length) {
    try {
      keys = paths.map((path) => {
        if (realpathSync(path).split('/').includes('.keys')) throw Error();
        return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
      });
    } catch {
      throw Error('Invalid disposable test key file.');
    }
    const check = await CrashoClient.connect({ baseUrl, erUrl: baseUrl, wallet: Keypair.generate() });
    const cfg = await check.config();
    if (
      new Set(keys.map((k) => String(k.publicKey))).size !== 8 ||
      keys.some((k) => cfg.host.equals(k.publicKey) || cfg.admin.equals(k.publicKey))
    )
      throw Error('Eight distinct test wallets required.');
    for (const key of keys) {
      const home = await check.home(P.home(key.publicKey));
      if (
        !home?.inRoom.equals(PublicKey.default) ||
        home.upgrades[2] !== 2 ||
        !home.pads.every((p) => p.creature && !p.lev)
      )
        throw Error('Prepared mode requires 12 occupied, unsent pads per idle Home.');
    }
  }
  const guests = await Promise.all(keys.map((key) => guest(key)));
  const roster = guests.map((g) => String(g.session.owner));
  const games = (await Promise.all(guests.map((g) => join(g, roster)))).sort((a, b) => a.me.seat - b.me.seat);
  const {
    c,
    me: { room },
    id,
    end,
  } = games[0];
  if (!games.every((g, i) => g.id === id && g.me.seat === i)) throw Error('Expected a single eight-seat room');
  console.log('PvP room', id, 'ends', new Date(end * 1000).toISOString());
  const homeKeys = games.map((g) => g.me.home),
    avatars = P.avatars(room);
  const sends = new Map<number, string>(),
    targets = new Map<number, number>();
  const attempts = Array(8).fill(0),
    lastStep = Array(8).fill(0);
  let full = false,
    complete = false,
    lastPrint = 0,
    failures = 0;

  async function walk(a: AvatarState, to: readonly number[], level: number) {
    const i = a.seat;
    const d = Math.hypot(to[0] - a.x, to[1] - a.z);
    const dt = Math.min(1200, Date.now() - lastStep[i]);
    const stride = Math.floor(dt * 0.07) - (level === a.level ? 0 : 20);
    if (stride < 1) return;
    const k = Math.min(1, stride / Math.max(1, d));
    lastStep[i] = Date.now();
    await games[i].c.step(games[i].me, a.x + k * (to[0] - a.x), a.z + k * (to[1] - a.z), level);
  }
  while (now() < end - 1) {
    const start = Date.now();
    const data = await c.er.getMultipleAccountsInfo([room, ...avatars, ...homeKeys]).catch(() => null);
    if (!data || data.some((a) => !a)) {
      await sleep(500);
      continue;
    }
    const r = decodeRoom(c.program, room, data[0]!.data);
    if (r.status !== 'live') break;
    const homes = homeKeys.map((key, i) => decodeHome(c.program, key, data[i + 9]!.data));
    const av = avatars.map((key, i) => decodeAvatar(c.program, key, data[i + 1]!.data));
    const counts = homes.map((h) => h.pads.filter((p) => p.creature).length);
    const filled = homes.map((h, i) => counts[i] === rules.padCap(h.upgrades[2]));
    full ||= filled.every(Boolean);
    if (now() - lastPrint >= 10 || (full && !sends.size)) {
      console.log('ticks', r.ticks, 'occupied', counts.join('/'), 'sent', sends.size);
      lastPrint = now();
    }
    if (
      filled.every(Boolean) &&
      sends.size === 8 &&
      homes.every((h) => h.pads.some((p) => p.lev === 2 && p.levEntry > 0))
    ) {
      console.log(
        'Full pads + eight confirmed sends',
        JSON.stringify({ ticks: r.ticks, counts, signatures: [...sends] }),
      );
      complete = true;
      break;
    }
    // Release stale reservations after a refresh or sweep. Allocate different nearby
    // sockets to the eight clients to avoid racing for just the first listing.
    for (const [seat, slot] of targets)
      if (av[seat].carrying || filled[seat] || !r.street[slot]?.creature) targets.delete(seat);
    const actions = await Promise.allSettled(
      games.map(async (g, i) => {
        const a = av[i],
          h = homes[i],
          pos: [number, number] = [a.x, a.z];
        if (h.pads.some((p) => p.lev)) return;
        if (filled[i]) {
          if (!full || sends.has(i)) return;
          const pad = attempts[i]++ % counts[i];
          sends.set(i, await g.c.sendIt(g.me, pad, 2));
          return;
        }
        if (a.carrying) {
          if (!rules.atBase(pos, i)) return walk(a, MAP.bases[i], 0);
          if (a.level !== 1) return walk(a, pos, 1);
          return g.c.place(g.me, 255);
        }
        if (a.level) return walk(a, pos, 0);
        let slot = targets.get(i);
        if (slot === undefined) {
          const taken = new Set(targets.values());
          const free = r.street
            .map((l, j) => ({ l, j }))
            .filter(
              ({ l, j }) => l.creature && l.socket < 72 && !taken.has(j) && (!l.airdrop || l.listedAt <= now()),
            )
            .sort((a, b) => a.l.socket - b.l.socket);
          if (!free.length) return;
          slot = free[0].j;
          targets.set(i, slot);
        }
        const dest = rules.socketPos(r.street[slot].socket);
        // The moving front can teleport a runner. Re-read the authoritative
        // avatar on every step and wait in the plaza while the wave passes.
        if (r.crashEnd > now() && now() >= r.crashAt + 5 && a.z > MAP.streetTop) return;
        if (rules.within(pos, dest, MAP.grabRadius - 2)) return g.c.grab(g.me, slot);
        return walk(a, dest, 0);
      }),
    );
    for (const a of actions) if (a.status === 'rejected' && failures++ < 6) console.warn(clean(a.reason));
    await sleep(Math.max(0, 450 - (Date.now() - start)));
  }
  await sleep(Math.max(0, (end + 5) * 1000 - Date.now()));
  let released = false;
  for (let i = 0; i < 90; i++) {
    const rows = await c.base.getMultipleAccountsInfo(homeKeys).catch(() => null);
    if (
      rows?.every(
        (a, i) =>
          a &&
          a.owner.equals(c.program.programId) &&
          decodeHome(c.program, homeKeys[i], a.data).inRoom.equals(PublicKey.default),
      )
    ) {
      released = true;
      break;
    }
    await sleep(2000);
  }
  console.log(
    JSON.stringify({ id, full, confirmedSends: sends.size, complete, released, actionFailures: failures }),
  );
  process.env.ER = c.er.rpcEndpoint.split('?')[0];
  process.env.ROOM = String(id);
  process.env.EVERY = '1';
  process.env.SINCE = '0';
  const { result } = await import('./tick-cu.ts');
  console.log(JSON.stringify(await (await import('./room-audit.ts')).auditRoom(id,8)));
  if (!complete || !released || result.unread || result.failed || result.ticks.n!==600 || result.bells.n!==1)
    throw Error('Incomplete workload, settlement or history. Do not report as a full measurement.');
}
run().catch((e) => {
  console.error(clean(e));
  process.exitCode = 1;
});
