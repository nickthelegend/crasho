import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';
import { Keypair, PublicKey, Transaction, type AccountInfo } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import {
  DELEGATION_PROGRAM,
  PROGRAM_ID,
  SESSION_PROGRAM,
  queueMessage,
  type CrashoClient,
} from '../../sdk/src/index.ts';

export type Mode = 'bots' | 'pvp';
export type JoinRequest = { id: number; seat: number; blockhash: string };
export type Consent = {
  signer: PublicKey;
  sign: (request: JoinRequest) => Promise<string>;
  charge: (amount: number) => void;
};
export function clientIp(req: IncomingMessage) {
  // Only honor a proxy which the operator explicitly pins. Never use the client-controlled leftmost hop.
  const peer = req.socket.remoteAddress || 'unknown';
  const right = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .at(-1)!
    .trim();
  return process.env.CRASHO_TRUST_PROXY === peer && isIP(right) ? right : peer;
}

export class Challenge {
  readonly nonce = randomBytes(32).toString('hex');
  private spent = false;
  constructor(
    readonly owner: PublicKey,
    readonly signer: PublicKey,
    readonly mode: Mode,
    readonly at = Date.now(),
  ) {}
  check(signature: string, now = Date.now()) {
    if (this.spent || now - this.at > 20000)
      throw Error('Queue request expired. Retry to get a new challenge.');
    this.spent = true;
    const data = queueMessage(this.owner, this.signer, this.mode, this.nonce);
    if (!nacl.sign.detached.verify(data, bs58.decode(signature), this.signer.toBytes()))
      throw Error('Invalid queue signature. Reconnect your wallet.');
  }
}
const disc = createHash('sha256').update('account:SessionTokenV2').digest().subarray(0, 8);
export function verifySession(
  owner: PublicKey,
  signer: PublicKey,
  account: Pick<AccountInfo<Buffer>, 'owner' | 'data'> | null,
  now: number,
) {
  const d = account?.data;
  if (
    !account?.owner.equals(SESSION_PROGRAM) ||
    !d ||
    d.length < 144 ||
    !d.subarray(0, 8).equals(disc) ||
    !d.subarray(8, 40).equals(owner.toBuffer()) ||
    !d.subarray(40, 72).equals(PROGRAM_ID.toBuffer()) ||
    !d.subarray(72, 104).equals(signer.toBuffer()) ||
    d.readBigInt64LE(136) <= BigInt(now + 60)
  )
    throw Error('Session is invalid or expiring. Reconnect your wallet.');
}

export async function signedJoin(
  c: CrashoClient,
  host: Keypair,
  owner: PublicKey,
  request: JoinRequest,
  consent: Consent,
) {
  const tx = await c.joinTransaction(
    request.id,
    request.seat,
    owner,
    consent.signer,
    host.publicKey,
    request.blockhash,
  );
  const bytes = bs58.decode(await consent.sign(request));
  if (!nacl.sign.detached.verify(tx.serializeMessage(), bytes, consent.signer.toBytes()))
    throw Error('Seat signature invalid. Your Home has not joined.');
  tx.addSignature(consent.signer, Buffer.from(bytes));
  tx.partialSign(host);
  return tx;
}

export class Journal<T> {
  private file: string;
  constructor(dir: string, name: string) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.file = join(dir, name + '.json');
  }
  read(fallback: T): T {
    return existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) : fallback;
  }
  save(value: T) {
    const tmp = this.file + '.tmp';
    writeFileSync(tmp, JSON.stringify(value), { mode: 0o600, flush: true });
    renameSync(tmp, this.file);
  }
}
export type Roster = { ip: string; wallet: PublicKey }[];
type Hold = {
  id: number;
  day: number;
  owners: string[];
  ips: string[];
  net: number;
  peak: number;
  signatures: string[];
  opening?: { signature: string; bytes: string; height: number; slot: number; booking?: string };
  closed?: boolean;
  actual?: number;
  finalized?: string[];
};
export function roomCost(seats: number) {
  if (!Number.isInteger(seats) || seats < 1 || seats > 8) throw Error('Invalid roster');
  // 113 fresh, 114 prize control. Multi-owner v4 loopback with actual payouts.
  const measured = 38_184_096 + (seats - 1) * 6_053_825;
  // Use the next measured roster ceiling and leave room for private relays.
  const baseline = seats === 1 ? measured : seats <= 4 ? 81_354_416 : 120_262_336;
  const net = baseline + Math.min(3, seats) * 6_094_700 + 2_000_000 + seats * 500_000;
  // Four fresh owners drew 123,394,376 through Avatar creation on the
  // local validator. Use the higher opening floor for multi-owner rooms.
  const opening = seats > 1 ? 123_394_376 + Math.max(0, seats - 4) * 6_053_825 : 0;
  return { measured, net, peak: Math.max(net + 29_410_470, opening + Math.min(seats, 3) * 6_094_700) };
}
type Spend = {
  day: number;
  total: number;
  ips: Record<string, number>;
  owners: Record<string, number>;
  wallets?: Record<string, number>;
  holds?: Record<string, Hold>;
  retired?: Hold[];
  approvals?: Record<
    string,
    {
      lamports: number;
      owner: string;
      at: number;
      kind: string;
      booking?: string;
      opening?: string;
      room?: number;
    }
  >;
  solo?: number;
};
export class Budget {
  private store: Journal<Spend>;
  private state: Spend;
  constructor(
    dir: string,
    readonly ipLimit = 50_000_000,
    readonly dayLimit = 500_000_000,
  ) {
    if (![ipLimit, dayLimit].every((n) => Number.isSafeInteger(n) && n >= 0))
      throw Error('Invalid sponsorship limits.');
    this.store = new Journal(dir, 'sponsor');
    this.state = this.store.read({ day: 0, total: 0, ips: {}, owners: {} });
  }
  private book(s: Spend, h: Hold, amount: number) {
    const share = Math.trunc(amount / h.owners.length);
    s.total += amount;
    h.owners.forEach((key, i) => {
      const n = i ? share : amount - share * (h.owners.length - 1);
      const ip = h.ips[i];
      s.ips[ip] = (s.ips[ip] || 0) + n;
      s.wallets ??= {};
      s.wallets[key] = (s.wallets[key] || 0) + n;
    });
  }
  private commit(next: Spend) {
    this.store.save(next);
    this.state = next;
  }
  pending() {
    return Object.values(this.state.holds ?? {}).filter((h) => h.actual === undefined);
  }
  approved(encoded: string, lamports: number, kind: string, owner: string, booking?: string) {
    const sig = bs58.encode(Transaction.from(Buffer.from(encoded, 'base64')).signature!);
    const room =
      kind === 'claim'
        ? Object.values(this.state.holds ?? {})
            .filter((h) => h.owners.includes(owner))
            .sort((a, b) => b.id - a.id)[0]?.id
        : undefined;
    (this.state.approvals ??= {})[sig] ??= {
      lamports,
      owner,
      at: Date.now(),
      kind,
      booking,
      room,
      opening: room === undefined ? undefined : this.state.holds?.[room]?.opening?.signature,
    };
    this.store.save(this.state);
  }
  enrollments(booking: string) {
    return Object.values(this.state.approvals ?? {}).filter(
      (x) => x.kind === 'session' && x.booking === booking,
    );
  }
  pendingSends() {
    return Object.values(this.state.approvals ?? {})
      .filter((x) => x.at > Date.now() - 180000)
      .reduce((a, x) => a + x.lamports, 0);
  }
  float() {
    return this.pending().reduce((sum, h) => sum + h.peak, 0);
  }
  quoteRoom(id: number, roster: Roster, balance: number, now = Date.now(), enrollment = 0) {
    try {
      this.planRoom(id, roster, balance, now, enrollment);
      return { available: true, limitingBudget: null };
    } catch (e) {
      return { available: false, limitingBudget: (e as Error).message };
    }
  }
  reserveRoom(id: number, roster: Roster, balance: number, now = Date.now()) {
    this.commit(this.planRoom(id, roster, balance, now, 0));
  }
  private planRoom(id: number, roster: Roster, balance: number, now: number, enrollment: number) {
    const { net, peak } = roomCost(roster.length);
    const day = Math.floor(now / 86400000),
      s = structuredClone(this.state);
    const h: Hold = {
      id,
      day,
      net,
      peak,
      ips: roster.map((x) => x.ip),
      owners: roster.map((x) => String(x.wallet)),
      signatures: [],
    };
    if (!Number.isSafeInteger(balance) || balance < this.float() + peak + enrollment + 50_000_000)
      throw Error('Insufficient sponsorship float');
    if (
      new Set(h.owners).size !== roster.length ||
      s.holds?.[id] ||
      this.pending().some((old) => old.owners.some((k) => h.owners.includes(k)))
    )
      throw Error('Duplicate room or owner reservation');
    if (day > s.day) {
      s.day = day;
      s.solo = 0;
      s.total = 0;
      s.wallets = {};
      s.ips = {};
    }
    if (enrollment && h.owners.some((o) => s.owners[o] > now - 600000))
      throw Error('Sponsored session cooldown');
    if (roster.length === 1) {
      s.solo = (day > this.state.day ? 0 : (s.solo ?? 0)) + net;
      if (s.solo > Number(process.env.CRASHO_SOLO_LIMIT ?? 300000000)) throw Error('Solo sponsorship limit');
    }
    this.book(s, h, net + enrollment);
    if (s.total > this.dayLimit) throw Error('Daily sponsorship limit reached');
    if (h.ips.some((ip) => s.ips[ip] > this.ipLimit)) throw Error('IP sponsorship limit reached');
    if (h.owners.some((k) => s.wallets![k] > this.ipLimit)) throw Error('Wallet sponsorship limit reached');
    (s.holds ??= {})[id] = h;
    return s;
  }
  opening(id: number, tx: Transaction, slot: number, booking?: string) {
    const h = this.state.holds?.[id];
    if (!h || h.opening || !tx.lastValidBlockHeight) throw Error('Missing opening reservation');
    const signature = bs58.encode(tx.signature!);
    h.opening = {
      signature,
      bytes: tx.serialize().toString('base64'),
      height: tx.lastValidBlockHeight,
      slot,
      booking,
    };
    for (const owner of h.owners) {
      const session = Object.values(this.state.approvals ?? {})
        .filter(
          (a) =>
            a.kind === 'session' &&
            (!a.booking || a.booking === booking) &&
            a.owner === owner &&
            a.room === undefined &&
            a.at > Date.now() - 18000000,
        )
        .sort((a, b) => b.at - a.at)[0];
      if (session) Object.assign(session, { room: id, booking, opening: signature });
    }
    h.signatures.push(signature);
    this.store.save(this.state);
  }
  retire(id: number, signature: string, fee: number) {
    const s = structuredClone(this.state),
      h = s.holds?.[id];
    if (
      !h ||
      h.opening?.signature !== signature ||
      h.signatures.length !== 1 ||
      !Number.isSafeInteger(fee) ||
      fee < 0
    )
      throw Error('Ambiguous opening');
    if (s.day === h.day) {
      this.book(s, h, -h.net);
      this.book(s, h, fee);
      if (h.owners.length === 1) s.solo = Math.max(0, (s.solo ?? 0) - h.net + fee);
    }
    h.actual = fee;
    (s.retired ??= []).push(h);
    delete s.holds![id];
    this.commit(s);
  }
  sent(id: number, signature: string) {
    const h = this.state.holds?.[id];
    if (!h || h.actual !== undefined || h.signatures.includes(signature)) return false;
    h.signatures.push(signature);
    this.store.save(this.state);
    return true;
  }
  rejected(id: number, signature: string) {
    const h = this.state.holds?.[id];
    if (!h || h.actual !== undefined) return;
    h.signatures = h.signatures.filter((s) => s !== signature);
    this.store.save(this.state);
  }
  cancelUnsent(id: number) {
    const s = structuredClone(this.state),
      h = s.holds?.[id];
    if (!h || h.signatures.length || h.actual !== undefined) return;
    if (s.day === h.day) {
      this.book(s, h, -h.net);
      if (h.owners.length === 1) s.solo = Math.max(0, (s.solo ?? 0) - h.net);
    }
    delete s.holds![id];
    this.commit(s);
  }
  close(id: number) {
    const h = this.state.holds?.[id];
    if (h && h.actual === undefined && !h.closed) {
      h.closed = true;
      this.store.save(this.state);
    }
  }
  reconcile(id: number, actual: number, finalized?: string[]) {
    const s = structuredClone(this.state),
      h = s.holds?.[id];
    if (!h?.closed || h.actual !== undefined || !Number.isSafeInteger(actual) || actual < 0)
      throw Error('Unconfirmed room debit');
    if (s.day === h.day) {
      this.book(s, h, -h.net);
      this.book(s, h, actual);
      if (h.owners.length === 1) s.solo = Math.max(0, (s.solo ?? 0) - h.net + actual);
    }
    h.finalized = finalized;
    h.actual = actual;
    this.commit(s);
  }
  quota(ip: string, roomLamports: number, now = Date.now()) {
    const day = Math.floor(now / 86400000);
    const fresh = day > this.state.day;
    const ipRemaining = Math.max(0, this.ipLimit - (fresh ? 0 : this.state.ips[ip] || 0));
    const dayRemaining = Math.max(0, this.dayLimit - (fresh ? 0 : this.state.total));
    return {
      ipRemaining,
      dayRemaining,
      roomLamports,
      resetSeconds: Math.ceil(((day + 1) * 86400000 - now) / 1000),
      available: Math.min(ipRemaining, dayRemaining) >= roomLamports,
    };
  }
  // No await between checking and reserving. Fail closed even if a send is ambiguous.
  reserve(ip: string, amount: number, owner?: PublicKey, now = Date.now()) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw Error('Invalid rent quote.');
    const day = Math.floor(now / 86400000);
    const s = this.state;
    if (day > s.day) {
      s.day = day;
      s.solo = 0;
      s.wallets = {};
      s.total = 0;
      s.ips = {};
      s.owners = Object.fromEntries(Object.entries(s.owners).filter(([, when]) => when + 600000 > now));
    }
    if (owner && s.owners[String(owner)] > now - 600000)
      throw Error('One sponsored session per wallet per 10 minutes.');
    if (
      s.total + amount > this.dayLimit ||
      (s.ips[ip] || 0) + amount > this.ipLimit ||
      (owner && (s.wallets?.[String(owner)] || 0) + amount > this.ipLimit)
    )
      throw Error('Devnet sponsorship limit reached. Retry after midnight UTC. No deposit is needed.');
    s.total += amount;
    s.ips[ip] = (s.ips[ip] || 0) + amount;
    if (owner) {
      s.owners[String(owner)] = now;
      s.wallets ??= {};
      s.wallets[String(owner)] = (s.wallets[String(owner)] || 0) + amount;
    }
    this.store.save(s);
  }
}

// Only a message issued by this process can be co-signed. No payer signature or
// rent reservation exists until the owner and any distinct session signer consent.
export class Offers {
  private offers = new Map<
    string,
    { expiry: number; owner: PublicKey; signer: PublicKey; receipt?: string }
  >();
  offer(tx: Transaction, owner: PublicKey, signer: PublicKey, now = Date.now()) {
    for (const [key, v] of this.offers) if (v.expiry <= now) this.offers.delete(key);
    if (this.offers.size >= 2048) throw Error('Sponsor busy. Try again shortly.');
    const key = tx.serializeMessage().toString('base64');
    if (!this.offers.has(key)) this.offers.set(key, { expiry: now + 75000, owner, signer });
    return tx.serialize({ requireAllSignatures: false }).toString('base64');
  }
  approve(encoded: string, host: Keypair, charge: (owner: PublicKey) => void, now = Date.now()) {
    const tx = Transaction.from(Buffer.from(encoded, 'base64'));
    const msg = tx.serializeMessage(),
      o = this.offers.get(msg.toString('base64'));
    if (!o || now >= o.expiry) throw Error('Session offer expired. Retry for a fresh blockhash.');
    if (
      !tx.feePayer?.equals(host.publicKey) ||
      ![o.owner, o.signer].every((k) => {
        const sig = tx.signatures.find((s) => s.publicKey.equals(k))?.signature;
        return sig && nacl.sign.detached.verify(msg, sig, k.toBytes());
      })
    )
      throw Error(
        o.signer.equals(o.owner) ? 'The Home owner must sign.' : 'The wallet and session key must both sign.',
      );
    if (o.receipt) return o.receipt;
    charge(o.owner);
    tx.partialSign(host);
    return (o.receipt = tx.serialize().toString('base64'));
  }
}
export { rescueReady } from '../../sdk/src/index.ts';

// A room contains its opening-time Home references, which can be absent
// (opening failed) or already bound to a later room (independent rescue).
export function releasePlan(room: PublicKey, homeRoom: PublicKey, accountOwner: PublicKey) {
  if (!homeRoom.equals(room)) return 'skip';
  if (accountOwner.equals(PROGRAM_ID)) return 'unjoin';
  if (accountOwner.equals(DELEGATION_PROGRAM)) return 'release';
  throw Error('Home owner program mismatch.');
}

export function recoveryPhase(local: boolean, status: string, started: number) {
  if (status === 'settled') return started ? 'wrap' : 'close';
  if (status === 'ended' || status === 'live') return 'wrap';
  if (!started && (status === 'open' || status === 'seeded')) return local ? 'base' : 'rollup';
  throw Error('Unknown recovery status. Refusing to abort.');
}
