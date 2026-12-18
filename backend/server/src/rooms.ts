/**
 * A live room, end to end: prepare on Solana, start on the rollup, run the bots, keep the coins' prices fresh on chain,
 * re-roll the seed with the rollup's VRF at each Crash, watch Send It liquidations, then wrap up after the bell.
 */
import { PublicKey } from '@solana/web3.js';
import { CATALOG, type CrashoClient, type RoomState } from '../../sdk/src/index.ts';
import { BotSquad } from './bots.ts';
import { Host, log } from './host.ts';

export type RoomInfo = {
  id: number; room: string; mode: 'pvp' | 'bots'; players: string[]; status: string; startedAt: number; endsAt: number;
  vrf: { seedMs: number | null; reseeds: number; reseedErrors: string[] }; settledBy?: string; winner?: number; error?: string;
};

export class RoomRunner {
  info: RoomInfo;
  squad: BotSquad | null = null;
  private timers: NodeJS.Timeout[] = [];
  private lastCrash = 0;
  private stopWatch: (() => Promise<void>) | null = null;
  room: RoomState | null = null;
  events: { at: number; name: string; data: unknown }[] = [];

  constructor(readonly host: Host, readonly c: CrashoClient, readonly players: PublicKey[], readonly mode: 'pvp' | 'bots') {
    this.info = { id: -1, room: '', mode, players: players.map((p) => p.toBase58()), status: 'opening', startedAt: 0, endsAt: 0, vrf: { seedMs: null, reseeds: 0, reseedErrors: [] } };
  }

  /** Solana half: open, VRF seed, delegate. Resolves when players can be told their room. */
  async prepare() {
    const t0 = Date.now();
    const { id, room } = await this.host.prepare(this.players, this.mode);
    this.info.id = id;
    this.info.room = room.toBase58();
    this.info.vrf.seedMs = Date.now() - t0;
    this.info.status = 'delegated';
    return { id, room };
  }

  /** Rollup half: start, bots, prices, reseeds; resolves after the room is settled and closed. */
  async play(): Promise<RoomInfo> {
    const room = new PublicKey(this.info.room);
    await this.host.start(room);
    this.info.status = 'live';
    this.room = await this.c.room(room);
    this.info.startedAt = this.room!.started;
    this.info.endsAt = this.room!.endsAt;
    const botSeats = Array.from({ length: 8 }, (_, i) => i).filter((i) => i >= this.players.length);
    this.squad = new BotSquad(this.c, this.host.host, room, botSeats);
    await this.squad.run();
    this.stopWatch = this.c.watch(room, (s) => { if (s.room) this.room = s.room; }, (name, data) => {
      this.events.push({ at: Date.now(), name, data });
      if (this.events.length > 500) this.events.shift();
      if (name === 'crashSiren') this.onSiren(room);
      if (name === 'gameOver') log(`room ${this.info.id} GAME OVER, winner seat ${data.winner}`);
    });
    this.timers.push(setInterval(() => this.refresh(room).catch((e) => log(`prices: ${(e as Error).message.split('\n').slice(0, 3).join(' | ')}`)), 3_000));
    this.timers.push(setInterval(() => this.liquidations(room).catch(() => {}), 1_000));

    // the crank rings the bell; the host steps in only if it is 15 s late
    await new Promise<void>((resolve) => {
      const t = setInterval(async () => {
        const r = this.room;
        const now = Math.floor(Date.now() / 1000);
        if (r && r.status !== 'live') { clearInterval(t); resolve(); return; }
        if (r && now > r.endsAt + 20) {
          clearInterval(t);
          log(`room ${this.info.id}: the crank missed the bell, ending by host`);
          await this.host.endByHost(room).catch((e) => log(`end_room failed: ${(e as Error).message}`));
          resolve();
        }
      }, 1000);
    });
    this.info.status = 'ended';
    await this.squad.halt();
    this.timers.forEach(clearInterval);
    await this.stopWatch?.();
    const final = await this.c.room(room, 'base').catch(() => null);
    this.info.settledBy = await this.host.wrapUp(room, this.info.id);
    this.info.winner = final?.winner;
    this.info.status = 'closed';
    return this.info;
  }

  /** The rollup's VRF re-rolls the seed at every Crash siren. Errors are recorded and shown, never hidden. */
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

  /** Copies live oracle prices for every coin on someone's base into the room (mood, Send It). */
  private async refresh(room: PublicKey) {
    const r = this.room;
    if (!r || r.status !== 'live') return;
    const coins = new Set<number>();
    r.bases.forEach((b) => b.pads.forEach((p) => p.creature && coins.add(CATALOG.creatures[p.creature - 1].coin)));
    r.street.forEach((l) => l.creature && coins.add(CATALOG.creatures[l.creature - 1].coin));
    coins.delete(0); // SOL: the crank reads it every tick
    const list = [...coins];
    for (let i = 0; i < list.length; i += 10) await this.c.refreshPrices(room, list.slice(i, i + 10));
  }

  /** Anyone may liquidate; the host does it as soon as a sent brainrot's coin crosses its line. */
  private async liquidations(room: PublicKey) {
    const r = this.room;
    if (!r || r.status !== 'live') return;
    const now = Math.floor(Date.now() / 1000);
    const lines: Record<number, bigint> = { 2: 50n, 5: 20n, 10: 10n };
    for (const [seat, b] of r.bases.entries()) {
      for (const [pad, p] of b.pads.entries()) {
        if (!p.creature || !p.lev || now >= p.levUntil) continue;
        const coin = CATALOG.creatures[p.creature - 1].coin;
        const px = r.coinPrice[coin];
        if (px > 0n && (p.levEntry - px) * 10_000n >= lines[p.lev] * p.levEntry) {
          await this.c.liquidate(room, seat, pad, p.creature).then(() => log(`room ${this.info.id}: LIQUIDATED seat ${seat} pad ${pad}`)).catch(() => {});
        }
      }
    }
  }
}
