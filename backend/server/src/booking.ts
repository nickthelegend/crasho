import { randomBytes, createHash } from 'node:crypto';
import { Connection, Keypair, PublicKey, Transaction, SystemProgram, Message } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { Journal } from './trust.ts';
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
};
type Private = {
  q: Booking;
  opens: string[];
  registrations: Record<string, string>;
  refundBytes?: string;
  refundHeight?: number;
};
const second = () => Math.floor(Date.now() / 1000);
export function payment(q: Booking) {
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
export class Bookings {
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
      this.all().filter((q) => q.payment && q.status !== 'delivered' && q.status !== 'refunded').length *
      (PRICE + 5000)
    );
  }
  async issue(sponsor: string, banner: number, start: number) {
    // Solana block time can trail the server wall clock. Express both payment bounds in chain seconds.
    const at = await this.rpc.getBlockTime(await this.rpc.getSlot('confirmed'));
    if (!at || Math.abs(second() - at) > 45) throw Error('Cannot establish payment window');
    return this.quote(sponsor, banner, start, at);
  }
  quote(sponsor: string, banner: number, start: number, now = second()) {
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
    for (const [id, { q }] of Object.entries(this.data))
      if (q.status === 'quoted' && q.expires < now - 86400) delete this.data[id];
    if (this.all().filter((q) => q.status === 'quoted').length >= 2048) throw Error('Booking queue full');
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
    this.data[id] = { q, opens: [], registrations: {} };
    this.save();
    return q;
  }
  async verify(id: string, sig: string) {
    const q = this.get(id);
    if (typeof sig !== 'string' || bs58.decode(sig).length !== 64 || q.payment)
      throw Error('Invalid or reused payment');
    if ((await this.rpc.getGenesisHash()) !== this.genesis) throw Error('Wrong booking cluster');
    const tx = await this.rpc.getTransaction(sig, { commitment: 'finalized' });
    if (!tx) throw Error('Awaiting finalization');
    validatePayment(q, sig, tx);
    if (q.payment || this.all().some((x) => x.payment === sig)) throw Error('Payment already used');
    q.payment = sig;
    q.slot = tx.slot;
    q.status = second() >= q.start ? 'refund pending' : 'paid';
    this.save();
    return q;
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
    if (
      this.all().some(
        (q) => q.id !== id && q.status === 'paid' && this.entry(q.id).registrations[owner] === signer,
      )
    )
      throw Error('Session already registered for another night');
    if (
      x.q.status !== 'paid' ||
      now >= x.q.start ||
      (!x.registrations[owner] && Object.keys(x.registrations).length >= 8)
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
    q.roster = owners;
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
  cancel(id: string) {
    const q = this.get(id);
    if (q.status === 'scheduled' || q.status === 'bound') {
      q.status = 'refund pending';
      this.save();
    }
  }
  finish(
    id: string,
    room: number,
    settlement: string,
    awards: { owner: string; seat: number; attended?: boolean }[],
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
    q.status = 'delivered';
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
    return {
      ...q,
      label: 'Devnet test · no monetary value',
      sponsoredBy: 'Sponsored by ' + q.sponsor.slice(0, 6) + '…' + q.sponsor.slice(-4),
      bots: 8 - (q.roster.length || Object.keys(x.registrations).length),
      registered: Object.keys(x.registrations).length,
      kpis: {
        inviteOpens: x.opens.length,
        joins: q.roster.length,
        qualified: q.qualified?.length ?? 0,
        returns: q.qualified?.filter((o) => previous.has(o)).length ?? 0,
      },
    };
  }
  async refund(id: string) {
    const x = this.entry(id),
      q = x.q;
    if (q.status !== 'refund pending' || !q.payment || this.refunding.has(id)) return;
    this.refunding.add(id);
    try {
      if (
        (await this.rpc.getGenesisHash()) !== this.genesis ||
        String(this.treasury.publicKey) !== q.treasury
      )
        throw Error('Wrong refund treasury');
      if (!x.refundBytes) {
        const recent = await this.rpc.getLatestBlockhash('finalized');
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
      if (!status && (await this.rpc.getBlockHeight('finalized')) > x.refundHeight!)
        throw Error('Refund expired without confirmation, reconcile signature before retry');
      await this.rpc.sendRawTransaction(Buffer.from(x.refundBytes, 'base64'));
    } finally {
      this.refunding.delete(id);
    }
  }
}
