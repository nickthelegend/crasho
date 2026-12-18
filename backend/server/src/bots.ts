/**
 * The seven bot rivals. Each bot is a real seat in the room: its moves and actions are rollup transactions signed by
 * the host, checked by the program exactly like a human's (speed, reach, locks, shields). Personalities from
 * CHARACTERS.md: 100x Larry sends everything 10x, Diamond Dan locks all the time, Short Sally sells into dumps,
 * Copy Cat Carl chases whoever leads, Airdrop Andy holds the Rug Vault door, Forever Bag Benny never sells, Stable Sid
 * plays safe.
 */
import { Keypair, PublicKey } from '@solana/web3.js';
import { CATALOG, CrashoClient, MAP, rules, type AvatarState, type RoomState } from '../../sdk/src/index.ts';
import { log } from './host.ts';

export const BOT_NAMES = ['100x Larry', 'Stable Sid', 'Forever Bag Benny', 'Copy Cat Carl', 'Diamond Dan', 'Airdrop Andy', 'Short Sally'];
type Persona = 'larry' | 'sid' | 'benny' | 'carl' | 'dan' | 'andy' | 'sally';
const PERSONAS: Persona[] = ['larry', 'sid', 'benny', 'carl', 'dan', 'andy', 'sally'];
type P2 = [number, number];

type Bot = {
  seat: number;
  persona: Persona;
  name: string;
  pos: P2;
  lastStep: number;
  busyUntil: number;
  yoinkAt: number;
  respawns: number;
  stats: { steps: number; rejected: number; actions: Record<string, number>; failed: Record<string, number> };
};

export class BotSquad {
  readonly bots: Bot[] = [];
  room: RoomState | null = null;
  avatars: (AvatarState | null)[] = Array(8).fill(null);
  private timer: NodeJS.Timeout | null = null;
  private poll: NodeJS.Timeout | null = null;
  private stop: (() => Promise<void>) | null = null;

  constructor(readonly c: CrashoClient, readonly host: Keypair, readonly key: PublicKey, seats: number[]) {
    seats.forEach((seat, i) => {
      const persona = PERSONAS[i % PERSONAS.length];
      this.bots.push({
        seat, persona, name: BOT_NAMES[i % BOT_NAMES.length], pos: [...MAP.bases[seat]] as P2, lastStep: 0, busyUntil: 0, yoinkAt: 0,
        respawns: 0, stats: { steps: 0, rejected: 0, actions: {}, failed: {} },
      });
    });
  }

  async run() {
    this.room = await this.c.room(this.key);
    (await this.c.avatars(this.key)).forEach((a) => (this.avatars[a.seat] = a));
    this.stop = this.c.watch(this.key, (s) => {
      if (s.room) this.room = s.room;
      if (s.avatar) this.avatars[s.avatar.seat] = s.avatar;
    });
    this.timer = setInterval(() => this.bots.forEach((b) => this.think(b).catch(() => {})), 200);
    // the chain is the truth: poll the room and avatars each second too (in case the rollup websocket is quiet)
    this.poll = setInterval(async () => {
      const [room, avs] = await Promise.all([this.c.room(this.key).catch(() => null), this.c.avatars(this.key).catch(() => null)]);
      if (room) this.room = room;
      avs?.forEach((a) => (this.avatars[a.seat] = a));
    }, 1000);
  }

  async halt() {
    if (this.timer) clearInterval(this.timer);
    if (this.poll) clearInterval(this.poll);
    await this.stop?.();
  }

  private chainNow() {
    return Math.floor(Date.now() / 1000);
  }

  private async act(b: Bot, name: string, f: () => Promise<unknown>) {
    b.busyUntil = Date.now() + 400;
    try {
      await f();
      b.stats.actions[name] = (b.stats.actions[name] ?? 0) + 1;
      return true;
    } catch (e) {
      b.stats.failed[name] = (b.stats.failed[name] ?? 0) + 1;
      if (process.env.CRASHO_DEBUG) log(`bot ${b.name} ${name} failed: ${(e as Error).message.split('\n')[0]}`);
      return false;
    }
  }

  /** Moves one step toward `to` (70% of the legal distance for a 200 ms beat); returns true when there. */
  private async walk(b: Bot, to: P2, high = false) {
    const me = this.avatars[b.seat]!;
    const loot = me.carryFrom.slice(0, me.carrying).some((f) => f !== 0);
    const lvl = this.room!.bases[b.seat].upgrades[0];
    const max = Math.floor((rules.maxStep(200, lvl, loot) - 25) * 0.9);
    const dx = to[0] - b.pos[0];
    const dz = to[1] - b.pos[1];
    const d = Math.hypot(dx, dz);
    if (d < 6) return true;
    const k = Math.min(1, max / d);
    const next: P2 = [Math.round(b.pos[0] + dx * k), Math.round(b.pos[1] + dz * k)];
    b.pos = next;
    b.lastStep = Date.now();
    b.stats.steps++;
    await this.c.step(this.key, b.seat, next[0], next[1], high && rules.onHighGround(next)).catch(async () => {
      // the chain refused (too fast, or we were swept home): take the chain's position as the truth
      b.stats.rejected++;
      const a = await this.c.avatar(this.key, b.seat).catch(() => null);
      if (a) { this.avatars[b.seat] = a; b.pos = [a.x, a.z]; b.respawns = a.respawns; }
    });
    return k >= 1;
  }

  private async think(b: Bot) {
    const r = this.room;
    const me = this.avatars[b.seat];
    if (!r || !me || r.status !== 'live' || Date.now() < b.busyUntil) return;
    const now = this.chainNow();
    // the chain is the truth: resync after a sweep home or when we drift
    if (me.respawns !== b.respawns || Math.hypot(me.x - b.pos[0], me.z - b.pos[1]) > 80) {
      b.respawns = me.respawns;
      b.pos = [me.x, me.z];
    }
    const base = r.bases[b.seat];
    const home = MAP.bases[b.seat] as unknown as P2;

    // 1. the Crash: get to high ground (or the plaza) before the wave
    const sirenSoon = r.crashAt - now <= 3 && now <= r.crashAt + MAP.crash.warn + MAP.crash.rise + MAP.crash.hold;
    if (sirenSoon && b.pos[1] < 560) {
      const spot = MAP.highGround.map(([x, z, rad]) => ({ p: [x, z] as P2, rad, d: Math.hypot(x - b.pos[0], z - b.pos[1]) })).sort((a, c) => a.d - c.d)[0];
      const plazaD = Math.hypot(home[0] - b.pos[0], home[1] - b.pos[1]);
      if (spot.d < plazaD) return void (await this.walk(b, spot.p, true));
      return void (await this.walk(b, home));
    }

    // 2. a yoink in progress: hold, then lift
    if (me.yoinkSeat) {
      if (Date.now() - b.yoinkAt >= rules.yoinkHoldMs(me.yoinkPad) + 200) await this.act(b, 'yoinkFinish', () => this.c.yoinkFinish(this.key, b.seat));
      return;
    }

    // 3. tag a thief carrying our brainrot
    const thief = this.avatars.find((a) => a && a.seat !== b.seat && a.carryFrom.slice(0, a.carrying).includes(b.seat + 1));
    if (thief && Math.hypot(thief.x - b.pos[0], thief.z - b.pos[1]) < 220) {
      if (rules.within(b.pos, [thief.x, thief.z], MAP.tagRadius - 5)) return void (await this.act(b, 'tag', () => this.c.tag(this.key, b.seat, thief.seat)));
      return void (await this.walk(b, [thief.x, thief.z]));
    }

    // 4. carrying: go home and place it
    const cap = rules.carryCap(base.upgrades[1]);
    const padsFree = base.pads.slice(0, rules.padCap(base.upgrades[2])).some((p) => p.creature === 0);
    if (me.carrying > 0 && (me.carrying >= cap || me.carryFrom.slice(0, me.carrying).some((f) => f) || !this.bestListing(b, r))) {
      if (rules.atBase(b.pos, b.seat)) {
        if (padsFree) return void (await this.act(b, 'place', () => this.c.place(this.key, b.seat)));
        const worst = base.pads.map((p, i) => ({ i, v: rules.sellValue(p.creature) })).filter((p) => p.v > 0).sort((a, c) => a.v - c.v)[0];
        if (worst && b.persona !== 'benny') return void (await this.act(b, 'sell', () => this.c.sell(this.key, b.seat, worst.i)));
      }
      return void (await this.walk(b, home));
    }

    // 5. at home: lock, upgrade, send it, sell into a dump
    if (rules.atBase(b.pos, b.seat)) {
      if ((b.persona === 'dan' || b.persona === 'sid') && now >= base.lockReady) return void (await this.act(b, 'lock', () => this.c.lock(this.key, b.seat)));
      const kind = b.persona === 'larry' ? 0 : b.persona === 'benny' ? 2 : b.persona === 'andy' ? 1 : 0;
      if (base.upgrades[kind] < rules.upgradeMax[kind] && base.cash >= BigInt(rules.upgradeCost(kind, base.upgrades[kind])) * 2n) {
        return void (await this.act(b, 'upgrade', () => this.c.upgrade(this.key, b.seat, kind)));
      }
      if (b.persona === 'larry') {
        const pad = base.pads.findIndex((p) => p.creature && p.levUntil <= now && freshPrice(r, rules.creature(p.creature).coin, now));
        if (pad >= 0) return void (await this.act(b, 'sendIt', () => this.c.sendIt(this.key, b.seat, pad, 10, base.pads[pad].creature)));
      }
      if (b.persona === 'sally') {
        const pad = base.pads.findIndex((p) => p.creature && dumping(r, rules.creature(p.creature).coin));
        if (pad >= 0) return void (await this.act(b, 'sell', () => this.c.sell(this.key, b.seat, pad)));
      }
    }

    // 6. yoink: the richest unlocked rival with a brainrot older than 30 s (humans first)
    if (now >= r.started + 30 && me.carrying < cap && (b.persona === 'larry' || b.persona === 'carl' || b.persona === 'sally' || Math.random() < 0.3)) {
      const target = this.yoinkTarget(b, r, now);
      if (target) {
        if (rules.atBase(b.pos, target.victim)) {
          b.yoinkAt = Date.now();
          return void (await this.act(b, 'yoinkStart', () => this.c.yoinkStart(this.key, b.seat, target.victim, target.pad)));
        }
        return void (await this.walk(b, MAP.bases[target.victim] as unknown as P2));
      }
    }

    // 7. the Rug Vault: Andy holds the plate, everyone else sprints in when it's open
    if (b.persona === 'andy' && r.street[MAP.vaultSlot].creature) {
      return void (await this.walk(b, [MAP.vaultPlate[0], MAP.vaultPlate[1]]));
    }

    // 8. grab the best listing we can reach
    const best = this.bestListing(b, r);
    if (best !== null) {
      const at = MAP.slots[best] as unknown as P2;
      if (rules.within(b.pos, at, MAP.grabRadius - 8)) return void (await this.act(b, 'grab', () => this.c.grab(this.key, b.seat, best)));
      return void (await this.walk(b, at));
    }
    await this.walk(b, home);
  }

  private bestListing(b: Bot, r: RoomState): number | null {
    const now = this.chainNow();
    let best: number | null = null;
    let score = 0;
    r.street.forEach((l, s) => {
      if (!l.creature) return;
      if (s === MAP.vaultSlot && r.vaultOpenUntil <= now) return;
      if (b.persona === 'sid' && MAP.slotTier[s] > 1) return;
      const [x, z] = MAP.slots[s];
      const d = Math.hypot(x - b.pos[0], z - b.pos[1]) + 60;
      // deeper is richer but closer to the sea: discount when the next Crash is near
      const risk = r.crashAt - now < 15 && z < 0 ? 0.2 : 1;
      const v = (rules.creature(l.creature).rate / d) * risk;
      if (v > score) { score = v; best = s; }
    });
    return best;
  }

  private yoinkTarget(b: Bot, r: RoomState, now: number) {
    const options: { victim: number; pad: number; v: number }[] = [];
    r.bases.forEach((base, victim) => {
      if (victim === b.seat || now < base.lockUntil) return;
      base.pads.forEach((p, pad) => {
        if (!p.creature || now < p.placedAt + 30) return;
        const human = !this.bots.some((x) => x.seat === victim);
        // upstairs spots take longer to rob, so they are worth less to a thief in a hurry
        options.push({ victim, pad, v: (rules.sellValue(p.creature) * (human ? 2 : 1)) / (1 + 0.5 * rules.floorOf(pad)) });
      });
    });
    options.sort((a, c) => c.v - a.v);
    return options[0];
  }

  summary() {
    return this.bots.map((b) => ({ seat: b.seat, name: b.name, steps: b.stats.steps, rejectedSteps: b.stats.rejected, actions: b.stats.actions, failed: b.stats.failed }));
  }
}

function freshPrice(r: RoomState, coin: number, now: number) {
  return r.coinPrice[coin] > 0n && now - r.coinTs[coin] <= 8;
}

function dumping(r: RoomState, coin: number) {
  const p = r.coinPrice[coin];
  const ref = r.coinRef[coin];
  return p > 0n && ref > 0n && (p - ref) * 10_000n < -20n * ref;
}

export { CATALOG };
