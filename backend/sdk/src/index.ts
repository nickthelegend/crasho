/**
 * CRASHO SDK: everything a client (the Three.js game, a bot, a test) needs to play a match on MagicBlock.
 *
 *   const c = await CrashoClient.connect({ baseUrl, erUrl, wallet })   // erUrl: the rollup (devnet TEE needs a token)
 *   const s = await c.createSession(owner, sponsor)                    // one wallet signature, then gasless moves
 *   c.watch(room, (state) => render(state))                            // live room + 8 avatars from the rollup
 *   c.step(room, seat, x, z, high, s)                                  // fire-and-forget movement
 *   await c.grab(room, seat, slot, s)                                  // confirmed actions
 */
import * as anchor from '@coral-xyz/anchor';
import { BN, Program } from '@coral-xyz/anchor';
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  SYSVAR_INSTRUCTIONS_PUBKEY,
} from '@solana/web3.js';
import { Buffer } from 'buffer';
import idl from './idl/crasho.json' with { type: 'json' };
import { CATALOG } from './catalog.ts';

export { CATALOG };
export const PROGRAM_ID = new PublicKey(idl.address);
export const SESSION_PROGRAM = new PublicKey('KeyspM2ssCJbqUhQ4k7sveSiY4WjnYsrXkC8oDbwde5');
export const DELEGATION_PROGRAM = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
export const MAGIC_PROGRAM = new PublicKey('Magic11111111111111111111111111111111111111');
export const MAGIC_CONTEXT = new PublicKey('MagicContext1111111111111111111111111111111');
/** MagicBlock VRF queues: Solana (room seeds) and the rollup (reseeds at every Crash). */
export const VRF_QUEUE = new PublicKey('Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh');
export const ER_VRF_QUEUE = new PublicKey('5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc');
export const SOL_FEED = new PublicKey(CATALOG.coins[0].feed);
export const SEATS = 8;

/** Map constants, mirrored from programs/crasho/src/logic.rs (decimetres; +z is uphill toward the plaza). */
export const MAP = {
  plaza: [0, 900] as const,
  baseRadius: 80,
  bases: [[0, 640], [184, 716], [260, 900], [184, 1084], [0, 1160], [-184, 1084], [-260, 900], [-184, 716]] as const,
  slots: [[-120, 500], [0, 470], [120, 500], [-120, 380], [0, 350], [120, 380], [-120, 220], [120, 220], [-60, 120], [60, 120],
    [-120, -60], [120, -60], [0, -140], [-100, -340], [100, -340], [0, -800]] as const,
  slotTier: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4] as const,
  vaultSlot: 15,
  vaultPlate: [0, -680, 30] as const,
  highGround: [[-210, 430, 45], [210, 300, 45], [-210, 150, 45], [210, 0, 45], [0, 40, 35],
    [-200, -200, 50], [200, -250, 45], [-150, -500, 45], [150, -560, 50], [0, -420, 35]] as const,
  grabRadius: 45,
  tagRadius: 35,
  runSpeed: 80,
  bounds: { minX: -600, maxX: 600, minZ: -1000, maxZ: 1250 },
  crash: { first: 45, every: 60, warn: 5, rise: 4, hold: 4, floor: -1000 },
};

export const ROOM_STATUS = ['open', 'seeded', 'live', 'ended', 'settled'] as const;

const le64 = (n: number | bigint) => new BN(n.toString()).toArrayLike(Buffer, 'le', 8);
const pda = (...seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
export const P = {
  config: pda(Buffer.from('config')),
  keeper: pda(Buffer.from('keeper')),
  room: (id: number | bigint) => pda(Buffer.from('room'), le64(id)),
  avatar: (room: PublicKey, seat: number) => pda(Buffer.from('avatar'), room.toBuffer(), Buffer.from([seat])),
  avatars: (room: PublicKey) => Array.from({ length: SEATS }, (_, i) => P.avatar(room, i)),
  profile: (owner: PublicKey) => pda(Buffer.from('profile'), owner.toBuffer()),
  feeVault: (validator: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from('magic-fee-vault'), validator.toBuffer()], DELEGATION_PROGRAM)[0],
  sessionToken: (signer: PublicKey, owner: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from('session_token_v2'), PROGRAM_ID.toBuffer(), signer.toBuffer(), owner.toBuffer()], SESSION_PROGRAM)[0],
};

export type Session = { signer: Keypair; token: PublicKey; owner: PublicKey };
export type Wallet = { publicKey: PublicKey; signTransaction<T extends Transaction>(tx: T): Promise<T>; signAllTransactions<T extends Transaction>(txs: T[]): Promise<T[]> };
export const keypairWallet = (kp: Keypair): Wallet => ({
  publicKey: kp.publicKey,
  signTransaction: async (tx) => { tx.partialSign(kp); return tx; },
  signAllTransactions: async (txs) => { txs.forEach((t) => t.partialSign(kp)); return txs; },
});

/** MagicBlock's Private Ephemeral Rollup (TEE) wants an auth token (a signed challenge, valid 30 days) on every request. */
export async function rollupUrl(url: string, kp: Keypair): Promise<string> {
  if (!/tee\./.test(url) || /[?&]token=/.test(url)) return url;
  const { getAuthToken } = await import('@magicblock-labs/ephemeral-rollups-sdk');
  const nacl = (await import('tweetnacl')).default;
  const { token } = await getAuthToken(url, kp.publicKey, async (m: Uint8Array) => nacl.sign.detached(m, kp.secretKey));
  return `${url}${url.includes('?') ? '&' : '?'}token=${token}`;
}

export type Pad = { creature: number; placedAt: number; lev: number; levUntil: number; levEntry: bigint };
export type Base = {
  cash: bigint; earned: bigint; pads: Pad[]; lockUntil: number; lockReady: number; robbedBy: number; robbedAt: number;
  upgrades: number[]; yoinks: number; rugged: number; liquidated: number; swept: number;
};
export type RoomState = {
  key: PublicKey; id: bigint; status: (typeof ROOM_STATUS)[number]; mode: 'pvp' | 'bots'; humans: number;
  players: PublicKey[]; bots: number; started: number; endsAt: number; seed: Uint8Array; reseeds: number;
  bases: Base[]; street: { creature: number; listedAt: number }[]; nextListing: number; vaultOpenUntil: number;
  crashAt: number; crashTop: number; mega: boolean; crashes: number; rainUntil: number;
  sol: { price: bigint; ts: number }; sol1m: { price: bigint; ts: number }; sol5m: { price: bigint; ts: number };
  coinPrice: bigint[]; coinTs: number[]; coinRef: bigint[]; ticks: number; winner: number;
};
export type AvatarState = {
  key: PublicKey; room: PublicKey; seat: number; authority: PublicKey; bot: boolean; x: number; z: number; high: boolean;
  respawns: number; carry: number[]; carryFrom: number[]; carrying: number; yoinkSeat: number; yoinkPad: number; steps: number;
};

const num = (v: unknown) => (BN.isBN(v) ? Number((v as BN).toString()) : Number(v));
const big = (v: unknown) => BigInt((v as BN).toString());

// The old zero-copy layout has exactly eight pads per base. Parse it
// with its actual array width: padding the buffer would shift later seats,
// listings, prices and the bell. Never invent an unlocked floor.
let previousRooms: anchor.BorshAccountsCoder | undefined;
function roomCoder(program: Program, bytes: number) {
  if (bytes !== 4256) return program.coder.accounts;
  if (!previousRooms) {
    const schema = structuredClone(program.idl);
    const base = schema.types?.find((t) => t.name === 'base')?.type;
    if (base?.kind !== 'struct') throw new Error('Unknown base layout');
    const pads = base.fields?.find((f) => typeof f === 'object' && 'name' in f && f.name === 'pads');
    if (!pads || typeof pads !== 'object' || !('name' in pads) || typeof pads.type !== 'object' || !('array' in pads.type))
      throw new Error('Unknown pad layout');
    pads.type.array[1] = 8;
    previousRooms = new anchor.BorshAccountsCoder(schema);
    if (previousRooms.size('room') !== bytes) throw new Error('Unknown previous room size');
  }
  return previousRooms;
}

export function decodeRoom(program: Program, key: PublicKey, data: Buffer): RoomState {
  const r = roomCoder(program, data.length).decode('room', data);
  const pair = (p: { price: BN; ts: BN }) => ({ price: big(p.price), ts: num(p.ts) });
  return {
    key, id: big(r.id), status: ROOM_STATUS[r.status], mode: r.mode === 1 ? 'bots' : 'pvp', humans: r.humans,
    players: r.players, bots: r.bots, started: num(r.started), endsAt: num(r.endsAt), seed: Uint8Array.from(r.seed),
    reseeds: r.reseeds,
    bases: r.bases.map((b: any) => ({
      cash: big(b.cash), earned: big(b.earned),
      pads: b.pads.map((p: any) => ({ creature: p.creature, placedAt: num(p.placedAt), lev: p.lev, levUntil: num(p.levUntil), levEntry: big(p.levEntry) })),
      lockUntil: num(b.lockUntil), lockReady: num(b.lockReady), robbedBy: b.robbedBy, robbedAt: num(b.robbedAt),
      upgrades: b.upgrades, yoinks: b.yoinks, rugged: b.rugged, liquidated: b.liquidated, swept: b.swept,
    })),
    street: r.street.map((l: any) => ({ creature: l.creature, listedAt: num(l.listedAt) })),
    nextListing: num(r.nextListing), vaultOpenUntil: num(r.vaultOpenUntil), crashAt: num(r.crashAt), crashTop: r.crashTop,
    mega: r.mega !== 0, crashes: r.crashes, rainUntil: num(r.rainUntil),
    sol: pair(r.sol), sol1m: pair(r.sol1M), sol5m: pair(r.sol5M),
    coinPrice: r.coinPrice.map(big), coinTs: r.coinTs.map(num), coinRef: r.coinRef.map(big), ticks: r.ticks, winner: r.winner,
  };
}

// Pre-stride devnet avatars end at bump (115 bytes). The only addition was
// a trailing i32, private to the program and unused by AvatarState. Allow
// these accounts in both subscriptions and reads during a rolling upgrade.
function avatarBytes(data: Buffer): Buffer {
  return data.length === 115 ? Buffer.concat([data, Buffer.alloc(4)]) : data;
}

export function decodeAvatar(program: Program, key: PublicKey, data: Buffer): AvatarState {
  const a = program.coder.accounts.decode('avatar', avatarBytes(data));
  return {
    key, room: a.room, seat: a.seat, authority: a.authority, bot: a.bot, x: a.x, z: a.z, high: a.high, respawns: a.respawns,
    carry: a.carry, carryFrom: a.carryFrom, carrying: a.carrying, yoinkSeat: a.yoinkSeat, yoinkPad: a.yoinkPad, steps: a.steps,
  };
}

/** Pure helpers mirroring the program's rules, so clients predict what the chain will accept. */
export const rules = {
  creature: (id: number) => CATALOG.creatures[id - 1],
  sellValue: (id: number) => (id ? CATALOG.creatures[id - 1].rate * 40 : 0),
  within: (a: readonly [number, number], b: readonly [number, number], r: number) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 <= r * r,
  atBase: (p: readonly [number, number], seat: number) => rules.within(p, MAP.bases[seat], MAP.baseRadius),
  onHighGround: (p: readonly [number, number]) => MAP.highGround.some(([x, z, r]) => rules.within(p, [x, z], r)),
  carryCap: (lvl: number) => 1 + Math.min(lvl, 2),
  /** Homes have up to 3 floors of 4 spots; upgrade kind 2 builds the next floor. */
  padsPerFloor: 4,
  maxFloors: 3,
  padCap: (floorsLvl: number) => 4 * (1 + Math.min(floorsLvl, 2)),
  floorOf: (pad: number) => Math.floor(pad / 4),
  /** Yoink hold in ms: 1.5 s on the ground floor, +0.75 s per floor up. */
  yoinkHoldMs: (pad: number) => 1500 + 750 * Math.floor(pad / 4),
  /** Upgrade kinds: 0 speed, 1 carry, 2 next floor, 3 Diamond Lock time. */
  upgradeMax: [5, 2, 2, 4] as const,
  upgradeCost: (kind: number, level: number) => { let c = [200, 1500, 800, 400][kind]; for (let i = 0; i < level; i++) c = Math.floor((c * 16) / 10); return c; },
  maxStep: (dtMs: number, speedLvl: number, loot: boolean) => {
    const dt = Math.min(Math.max(dtMs, 100), 2000);
    let speed = Math.floor((MAP.runSpeed * (100 + 12 * speedLvl)) / 100);
    if (loot) speed = Math.floor((speed * 75) / 100);
    return Math.floor((speed * dt) / 1000) + 25;
  },
  /**
   * Mirror of the program's running credit: refills at run speed, banks at most 1.5 s of running (+25 dm), each step
   * spends its length. Returns the credit left after stepping `len` dm `dtMs` after the last step, or null if refused.
   */
  spendStride: (credit: number, len: number, dtMs: number, speedLvl: number, loot: boolean) => {
    let speed = Math.floor((MAP.runSpeed * (100 + 12 * speedLvl)) / 100);
    if (loot) speed = Math.floor((speed * 75) / 100);
    const cap = Math.floor((speed * 1500) / 1000) + 25;
    const available = Math.min(Math.max(credit, 0) + Math.floor((speed * Math.min(Math.max(dtMs, 0), 10_000)) / 1000), cap);
    return len > available ? null : available - len;
  },
  /** Wave front at `now` for a Crash whose siren started at `crashAt` (null when no water is on the street). */
  waveFront: (crashAt: number, crashTop: number, now: number) => {
    const t = now - crashAt - MAP.crash.warn;
    if (!crashTop || t < 0 || t > MAP.crash.rise + MAP.crash.hold) return null;
    return MAP.crash.floor + Math.floor(((crashTop - MAP.crash.floor) * Math.min(t, MAP.crash.rise)) / MAP.crash.rise);
  },
  netWorth: (b: Base) => b.cash + b.pads.reduce((s, p) => s + BigInt(rules.sellValue(p.creature)), 0n),
};

export type ClientOpts = { baseUrl: string; erUrl: string; wallet: Keypair; commitment?: anchor.web3.Commitment };

export class CrashoClient {
  readonly base: Connection;
  readonly er: Connection;
  readonly program: Program;
  readonly erProgram: Program;
  private blockhash: { hash: string; at: number } | null = null;

  private constructor(base: Connection, er: Connection, readonly wallet: Keypair) {
    this.base = base;
    this.er = er;
    const w = keypairWallet(wallet) as unknown as anchor.Wallet;
    this.program = new Program(idl as anchor.Idl, new anchor.AnchorProvider(base, w, { commitment: 'confirmed' }));
    this.erProgram = new Program(idl as anchor.Idl, new anchor.AnchorProvider(er, w, { commitment: 'confirmed' }));
  }

  static async connect(o: ClientOpts) {
    const base = new Connection(o.baseUrl, o.commitment ?? 'confirmed');
    const er = new Connection(await rollupUrl(o.erUrl, o.wallet), { commitment: 'confirmed', wsEndpoint: undefined });
    return new CrashoClient(base, er, o.wallet);
  }

  // ------------------------------------------------------------ reads

  async config() {
    return (this.program.account as any).config.fetch(P.config);
  }

  async room(key: PublicKey, on: 'er' | 'base' = 'er'): Promise<RoomState | null> {
    const info = await (on === 'er' ? this.er : this.base).getAccountInfo(key, 'confirmed');
    return info ? decodeRoom(this.program, key, info.data) : null;
  }

  async avatars(room: PublicKey, on: 'er' | 'base' = 'er'): Promise<AvatarState[]> {
    const keys = P.avatars(room);
    const infos = await (on === 'er' ? this.er : this.base).getMultipleAccountsInfo(keys, 'confirmed');
    return infos.map((info, i) => {
      if (!info) throw new Error(`avatar ${i} of room ${room.toBase58()} not found`);
      return decodeAvatar(this.program, keys[i], info.data);
    });
  }

  async avatar(room: PublicKey, seat: number, on: 'er' | 'base' = 'er'): Promise<AvatarState> {
    const key = P.avatar(room, seat);
    const info = await (on === 'er' ? this.er : this.base).getAccountInfo(key, 'confirmed');
    if (!info) throw new Error(`avatar ${seat} of room ${room.toBase58()} not found`);
    return decodeAvatar(this.program, key, info.data);
  }

  async profile(owner: PublicKey) {
    return (this.program.account as any).profile.fetchNullable(P.profile(owner));
  }

  /**
   * Live state from the rollup: the room and its 8 avatars (account subscriptions, ~50 ms blocks), plus program events
   * (YOU GOT RUGGED!, Crash sirens, liquidations...). Returns an unsubscribe function.
   */
  watch(room: PublicKey, onState: (s: { room?: RoomState; avatar?: AvatarState }) => void, onEvent?: (name: string, data: any) => void) {
    const subs: number[] = [];
    subs.push(this.er.onAccountChange(room, (info) => onState({ room: decodeRoom(this.program, room, info.data) }), { commitment: 'processed' }));
    for (const key of P.avatars(room)) {
      subs.push(this.er.onAccountChange(key, (info) => onState({ avatar: decodeAvatar(this.program, key, info.data) }), { commitment: 'processed' }));
    }
    let logSub: number | null = null;
    if (onEvent) {
      const parser = new anchor.EventParser(PROGRAM_ID, this.program.coder);
      const roomStr = room.toBase58();
      logSub = this.er.onLogs(PROGRAM_ID, (l) => {
        if (l.err) return; // a refused transaction's events never happened
        for (const ev of parser.parseLogs(l.logs)) {
          if (ev.data?.room?.toBase58?.() === roomStr) onEvent(ev.name, ev.data);
        }
      }, 'processed');
    }
    return async () => {
      await Promise.all(subs.map((s) => this.er.removeAccountChangeListener(s)));
      if (logSub !== null) await this.er.removeOnLogsListener(logSub);
    };
  }

  // ------------------------------------------------------------ sessions

  /**
   * MagicBlock session key: `owner` signs once, then a fresh in-memory key acts for them in CRASHO for `secs`.
   * `payer` pays the token's rent (the matchmaker sponsors it in the app).
   */
  async createSession(owner: Keypair, payer: Keypair = owner, secs = 3600): Promise<Session> {
    const signer = Keypair.generate();
    const token = P.sessionToken(signer.publicKey, owner.publicKey);
    const tx = new Transaction().add(createSessionIx(token, signer.publicKey, payer.publicKey, owner.publicKey, secs));
    await this.sendBase(tx, [payer, signer, owner]);
    return { signer, token, owner: owner.publicKey };
  }

  /**
   * Browser flow: the game server pays the session token's rent (POST {server}/session), the player's wallet signs once.
   * `signOwner` is the wallet adapter's signTransaction. Returns the session; then connect a CrashoClient as
   * `session.signer` to play gasless on the rollup.
   */
  static async sponsoredSession(server: string, baseUrl: string, owner: PublicKey, signOwner: (tx: Transaction) => Promise<Transaction>, secs = 3600): Promise<Session> {
    const signer = Keypair.generate();
    const r = await fetch(`${server.replace(/\/$/, '')}/session`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ owner: owner.toBase58(), signer: signer.publicKey.toBase58(), secs }),
    });
    const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
    if (!r.ok) throw new Error(`session sponsor refused: ${j.error ?? r.status}`);
    const tx = Transaction.from(Buffer.from(j.tx, 'base64'));
    tx.partialSign(signer);
    const signed = await signOwner(tx);
    const base = new Connection(baseUrl, 'confirmed');
    const sig = await base.sendRawTransaction(signed.serialize());
    await confirm(base, sig, 60_000);
    return { signer, token: P.sessionToken(signer.publicKey, owner), owner };
  }

  // ------------------------------------------------------------ actions (rollup)

  private act(name: string, room: PublicKey, seat: number, args: unknown[], s?: Session, extra: Record<string, PublicKey> = {}) {
    const signer = s?.signer.publicKey ?? this.wallet.publicKey;
    return (this.erProgram.methods as any)[name](...args).accountsPartial({
      signer,
      config: P.config,
      room,
      avatar: P.avatar(room, seat),
      sessionToken: s?.token ?? null,
      ...extra,
    });
  }

  /** Movement: fire-and-forget at ~10 Hz (the chain refuses anything faster than you can run). */
  async step(room: PublicKey, seat: number, x: number, z: number, high: boolean, s?: Session) {
    const ix: TransactionInstruction = await this.act('step', room, seat, [Math.round(x), Math.round(z), high], s).instruction();
    return this.sendEr(new Transaction().add(ix), s ? [s.signer] : [this.wallet], { confirm: false });
  }

  grab(room: PublicKey, seat: number, slot: number, s?: Session) { return this.run(this.act('grab', room, seat, [slot], s), s); }
  /** Place what you carry on `spot` (0-3 ground floor, 4-7 floor 2, 8-11 top floor), or the first free spot (255). */
  place(room: PublicKey, seat: number, s?: Session, spot = 255) { return this.run(this.act('place', room, seat, [spot], s), s); }
  yoinkStart(room: PublicKey, seat: number, victim: number, pad: number, s?: Session) { return this.run(this.act('yoinkStart', room, seat, [victim, pad], s), s); }
  yoinkFinish(room: PublicKey, seat: number, s?: Session) { return this.run(this.act('yoinkFinish', room, seat, [], s), s); }
  lock(room: PublicKey, seat: number, s?: Session) { return this.run(this.act('lock', room, seat, [], s), s); }
  sell(room: PublicKey, seat: number, pad: number, s?: Session) { return this.run(this.act('sell', room, seat, [pad], s), s); }
  upgrade(room: PublicKey, seat: number, kind: number, s?: Session) { return this.run(this.act('upgrade', room, seat, [kind], s), s); }

  tag(room: PublicKey, seat: number, thief: number, s?: Session) {
    const signer = s?.signer.publicKey ?? this.wallet.publicKey;
    const b = (this.erProgram.methods as any).tag(thief).accountsPartial({
      signer, room, avatar: P.avatar(room, seat), thief: P.avatar(room, thief), sessionToken: s?.token ?? null,
    });
    return this.run(b, s);
  }

  sendIt(room: PublicKey, seat: number, pad: number, lev: 2 | 5 | 10, creature: number, s?: Session) {
    const signer = s?.signer.publicKey ?? this.wallet.publicKey;
    const feed = new PublicKey(CATALOG.coins[rules.creature(creature).coin].feed);
    const b = (this.erProgram.methods as any).sendIt(pad, lev).accountsPartial({
      signer, room, avatar: P.avatar(room, seat), feed, sessionToken: s?.token ?? null,
    });
    return this.run(b, s);
  }

  /** Anyone: liquidates a sent brainrot whose real coin fell past its line. */
  liquidate(room: PublicKey, seat: number, pad: number, creature: number) {
    const feed = new PublicKey(CATALOG.coins[rules.creature(creature).coin].feed);
    return this.run((this.erProgram.methods as any).liquidate(seat, pad).accountsPartial({ room, feed }));
  }

  /** Anyone: copies live oracle prices for `coins` into the room (mood). */
  refreshPrices(room: PublicKey, coins: number[]) {
    const feeds = coins.map((c) => ({ pubkey: new PublicKey(CATALOG.coins[c].feed), isSigner: false, isWritable: false }));
    return this.run((this.erProgram.methods as any).refreshPrices().accountsPartial({ room }).remainingAccounts(feeds));
  }

  private async run(builder: any, s?: Session) {
    const ix: TransactionInstruction = await builder.instruction();
    return this.sendEr(new Transaction().add(ix), s ? [s.signer] : [this.wallet]);
  }

  // ------------------------------------------------------------ sending

  private async erBlockhash() {
    if (!this.blockhash || Date.now() - this.blockhash.at > 2_000) {
      this.blockhash = { hash: (await this.er.getLatestBlockhash('confirmed')).blockhash, at: Date.now() };
    }
    return this.blockhash.hash;
  }

  /**
   * Sends on the rollup (gasless: the first signer pays nothing on MagicBlock) and, unless `confirm` is false, polls
   * for the result (the rollup's websocket confirmations are unreliable). Throws with the program logs on failure.
   */
  async sendEr(tx: Transaction, signers: Keypair[], o: { confirm?: boolean } = {}): Promise<string> {
    tx.feePayer = signers[0].publicKey;
    tx.recentBlockhash = await this.erBlockhash();
    tx.sign(...signers);
    let sig: string;
    try {
      sig = await this.er.sendRawTransaction(tx.serialize(), { skipPreflight: o.confirm === false });
    } catch (e) {
      const x = e as { logs?: string[] };
      throw new Error(`rollup rejected the transaction: ${(e as Error).message}\n${(x.logs ?? []).join('\n')}`);
    }
    if (o.confirm === false) return sig;
    await confirm(this.er, sig);
    return sig;
  }

  async sendBase(tx: Transaction, signers: Keypair[]): Promise<string> {
    tx.feePayer = signers[0].publicKey;
    tx.recentBlockhash = (await this.base.getLatestBlockhash('confirmed')).blockhash;
    tx.sign(...signers);
    const sig = await this.base.sendRawTransaction(tx.serialize()).catch((e: any) => {
      throw new Error(`Solana rejected the transaction: ${e.message}\n${(e.logs ?? []).join('\n')}`);
    });
    await confirm(this.base, sig, 60_000);
    return sig;
  }
}

/** Polls a signature until confirmed; throws with its logs if it failed. */
export async function confirm(conn: Connection, sig: string, timeoutMs = 30_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const [st] = (await conn.getSignatureStatuses([sig])).value;
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) {
      if (st.err) {
        const landed = await conn.getTransaction(sig, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 }).catch(() => null);
        throw new Error(`transaction ${sig} failed ${JSON.stringify(st.err)}\n${(landed?.meta?.logMessages ?? []).join('\n')}`);
      }
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`transaction ${sig} not confirmed after ${timeoutMs} ms`);
}

/** gpl_session create_session_v2 (top_up None, valid_until Some, lamports None). */
export function createSessionIx(token: PublicKey, signer: PublicKey, payer: PublicKey, owner: PublicKey, secs: number) {
  // sha256("global:create_session_v2")[..8], precomputed so the SDK runs in the browser too
  const disc = Buffer.from([223, 233, 108, 7, 65, 194, 235, 38]);
  const validUntil = Buffer.alloc(8);
  validUntil.writeBigInt64LE(BigInt(Math.floor(Date.now() / 1000) + secs));
  return new TransactionInstruction({
    programId: SESSION_PROGRAM,
    keys: [
      { pubkey: token, isSigner: false, isWritable: true },
      { pubkey: signer, isSigner: true, isWritable: true },
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
      { pubkey: PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([disc, Buffer.from([0]), Buffer.from([1]), validUntil, Buffer.from([0])]),
  });
}

export { SYSVAR_INSTRUCTIONS_PUBKEY };
