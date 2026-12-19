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
    if (this.spent || now - this.at > 20000) throw Error('Queue request expired. Retry to get a new challenge.');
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
type Spend = { day: number; total: number; ips: Record<string, number>; owners: Record<string, number> };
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
  quota(ip: string, roomLamports: number, now = Date.now()) {
    const day = Math.floor(now / 86400000);
    const fresh = day > this.state.day;
    const ipRemaining = Math.max(0, this.ipLimit - (fresh ? 0 : this.state.ips[ip] || 0));
    const dayRemaining = Math.max(0, this.dayLimit - (fresh ? 0 : this.state.total));
    return { ipRemaining, dayRemaining, roomLamports,
      resetSeconds: Math.ceil(((day + 1) * 86400000 - now) / 1000),
      available: Math.min(ipRemaining, dayRemaining) >= roomLamports };
  }
  // No await between checking and reserving. Fail closed even if a send is ambiguous.
  reserve(ip: string, amount: number, owner?: PublicKey, now = Date.now()) {
    if (!Number.isSafeInteger(amount) || amount < 0) throw Error('Invalid rent quote.');
    const day = Math.floor(now / 86400000);
    const s = this.state;
    if (day > s.day) {
      s.day = day;
      s.total = 0;
      s.ips = {};
      s.owners = Object.fromEntries(Object.entries(s.owners).filter(([, when]) => when + 600000 > now));
    }
    if (owner && s.owners[String(owner)] > now - 600000)
      throw Error('One sponsored session per wallet per 10 minutes.');
    if (s.total + amount > this.dayLimit || (s.ips[ip] || 0) + amount > this.ipLimit)
      throw Error('Devnet sponsorship limit reached. Retry after midnight UTC. No deposit is needed.');
    s.total += amount;
    s.ips[ip] = (s.ips[ip] || 0) + amount;
    if (owner) s.owners[String(owner)] = now;
    this.store.save(s);
  }
}

// Only a message issued by this process can be co-signed. No payer signature or
// rent reservation exists until the owner and any distinct session signer consent.
export class Offers {
  private offers = new Map<string, { expiry: number; owner: PublicKey; signer: PublicKey; receipt?: string }>();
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
      throw Error(o.signer.equals(o.owner) ? 'The Home owner must sign.' : 'The wallet and session key must both sign.');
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
