/**
 * The bot rivals. Each bot is a real seat in the room with its own Home: its moves and actions are rollup transactions
 * signed by the host, checked by the program exactly like a human's (speed, reach, floors, gates, shields, the wave).
 * Personalities from CHARACTERS.md: 100x Larry sends everything 10x, Diamond Dan locks all the time, Short Sally sells
 * into dumps, Copy Cat Carl chases whoever leads, Airdrop Andy holds the Rug Vault plate, Forever Bag Benny never
 * sells, Stable Sid plays safe.
 */
import { Keypair, PublicKey } from '@solana/web3.js';
import {
  CrashoClient, MAP, rules, type AvatarState, type HomeState, type RoomState, type Seat,
} from '../../sdk/src/index.ts';
import { log } from './host.ts';

export const BOT_NAMES = ['100x Larry', 'Stable Sid', 'Forever Bag Benny', 'Copy Cat Carl', 'Diamond Dan', 'Airdrop Andy', 'Short Sally'];
type Persona = 'larry' | 'sid' | 'benny' | 'carl' | 'dan' | 'andy' | 'sally';
const PERSONAS: Persona[] = ['larry', 'sid', 'benny', 'carl', 'dan', 'andy', 'sally'];
type P2 = [number, number];
const BEAT_MS = 200;

type Bot = {
  me: Seat;
  persona: Persona;
  name: string;
  pos: P2;
  level: number;
  busyUntil: number;
  /** When the last step was sent: once moves have settled, the chain's position is the truth. */
  stepAt: number;
  /** The last action sent and when: the same action isn't re-sent until the chain state has caught up. */
  last: { key: string; at: number; ok: boolean };
  yoinkAt: number;
  respawns: number;
  stats: { steps: number; rejected: number; actions: Record<string, number>; failed: Record<string, number> };
};

export class BotSquad {
  readonly bots: Bot[] = [];
  room: RoomState | null = null;
  avatars: (AvatarState | null)[] = Array(8).fill(null);
  homes: (HomeState | null)[] = Array(8).fill(null);
  private timer: NodeJS.Timeout | null = null;
  private poll: NodeJS.Timeout | null = null;
  private stop: (() => Promise<void>) | null = null;

  constructor(readonly c: CrashoClient, readonly host: Keypair, readonly key: PublicKey, readonly homeKeys: PublicKey[], seats: number[]) {
    seats.forEach((seat, i) => {
      this.bots.push({
        me: { room: key, seat, home: homeKeys[seat] }, persona: PERSONAS[i % PERSONAS.length], name: BOT_NAMES[i % BOT_NAMES.length],
        pos: [...MAP.bases[seat]] as P2, level: 0, busyUntil: 0, stepAt: 0, last: { key: '', at: 0, ok: false }, yoinkAt: 0, respawns: 0,
        stats: { steps: 0, rejected: 0, actions: {}, failed: {} },
      });
    });
  }

  private async refresh() {
    const [room, avs, hs] = await Promise.all([
      this.c.room(this.key).catch(() => null),
      this.c.avatars(this.key).catch(() => null),
      this.c.homes(this.homeKeys).catch(() => null),
    ]);
    if (room) this.room = room;
    avs?.forEach((a) => (this.avatars[a.seat] = a));
    hs?.forEach((h, i) => h && (this.homes[i] = h));
  }

  async run() {
    await this.refresh();
    for (const b of this.bots) {
      const a = this.avatars[b.me.seat];
      if (a) { b.pos = [a.x, a.z]; b.level = a.level; b.respawns = a.respawns; }
    }
    this.stop = this.c.watch(this.key, this.homeKeys, (s) => {
      if (s.room) this.room = s.room;
      if (s.avatar) this.avatars[s.avatar.seat] = s.avatar;
      if (s.home) this.homes[s.home.seat] = s.home;
    });
    this.timer = setInterval(() => this.bots.forEach((b) => this.think(b).catch(() => {})), BEAT_MS);
    // the chain is the truth: poll each second too, in case the rollup websocket is quiet
    this.poll = setInterval(() => this.refresh(), 1000);
  }

  async halt() {
    if (this.timer) clearInterval(this.timer);
    if (this.poll) clearInterval(this.poll);
    await this.stop?.();
  }

  private async act(b: Bot, name: string, f: () => Promise<unknown>, key = name) {
    // the same action again: 4 s after a failure; 15 s after a success, since our Home subscription can lag the chain
    // and resending identical bytes on an unchanged rollup blockhash is just "already processed"
    if (b.last.key === key && Date.now() - b.last.at < (b.last.ok ? 15_000 : 4_000)) return false;
    // reach is checked on chain: act only once the chain agrees where we stand (Airdrops and Send It need no spot)
    const me = this.avatars[b.me.seat];
    if (name !== 'claimAirdrop' && name !== 'sendIt' && me && (Math.hypot(me.x - b.pos[0], me.z - b.pos[1]) > 8 || me.level !== b.level)) return false;
    b.last = { key, at: Date.now(), ok: false };
    b.busyUntil = Date.now() + 400;
    try {
      await f();
      b.last.ok = true;
      b.stats.actions[name] = (b.stats.actions[name] ?? 0) + 1;
      return true;
    } catch (e) {
      b.stats.failed[name] = (b.stats.failed[name] ?? 0) + 1;
      b.busyUntil = Date.now() + 1200;
      if (process.env.CRASHO_DEBUG) log(`bot ${b.name} ${name} failed: ${(e as Error).message.split('\n').slice(0, 2).join(' | ')}`);
      return false;
    }
  }

  /** One step toward `to` at height `level` (90% of the legal stride for a beat); true when there. */
  private async walk(b: Bot, to: P2, level = 0) {
    const me = this.avatars[b.me.seat]!;
    const h = this.homes[b.me.seat]!;
    const loot = me.carryFrom.slice(0, me.carrying).some((f) => f !== 0);
    // changing height costs 20 dm of running credit: change level only on a beat where we barely move
    const levelChange = level !== b.level;
    const max = Math.floor((rules.maxStep(BEAT_MS, h.upgrades[0], loot) - 25) * 0.9) - (levelChange ? 22 : 0);
    const dx = to[0] - b.pos[0];
    const dz = to[1] - b.pos[1];
    const d = Math.hypot(dx, dz);
    if (d < 6 && !levelChange) return true;
    const k = d < 1 ? 1 : Math.min(1, Math.max(max, 0) / d);
    const next: P2 = [Math.round(b.pos[0] + dx * k), Math.round(b.pos[1] + dz * k)];
    // a candle is climbed only standing on it; floors only inside a base, one per step
    let lvl = b.level;
    if (levelChange) {
      if (level === MAP.levelCandle) lvl = rules.onHighGround(next) ? level : 0;
      else if (b.level === MAP.levelCandle) lvl = 0;
      else lvl = b.level + Math.sign(level - b.level);
      if (lvl >= 1 && lvl <= 3 && !MAP.bases.some((c) => rules.within(next, c, MAP.baseRadius))) lvl = 0;
    }
    b.pos = next;
    b.level = lvl;
    b.stats.steps++;
    b.stepAt = Date.now();
    await this.c.step(b.me, next[0], next[1], lvl).catch(async () => {
      // refused (too fast, a shut gate, the vault wall): take the chain's position as the truth
      b.stats.rejected++;
      const a = await this.c.avatar(this.key, b.me.seat).catch(() => null);
      if (a) { this.avatars[b.me.seat] = a; b.pos = [a.x, a.z]; b.level = a.level; b.respawns = a.respawns; }
    });
    return k >= 1 && lvl === level;
  }

  private async think(b: Bot) {
    const r = this.room;
    const me = this.avatars[b.me.seat];
    const h = this.homes[b.me.seat];
    if (!r || !me || !h || r.status !== 'live' || Date.now() < b.busyUntil) return;
    const now = Math.floor(Date.now() / 1000);
    // steps are fire-and-forget, so a refused one only shows as drift: resync once moves have settled
    const drift = Math.hypot(me.x - b.pos[0], me.z - b.pos[1]);
    const settled = Date.now() - b.stepAt > 1_500;
    if (me.respawns !== b.respawns || drift > 80 || (settled && (drift > 8 || me.level !== b.level))) {
      b.respawns = me.respawns;
      b.pos = [me.x, me.z];
      b.level = me.level;
    }
    const seat = b.me.seat;
    const home = MAP.bases[seat] as unknown as P2;
    const atHome = rules.atBase(b.pos, seat);
    const cap = rules.carryCap(h.upgrades[1]);

    // 0. a due Airdrop (the host claims bots' on the same schedule as a human's)
    if (rules.airdropDue(h) && h.vrfKind === 0) return void (await this.act(b, 'claimAirdrop', () => this.c.claimAirdrop(b.me)));

    // 1. the Crash: from the siren until the wave has passed, stand on a green candle or get off the street
    const launch = r.crashAt + MAP.crash.warn;
    const crashLive = now >= r.crashAt - 1 && (r.crashEnd === 0 ? now <= launch + 25 : now <= r.crashEnd);
    if (crashLive && b.pos[1] <= MAP.streetTop + 20) {
      if (b.level === MAP.levelCandle) return;
      const spots = MAP.refugeZ.flatMap((_, i) => [rules.refugePoint(i, -1), rules.refugePoint(i, 1)]);
      const best = spots.map((p) => ({ p, d: Math.hypot(p[0] - b.pos[0], p[1] - b.pos[1]) })).sort((x, y) => x.d - y.d)[0];
      const arrive = rules.arrivalMs(b.pos[1], r.crashKind);
      const secsLeft = arrive === null ? 99 : launch + arrive / 1000 - Date.now() / 1000;
      const homeD = MAP.streetTop + 30 - b.pos[1];
      // run uphill out of the street if we beat the wave there; else climb the nearest candle
      if (homeD / 7 < secsLeft - 1 && homeD < best.d) return void (await this.walk(b, [b.pos[0] * 0.5, MAP.streetTop + 40]));
      return void (await this.walk(b, best.p, rules.onHighGround(b.pos) || best.d < 20 ? MAP.levelCandle : 0));
    }
    if (b.level === MAP.levelCandle) return void (await this.walk(b, b.pos, 0));

    // 2. a yoink in progress: hold, then lift
    if (me.yoinkSeat) {
      const victimHome = r.homes[me.yoinkSeat - 1];
      if (Date.now() - b.yoinkAt >= rules.yoinkHoldMs(me.yoinkPad) + 250) {
        await this.act(b, 'yoinkFinish', () => this.c.yoinkFinish(b.me, victimHome));
      }
      return;
    }

    // 3. tag a thief carrying our brainrot
    const thief = this.avatars.find((a) => a && a.seat !== seat && a.carryFrom.slice(0, a.carrying).includes(seat + 1));
    if (thief && Math.hypot(thief.x - b.pos[0], thief.z - b.pos[1]) < 220) {
      if (rules.within(b.pos, [thief.x, thief.z], MAP.tagRadius - 6)) return void (await this.act(b, 'tag', () => this.c.tag(b.me, thief.seat)));
      return void (await this.walk(b, [thief.x, thief.z]));
    }

    // 4. carrying: go home, climb to a floor with a free spot (the Bench takes overflow), place
    const looted = me.carryFrom.slice(0, me.carrying).some((f) => f);
    if (me.carrying > 0 && (me.carrying >= cap || looted || this.bestListing(b, r, now) === null)) {
      if (!atHome) return void (await this.walk(b, home, 0));
      const padCap = rules.padCap(h.upgrades[2]);
      const free = h.pads.slice(0, padCap).findIndex((p) => p.creature === 0);
      const floor = free >= 0 ? rules.floorOf(free) : b.level >= 1 ? b.level - 1 : 0;
      if (b.level !== floor + 1) return void (await this.walk(b, home, floor + 1));
      const from = me.carryFrom[me.carrying - 1];
      return void (await this.act(b, 'place', () => this.c.place(b.me, 255, from ? r.homes[from - 1] : null)));
    }
    if (atHome && b.level > 1 && !me.yoinkSeat) return void (await this.walk(b, home, b.level - 1));

    // 5. bank the pile, lock, upgrade, insure, Send It (at home)
    if (h.pile >= 2_000 && (atHome || h.pile >= 20_000)) return void (await this.act(b, 'collect', () => this.c.collect(b.me)));
    if (atHome) {
      if ((b.persona === 'dan' || b.persona === 'sid') && now >= h.lockReady && h.cash >= 500) return void (await this.act(b, 'lock', () => this.c.lock(b.me)));
      const order = b.persona === 'benny' ? [2, 1, 0, 3] : b.persona === 'larry' ? [0, 1, 2, 3] : b.persona === 'dan' ? [3, 2, 1, 0] : [1, 2, 0, 3];
      for (const kind of order) {
        if (h.upgrades[kind] < rules.upgradeMax[kind] && h.cash >= rules.upgradeCost(kind, h.upgrades[kind]) * 1.5) {
          return void (await this.act(b, 'upgrade', () => this.c.upgrade(b.me, kind), `upgrade${kind}.${h.upgrades[kind]}`));
        }
      }
      if (b.persona === 'sid') {
        const pad = h.pads.findIndex((p) => p.creature && rules.tier(p.creature) >= 1 && !p.owned && p.insuredUntil <= now && !p.lifted && !p.claim);
        if (pad >= 0 && h.cash >= rules.premium(h.pads[pad].creature) * 3) return void (await this.act(b, 'insure', () => this.c.insure(b.me, pad)));
      }
      if (b.persona === 'larry' && now >= h.sendReady && h.pads.every((p) => !p.lev)) {
        const pad = h.pads.findIndex((p) => p.creature && !p.lifted && !p.claim);
        if (pad >= 0) return void (await this.act(b, 'sendIt', () => this.c.sendIt(b.me, pad, 10), `sendIt.${h.sendReady}`));
      }
    }

    // 6. Pawn Shop: Moonswap three Commons, or sell the cheapest copy when the base and Bench are full
    const settledIds = [...h.pads.map((p, i) => ({ i, id: p.lifted || p.claim || (p.lev && now < p.levUntil) ? 0 : p.creature })),
      ...h.bench.map((raw, j) => ({ i: rules.src.bench + j, id: rules.stored(raw).id }))].filter((x) => x.id);
    const commons = settledIds.filter((x) => rules.tier(x.id) === 0);
    const wantSwap = commons.length >= 3 && h.vrfKind === 0 && h.cash >= rules.moonswapFee(commons.slice(0, 3).map((x) => x.id)) * 2;
    const full = h.pads.slice(0, rules.padCap(h.upgrades[2])).every((p) => p.creature) && h.bench.every((x) => x);
    if ((wantSwap || (full && b.persona !== 'benny')) && (b.persona !== 'sid' || full)) {
      if (!rules.atShop(b.pos)) return void (await this.walk(b, [MAP.pawnShop[0], MAP.pawnShop[1]], 0));
      if (wantSwap) {
        const srcs = commons.slice(0, 3).map((x) => x.i) as [number, number, number];
        return void (await this.act(b, 'moonswap', () => this.c.moonswap(b.me, srcs)));
      }
      const cheapest = settledIds.filter((x) => x.i < rules.src.cold).sort((x, y) => rules.rate(x.id) - rules.rate(y.id))[0];
      if (cheapest) return void (await this.act(b, 'sell', () => this.c.sell(b.me, cheapest.i)));
    }
    if (b.persona === 'sally') {
      // sells into a dump: the bot's priciest copy when its seat's production fell behind the room
      const behind = r.prod[seat] * 2 < Math.max(...r.prod);
      const priciest = settledIds.filter((x) => x.i < rules.src.cold && rules.tier(x.id) >= 2)[0];
      if (behind && priciest) {
        if (!rules.atShop(b.pos)) return void (await this.walk(b, [MAP.pawnShop[0], MAP.pawnShop[1]], 0));
        return void (await this.act(b, 'sell', () => this.c.sell(b.me, priciest.i)));
      }
    }

    // 7. yoink: the richest open rival pad older than 30 s (humans first), on its own floor
    if (now >= r.started + 30 && me.carrying < cap && (b.persona === 'larry' || b.persona === 'carl' || b.persona === 'sally' || Math.random() < 0.25)) {
      const t = this.yoinkTarget(b, r, now);
      if (t) {
        const at = MAP.bases[t.victim] as unknown as P2;
        if (!rules.atBase(b.pos, t.victim) || b.level !== rules.floorOf(t.pad) + 1) return void (await this.walk(b, at, rules.atBase(b.pos, t.victim) ? rules.floorOf(t.pad) + 1 : 0));
        b.yoinkAt = Date.now();
        return void (await this.act(b, 'yoinkStart', () => this.c.yoinkStart(b.me, t.victim, t.pad, r.homes[t.victim])));
      }
    }

    // 8. the Rug Vault: Andy holds the plate while it's stocked
    if (b.persona === 'andy' && r.vaultStocked && now >= r.vaultOpenUntil) {
      return void (await this.walk(b, [MAP.vaultPlate[0], MAP.vaultPlate[1]]));
    }

    // 9. a liquidated brainrot running loose
    const run = r.runaways.map((x, i) => ({ ...x, i })).filter((x) => x.creature).map((x) => ({ ...x, d: Math.hypot(x.x - b.pos[0], x.z - b.pos[1]) })).sort((x, y) => x.d - y.d)[0];
    if (run && run.d < 250 && me.carrying < cap) {
      if (run.d < MAP.grabRadius - 6) return void (await this.act(b, 'grabRunaway', () => this.c.grabRunaway(b.me, run.i)));
      return void (await this.walk(b, [run.x, run.z]));
    }

    // 10. grab the best listing we can reach
    const best = this.bestListing(b, r, now);
    if (best !== null) {
      const at = best === MAP.insiderSlot ? [r.insiderX, r.insiderZ] as P2 : rules.socketPos(r.street[best].socket);
      if (rules.within(b.pos, at, MAP.grabRadius - 6)) return void (await this.act(b, 'grab', () => this.c.grab(b.me, best), `grab${best}.${best === MAP.insiderSlot ? r.insider.listedAt : r.street[best].listedAt}`));
      return void (await this.walk(b, at));
    }
    await this.walk(b, home, 0);
  }

  private bestListing(b: Bot, r: RoomState, now: number): number | null {
    let best: number | null = null;
    let score = 0;
    const consider = (slot: number, creature: number, at: P2, vault: boolean) => {
      if (!creature) return;
      if (vault && r.vaultOpenUntil <= now) return;
      if (b.persona === 'sid' && rules.tier(creature) > 1) return;
      const d = Math.hypot(at[0] - b.pos[0], at[1] - b.pos[1]) + 60;
      // deeper is richer but the wave reaches it first: discount the deep street when the next Crash is near
      const risk = r.crashAt - now < 12 && at[1] < 0 ? 0.15 : 1;
      const v = (rules.rate(creature) / d) * risk;
      if (v > score) { score = v; best = slot; }
    };
    r.street.forEach((l, s) => {
      if (!l.creature) return;
      consider(s, l.creature, rules.socketPos(l.socket), Math.floor(l.socket) >= 92);
    });
    if (r.insider.creature) consider(MAP.insiderSlot, r.insider.creature, [r.insiderX, r.insiderZ], false);
    return best;
  }

  private yoinkTarget(b: Bot, r: RoomState, now: number) {
    const options: { victim: number; pad: number; v: number }[] = [];
    this.homes.forEach((h, victim) => {
      if (!h || victim === b.me.seat || h.shieldMs > 0 || now < r.gateUntil[victim]) return;
      h.pads.slice(0, rules.padCap(h.upgrades[2])).forEach((p, pad) => {
        if (!p.creature || p.lifted || p.owned || (p.claim && p.claim !== b.me.seat + 1) || now < p.placedAt + 30) return;
        const human = !this.bots.some((x) => x.me.seat === victim);
        // upstairs spots take longer to rob, so they are worth less to a thief in a hurry
        options.push({ victim, pad, v: (rules.sellValue(p.creature) * (human ? 2 : 1)) / (1 + 0.5 * rules.floorOf(pad)) });
      });
    });
    options.sort((x, y) => y.v - x.v);
    return options[0];
  }

  summary() {
    return this.bots.map((b) => ({ seat: b.me.seat, name: b.name, steps: b.stats.steps, rejectedSteps: b.stats.rejected, actions: b.stats.actions, failed: b.stats.failed }));
  }
}
