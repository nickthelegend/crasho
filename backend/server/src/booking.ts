import { randomBytes, createHash } from 'node:crypto';
import { Connection, Keypair, PublicKey, Transaction, SystemProgram, Message } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { absentThrough } from './accounting.ts';
import { Journal } from './trust.ts';
import { fund, nightKey, refundNight, deliverNight, placed } from '../../sdk/src/night.ts';
import { PROGRAM_ID } from '../../sdk/src/index.ts';
import { memo } from './wen.ts';

export const DEVNET = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
export const PRICE = 10_000_000;
export const banners = [
  {
    art: '/art/creature-01-bonkcussion.webp',
    digest: '4a3eb476e56b3b1f86b28e3c185638be602494b5ff04268fe5adc445d2f3d3ca',
  },
  {
    art: '/art/creature-02-hat-wif-no-dog.webp',
    digest: '039eace82058bd8bb6332b4f2d00c7326e48b5f92d18197e7077e19d1e53ce3c',
  },
];
export type Booking = {
  id: string;
  sponsor: string;
  treasury: string;
  issued: number;
  expires: number;
  start: number;
  banner: number;
  art: string;
  digest: string;
  price: number;
  cap: 1;
  memo: string;
  status: 'quoted' | 'paid' | 'scheduled' | 'bound' | 'delivered' | 'refund pending' | 'refunded';
  payment?: string;
  slot?: number;
  refund?: string;
  room?: number;
  roster: string[];
  qualified?: string[];
  settlement?: string;
  joined?: number;
  awardsPaid?: number;
  review?: boolean;
  series?: string;
  promised?: boolean;
  credit?: string;
  escrow?: string;
  deadline?: number;
  pair?: string;
  first?: number;
  crew?: string;
  rehearsal?: boolean;
  release?: string;
  renews?: string;
};
type Private = {
  q: Booking;
  opens: string[];
  registrations: Record<string, string>;
  refundBytes?: string;
  refundHeight?: number;
  refundSlot?: number;
  placements?: Record<string, 'browser' | 'headless'>;
  checked?: string[];
  rsvps?: string[];
  metrics?: Record<string, string[]>;
  renewal?: { ref: string; at: number };
  confirmed?: { count: number; signature: string; at: number };
  equips?: Record<string, number>;
  intents?: string[];
  priority?: string[];
  revision?: number;
  restored?: boolean;
  reports?: Record<string, { owner: string; signer: string; signature: string }>;
};
const second = () => Math.floor(Date.now() / 1000);
export function payment(q: Booking) {
  if (q.escrow) return fund(q);
  return new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: new PublicKey(q.sponsor),
      toPubkey: new PublicKey(q.treasury),
      lamports: PRICE,
    }),
    memo(q.memo),
  );
}
// Compare the entire signed legacy message. This excludes extra instructions,
// alternative encodings, substituted payers and a second transfer out.
export function validatePayment(q: Booking, sig: string, t: any) {
  if (
    !t?.meta ||
    t.meta.err ||
    !Number.isSafeInteger(t.blockTime) ||
    t.blockTime < q.issued ||
    t.blockTime >= q.expires ||
    t.transaction.signatures.length !== 1 ||
    t.transaction.signatures[0] !== sig
  )
    throw Error('Invalid or expired payment');
  const m = t.transaction.message as Message,
    tx = payment(q);
  tx.feePayer = new PublicKey(q.sponsor);
  tx.recentBlockhash = m.recentBlockhash;
  if (
    !m.serialize().equals(tx.serializeMessage()) ||
    !nacl.sign.detached.verify(m.serialize(), bs58.decode(sig), tx.feePayer.toBytes())
  )
    throw Error('Incorrect payer, transfer or memo');
}
type Scan = {
  cursor?: string;
  exceptions: Record<string, { reason: string; lamports: number; id?: string }>;
};
export const placementMessage = (q: Booking, owner: string, kind: string) =>
  q.escrow && kind === 'browser'
    ? placed(q, owner)
    : Buffer.from(['CRASHO placed', q.id, q.room, q.digest, owner, kind].join(' '));
export class Bookings {
  private scanStore: Journal<Scan>;
  private scanned: Scan;
  private scanning = false;
  blocked: (id: string, owner: string) => boolean = () => false;
  private online = new Map<string, Set<string>>();
  private signingText(q: Booking) {
    if (q.escrow)
      return [
        'CRASHO night',
        q.id,
        q.start,
        q.digest,
        q.issued,
        q.expires,
        q.sponsor,
        q.treasury,
        PRICE,
        'v2',
        q.pair ?? '-',
        q.crew,
        q.rehearsal ? 1 : 0,
        '4-8/1-attended/2-browser/1200s',
        ...(q.renews ? [q.renews] : []),
      ].join(' ');
    return ['CRASHO night', q.id, q.start, q.digest, q.issued, q.expires, q.sponsor, q.treasury, PRICE].join(
      ' ',
    );
  }
  private journal: Journal<Record<string, Private>>;
  private data: Record<string, Private>;
  private refunding = new Set<string>();
  constructor(
    dir: string,
    readonly rpc: Connection,
    readonly treasury: Keypair,
    readonly genesis = DEVNET,
  ) {
    if (genesis !== DEVNET && !['127.0.0.1', 'localhost'].includes(new URL(rpc.rpcEndpoint).hostname))
      throw Error('Wrong booking cluster');
    this.journal = new Journal(dir, 'bookings');
    this.data = this.journal.read({});
    this.scanStore = new Journal(dir, 'treasury-' + String(treasury.publicKey));
    this.scanned = this.scanStore.read({ exceptions: {} });
    if (!Object.keys(this.data).length) delete this.scanned.cursor;
  }
  private save() {
    this.journal.save(this.data);
  }
  private entry(id: string) {
    if (!/^[a-f0-9]{32}$/.test(id) || !this.data[id]) throw Error('Unknown booking');
    return this.data[id];
  }
  get(id: string) {
    return this.entry(id).q;
  }
  all() {
    return Object.values(this.data).map((x) => x.q);
  }
  liability() {
    return (
      this.all().filter((q) => !q.escrow && q.payment && q.status !== 'delivered' && q.status !== 'refunded')
        .length *
        (PRICE + 5000) +
      Object.values(this.scanned.exceptions).reduce((a, b) => a + b.lamports, 0)
    );
  }
  async issue(
    sponsor: string,
    banner: number,
    start: number,
    guard?: () => void,
    options: { pair?: boolean; crew?: string; rehearsal?: boolean; renews?: string } = {},
  ) {
    // Solana block time can trail the server wall clock. Express both payment bounds in chain seconds.
    const at = await this.rpc.getBlockTime(await this.rpc.getSlot('confirmed'));
    if (!at || Math.abs(second() - at) > 45) throw Error('Cannot establish payment window');
    guard?.();
    return this.quote(sponsor, banner, start, at, options);
  }
  quote(
    sponsor: string,
    banner: number,
    start: number,
    now = second(),
    options: { pair?: boolean; crew?: string; rehearsal?: boolean; renews?: string } | null = {},
  ) {
    const user = new PublicKey(sponsor);
    if (
      !PublicKey.isOnCurve(user.toBytes()) ||
      String(user) !== sponsor ||
      user.equals(this.treasury.publicKey) ||
      !Number.isInteger(banner) ||
      !banners[banner] ||
      !Number.isSafeInteger(start) ||
      start < now + (this.genesis === DEVNET ? 300 : 15) ||
      start > now + 604800
    )
      throw Error('Choose a wallet, banner and start 5 minutes to 7 days ahead');
    // Expired quotes remain available for late finality and independent indexing.
    if (this.reserved(now).some((q) => Math.abs(q.start - start) < 600))
      throw Error('Date reserved. Choose a start at least ten minutes away.');
    if (this.all().filter((q) => q.status === 'quoted' && q.expires > now).length >= 2048)
      throw Error('Booking queue full');
    const id = randomBytes(16).toString('hex'),
      art = banners[banner];
    const q: Booking = {
      id,
      sponsor,
      treasury: String(this.treasury.publicKey),
      issued: now,
      expires: Math.min(start, now + 240),
      start,
      banner,
      ...art,
      price: PRICE,
      cap: 1,
      memo: 'CRASHO night ' + id + ' ' + start + ' ' + art.digest,
      status: 'quoted',
      roster: [],
    };
    q.series = createHash('sha256')
      .update('CRASHO series ' + sponsor)
      .digest('hex')
      .slice(0, 24);
    if (options) {
      if (options.renews) {
        const old = this.get(options.renews);
        if (
          !options.pair ||
          old.sponsor !== sponsor ||
          old.status !== 'delivered' ||
          (old.pair && this.get(old.pair).status !== 'delivered')
        )
          throw Error('Choose a completed series from this wallet');
        q.renews = old.id;
      }
      if (options.pair && this.reserved(now).some((x) => Math.abs(x.start - start - 604800) < 600))
        throw Error('Second date reserved');
      if (!['Bonk Club', 'Hat Crew', 'Street Kings', 'Moon Crew'].includes(options.crew ?? 'Bonk Club'))
        throw Error('Choose an approved crew name');
      Object.assign(q, {
        escrow: String(nightKey(q)),
        deadline: start + 1200,
        series: q.id,
        first: start,
        crew: (options.crew ?? 'Bonk Club').replaceAll(' ', '_'),
        rehearsal: options.rehearsal === true,
        pair: options.pair ? randomBytes(16).toString('hex') : undefined,
      });
    }
    q.promised = true;
    const text = this.signingText(q);
    q.memo = text + ' ' + bs58.encode(nacl.sign.detached(Buffer.from(text), this.treasury.secretKey));
    this.data[id] = { q, opens: [], registrations: {} };
    this.addPair(q);
    this.save();
    return q;
  }
  private addPair(q: Booking) {
    if (!q.pair || this.data[q.pair]) return;
    const mate = {
      ...q,
      id: q.pair,
      pair: q.id,
      start: q.start + 604800,
      deadline: q.start + 604800 + 1200,
      roster: [],
    };
    mate.escrow = String(nightKey(mate));
    this.data[mate.id] = { q: mate, opens: [], registrations: {} };
  }
  reserved(now = second()) {
    return this.all().filter((q) =>
      q.status === 'quoted' ? q.expires > now : ['paid', 'scheduled'].includes(q.status),
    );
  }
  intent(id: string, sig: string) {
    const x = this.entry(id);
    if (x.q.status !== 'quoted' || bs58.decode(sig).length !== 64) throw Error('Invalid payment intent');
    const a = (x.intents ??= []);
    if (a.length < 16 && !a.includes(sig)) a.push(sig);
    this.save();
  }
  lookup(sig: string) {
    return (
      this.all().find((q) => q.payment === sig || q.refund === sig)?.id ?? this.scanned.exceptions[sig]?.id
    );
  }
  history(owner: string, at: number, signature: string) {
    if (
      !Number.isSafeInteger(at) ||
      Math.abs(second() - at) > 90 ||
      !nacl.sign.detached.verify(
        Buffer.from('CRASHO bookings ' + owner + ' ' + at),
        bs58.decode(signature),
        new PublicKey(owner).toBytes(),
      )
    )
      throw Error('Sign a current history request');
    return this.all()
      .filter((q) => q.sponsor === owner)
      .map((q) => ({
        ...this.recap(q.id),
        registeredOwners: [
          ...new Set([...Object.keys(this.entry(q.id).registrations), ...(this.entry(q.id).rsvps ?? [])]),
        ],
        priority: this.entry(q.id).priority ?? [],
        connected: [...(this.online.get(q.id) ?? [])],
      }));
  }
  private recoverQuote(text: string) {
    const [, , id, time, digest, issued, expires, sponsor, treasury, price, ...rest] = text.split(' ');
    const signature = rest.at(-1)!;
    const banner = banners.findIndex((b) => b.digest === digest);
    if (
      !/^[a-f0-9]{32}$/.test(id) ||
      banner < 0 ||
      treasury !== String(this.treasury.publicKey) ||
      Number(price) !== PRICE
    )
      throw Error('Unknown quote');
    const q: Booking = {
      id,
      start: Number(time),
      banner,
      ...banners[banner],
      sponsor,
      treasury,
      issued: Number(issued),
      expires: Number(expires),
      price: PRICE,
      cap: 1,
      memo: text,
      roster: [],
      status: 'quoted',
      promised: true,
      series: createHash('sha256')
        .update('CRASHO series ' + sponsor)
        .digest('hex')
        .slice(0, 24),
    };
    if (rest[0] === 'v2') {
      if (rest.length === 7 && /^[a-f0-9]{32}$/.test(rest[5])) q.renews = rest[5];
      if (rest[1] !== '-' && !/^[a-f0-9]{32}$/.test(rest[1])) throw Error('Invalid paired date');
      Object.assign(q, {
        escrow: String(nightKey(q)),
        deadline: q.start + 1200,
        series: id,
        first: q.start,
        pair: rest[1] === '-' ? undefined : rest[1],
        crew: rest[2],
        rehearsal: rest[3] === '1',
      });
    }
    if (
      text !== this.signingText(q) + ' ' + signature ||
      !nacl.sign.detached.verify(
        Buffer.from(this.signingText(q)),
        bs58.decode(signature),
        this.treasury.publicKey.toBytes(),
      )
    )
      throw Error('Invalid quote signature');
    return q;
  }
  private accept(q: Booking, sig: string, tx: any) {
    validatePayment(q, sig, tx);
    if (q.payment || this.all().some((x) => x.payment === sig)) throw Error('Payment already used');
    this.addPair(q);
    for (const date of q.pair ? [q, this.get(q.pair)] : [q]) {
      date.payment = sig;
      date.slot = tx.slot;
      date.status = second() >= date.start ? 'refund pending' : 'paid';
    }
    this.save();
    return q;
  }
  async scan() {
    if (this.scanning) return;
    this.scanning = true;
    try {
      if ((await this.rpc.getGenesisHash()) !== this.genesis) throw Error('Wrong booking cluster');
      const rows: Awaited<ReturnType<Connection['getSignaturesForAddress']>> = [];
      let before: string | undefined;
      for (;;) {
        const page = await this.rpc.getSignaturesForAddress(
          this.treasury.publicKey,
          { before, limit: 1000 },
          'finalized',
        );
        const hit = page.findIndex((x) => x.signature === this.scanned.cursor);
        rows.push(...(hit < 0 ? page : page.slice(0, hit)));
        if (hit >= 0 || page.length < 1000) {
          if (hit < 0 && this.scanned.cursor) throw Error('Treasury history gap');
          break;
        }
        if (before === page.at(-1)!.signature) throw Error('Stuck treasury cursor');
        before = page.at(-1)!.signature;
      }
      for (const row of rows.reverse()) {
        if (row.err || !row.memo) continue;
        const refunded = row.memo.match(/CRASHO refund ([a-f0-9]{32})$/);
        if (refunded) {
          const q = this.data[refunded[1]]?.q;
          if (!q?.payment || q.status === 'refunded') continue;
          const tx = await this.rpc.getTransaction(row.signature, {
            commitment: 'finalized',
            maxSupportedTransactionVersion: 0,
          });
          if (!tx) throw Error('Missing refund receipt');
          const message = tx.transaction.message;
          const expected = new Transaction({
            feePayer: this.treasury.publicKey,
            recentBlockhash: message.recentBlockhash,
          }).add(
            SystemProgram.transfer({
              fromPubkey: this.treasury.publicKey,
              toPubkey: new PublicKey(q.sponsor),
              lamports: PRICE,
            }),
            memo('CRASHO refund ' + q.id),
          );
          if (
            tx.meta &&
            !tx.meta.err &&
            tx.transaction.signatures[0] === row.signature &&
            expected.serializeMessage().equals(Buffer.from(message.serialize()))
          ) {
            q.refund = row.signature;
            q.status = 'refunded';
            this.save();
          }
          continue;
        }
        if (!row.memo.includes('CRASHO night ')) continue;
        const sig = row.signature;
        if (this.lookup(sig)) continue;
        const tx = await this.rpc.getTransaction(sig, {
          commitment: 'finalized',
          maxSupportedTransactionVersion: 0,
        });
        if (!tx) throw Error('Treasury receipt not yet indexed');
        const pos = tx.transaction.message.staticAccountKeys.findIndex((k) =>
          k.equals(this.treasury.publicKey),
        );
        const incoming = pos < 0 || !tx.meta ? 0 : tx.meta.postBalances[pos] - tx.meta.preBalances[pos];
        if (incoming <= 0 && !row.memo.includes(' v2 ')) continue;
        const text = row.memo.slice(row.memo.indexOf('CRASHO night ')),
          id = text.split(' ')[2];
        try {
          const q = this.data[id]?.q ?? this.recoverQuote(text);
          validatePayment(q, sig, tx);
          if (!this.data[id])
            this.data[id] = { q, opens: [], registrations: {}, restored: second() >= q.start };
          if (q.payment === sig) continue;
          this.accept(q, sig, tx);
        } catch (e) {
          if (this.data[id]?.q.payment === sig) throw e;
          if (incoming <= 0) continue;
          this.scanned.exceptions[sig] = { id, lamports: incoming + 5000, reason: String(e) };
          console.error('ALERT treasury exception', sig, String(e));
        }
      }
      if (rows.length) this.scanned.cursor = rows.at(-1)!.signature;
      this.scanStore.save(this.scanned);
    } finally {
      this.scanning = false;
    }
  }
  // The sponsor can prioritize replacement wallets. Unlisted connected
  // players fill vacancies in check-in order. A stale signed order cannot undo a change.
  prioritize(id: string, owners: string[], at: number, signature: string) {
    const x = this.entry(id);
    if (
      !Array.isArray(owners) ||
      owners.length > 8 ||
      new Set(owners).size !== owners.length ||
      owners.some((o) => !x.registrations[o] && !x.rsvps?.includes(o)) ||
      x.q.status !== 'paid' ||
      second() >= x.q.start ||
      !Number.isSafeInteger(at) ||
      at <= (x.revision ?? 0) ||
      Math.abs(second() - at) > 90 ||
      !nacl.sign.detached.verify(
        Buffer.from(['CRASHO priority', id, at, ...owners].join(' ')),
        bs58.decode(signature),
        new PublicKey(x.q.sponsor).toBytes(),
      )
    )
      throw Error('Invalid organizer selection');
    x.priority = owners;
    x.revision = at;
    this.save();
  }
  rsvp(id: string, owner: string, signature: string) {
    const x = this.entry(id),
      key = new PublicKey(owner);
    if (
      x.q.status !== 'paid' ||
      second() >= x.q.start ||
      !nacl.sign.detached.verify(
        Buffer.from('CRASHO RSVP ' + id + ' ' + owner),
        bs58.decode(signature),
        key.toBytes(),
      )
    )
      throw Error('Invalid RSVP');
    const list = (x.rsvps ??= []);
    if (!list.includes(owner)) {
      if (list.length >= 64) throw Error('Event full');
      list.push(owner);
      this.save();
    }
    return this.promoted(id, owner);
  }
  promoted(id: string, owner: string) {
    const x = this.entry(id),
      list = [...(x.rsvps ?? [])].sort((a, b) => this.order(id, a) - this.order(id, b));
    return (
      x.q.status === 'paid' &&
      second() < x.q.start &&
      second() >= x.q.start - 1800 &&
      list.slice(0, 10).includes(owner)
    );
  }
  pennant(owner: string) {
    return (
      Object.values(this.data)
        .filter((x) => x.q.status === 'delivered' && x.q.qualified?.includes(owner))
        .map((x) => ({
          id: x.q.id,
          crew: x.q.crew ?? 'Crew',
          room: x.q.room,
          equippedAt: x.equips?.[owner] ?? 0,
          start: x.q.start,
        }))
        .sort((a, b) => b.equippedAt - a.equippedAt || b.start - a.start)[0] ?? null
    );
  }
  attest(id: string, owner: string, kind: 'confirm' | 'equip', count: number, at: number, signature: string) {
    const x = this.entry(id),
      q = x.q;
    if (
      q.status !== 'delivered' ||
      !Number.isSafeInteger(at) ||
      Math.abs(Date.now() - at) > 60000 ||
      !Number.isInteger(count) ||
      count < 0 ||
      count > q.roster.length ||
      !(kind === 'confirm'
        ? owner === q.sponsor
        : kind === 'equip' && count === 0 && q.qualified?.includes(owner)) ||
      !nacl.sign.detached.verify(
        Buffer.from(['CRASHO', kind, id, count, at].join(' ')),
        bs58.decode(signature),
        new PublicKey(owner).toBytes(),
      )
    )
      throw Error('Invalid attendance confirmation');
    if (kind === 'confirm') {
      if ((x.confirmed?.at ?? 0) >= at) throw Error('Stale confirmation');
      x.confirmed = { count, signature, at };
    } else {
      if (at < (this.pennant(owner)?.equippedAt ?? 0)) throw Error('Stale selection');
      (x.equips ??= {})[owner] = at;
    }
    this.save();
    return { saved: true };
  }
  interest(id: string) {
    const order = this.get(id);
    const x = this.entry(order.pair && order.first !== order.start ? order.pair : id);
    if (!x.q.payment || x.q.status !== 'delivered' || (x.q.pair && this.get(x.q.pair).status !== 'delivered'))
      throw Error('Date still pending');
    x.renewal ??= { ref: randomBytes(8).toString('hex'), at: second() };
    this.save();
    return { ...x.renewal, label: 'Nonbinding interest only' };
  }
  metric(id: string, kind: string, token: string) {
    if (kind !== 'share' || !/^[-a-zA-Z0-9]{12,64}$/.test(token)) throw Error('Invalid metric');
    const x = this.entry(id),
      list = ((x.metrics ??= {})[kind] ??= []);
    const key = createHash('sha256')
      .update(token + id)
      .digest('hex');
    if (!list.includes(key) && list.length < 10000) {
      list.push(key);
      this.save();
    }
  }
  order(id: string, owner: string) {
    const i = this.entry(id).priority?.indexOf(owner) ?? -1;
    return i < 0 ? 8 : i;
  }
  checkIn(id: string, owner: string, active: boolean) {
    const x = this.entry(id);
    if (!x.registrations[owner]) throw Error('Unregistered seat');
    const set = this.online.get(id) ?? new Set<string>();
    if (active) {
      set.add(owner);
      if (!(x.checked ??= []).includes(owner)) {
        x.checked.push(owner);
        this.save();
      }
    } else set.delete(owner);
    this.online.set(id, set);
  }
  placement(id: string, owner: string, kind: 'browser' | 'headless', signature: string) {
    const x = this.entry(id),
      q = x.q;
    if (kind === 'browser' && x.reports?.[owner]?.signature === signature) return;
    if (
      q.status !== 'bound' ||
      !q.roster.includes(owner) ||
      !['browser', 'headless'].includes(kind) ||
      !nacl.sign.detached.verify(
        placementMessage(q, owner, kind),
        bs58.decode(signature),
        new PublicKey(x.registrations[owner]).toBytes(),
      )
    )
      throw Error('Invalid placement acknowledgment');
    if (q.escrow && kind !== 'browser') throw Error('Real arena placement required');
    if (kind === 'browser') (x.reports ??= {})[owner] = { owner, signer: x.registrations[owner], signature };
    (x.placements ??= {})[owner] = kind;
    this.save();
  }
  async verify(id: string, sig: string) {
    const q = this.get(id);
    if (typeof sig !== 'string' || bs58.decode(sig).length !== 64 || q.payment)
      throw Error('Invalid or reused payment');
    if ((await this.rpc.getGenesisHash()) !== this.genesis) throw Error('Wrong booking cluster');
    const tx = await this.rpc.getTransaction(sig, { commitment: 'finalized' });
    if (!tx) throw Error('Awaiting finalization');
    return this.accept(q, sig, tx);
  }
  invite(id: string, token: string) {
    const x = this.entry(id);
    if (x.q.status !== 'paid' || !/^[-a-zA-Z0-9]{12,64}$/.test(token)) return;
    const hash = createHash('sha256')
      .update(id + token)
      .digest('hex');
    if (x.opens.length < 10000 && !x.opens.includes(hash)) {
      x.opens.push(hash);
      this.save();
    }
  }
  register(id: string, owner: string, signer: string, signature: string, now = second()) {
    const x = this.entry(id);
    if (x.q.escrow && !this.promoted(id, owner)) throw Error('Free RSVP required. Waiting for promotion.');
    if (
      this.all().some(
        (q) => q.id !== id && q.status === 'paid' && this.entry(q.id).registrations[owner] === signer,
      )
    )
      throw Error('Session already registered for another night');
    if (
      x.q.status !== 'paid' ||
      now >= x.q.start ||
      (!x.registrations[owner] && Object.keys(x.registrations).length >= 64)
    )
      throw Error('Night unavailable or full');
    if (
      !nacl.sign.detached.verify(
        Buffer.from('CRASHO night ' + id + ' ' + owner),
        bs58.decode(signature),
        new PublicKey(signer).toBytes(),
      )
    )
      throw Error('Invalid invite signature');
    // The HTTP handler checks the on-chain session token before this write.
    if (this.online.get(id)?.has(owner) && x.registrations[owner] !== signer)
      throw Error('Disconnect the existing seat before replacing it');
    x.registrations[owner] = signer;
    this.save();
  }
  forSession(owner: string, signer: string) {
    return this.all().find((q) => q.status === 'paid' && this.entry(q.id).registrations[owner] === signer);
  }
  schedule(id: string, owners: string[], now = second()) {
    const x = this.entry(id),
      q = x.q;
    if (
      q.status !== 'paid' ||
      now < q.start ||
      new Set(owners).size !== owners.length ||
      owners.length > 8 ||
      owners.some((o) => !x.registrations[o])
    )
      throw Error('Invalid event roster');
    q.roster = owners.length >= 4 ? owners : [];
    q.status = owners.length < 4 ? 'refund pending' : 'scheduled';
    this.save();
  }
  bind(id: string, room: number, owners: string[]) {
    const q = this.get(id);
    if (
      q.status !== 'scheduled' ||
      q.room !== undefined ||
      q.roster.join() !== owners.join() ||
      this.all().some((x) => x.room === room)
    )
      throw Error('Booking already used or wrong roster');
    q.room = room;
    q.status = 'bound';
    this.save();
  }
  cancel(id: string, unused = false) {
    const q = this.get(id);
    if (q.status === 'scheduled' || q.status === 'bound') {
      if (unused) delete q.room;
      q.status = 'refund pending';
      this.save();
    }
  }
  finish(
    id: string,
    room: number,
    settlement: string,
    awards: { owner: string; seat: number; attended?: boolean; paid?: boolean; victims?: number }[],
  ) {
    const q = this.get(id);
    if (
      q.status !== 'bound' ||
      room !== q.room ||
      !settlement ||
      awards.length !== q.roster.length ||
      q.roster.some((owner, seat) => !awards.some((x) => x.owner === owner && x.seat === seat))
    )
      throw Error('Unverified booking settlement');
    q.qualified = q.roster.filter((o) => awards.some((x) => x.owner === o && x.attended));
    q.settlement = settlement;
    q.joined = awards.length;
    q.awardsPaid = awards.filter((a) => a.paid).length;
    q.review = awards.some((a) =>
      awards.some((b) => !!((a.victims ?? 0) & (1 << b.seat)) && !!((b.victims ?? 0) & (1 << a.seat))),
    );
    if (
      q.promised &&
      (!q.qualified.length ||
        Object.keys((q.escrow ? this.entry(id).reports : this.entry(id).placements) ?? {}).length < 2)
    ) {
      q.status = 'refund pending';
      q.credit = q.qualified.length ? 'Missing placement' : 'No qualifying play';
    } else if (!q.escrow) q.status = 'delivered';
    this.save();
  }
  recap(id: string) {
    const x = this.entry(id),
      q = x.q;
    const previous = new Set(
      this.all()
        .filter((y) => y.status === 'delivered' && y.start < q.start)
        .flatMap((y) => y.qualified ?? []),
    );
    const crew = new Set(
      this.all()
        .filter(
          (y) =>
            y.status === 'delivered' && y.start < q.start && y.sponsor === q.sponsor && y.series === q.series,
        )
        .flatMap((y) => y.qualified ?? []),
    );
    const returns = q.status === 'delivered' ? (q.qualified?.filter((o) => crew.has(o)).length ?? 0) : 0;
    const placements = Object.values(x.placements ?? {});
    const mate = q.pair ? this.get(q.pair) : undefined;
    const first = mate && mate.start < q.start ? mate : q,
      secondDate = first === q ? mate : q;
    const complete = first.status === 'delivered' && secondDate?.status === 'delivered';
    const cohort = first.status === 'delivered' ? (first.qualified ?? []) : [];
    const repeat = complete ? (secondDate!.qualified?.filter((owner) => cohort.includes(owner)) ?? []) : [];
    const pendingOwners = [...(this.online.get(id) ?? [])].sort(
      (a, b) => this.order(id, a) - this.order(id, b),
    );
    const eligible = pendingOwners.filter((o) => !this.blocked(id, o));
    const ready = eligible.length;
    return {
      ...q,
      mate: mate ? { id: mate.id, start: mate.start, status: mate.status } : undefined,
      cohort: {
        nightOne: cohort,
        returning: repeat,
        newQualifiers: complete ? secondDate!.qualified?.filter((o) => !cohort.includes(o)) : null,
        rate: complete && cohort.length ? repeat.length / cohort.length : null,
        packagePerReturn: repeat.length ? (2 * PRICE) / repeat.length : null,
        commercial: false,
      },
      eligible,
      blocked: pendingOwners.filter((o) => !eligible.includes(o)),
      selected: q.status === 'paid' ? eligible.slice(0, 8) : q.roster,
      waiting: eligible.slice(8),
      evidence: Object.values(x.reports ?? {}),
      shares: x.metrics?.share?.length ?? 0,
      equips: Object.keys(x.equips ?? {}).length,
      equippedReturns: repeat.filter(
        (o) => (this.entry(first.id).equips?.[o] ?? Infinity) < secondDate!.start * 1000,
      ).length,
      confirmed: x.confirmed?.count ?? null,
      identicalCohort: !!(
        mate?.qualified?.length &&
        q.qualified?.length &&
        mate.qualified.length === q.qualified.length &&
        q.qualified.every((o) => mate.qualified!.includes(o))
      ),
      organizerContact: process.env.CRASHO_CONTACT?.trim() || 'Setup required',
      recoveryReview: !q.escrow && !!x.restored && q.status === 'refund pending',
      ready: q.status === 'paid' ? Math.min(8, ready) : 0,
      waitlist: q.status === 'paid' ? Math.max(0, ready - 8) : 0,
      checkIns: x.checked?.length ?? 0,
      settled: !!q.settlement,
      started: !!q.joined,
      placements: placements.length,
      browserPlacements: placements.filter((k) => k === 'browser').length,
      headlessPlacements: placements.filter((k) => k === 'headless').length,
      gameReturns: q.status === 'delivered' ? (q.qualified?.filter((o) => previous.has(o)).length ?? 0) : 0,
      pricePerReturnLamports: returns && q.status === 'delivered' ? PRICE / returns : null,
      label: 'Devnet test · no monetary value',
      sponsoredBy: q.crew
        ? q.crew.replaceAll('_', ' ')
        : 'Sponsored by ' + q.sponsor.slice(0, 6) + '…' + q.sponsor.slice(-4),
      bots: q.joined ? 8 - q.joined : null,
      registered: new Set([...Object.keys(x.registrations), ...(x.rsvps ?? [])]).size,
      kpis: {
        inviteOpens: x.opens.length,
        joins: q.joined ?? 0,
        qualified: q.qualified?.length ?? 0,
        returns,
      },
    };
  }
  async settleNight(id: string) {
    const x = this.entry(id),
      q = x.q;
    if (!q.escrow || !q.payment || this.refunding.has(id)) return;
    this.refunding.add(id);
    try {
      const key = nightKey(q),
        info = await this.rpc.getAccountInfo(key, 'finalized');
      if (
        !info?.owner.equals(PROGRAM_ID) ||
        info.data.length !== 145 ||
        !info.data.subarray(72, 104).equals(createHash('sha256').update(q.memo).digest())
      )
        throw Error('Escrow mismatch');
      const state = info.data[144];
      if (state) {
        const sigs = await this.rpc.getSignaturesForAddress(key, { limit: 100 }, 'finalized');
        for (const s of sigs.filter((s) => !s.err)) {
          const t = await this.rpc.getTransaction(s.signature, {
            commitment: 'finalized',
            maxSupportedTransactionVersion: 0,
          });
          const i = t?.transaction.message.staticAccountKeys.findIndex((k) => k.equals(key)) ?? -1;
          if (t?.meta && i >= 0 && t.meta.preBalances[i] - t.meta.postBalances[i] === PRICE) {
            if (state === 2) {
              q.status = 'refunded';
              q.refund = s.signature;
            } else {
              q.status = 'delivered';
              q.release = s.signature;
            }
            this.save();
            return;
          }
        }
        throw Error('Terminal receipt not indexed');
      }
      const at = await this.rpc.getBlockTime(await this.rpc.getSlot('finalized'));
      if (!at) return;
      const due = at >= q.deadline!;
      if (
        !due &&
        (q.status !== 'bound' ||
          !q.settlement ||
          !q.qualified?.length ||
          Object.keys(x.reports ?? {}).length < 2)
      )
        return;
      const tx = due ? refundNight(q) : deliverNight(q, Object.values(x.reports!).slice(0, 2));
      tx.feePayer = this.treasury.publicKey;
      tx.recentBlockhash = (await this.rpc.getLatestBlockhash('confirmed')).blockhash;
      tx.sign(this.treasury);
      const sig = await this.rpc.sendRawTransaction(tx.serialize());
      await this.rpc.confirmTransaction(sig, 'finalized');
    } finally {
      this.refunding.delete(id);
    }
  }
  async refund(id: string) {
    if (this.get(id).escrow) return this.settleNight(id);
    const x = this.entry(id),
      q = x.q;
    if (q.status !== 'refund pending' || !q.payment || this.refunding.has(id)) return;
    // Total journal loss after the date also erased off-chain placement.
    // Preserve principal and require delivery review before a new payment.
    if (x.restored) throw Error('Restored past event needs delivery review');
    this.refunding.add(id);
    try {
      if (
        (await this.rpc.getGenesisHash()) !== this.genesis ||
        String(this.treasury.publicKey) !== q.treasury
      )
        throw Error('Wrong refund treasury');
      if (!x.refundBytes) {
        const { context, value: recent } = await this.rpc.getLatestBlockhashAndContext('finalized');
        x.refundSlot = context.slot;
        const tx = new Transaction({ feePayer: this.treasury.publicKey, ...recent }).add(
          SystemProgram.transfer({
            fromPubkey: this.treasury.publicKey,
            toPubkey: new PublicKey(q.sponsor),
            lamports: PRICE,
          }),
          memo('CRASHO refund ' + id),
        );
        tx.sign(this.treasury);
        x.refundBytes = tx.serialize().toString('base64');
        x.refundHeight = recent.lastValidBlockHeight;
        q.refund = bs58.encode(tx.signature!);
        this.save();
      }
      const status = (await this.rpc.getSignatureStatuses([q.refund!], { searchTransactionHistory: true }))
        .value[0];
      if (status?.confirmationStatus === 'finalized') {
        if (status.err) {
          delete x.refundBytes;
          delete q.refund;
        } else q.status = 'refunded';
        this.save();
        return;
      }
      if (status) return; // A confirmed transfer is still awaiting finality.
      if ((await this.rpc.getBlockHeight('finalized')) > x.refundHeight!) {
        const landed = await this.rpc.getTransaction(q.refund!, { commitment: 'finalized' });
        if (landed?.meta && !landed.meta.err) {
          q.status = 'refunded';
          this.save();
          return;
        }
        if (
          !landed?.meta &&
          !(await absentThrough(this.rpc, this.treasury.publicKey, q.refund!, x.refundSlot ?? q.slot!))
        )
          throw Error('Unresolved refund history');
        delete x.refundBytes;
        delete q.refund;
        this.save();
        return;
      }
      await this.rpc.sendRawTransaction(Buffer.from(x.refundBytes, 'base64'));
    } finally {
      this.refunding.delete(id);
    }
  }
}
