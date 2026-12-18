/**
 * A live room, end to end: prepare on Solana, seal + seed the private street and start on the rollup, run the bots,
 * re-roll the hidden seed with the rollup's VRF at each Crash, liquidate broken Send Its from the market history, then
 * wrap up after the bell (Homes home, settle, the Week, rent back).
 */
import { PublicKey } from '@solana/web3.js';
import { CATALOG, P, type CrashoClient, type HomeState, type RoomState } from '../../sdk/src/index.ts';
import { BotSquad } from './bots.ts';
import { Host, log, type Prepared } from './host.ts';

export type RoomInfo = {
  id: number; room: string; mode: 'pvp' | 'bots'; players: string[]; status: string; startedAt: number; endsAt: number;
  vrf: { seedMs: number | null; reseeds: number; reseedErrors: string[] }; settledBy?: string; winner?: number;
  points?: number[]; error?: string;
};

const LIQ_BPS: Record<number, number> = { 2: 50, 5: 20, 10: 10 };

export class RoomRunner {
  info: RoomInfo;
  squad: BotSquad | null = null;
  prepared: Prepared | null = null;
  private timers: NodeJS.Timeout[] = [];
  private lastCrash = 0;
  private stopWatch: (() => Promise<void>) | null = null;
  room: RoomState | null = null;
  homes: (HomeState | null)[] = Array(8).fill(null);
  events: { at: number; name: string; data: unknown }[] = [];

  constructor(readonly host: Host, readonly c: CrashoClient, readonly players: PublicKey[], readonly mode: 'pvp' | 'bots') {
    this.info = { id: -1, room: '', mode, players: players.map((p) => p.toBase58()), status: 'opening', startedAt: 0, endsAt: 0, vrf: { seedMs: null, reseeds: 0, reseedErrors: [] } };
  }

  /** Solana half: open, VRF seed, Homes, secret, delegate. Resolves when players can be told their room. */
  async prepare() {
    const t0 = Date.now();
    await this.host.ensureWeeks();
    this.prepared = await this.host.prepare(this.players, this.mode);
    this.info.id = this.prepared.id;
    this.info.room = this.prepared.room.toBase58();
    this.info.vrf.seedMs = Date.now() - t0;
    this.info.status = 'delegated';
    return this.prepared;
  }

  /** Rollup half: seal, seed, start, bots, reseeds, liquidations; resolves after the room is settled and closed. */
  async play(): Promise<RoomInfo> {
    const p = this.prepared!;
    const room = p.room;
    await this.host.ensureMarketCrank();
    await this.host.start(p);
    this.info.status = 'live';
    this.room = await this.c.room(room);
    this.info.startedAt = this.room!.started;
    this.info.endsAt = this.room!.endsAt;
    // the bots get their own rollup client, so seven busy bots never starve the host's room lifecycle calls
    this.squad = new BotSquad(await this.c.fork(), this.host.host, room, p.homes, p.botSeats);
    await this.squad.run();
    this.stopWatch = this.c.watch(room, p.homes, (s) => {
      if (s.room) this.room = s.room;
      if (s.home) this.homes[s.home.seat] = s.home;
    }, (name, data) => {
      this.events.push({ at: Date.now(), name, data });
      if (this.events.length > 500) this.events.shift();
      if (name === 'crashSiren') this.onSiren(room);
      if (name === 'gameOver') log(`room ${this.info.id} GAME OVER, winner seat ${data.winner}`);
    });
    this.timers.push(setInterval(() => this.liquidations(p).catch(() => {}), 1_000));

    // the crank rings the bell; the host steps in only if it is late
    await new Promise<void>((resolve) => {
      const t = setInterval(async () => {
        const r = this.room;
        const now = Math.floor(Date.now() / 1000);
        if (r && r.status !== 'live') { clearInterval(t); resolve(); return; }
        if (r && now > r.endsAt + 20) {
          clearInterval(t);
          log(`room ${this.info.id}: the crank missed the bell, ending by host`);
          await this.host.endByHost(p).catch((e) => log(`end_room failed: ${(e as Error).message}`));
          resolve();
        }
      }, 1000);
    });
    this.info.status = 'ended';
    await this.squad.halt();
    this.timers.forEach(clearInterval);
    await this.stopWatch?.();
    this.info.settledBy = await this.host.wrapUp(p);
    const final = await this.c.room(room, 'base').catch(() => null);
    this.info.winner = final?.winner;
    this.info.points = final?.points;
    this.info.status = 'closed';
    return this.info;
  }

  /** The rollup's VRF re-rolls the hidden seed at every Crash siren. Errors are recorded and shown, never hidden. */
  private onSiren(room: PublicKey) {
    const now = Date.now();
    if (now - this.lastCrash < 20_000) return;
    this.lastCrash = now;
    this.host.reseed(room).then(() => { this.info.vrf.reseeds++; }).catch((e) => {
      const msg = (e as Error).message.split('\n')[0];
      this.info.vrf.reseedErrors.push(msg);
      log(`room ${this.info.id}: rollup VRF reseed failed: ${msg}`);
    });
  }

  /** Anyone may liquidate; the host does it as soon as a sent brainrot's coin (market history) crosses its line. */
  private async liquidations(p: Prepared) {
    const r = this.room;
    if (!r || r.status !== 'live') return;
    const now = Math.floor(Date.now() / 1000);
    const sent = this.homes.flatMap((h, seat) => (h?.pads ?? []).map((pad, i) => ({ seat, i, pad })).filter((x) => x.pad.creature && x.pad.lev && now < x.pad.levUntil));
    if (!sent.length) return;
    const info = await this.c.er.getAccountInfo(P.market, 'confirmed');
    if (!info) return;
    const mk = (this.c.program.coder.accounts as any).decode('market', info.data);
    for (const { seat, i, pad } of sent) {
      const coin = CATALOG.creatures[pad.creature - 1].coin;
      const px = Number(mk.px[coin].toString());
      if (px > 0 && (pad.levEntry - px) * 10_000 >= LIQ_BPS[pad.lev] * pad.levEntry) {
        await this.c.liquidate(p.room, seat, p.homes[seat], i).then(() => log(`room ${this.info.id}: LIQUIDATED seat ${seat} pad ${i}`)).catch(() => {});
      }
    }
  }
}
