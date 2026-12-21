/**
 * The bot rivals. Each bot is a real seat in the room with its own Home: its moves and actions are rollup transactions
 * signed by the host, checked by the program exactly like a human's (speed, reach, floors, gates, shields, the wave).
 * Personalities from CHARACTERS.md: 100x Larry sends everything 10x, Diamond Dan locks all the time, Short Sally sells
 * into dumps, Copy Cat Carl chases whoever leads, Airdrop Andy holds the Rug Vault plate, Forever Bag Benny never
 * sells, Stable Sid plays safe.
 */
import { Keypair, PublicKey } from '@solana/web3.js';
import {
  CrashoClient, CATALOG, MAP, rules, streetLane, type AvatarState, type HomeState, type RoomState, type Seat,
} from '../../sdk/src/index.ts';
import { log } from './host.ts';

export const BOT_NAMES = ['100x Larry', 'Stable Sid', 'Forever Bag Benny', 'Copy Cat Carl', 'Diamond Dan', 'Airdrop Andy', 'Short Sally'];
type Persona = 'larry' | 'sid' | 'benny' | 'carl' | 'dan' | 'andy' | 'sally';
const PERSONAS: Persona[] = ['larry', 'sid', 'benny', 'carl', 'dan', 'andy', 'sally'];
type P2 = [number, number];
const BEAT_MS = 200;

// Coordinates are decimetres. Freeze the reaction delay on first sight, rather
// than continually moving the deadline as the gap grows.
export const reactionMs = (dm: number) => Math.round(600 + 8 * Math.max(0, dm - 80));
export const shielded = (r: Pick<RoomState,'mode'|'started'>, h: Pick<HomeState,'shieldMs'>, now: number) =>
  h.shieldMs > 0 && (r.mode !== 'bots' || now < r.started + 90);
export const patrolPoint = (seat: number, now: number): P2 => {
  const angle = (seat + Math.floor(now / 6)) * Math.PI / 4;
  return [Math.round(82 * Math.cos(angle)), 900 + Math.round(82 * Math.sin(angle))];
};
export const canRaid = (h: HomeState, id: number) =>
  id === MAP.award || rules.tier(id) <= 1 + (h.cycle || 0) + (h.upgrades?.[0] || 0) + (h.upgrades?.[1] || 0);
export function lessonPad(h: HomeState, now: number, thief?: HomeState) {
  if (now < opensAt(h)) return -1;
  let best = -1;
  h.pads.slice(0, rules.padCap(h.upgrades[2])).forEach((p, j) => {
    if (p.creature && !p.lifted && !p.claim && !p.owned && now >= p.placedAt + 30 &&
        (!thief || canRaid(thief, p.creature)) &&
        (best < 0 || rules.rate(p.creature) > rules.rate(h.pads[best].creature))) best = j;
  });
  return best;
}
export function raidWindow(r: Pick<RoomState,'mode'|'started'>, now: number) {
  return r.mode === 'bots' && now >= r.started + 112;
}
export function riskRun(persona: Persona, carrying: number, z: number, secsLeft: number) {
  // Greedy runners sometimes gamble on a straight sprint to dry ground.
  return (persona === 'larry' || persona === 'carl') && carrying > 0 &&
    z <= MAP.streetTop && secsLeft > -2.5;
}


// Bound new trips, never confiscate a catch, cancel a hold or prevent defence.
// A slow room still advances every 80 seconds. Faster humans raise the ceiling.
export function rivalPace(seconds: number, deliveries: number, points: number, upgrades: number) {
  const elapsed = Math.max(0, seconds);
  return {
    trips: 1 + Math.floor(elapsed / 80 + deliveries * 1.2),
    points: 210 + points * 1.3 + elapsed * 0.85,
    upgrades: 1 + Math.floor(elapsed / 75) + upgrades,
  };
}
export const canLockHere = (position: P2, seat: number) => rules.atBase(position, seat);
// Room 55 moved back to the delegation program while the last Airdrop
// decisions were in flight. Leave a second for RPC and the crank's clock.
export const beforeBotBell = (endsAt: number, nowMs: number) => nowMs < (endsAt - 1) * 1000;

// logic.rs::runaway_pos uses whole seconds and signed integer division.
// The first leg (including the exact mouth) cannot be grabbed.
export function runawayPos(from: P2, seconds: number): { at: P2; loose: boolean } {
  const [x, z] = from;
  const distance = 29 * Math.max(0, Math.floor(seconds));
  const first = Math.floor(Math.sqrt(x * x + (MAP.streetTop - z) ** 2));
  if (distance <= first) {
    const f = first ? Math.floor(distance * 1000 / first) : 0;
    return { at: [x + Math.trunc(-x * f / 1000), z + Math.trunc((MAP.streetTop - z) * f / 1000)], loose: false };
  }
  const leg = MAP.streetTop - MAP.dToZ(2320);
  const u = (distance - first) % (2 * leg);
  return { at: [0, MAP.streetTop - Math.min(u, 2 * leg - u)], loose: true };
}

export function interceptionPoint(from: P2): P2 {
  const first = Math.floor(Math.hypot(from[0], MAP.streetTop - from[1]));
  return runawayPos(from, Math.floor(first / 29) + 1).at;
}

const stolenFrom = (a: AvatarState, seat: number) => a.carryFrom.slice(0, a.carrying).includes(seat + 1);
const opensAt = (h: HomeState) => Math.max(h.lockUntil, h.robbedAt ? h.robbedAt + 20 : 0);

// Mirror market::window_ok with one second of transport margin.
export function freshWindow(m:Awaited<ReturnType<CrashoClient['market']>>, coin:number, now:number) {
  if (!m.px[coin] || now-m.ts[coin]>2 || m.ts[coin]>now+2 || now%5===4) return false;
  const b=Math.floor(now/5);
  let skipped=false;
  for(let j=b-12;j<=b;j++) {
    const i=j%13;
    if(m.bucketNo[coin][i]===j && m.bucket[coin][i]) continue;
    if(skipped || j===b-12 || j===b)return false;
    skipped=true;
  }
  return true;
}

export function legalStep(a:AvatarState, r:RoomState, next:P2, level:number, now:number, slot:number, ms:number) {
  if(a.sweptSlot && (slot-a.sweptSlot)*ms < 1200)return false;
  const at=MAP.bases.findIndex((_,i)=>rules.atBase(next,i));
  if(at>=0 && r.gateUntil[at]>now && !rules.atBase([a.x,a.z],at))return false;
  if((a.z>MAP.vaultWallZ)!==(next[1]>MAP.vaultWallZ) && now>=r.vaultOpenUntil)return false;
  if(level===4)return (a.level===0 || a.level===4) && rules.onHighGround(next);
  if(a.level===4)return level===0;
  return Math.abs(a.level-level)<=1 && (level===0 || (level>=1 && level<=3 && at>=0));
}

type Bot = {
  me: Seat;
  persona: Persona;
  name: string;
  pos: P2;
  level: number;
  busyUntil: number;
  /** When the last step was sent: once moves have settled, the chain's position is the truth. */
  stepAt: number;
  /** When the last step call returned: its slot is no later than this, so the chain allows at least the time since. */
  landedAt: number;
  /** The last action sent and when: the same action isn't re-sent until the chain state has caught up. */
  last: { key: string; at: number; ok: boolean };
  yoinkAt: number;
  chase?: { seat: number; after: number };
  teaching?: boolean;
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
        pos: [...MAP.bases[seat]] as P2, level: 0, busyUntil: 0, stepAt: 0, landedAt: 0, last: { key: '', at: 0, ok: false }, yoinkAt: 0, respawns: 0,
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

  private slotMs=10;
  private nextWelcome=0;
  private checkMarketAt=0;
  private grabbing=new Set<number>();
  private async grab(b:Bot,slot:number,key:string){
    if(this.grabbing.has(slot))return;
    this.grabbing.add(slot);
    try{
      const [a,r,height]=await Promise.all([this.c.avatar(this.key,b.me.seat),this.c.room(this.key),this.c.er.getSlot()]);
      if(!r||r.status!=='live'||a.level||a.carrying>=rules.carryCap(this.homes[a.seat]!.upgrades[1]))return;
      const l=slot===MAP.insiderSlot?r.insider:r.street[slot];
      if(!l?.creature || (l.airdrop && Date.now()<l.listedAt*1000))return;
      const at:P2=slot===MAP.insiderSlot?[r.insiderX,r.insiderZ]:rules.socketPos(l.socket);
      if(!rules.within([a.x,a.z],at,MAP.grabRadius)|| (a.sweptSlot && (height-a.sweptSlot)*this.slotMs<1200) ||
           (a.grabbedSlot && (height-a.grabbedSlot)*this.slotMs<250))return;
      this.avatars[a.seat]=a;
      await this.act(b,'grab',()=>this.c.grab(b.me,slot),key);
    }finally{this.grabbing.delete(slot)}
  }
  async run() {
    this.slotMs=Number((await this.c.config()).slotMs);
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
    // A fresh account read in decide() may have crossed the cutoff.
    if (!this.room || this.room.status !== 'live' || !beforeBotBell(this.room.endsAt, Date.now())) return false;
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
  private async walk(b: Bot, to: P2, level = 0, reach = Infinity) {
    const me = this.avatars[b.me.seat]!;
    b.pos=[me.x,me.z]; b.level=me.level;
    const h = this.homes[b.me.seat]!;
    const loot = me.carryFrom.slice(0, me.carrying).some((f) => f !== 0);
    // changing height costs 20 dm of running credit: change level only on a beat where we barely move
    const levelChange = level !== b.level;
    // The chain allows a stride for the slots since the last step landed. A round trip to the rollup takes
    // longer than one beat, so size the stride by the real time since then (one slot and 10% spare), not by
    // the beat, or bots crawl at a fraction of their legal speed and hop on screen.
    const since = b.landedAt ? Date.now() - b.landedAt - this.slotMs : 0;
    const dt = Math.min(900, Math.max(BEAT_MS, since));
    const max = Math.floor((rules.maxStep(dt, h.upgrades[0], loot) - 25) * 0.9) - (levelChange ? 22 : 0);
    if (Math.hypot(to[0] - b.pos[0], to[1] - b.pos[1]) < 6 && !levelChange) return true;
    // Same route as a player's guide: the middle of the street, and up a deck only by its stairs.
    const aim = streetLane(b.pos, to, reach);
    const dx = aim[0] - b.pos[0];
    const dz = aim[1] - b.pos[1];
    const d = Math.hypot(dx, dz);
    const k = d < 1 ? 1 : Math.min(1, Math.max(max, 0) / d);
    const next: P2 = [Math.round(b.pos[0] + dx * k), Math.round(b.pos[1] + dz * k)];
    // A simultaneous delivery may have just auto-locked the target. Only
    // pay for another read on the boundary, not on every walking step.
    const entry = MAP.bases.findIndex((_, i) => rules.atBase(next, i) && !rules.atBase([me.x, me.z], i));
    if (entry >= 0) {
      if (this.room!.gateUntil[entry] * 1000 > Date.now()) return false;
      const current = await this.c.room(this.key);
      if (!current || current.status !== 'live' || !beforeBotBell(current.endsAt, Date.now()) ||
          current.gateUntil[entry] * 1000 > Date.now()) return false;
    }
    // a candle is climbed only standing on it; floors only inside a base, one per step
    let lvl = b.level;
    if (levelChange) {
      if (level === MAP.levelCandle) lvl = rules.onHighGround(next) ? level : 0;
      else if (b.level === MAP.levelCandle) lvl = 0;
      else lvl = b.level + Math.sign(level - b.level);
      if (lvl >= 1 && lvl <= 3 && !MAP.bases.some((c) => rules.within(next, c, MAP.baseRadius))) lvl = 0;
    }
    const slot = me.sweptSlot ? await this.c.er.getSlot() : 0;
    const now=Math.floor(Date.now()/1000);
    if(!legalStep(me,this.room!,next,lvl,now,slot,this.slotMs)||!beforeBotBell(this.room!.endsAt,Date.now()))return false;
    b.stats.steps++;
    b.stepAt = Date.now();
    try {
      await this.c.step(b.me,next[0],next[1],lvl,true);
      b.landedAt = Date.now();
    } catch (e) {
      b.landedAt = Date.now();
      b.stats.rejected++;
      b.busyUntil=Date.now()+1200;
      log('bot step rejected',me.seat,String(e).slice(0,180));
    }
    const a=await this.c.avatar(this.key,me.seat);
    this.avatars[me.seat]=a;
    b.pos=[a.x,a.z]; b.level=a.level; b.respawns=a.respawns;
    return k>=1 && a.level===level && a.x===next[0] && a.z===next[1];
  }

  private challenge?: { seat: number; pad: number; start: number; tag: number };
  private challenged = false;
  private nextChallenge = 0;
  onRaid?: (seat: number, pad: number, start: number) => void;
  private challengeTarget(r: RoomState, now: number, crash: boolean) {
    const v = this.homes[0];
    if ((!this.challenge && now < this.nextChallenge) || !raidWindow(r, now) || !v || shielded(r, v, now)) return;
    const old = this.challenge;
    if (old) {
      const a = this.avatars[old.seat];
      if (now < Math.max(opensAt(v), r.gateUntil[0]) || (a?.tagSlots?.[0] ?? 0) > old.tag) {
        this.challenged = true;
        this.challenge = undefined;
        this.onRaid?.(-1, -1, 0);
        return;
      }
      // Home and Avatar subscriptions can arrive in either order.
      const copy = v.pads[old.pad];
      if (copy?.claim === old.seat + 1 || copy?.lifted === old.seat + 1 ||
          (a && (a.yoinkSeat === 1 || stolenFrom(a, 0)))) return old;
    }
    let pad = lessonPad(v, now, old ? this.homes[old.seat]! : undefined);
    if (pad < 0 || now < r.gateUntil[0]) {
      if (old) {
        this.challenge = undefined;
        this.onRaid?.(-1, -1, 0);
      }
      return;
    }
    if (old) {
      const copy = v.pads[old.pad];
      if (copy?.creature && !copy.owned && !copy.claim && !copy.lifted &&
          now >= copy.placedAt + 30 && canRaid(this.homes[old.seat]!, copy.creature)) return old;
    }
    if (old) {
      this.challenge = undefined;
      this.onRaid?.(-1, -1, 0);
      return;
    }
    if (crash) return;
    const distance = (b: Bot) => Math.hypot(b.pos[0]-MAP.bases[0][0], b.pos[1]-MAP.bases[0][1]);
    const thief = this.bots.filter(b => {
      const home = this.homes[b.me.seat];
      return distance(b) >= 200 && this.avatars[b.me.seat] && home && lessonPad(v, now, home) >= 0 && (home.bench.includes(0) ||
        home.pads.slice(0, rules.padCap(home.upgrades[2])).some(p => !p.creature));
    })
      .sort((x,y) => {
        const value = (b: Bot) => rules.rate(v.pads[lessonPad(v,now,this.homes[b.me.seat]!)].creature);
        return value(y)-value(x) || distance(x)-distance(y);
      })[0];
    if (!thief) return;
    const seat = thief.me.seat, start = Date.now() + 5000;
    pad = lessonPad(v, now, this.homes[seat]!);
    this.nextChallenge = now + 120;
    this.onRaid?.(seat, pad, start);
    return this.challenge = { seat, pad, start, tag: this.avatars[seat]!.tagSlots?.[0] ?? 0 };
  }

  private pending = new Set<number>();
  private lastTick = -1;
  private tickSeenAt = 0;
  private async think(b: Bot) {
    const seat = b.me.seat;
    if (this.pending.has(seat)) return;
    this.pending.add(seat);
    try { await this.decide(b); } finally { this.pending.delete(seat); }
  }

  private async decide(b: Bot) {
    const r = this.room;
    const me = this.avatars[b.me.seat];
    const h = this.homes[b.me.seat];
    if (!r || !me || !h || r.status !== 'live' || !beforeBotBell(r.endsAt, Date.now()) || Date.now() < b.busyUntil) return;
    if (r.ticks > this.lastTick) {
      this.lastTick = r.ticks;
      this.tickSeenAt = Date.now();
    }
    const now = Math.floor(Date.now() / 1000);
    // A sweep can move the Avatar between confirmed steps.
    const drift = Math.hypot(me.x - b.pos[0], me.z - b.pos[1]);
    const settled = Date.now() - b.stepAt > 1_500;
    if (me.respawns !== b.respawns || drift > 80 || (settled && (drift > 8 || me.level !== b.level))) {
      b.respawns = me.respawns;
      b.pos = [me.x, me.z];
      b.level = me.level;
    }
    const seat = b.me.seat;
    const home = MAP.bases[seat] as unknown as P2;
    const atHome = rules.atBase(b.pos, seat) && canLockHere([me.x, me.z], seat);
    const upgrades = (a: HomeState | null) => a?.upgrades.reduce((x, y) => x + y, 0) ?? 0;
    const leader = (values: number[]) => Math.max(0, ...values.slice(0, r.humans));
    const pace = rivalPace(now - r.started, leader(r.deliveries), leader(r.points), leader(this.homes.map(upgrades)));
    const patrol = r.deliveries[seat] >= pace.trips || r.points[seat] >= pace.points;
    const cap = rules.carryCap(h.upgrades[1]);

    // Throwaway bot Homes already have three public VRF starters. They
    // never persist a welcome award. Leave the private queue to humans.
    // 1. the Crash: from the siren until the wave has passed, stand on a green candle or get off the street
    const launch = r.crashAt + MAP.crash.warn;
    const crashLive = now >= r.crashAt - 1 && (r.crashEnd === 0 ? now <= launch + 25 : now <= r.crashEnd);
    const challenge = this.challengeTarget(r, now, crashLive);
    const assigned = challenge?.seat === seat;
    // Send the nearest available runner to the first catchable point
    // before the street leg. Leave time to climb when a wave approaches.
    const drop = r.street.findIndex(l => l.airdrop && l.creature);
    if (drop < 0 && !assigned && !me.yoinkSeat && !me.carrying && r.runaways.some(o => o.creature)
        && await this.intercept(b, r, me, cap, now, crashLive)) return;
    if (crashLive && b.pos[1] <= MAP.streetTop + 20) {
      if (b.level === MAP.levelCandle) return;
      const spots = MAP.refugeZ.flatMap((_, i) => [rules.refugePoint(i, -1), rules.refugePoint(i, 1)]);
      const best = spots.map((p) => ({ p, d: Math.hypot(p[0] - b.pos[0], p[1] - b.pos[1]) })).sort((x, y) => x.d - y.d)[0];
      const arrive = rules.arrivalMs(b.pos[1], r.crashKind);
      const secsLeft = arrive === null ? 99 : launch + arrive / 1000 - Date.now() / 1000;
      const homeD = MAP.streetTop + 30 - b.pos[1];
      if (riskRun(b.persona, me.carrying, b.pos[1], secsLeft))
        return void (await this.walk(b, [0, MAP.streetTop + 40]));
      // run uphill out of the street if we beat the wave there; else climb the nearest candle
      if (homeD / 70 < secsLeft - 1 && homeD < best.d) return void (await this.walk(b, [b.pos[0] * 0.5, MAP.streetTop + 40]));
      return void (await this.walk(b, best.p, rules.onHighGround(b.pos) || best.d < 20 ? MAP.levelCandle : 0, 70 * (secsLeft - 1)));
    }
    if (b.level === MAP.levelCandle) return void (await this.walk(b, b.pos, 0));

    // 2. a yoink in progress: hold, then lift
    if (me.yoinkSeat) {
      const victimHome = r.homes[me.yoinkSeat - 1];
      if (now < r.gateUntil[me.yoinkSeat - 1] || !rules.atBase([me.x, me.z], me.yoinkSeat - 1)) return;
      if (Date.now() - b.yoinkAt >= rules.yoinkHoldMs(me.yoinkPad) + (b.teaching ? 2200 : 250)) {
        if (!await this.raidReady(victimHome, me.yoinkPad, seat, false)) return;
        await this.act(b, 'yoinkFinish', () => this.c.yoinkFinish(b.me, victimHome));
      }
      return;
    }

    b.teaching = false;
    // Move clear during the first Solo hold. Otherwise an idle defender
    // standing on the pad can auto-tag on the same tick as the lift.
    if (r.mode === 'bots' && !r.yoinks[0] && !assigned &&
        this.avatars[0]?.yoinkSeat === seat + 1 && rules.within(b.pos, home, 100))
      return void (await this.walk(b, patrolPoint(seat, now)));
    // 3. tag a thief carrying our brainrot
    const thief = this.avatars.find((a) => a && a.seat !== seat && stolenFrom(a, seat));
    if (!thief) b.chase = undefined;
    if (thief && !assigned) {
      const distance = Math.hypot(thief.x - b.pos[0], thief.z - b.pos[1]);
      if (b.chase?.seat !== thief.seat)
        b.chase = { seat: thief.seat, after: Date.now() + reactionMs(distance) };
      if (r.mode === 'bots' && thief.seat === 0 && !r.yoinks[0] && rules.within([thief.x,thief.z],home,60)) return;
      if (Date.now() < b.chase.after) return;
      if (rules.within(b.pos, [thief.x, thief.z], MAP.tagRadius - 6)) {
        // Tick returns the loot at the same radius. Racing it with a manual
        // tag can lose even after a fresh read (room 55). Only intervene if
        // three half-second ticks went missing, then verify both avatars.
        if (Date.now() - this.tickSeenAt < 1_500) return;
        const av = await this.c.avatars(this.key);
        const target = av[thief.seat], self = av[seat];
        if (!stolenFrom(target, seat) || !rules.within([self.x, self.z], [target.x, target.z], MAP.tagRadius)) return;
        return void (await this.act(b, 'tag', () => this.c.tag(b.me, thief.seat), 'tag.' + thief.seat));
      }
      return void (await this.walk(b, [thief.x, thief.z], 0, 0));
    }

    // 4. carrying: go home, climb to a floor with a free spot (the Bench takes overflow), place
    const looted = me.carryFrom.slice(0, me.carrying).some((f) => f);
    if (me.carrying > 0 && (drop >= 0 || b.last.key.startsWith("air.") || assigned || patrol || me.carrying >= cap || looted || this.bestListing(b, r, now) === null)) {
      if (!atHome) return void (await this.walk(b, home, 0));
      const padCap = rules.padCap(h.upgrades[2]);
      const free = h.pads.slice(0, padCap).findIndex((p) => p.creature === 0);
      const floor = free >= 0 ? rules.floorOf(free) : b.level >= 1 ? b.level - 1 : 0;
      if (b.level !== floor + 1) return void (await this.walk(b, home, floor + 1));
      if (free < 0 && h.bench.every(Boolean)) return;
      const self = await this.c.avatar(this.key, seat);
      if (!self.carrying || self.level !== floor + 1 || !rules.atBase([self.x, self.z], seat)) return;
      const from = self.carryFrom[self.carrying - 1];
      return void (await this.act(b, 'place', () => this.c.place(b.me, 255, from ? r.homes[from - 1] : null, from ? from - 1 : undefined)));
    }
    if (atHome && b.level > 1 && !me.yoinkSeat) return void (await this.walk(b, home, b.level - 1));

    if (assigned && !me.carrying) {
      if (Date.now() < challenge.start) return;
      const floor = rules.floorOf(challenge.pad) + 1;
      if (!rules.atBase(b.pos, 0) || b.level !== floor)
        return void (await this.walk(b, [...MAP.bases[0]], rules.atBase(b.pos, 0) ? floor : 0));
      if (!await this.raidReady(r.homes[0], challenge.pad, seat, true)) return;
      b.yoinkAt = Date.now();
      b.teaching = true;
      await this.act(b, 'yoinkStart', () => this.c.yoinkStart(b.me, 0, challenge.pad, r.homes[0]), 'lesson.' + challenge.pad);
      return;
    }
    if (drop >= 0 && !crashLive) {
      const l = r.street[drop], target = rules.socketPos(l.socket);
      if (b.level || !rules.within(b.pos, target, MAP.grabRadius - 6)) return void (await this.walk(b, target));
      if (Date.now() >= l.listedAt * 1000 + 500 + seat * 60) await this.grab(b,drop, 'air.' + l.listedAt);
      return;
    }
    // 5. bank the pile, lock, upgrade, insure, Send It (at home)
    if (h.pile >= 2_000 && (atHome || h.pile >= 20_000)) return void (await this.act(b, 'collect', () => this.c.collect(b.me)));
    if (atHome) {
      if ((b.persona === 'dan' || b.persona === 'sid') && now >= h.lockReady && h.cash >= 500) return void (await this.act(b, 'lock', () => this.c.lock(b.me)));
      const order = b.persona === 'benny' ? [2, 1, 0, 3] : b.persona === 'larry' ? [0, 1, 2, 3] : b.persona === 'dan' ? [3, 2, 1, 0] : [1, 2, 0, 3];
      for (const kind of order) {
        if (upgrades(h) < pace.upgrades && h.upgrades[kind] < rules.upgradeMax[kind] && h.cash >= rules.upgradeCost(kind, h.upgrades[kind]) * 1.5) {
          return void (await this.act(b, 'upgrade', () => this.c.upgrade(b.me, kind), `upgrade${kind}.${h.upgrades[kind]}`));
        }
      }
      if (b.persona === 'sid') {
        const pad = h.pads.findIndex((p) => p.creature && rules.tier(p.creature) >= 1 && !p.owned && p.insuredUntil <= now && !p.lifted && !p.claim);
        if (pad >= 0 && h.cash >= rules.premium(h.pads[pad].creature) * 3) return void (await this.act(b, 'insure', () => this.c.insure(b.me, pad)));
      }
      if (b.persona === 'larry' && now>=this.checkMarketAt && h.sendReady>=0 && now >= h.sendReady && h.pads.every((p) => !p.lev)) {
        const pad = h.pads.findIndex((p) => p.creature && !p.lifted && !p.claim);
        this.checkMarketAt=now+5;
        if (pad >= 0 && freshWindow(await this.c.market(),CATALOG.creatures[h.pads[pad].creature-1].coin,Math.floor(Date.now()/1000)) &&
            await this.act(b, 'sendIt', () => this.c.sendIt(b.me, pad, 10), `sendIt.${h.sendReady}`)) return;
      }
    }

    // 6. Pawn Shop: Moonswap three Commons, or sell the cheapest copy when the base and Bench are full
    const settledIds = [...h.pads.map((p, i) => ({ i, id: p.lifted || p.claim || (p.lev) ? 0 : p.creature })),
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

    if (patrol && !me.carrying) {
      return void (await this.walk(b, patrolPoint(seat, now)));
    }
    // 7. yoink: the richest open rival pad older than 30 s, on its own floor
    if (now >= r.started + 30 && me.carrying < cap && (b.persona === 'larry' || b.persona === 'carl' || b.persona === 'sally' || Math.random() < 0.25)) {
      const t = this.yoinkTarget(b, r, now);
      if (t) {
        const at = MAP.bases[t.victim] as unknown as P2;
        if (!rules.atBase(b.pos, t.victim) || b.level !== rules.floorOf(t.pad) + 1) return void (await this.walk(b, at, rules.atBase(b.pos, t.victim) ? rules.floorOf(t.pad) + 1 : 0));
        if (!await this.raidReady(r.homes[t.victim], t.pad, seat, true)) return;
        b.yoinkAt = Date.now();
        return void (await this.act(b, 'yoinkStart', () => this.c.yoinkStart(b.me, t.victim, t.pad, r.homes[t.victim])));
      }
    }

    // 8. the Rug Vault: Andy holds the plate while it's stocked
    if (b.persona === 'andy' && r.vaultStocked && now >= r.vaultOpenUntil) {
      return void (await this.walk(b, [MAP.vaultPlate[0], MAP.vaultPlate[1]]));
    }

    // 10. grab the best listing we can reach
    const best = this.bestListing(b, r, now);
    if (best !== null) {
      const at = best === MAP.insiderSlot ? [r.insiderX, r.insiderZ] as P2 : rules.socketPos(r.street[best].socket);
      if (rules.within(b.pos, at, MAP.grabRadius - 6)) return void (await this.grab(b,best, `grab${best}.${best === MAP.insiderSlot ? r.insider.listedAt : r.street[best].listedAt}`));
      return void (await this.walk(b, at));
    }
    await this.walk(b, patrolPoint(seat, now));
  }

  private async intercept(b: Bot, r: RoomState, me: AvatarState, cap: number, now: number, wave: boolean) {
    for (const [i, o] of r.runaways.entries()) {
      const age = now - o.start;
      if (!o.creature || age > 60) continue;
      const from: P2 = [o.x, o.z];
      const { at, loose } = runawayPos(from, age);
      const target = loose ? at : interceptionPoint(from);
      const launch = r.crashAt + MAP.crash.warn;
      const arrival = rules.arrivalMs(Math.min(target[1], b.pos[1]), r.crashKind);
      if (wave && arrival !== null && launch + arrival / 1000 - now < 4) continue;
      // Don't pull the whole squad off the board or discard carried loot.
      const closest = this.bots.flatMap(({me: {seat}}) => {
        const a = this.avatars[seat];
        if (!a || a.carrying || a.yoinkSeat) return [];
        return [{seat, d: Math.hypot(target[0] - a.x, target[1] - a.z)}];
      }).sort((a, b) => a.d - b.d || a.seat - b.seat)[0];
      if (closest?.seat !== me.seat) continue;
      if (!loose || me.level !== 0 || !rules.within([me.x, me.z], at, MAP.grabRadius)) {
        await this.walk(b, target);
        return true;
      }
      const [latest, self] = await Promise.all([this.c.room(this.key), this.c.avatar(this.key, me.seat)]);
      const current = latest?.runaways[i];
      if (!current?.creature || current.id !== o.id || self.level !== 0 || self.carrying >= cap) return true;
      const ms = Date.now();
      const predicted = runawayPos(from, Math.floor(ms / 1000) - o.start);
      for (const t of [ms, ms + 350]) {
        const seconds = Math.floor(t / 1000) - o.start;
        const pos = runawayPos(from, seconds);
        if (!pos.loose || seconds > 60 || !rules.within([self.x, self.z], pos.at, MAP.grabRadius)) return true;
      }
      const proof = {room: r.id, seat: me.seat, index: i, runaway: o.id, creature: o.creature,
        from, start: o.start, ms, predicted: predicted.at, runner: [self.x, self.z], level: self.level};
      await this.act(b, 'grabRunaway', async () => {
        log('runaway attempt', JSON.stringify(proof));
        const signature = await this.c.grabRunaway(b.me, i);
        log('runaway caught', JSON.stringify({...proof, signature}));
      }, 'catch.' + o.id);
      return true;
    }
    return false;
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
      if (!l.creature || l.airdrop) return;
      consider(s, l.creature, rules.socketPos(l.socket), Math.floor(l.socket) >= 92);
    });
    if (r.insider.creature) consider(MAP.insiderSlot, r.insider.creature, [r.insiderX, r.insiderZ], false);
    return best;
  }

  private async raidReady(key: PublicKey, pad: number, seat: number, starting: boolean) {
    if(starting){
      const a=await this.c.avatar(this.key,seat), victim=this.homeKeys.findIndex(k=>key.equals(k));
      const slot=await this.c.er.getSlot(),tag=a.tagSlots?.[victim];
      if((tag&&(slot-tag)*this.slotMs<8000)||(a.sweptSlot&&(slot-a.sweptSlot)*this.slotMs<1200)||
         !rules.atBase([a.x,a.z],victim)||a.level!==rules.floorOf(pad)+1)return false;
    }
    const h = await this.c.home(key, 'er');
    const now = Math.floor(Date.now() / 1000);
    if (!h || !this.room || shielded(this.room, h, now) || now < opensAt(h)) return false;
    const p = h.pads[pad];
    if (!p?.creature || p.lifted || p.owned) return false;
    return starting ? !p.claim && now >= p.placedAt + 30 : p.claim === seat + 1;
  }

  private yoinkTarget(b: Bot, r: RoomState, now: number) {
    const options: { victim: number; pad: number; v: number }[] = [];
    this.homes.forEach((h, victim) => {
      if (!h || victim === b.me.seat || shielded(r, h, now) || now < Math.max(opensAt(h), r.gateUntil[victim])) return;
      if (r.mode === 'bots' && victim === 0 && (!this.challenged || this.challenge || now - r.started < 160)) return;
      h.pads.slice(0, rules.padCap(h.upgrades[2])).forEach((p, pad) => {
        if (!p.creature || p.lifted || p.owned || (p.claim && p.claim !== b.me.seat + 1) || now < p.placedAt + 30) return;
        if (!canRaid(this.homes[b.me.seat]!, p.creature)) return;
        if (victim < r.humans && now - r.started < 120 && rules.rate(p.creature) * 2 > r.prod[victim]) return;
        // upstairs spots take longer to rob, so they are worth less to a thief in a hurry
        options.push({ victim, pad, v: rules.sellValue(p.creature) / (1 + 0.5 * rules.floorOf(pad)) });
      });
    });
    options.sort((x, y) => y.v - x.v || ((x.victim + b.me.seat) % 8) - ((y.victim + b.me.seat) % 8));
    return options[0];
  }

  summary() {
    return this.bots.map((b) => ({ seat: b.me.seat, name: b.name, steps: b.stats.steps, rejectedSteps: b.stats.rejected, actions: b.stats.actions, failed: b.stats.failed }));
  }
}
