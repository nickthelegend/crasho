import { BN } from '@coral-xyz/anchor';
import { PublicKey, Transaction } from '@solana/web3.js';
import bs58 from 'bs58';
import {
  verifyTeeRpcIntegrity,
  delegationRecordPdaFromDelegatedAccount,
} from '@magicblock-labs/ephemeral-rollups-sdk';
import {
  CORE,
  DELEGATION_PROGRAM,
  PROGRAM_ID,
  P,
  weekOf,
  type CrashoClient,
  type RoomState,
} from '../../sdk/src/index.ts';
import { scope } from './accounting.ts';
import { Journal } from './trust.ts';
import { Rankings, titles } from './soar.ts';
import { diagnostic } from './reliability.ts';
import { Wen, memo, type RecordLink } from './wen.ts';

type Link = { label: string; value: string; kind: 'tx' | 'er' | 'account' };
type Result = {
  owner: string;
  seat: number;
  points: number; delta?:number; sequence?:number; deliveries?:number; board?:string;
  flags: number;
  prize: number;
  qualified?: boolean;
  attended?: boolean;
  victims?: number;
  total?: number;
  paid?: boolean;
  ranked?: boolean;
};
type Sheet = {
  id: number;
  links: Link[];
  attestation?: string;
  week?: number;
  results?: Result[];
  errors?: string[];
};
type Claim = { id: number; owner: string; asset: string; signature: string; at: number };
type Store = { rooms: Record<string, Sheet>; claims: Claim[] };

export function results(r: RoomState): Result[] {
  if (r.status !== 'settled' || !r.started || !r.endsAt || !r.key.equals(P.room(r.id)))
    throw Error('Missing settled CRASHO match');
  const competitive=r.players.slice(0,r.humans).filter((_,i)=>r.points[i]>0 && (r.deliveries[i]>0 || ((r.badges?.[i]??0)&8))).length>=2;
  let place = 0;
  return r.players
    .slice(0, r.humans)
    .map((p, seat) => ({
      owner: String(p),
      seat,
      points: r.points[seat], deliveries:r.deliveries[seat],
      flags: r.badges?.[seat] ?? 0,
      prize: 0,
    }))
    .filter((x) => !(r.bots & (1 << x.seat)))
    .sort((a, b) => b.points - a.points || r.deliveries[b.seat] - r.deliveries[a.seat] || (r.tieRanks?.[a.seat]??a.seat) - (r.tieRanks?.[b.seat]??b.seat))
    .map((x) => {
      const qualified = x.points > 0 && (r.deliveries[x.seat] > 0 || !!(x.flags & 8));
      return {
        ...x,
        qualified,
        attended: r.deliveries[x.seat] > 0 || !!r.victims?.[x.seat],
        victims: r.victims?.[x.seat] ?? 0,
        prize: competitive && qualified ? ([5, 3, 1][place++] ?? 0) : 0,
      };
    });
}

// A single writer owns this volume. Persist settled inputs before close_room,
// so failure of a downstream program never holds a player's Home hostage.
export class Products {
  readonly ranks: Rankings;
  readonly wen: Wen;
  private readonly journal: Journal<Store>;
  private readonly store: Store;
  private busy = false;
  constructor(
    readonly c: CrashoClient,
    dir: string,
    validator: PublicKey,
  ) {
    this.ranks = new Rankings(c, c.wallet);
    this.wen = new Wen(c, c.wallet, validator);
    this.journal = new Journal(dir, 'magicblock');
    this.store = this.journal.read({ rooms: {}, claims: [] });
  }
  async rewardReserve() {
    // One first payout, five unlocks and score growth. Local combined debit
    // was 18,677,160 lamports. Scale the conservative reserve with cluster rent.
    return 9 * (await this.c.base.getMinimumBalanceForRentExemption(224));
  }
  health() {
    const pending = Object.values(this.store.rooms).filter((r) =>
      r.results?.some((x) => !x.ranked || (x.prize && !x.paid)),
    );
    return {
      mint: String(this.wen.mint),
      game: String(this.ranks.game),
      pendingRooms: pending.length,
      failingRooms: pending.filter((r) => r.errors?.length).map((r) => r.id),
      pendingClaims: this.store.claims.length,
    };
  }
  save() {
    this.journal.save(this.store);
  }
  sheet(id: number) {
    return this.store.rooms[id];
  }
  // The journal only locates candidates. The finalized entitlement decides
  // whether an independent claim is still available.
  reserveCandidates(owner: string) {
    return Object.values(this.store.rooms)
      .flatMap(r => (r.results ?? []).filter(x => x.owner === owner && x.prize > 0 && !x.paid)
        .map(x => ({ id: r.id, seat: x.seat })))
      .sort((a, b) => b.id - a.id)
      .slice(0, 8);
  }
  private room(id: number) {
    return (this.store.rooms[id] ??= { id, links: [] });
  }
  record(id: number): RecordLink {
    return (label, value, kind = 'tx') => {
      const row = this.room(id);
      if (!row.links.some((l) => l.value === value && l.label === label))
        row.links.push({ label, value, kind });
      this.save();
    };
  }
  async attest(id: number) {
    const row = this.room(id),
      room = P.room(id),
      expected = this.wen.validator;
    try {
      const origin = new URL(this.c.er.rpcEndpoint).origin;
      if (origin !== 'https://devnet-tee.magicblock.app') throw Error('Unexpected endpoint');
      await verifyTeeRpcIntegrity(origin);
      const identity = await fetch(this.c.er.rpcEndpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: 1, jsonrpc: '2.0', method: 'getIdentity', params: [] }),
      }).then((r) => r.json());
      const records = await this.c.base.getMultipleAccountsInfo(
        [room, P.secret(room)].map((k) => delegationRecordPdaFromDelegatedAccount(k)),
      );
      if (
        identity.result?.identity !== String(expected) ||
        !records.every(
          (a) =>
            a?.owner.equals(DELEGATION_PROGRAM) &&
            a.data.readBigUInt64LE() === 100n &&
            a.data.subarray(8, 40).equals(expected.toBuffer()) &&
            a.data.subarray(40, 72).equals(PROGRAM_ID.toBuffer()),
        )
      )
        throw Error('Validator binding mismatch');
      row.attestation = 'Server verified TDX challenge and both delegations · ' + new Date().toISOString();
      this.record(id)('TEE validator', String(expected), 'account');
    } catch {
      row.attestation = 'Server could not verify TEE and room delegations';
      this.save();
    }
  }
  async settled(r: RoomState) {
    const key = P.awards(r.key);
    const a = await (this.c.program.account as any).entitlements.fetch(key);
    const expected = results(r);
    if (!a.room.equals(r.key) || a.policy !== (r.humans===1?4:3) || a.week.toNumber() !== weekOf(r.endsAt))
      throw Error('Invalid entitlement');
    for (const x of expected) {
      const e = a.awards[x.seat];
      if (
        String(e.owner) !== x.owner ||
        e.delta > x.points ||
        e.units !== x.prize ||
        e.badges !== x.flags ||
        e.seat !== x.seat ||
        e.attended !== x.attended ||
        e.qualified !== x.qualified
      )
        throw Error('Settlement mismatch');
      x.total = e.total.toNumber();
      x.delta=e.delta;
      x.sequence=e.sequence;
      x.board=a.policy===4?'Solo':'PvP';
      if(a.policy===4)x.ranked=true;
    }
    const row = this.room(r.id);
    if (!row.results) {
      row.results = expected;
      row.week = a.week.toNumber();
    }
    this.record(r.id)('Settlement entitlements', String(key), 'account');
  }
  enqueue(r: RoomState) {
    const row = this.room(r.id);
    if (row.results) return;
    row.week = weekOf(r.endsAt);
    row.results = results(r);
    this.save();
  }
  // Only called for an exact, fully signed CRASHO claim issued by the claim book.
  claim(encoded: string) {
    const tx = Transaction.from(Buffer.from(encoded, 'base64'));
    const [owner, , , asset] = tx.instructions[0].keys.map((k) => String(k.pubkey));
    const row = Object.values(this.store.rooms)
      .reverse()
      .find((r) => r.results?.some((x) => x.owner === owner));
    if (!row) return;
    const signature = bs58.encode(tx.signature!);
    if (!this.store.claims.some((q) => q.signature === signature)) {
      this.store.claims.push({ id: row.id, owner, asset, signature, at: Date.now() });
      this.save();
    }
  }
  private async claimConfirmed(q: Claim) {
    const [status] = (
      await this.c.base.getSignatureStatuses([q.signature], { searchTransactionHistory: true })
    ).value;
    if (!status) return Date.now() - q.at > 86400000;
    if (status.err) return true;
    if (!['confirmed', 'finalized'].includes(status.confirmationStatus!)) return false;
    if (!(await this.c.base.getAccountInfo(new PublicKey(q.asset)))?.owner.equals(CORE))
      throw Error('Core asset not confirmed');
    const link = this.record(q.id);
    link('Core claim after this room', q.signature);
    link('Core asset · ' + q.owner.slice(0, 6), q.asset, 'account');
    // claim_owned also matures an eligible copy when its hold expired between matches.
    for (const i of [3, 4]) {
      const sig = await this.ranks.unlock(new PublicKey(q.owner), this.room(q.id).week!, i);
      if (sig) link('SOAR · ' + titles[i], sig);
    }
    return true;
  }
  private async score(row: Sheet, x: Result) {
    const { id, week } = row,
      link = this.record(id),
      user = new PublicKey(x.owner);
    const board = this.ranks.board(week!),
      sdk = this.ranks.sdk;
    const entry = sdk.utils.derivePlayerScoresListAddress(user, board)[0];
    const receipt = P.awards(P.room(id));
    const e = (await (this.c.program.account as any).entitlements.fetch(receipt)).awards[x.seat];
    if (!e.owner.equals(user) || e.total.toNumber() !== x.total) throw Error('Wrong entitlement');
    if (!(e.consumed & 1)) {
      const { transaction } = await sdk.submitScoreToLeaderBoard(user, P.policy, board, new BN(x.total));
      const ix = transaction.instructions[0];
      const redeem = await (this.c.program.methods as any)
        .redeem(x.seat, false)
        .accountsPartial({ payer: this.c.wallet.publicKey, policy: P.policy, receipt })
        .remainingAccounts([
          ...ix.keys.map((k) => ({ ...k, isSigner: k.isSigner && !k.pubkey.equals(P.policy) })),
          { pubkey: ix.programId, isSigner: false, isWritable: false },
          { pubkey: P.total(user, week!), isSigner: false, isWritable: true },
        ])
        .instruction();
      const tx = new Transaction().add(redeem, memo('CRASHO ' + id + ' seat ' + x.seat + ' +' + (x.delta??x.points)));
      link('SOAR · seat ' + x.seat + ' score', await this.c.sendBase(tx, [this.c.wallet]));
    }
    link('SOAR Week ' + week + ' · seat ' + x.seat, String(entry), 'account');
    for (const [i, bit] of [8, 1, 2, 4].entries())
      if (x.flags & bit) {
        const sig = await this.ranks.unlock(user, week!, i, receipt);
        if (sig) link('SOAR · ' + titles[i] + ' · seat ' + x.seat, sig);
      }
    x.ranked = true;
    this.save();
  }
  async flush() {
    if (this.busy) return;
    this.busy = true;
    try {
      const blocked = new Set<string>();
      for (const row of Object.values(this.store.rooms)) {
        if (!row.results?.some((x) => !x.ranked || (x.prize && !x.paid))) continue;
        row.errors = [];
        const failed = (message: string, e: unknown) => {
          console.error('Room', row.id, message, diagnostic(e));
          row.errors!.push(message + ' · retry pending');
          this.save();
        };
        for (const x of row.results) {
          if (!x.ranked && !blocked.has(x.owner)) {
            try {
              await scope.run({ id: row.id }, () => this.score(row, x));
            } catch (e) {
              blocked.add(x.owner);
              failed('SOAR unavailable for seat ' + x.seat, e);
            }
          }
          if (x.prize && !x.paid) {
            try {
              await scope.run({ id: row.id }, () =>
                this.wen.pay(row.id, x.seat, new PublicKey(x.owner), x.prize, this.record(row.id)),
              );
              x.paid = true;
              this.save();
            } catch (e) {
              failed('WEN payout failed for seat ' + x.seat, e);
            }
          }
        }
      }
      for (const claim of [...this.store.claims]) {
        try {
          if (await this.claimConfirmed(claim)) {
            this.store.claims.splice(this.store.claims.indexOf(claim), 1);
            this.save();
          }
        } catch (e) {
          console.error('Core achievement pending', diagnostic(e));
        }
      }
    } finally {
      this.busy = false;
    }
  }
}
