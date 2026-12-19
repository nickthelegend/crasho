import type { PublicKey } from '@solana/web3.js';

type Seat = { ip: string; wallet: PublicKey; mode: 'bots' | 'pvp'; at: number };

// A shared network may play together, but cannot hold two rooms. Reserve
// synchronously before the first RPC. Disconnecting does not release a seat.
export class Capacity {
  private active = new Set<Seat>();

  blocked(ticket: Seat) {
    for (const seat of this.active) {
      if (seat.ip === ticket.ip || seat.wallet.equals(ticket.wallet)) return true;
    }
    return false;
  }

  take<T extends Seat>(queue: T[], now: number, wait: number, lone: number): T[] {
    const eligible = queue.filter((ticket) => !this.blocked(ticket));
    const solo = eligible.find((ticket) => ticket.mode === 'bots');
    const pvp: T[] = [];
    for (const ticket of eligible) {
      if (ticket.mode === 'pvp' && !pvp.some((other) => other.wallet.equals(ticket.wallet))) pvp.push(ticket);
      if (pvp.length === 8) break;
    }
    const ready =
      pvp.length === 8 || (pvp.length >= 2 ? now - pvp[1].at >= wait : pvp.length && now - pvp[0].at >= lone);
    const group = ready && (!solo || pvp[0].at <= solo.at) ? pvp : solo ? [solo] : [];
    for (const ticket of group) {
      queue.splice(queue.indexOf(ticket), 1);
      this.active.add(ticket);
    }
    return group;
  }

  release(tickets: Seat[]) {
    for (const ticket of tickets) this.active.delete(ticket);
  }
}
