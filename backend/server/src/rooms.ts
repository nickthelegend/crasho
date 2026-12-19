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
  id: number; room: string; mode: 'pvp' | 'bots'; players: string[]; status: string; startedAt: number; endsAt: number;
  vrf: { seedMs: number | null; reseeds: number; reseedErrors: string[] }; settledBy?: string; winner?: number;
  points?: number[]; ranks?: { seat: number; rank: number; points: number; deliveries: number; wen: number }[];
  error?: string; retries: Retry[]; release?: 'recovering' | 'released' | 'escalated'; recoveryError?: string;
};

const LIQ_BPS: Record<number, number> = { 2: 50, 5: 20, 10: 10 };

export function hasLiveEntry(pad: Pick<Pad, 'creature' | 'lev' | 'levEntry' | 'levUntil' | 'lifted'>, now: number) {
  return !!(pad.creature && pad.lev && !pad.lifted && pad.levEntry && now < pad.levUntil);
}

export class RoomRunner {
  info: RoomInfo;
  squad: BotSquad | null = null;
  prepared: Prepared | null = null;
  private timers: NodeJS.Timeout[] = [];
  private lastCrash = 0;
  private checkingLiquidations = false;
  private stopWatch: (() => Promise<void>) | null = null;
  room: RoomState | null = null;
  homes: (HomeState | null)[] = Array(8).fill(null);
  events: { at: number; name: string; data: unknown }[] = [];

  constructor(readonly host: Host, readonly c: CrashoClient, readonly players: PublicKey[], readonly mode: 'pvp' | 'bots') {
    this.info = { id: -1, room: '', mode, players: players.map((p) => p.toBase58()), status: 'opening', retries: [], startedAt: 0, endsAt: 0, vrf: { seedMs: null, reseeds: 0, reseedErrors: [] } };
  }

  readonly observe = (retry: Retry) => { this.info.retries.push(retry); };

  // Use the program's tie breaks: deliveries, then lower seat number.
  readonly snapshot = (r: RoomState) => {
    this.room = r;
    this.info.winner = r.winner;
    this.info.points = [...r.points];
    this.info.ranks = r.points.map((points, seat) => ({ seat, points, deliveries: r.deliveries[seat], wen: r.score[seat] }))
      .sort((a, b) => b.points - a.points || b.deliveries - a.deliveries || a.seat - b.seat)
      .map((row, i) => ({ ...row, rank: i + 1 }));
  };

  /** Solana half: open, VRF seed, Homes, secret, delegate. Resolves when players can be told their room. */
  async prepare(grants:Consent[]) {
    const t0 = Date.now();
    await this.host.ensureWeeks();
    this.prepared = await this.host.prepare(this.players, this.mode, grants, (id, room) => {
      this.info.id = id;
      this.info.room = room.toBase58();
    });
    this.info.vrf.seedMs = Date.now() - t0;
    this.info.status = 'delegated';
    return this.prepared;
  }

  /** Rollup half: seal, seed, start, bots, reseeds, liquidations; resolves after the room is settled and closed. */
  async play(): Promise<RoomInfo> {
    const p = this.prepared!;
    const room = p.room;
    await this.host.ensureMarketCrank();
    this.room = await this.host.start(p, this.observe);
    this.info.status = 'live';
    this.info.startedAt = this.room.started;
    this.info.endsAt = this.room.endsAt;
    // the bots get their own rollup client, so seven busy bots never starve the host's room lifecycle calls
    this.squad = new BotSquad(await this.c.fork(), this.host.host, room, p.homes, p.botSeats);
    await this.squad.run();
    this.stopWatch = this.c.watch(room, p.homes, (s) => {
      if (s.room && s.room.status !== 'seeded' && s.room.status !== 'open') this.room = s.room;
      if (s.home) this.homes[s.home.seat] = s.home;
    }, (name, data) => {
      this.events.push({ at: Date.now(), name, data });
      if (this.events.length > 500) this.events.shift();
      if (name === 'crashSiren') this.onSiren(room);
      if (name === 'gameOver') log(`room ${this.info.id} GAME OVER, winner seat ${data.winner}`);
    });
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

  /** The rollup's VRF re-rolls the hidden seed at every Crash siren. Errors are recorded and shown, never hidden. */
  private onSiren(room: PublicKey) {
    const now = Date.now();
    if (now - this.lastCrash < 20_000) return;
    this.lastCrash = now;
    this.host.reseed(room).then(() => { this.info.vrf.reseeds++; }).catch((e) => {
      const msg = diagnostic(e);
      this.info.vrf.reseedErrors.push(msg);
      log(`room ${this.info.id}: rollup VRF reseed failed: ${msg}`);
    });
  }

  /** Anyone may liquidate; the host does it as soon as a sent brainrot's coin (market history) crosses its line. */
  private async liquidations(p: Prepared) {
    const r = this.room;
    if (!r || r.status !== 'live') return;
    const now = Math.floor(Date.now() / 1000);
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
      if (!await refresh()) continue;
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
