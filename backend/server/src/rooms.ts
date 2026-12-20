/**
 * A live room, end to end: prepare on Solana, seal + seed the private street and start on the rollup, run the bots,
 * re-roll the hidden seed with the rollup's VRF at each Crash, liquidate broken Send Its from the market history, then
 * wrap up after the bell (Homes home, settle, the Week, rent back).
 */
import { PublicKey } from '@solana/web3.js';
import { CATALOG, type CrashoClient, type HomeState, type Pad, type RoomState } from '../../sdk/src/index.ts';
import { BotSquad } from './bots.ts';
import { Host, log, type Prepared } from './host.ts';
import type { Consent } from './trust.ts';
import { diagnostic, type Retry } from './reliability.ts';

export type RoomInfo = {
  timings?:Record<string,number>; id: number; room: string; mode: 'pvp' | 'bots'; players: string[]; status: string; startedAt: number; endsAt: number;
  vrf: { seedMs: number | null; reseeds: number; reseedErrors: string[] }; settledBy?: string; winner?: number;
  points?: number[]; ranks?: { seat: number; rank: number; points: number; deliveries: number; wen: number }[];
  error?: string; retries: Retry[]; release?: 'recovering' | 'released' | 'escalated'; recoveryError?: string;
};

const LIQ_BPS: Record<number, number> = { 2: 50, 5: 20, 10: 10 };

export function hasLiveEntry(pad: Pick<Pad, 'creature' | 'lev' | 'levEntry' | 'levUntil' | 'lifted'>, now: number) {
  return !!(pad.creature && pad.lev && !pad.lifted && pad.levEntry && now <= pad.levUntil);
}

/** A new Crash siren: the room's counter only goes up, and the first reading of a room is not a new Crash. */
export function crashStarted(seen: number, crashes: number) {
  return seen >= 0 && crashes > seen;
}

export class RoomRunner {
  private matchedAt = 0;
  info: RoomInfo;
  squad: BotSquad | null = null;
  prepared: Prepared | null = null;
  joinedAt=Date.now();
  private timers: NodeJS.Timeout[] = [];
  private crashesSeen = -1;
  private reseeding = false;
  private checkingLiquidations = false;
  private stopWatch: (() => Promise<void>) | null = null;
  room: RoomState | null = null;
  homes: (HomeState | null)[] = Array(8).fill(null);
  events: { at: number; name: string; data: unknown }[] = [];

  constructor(readonly host: Host, readonly c: CrashoClient, readonly players: PublicKey[], readonly mode: 'pvp' | 'bots') {
    this.info = { id: -1, room: '', mode, players: players.map((p) => p.toBase58()), status: 'opening', retries: [], startedAt: 0, endsAt: 0, vrf: { seedMs: null, reseeds: 0, reseedErrors: [] } };
  }

  progress?:(s:string)=>void;
  readonly observe = (retry: Retry) => { this.info.retries.push(retry); };

  // Points, deliveries, then the versioned room order.
  readonly snapshot = (r: RoomState) => {
    this.room = r;
    this.info.vrf.reseeds = Math.max(0, r.reseeds - 1);
    this.info.winner = r.winner;
    this.info.points = [...r.points];
    this.info.ranks = r.points.map((points, seat) => ({ seat, points, deliveries: r.deliveries[seat], wen: r.score[seat] }))
      .sort((a, b) => b.points - a.points || b.deliveries - a.deliveries || (r.tieRanks?.[a.seat]??a.seat) - (r.tieRanks?.[b.seat]??b.seat))
      .map((row, i) => ({ ...row, rank: i + 1 }));
  };

  /** Solana half: open, VRF seed, Homes, secret, delegate. Resolves when players can be told their room. */
  async prepare(grants:Consent[]) {

    const began=Date.now();
    this.matchedAt=began;
    this.prepared = await this.host.prepare(this.players, this.mode, grants, (id, room) => {
      this.progress?.(this.players.length===8?'Seating eight owners':'Waiting for base VRF and seat signatures');
      this.info.id = id;
      this.info.room = room.toBase58();
    }, this.observe);
    this.info.timings=this.prepared.timings;
    Object.assign(this.info.timings!,{prepareMs:Date.now()-began});
    this.info.vrf.seedMs=null; // use ledger request/callback slot delta from the receipt index
    this.info.status = 'delegated';
    return this.prepared;
  }

  /** Rollup half: seal, seed, start, bots, reseeds, liquidations; resolves after the room is settled and closed. */
  async play(onRaid?: BotSquad["onRaid"]): Promise<RoomInfo> {
    const p = this.prepared!;
    const room = p.room;
    const starting=Date.now();
    await this.host.ensureMarketCrank();
    this.info.timings!.marketMs=Date.now()-starting;
    this.info.status='sealing and arming';
    this.room = await this.host.start(p, this.observe,undefined,status=>{this.info.status=status;this.progress?.(status)});
    this.info.timings!.joinToLiveMs=Date.now()-this.joinedAt;
    this.info.timings!.matchedToLiveMs=Date.now()-this.matchedAt;
    this.info.status = 'live';
    this.info.startedAt = this.room.started;
    this.info.endsAt = this.room.endsAt;
    // the bots get their own rollup client, so seven busy bots never starve the host's room lifecycle calls
    this.squad = new BotSquad(await this.c.fork(), this.host.host, room, p.homes, p.botSeats);
    this.squad.onRaid = onRaid;
    await this.squad.run();
    this.crashesSeen = this.room.crashes;
    // The TEE rollup delivers no program logs, so the Crash is read from the room account itself (its siren counter).
    this.stopWatch = this.c.watch(room, p.homes, (s) => {
      if (s.room && s.room.status !== 'seeded' && s.room.status !== 'open') this.onRoom(room, s.room);
      if (s.home) this.homes[s.home.seat] = s.home;
    }, (name, data) => {
      this.events.push({ at: Date.now(), name, data });
      if (this.events.length > 500) this.events.shift();
      if (name === 'gameOver') log(`room ${this.info.id} GAME OVER, winner seat ${data.winner}`);
    });
    // A dropped account subscription must not cost a Crash's reseed: poll the room every 2 s as well.
    this.timers.push(setInterval(() => {
      this.c.room(room, 'er').then((r) => { if (r && r.status !== 'seeded' && r.status !== 'open') this.onRoom(room, r); }).catch(() => {});
    }, 2_000));
    this.timers.push(setInterval(async () => {
      if (this.checkingLiquidations) return;
      this.checkingLiquidations = true;
      try { await this.liquidations(p); }
      catch (e) { log('room', p.id, 'liquidation check failed', diagnostic(e)); }
      finally { this.checkingLiquidations = false; }
    }, 1_000));

    // Notifications may be missing or stale at undelegation. After the
    // normal bell, verify the base account before using the host fallback.
    try {
      while (this.room.status === 'live') {
        const now = Math.floor(Date.now() / 1000);
        if (now > this.info.endsAt + 20) {
          await this.host.endByHost(p, this.observe);
          break;
        }
        if (now >= this.info.endsAt) {
          const final = await this.c.room(room, 'base').catch(() => null);
          if (final?.status === 'ended' || final?.status === 'settled') break;
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      this.info.status = 'ended';
    } finally {
      this.timers.forEach(clearInterval);
      await Promise.allSettled([this.squad.halt(), this.stopWatch?.()]);
    }
    this.info.settledBy = await this.host.wrapUp(p, this.snapshot, this.observe);
    this.info.release = 'released';
    this.info.status = 'closed';
    return this.info;
  }

  private onRoom(room: PublicKey, r: RoomState) {
    if (this.room && r.ticks < this.room.ticks) return;
    this.room = r;
    this.info.vrf.reseeds = Math.max(0, r.reseeds - 1);
    if (r.status === 'live' && crashStarted(this.crashesSeen, r.crashes)) {
      this.crashesSeen = r.crashes;
      void this.onSiren(room, r.crashes);
    }
  }

  /**
   * The rollup's VRF re-rolls the hidden seed at every Crash siren (the room's `crashes` counter went up). The program
   * refuses a second request while one is in flight, so a busy queue is retried for a few seconds. Errors are
   * recorded and shown, never hidden; the room's own `reseeds` counter is the proof.
   */
  private async onSiren(room: PublicKey, crash: number) {
    if (this.reseeding) return;
    this.reseeding = true;
    try {
      // Leave the immediate one-shot task first refusal. Re-read before each fallback.
      await new Promise(resolve => setTimeout(resolve, 3000));
      for (let attempt = 1; ; attempt++) {
        try {
          const r = await this.c.room(room);
          if (!r || r.status !== 'live' || Date.now()>=r.endsAt*1000 || r.crashes !== crash || !r.reseedDue) return;
          if (r.vrfPending) throw Error('Previous VRF request still pending');
          const sig = await this.host.reseed(room);
          log(`room ${this.info.id}: Crash ${crash} rollup VRF reseed requested`, sig);
          return;
        } catch (e) {
          const msg = diagnostic(e);
          if (attempt >= 4 || this.room?.status !== 'live') {
            this.info.vrf.reseedErrors.push(`Crash ${crash}: ${msg}`);
            log(`room ${this.info.id}: rollup VRF reseed for Crash ${crash} failed: ${msg}`);
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 1_500 * attempt));
        }
      }
    } finally {
      this.reseeding = false;
    }
  }

  /** Anyone may liquidate; the host does it as soon as a sent brainrot's coin (market history) crosses its line. */
  private async liquidations(p: Prepared) {
    const r = this.room;
    if (!r || r.status !== 'live') return;
    const now = Math.floor(Date.now() / 1000);
    if(now>=r.endsAt)return;
    const sent = this.homes.flatMap((h, seat) => (h?.pads ?? []).map((pad, i) => ({ seat, i, pad })).filter((x) => hasLiveEntry(x.pad, now)));
    if (!sent.length) return;
    const market = await this.c.market();
    for (const { seat, i, pad } of sent) {
      const coin = CATALOG.creatures[pad.creature - 1].coin;
      const px = market.px[coin];
      if (!px || now - market.ts[coin] > 3 || market.ts[coin] > now + 2 ||
          (pad.levEntry - px) * 10_000 < LIQ_BPS[pad.lev] * pad.levEntry) continue;
      const refresh = async () => {
        const current = await this.c.home(p.homes[seat], 'er');
        this.homes[seat] = current;
        const q = current?.pads[i];
        return q && q.creature === pad.creature && q.lev === pad.lev &&
          q.levEntry === pad.levEntry && q.levUntil === pad.levUntil && hasLiveEntry(q, Math.floor(Date.now()/1000));
      };
      if (!await refresh() || Date.now()>=r.endsAt*1000) continue;
      try {
        const sig = await this.c.liquidate(p.room, seat, p.homes[seat], i);
        log(`room ${p.id}: LIQUIDATED seat ${seat} pad ${i}`, sig);
      } catch (e) {
        if (!/NotLiquidated|Not liquidated|custom program error: 0x1787/i.test(diagnostic(e))) throw e;
        const active = await refresh();
        log(`room ${p.id}: liquidation race seat ${seat} pad ${i}: ${active ? 'position still active, await fresh market' : 'position already gone'}`);
      }
    }
  }
}
