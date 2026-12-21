/**
 * CRASHO SDK: everything a client (the Three.js game, a bot, a test) needs to play a match on MagicBlock.
 *
 *   const c = await CrashoClient.connect({ baseUrl, erUrl, wallet })   // erUrl: the rollup (devnet TEE needs a token)
 *   const s = await c.createSession(owner, sponsor)                    // one wallet signature, then gasless moves
 *   c.watch(room, room.homes, (state) => render(state))                // live room, avatars and Homes from the rollup
 *   const me = { room, seat, home: room.homes[seat], session: s }
 *   c.step(me, x, z, level)                                            // fire-and-forget movement
 *   await c.grab(me, slot)                                             // confirmed actions
 */
import * as anchor from '@coral-xyz/anchor';
import { BN, Program } from '@coral-xyz/anchor';
import bs58 from 'bs58';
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

import { validateEnrollment } from './enrollment.ts';
export { CATALOG, validateEnrollment };

export const ROUTER = 'https://devnet-router.magicblock.app';
export async function publicRouter() {
  const { ConnectionMagicRouter } = await import('@magicblock-labs/ephemeral-rollups-sdk');
  return new ConnectionMagicRouter(ROUTER, { commitment: 'confirmed', fetch: timedFetch, disableRetryOnRateLimit: true });
}
export const CORE = new PublicKey('CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d');
export const PROGRAM_ID = new PublicKey(idl.address);
export const SESSION_PROGRAM = new PublicKey('KeyspM2ssCJbqUhQ4k7sveSiY4WjnYsrXkC8oDbwde5');
export const DELEGATION_PROGRAM = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
export const MAGIC_PROGRAM = new PublicKey('Magic11111111111111111111111111111111111111');
export const MAGIC_CONTEXT = new PublicKey('MagicContext1111111111111111111111111111111');
/** MagicBlock VRF queues: Solana (room seeds) and the rollup (reseeds at every Crash). */
export const VRF_QUEUE = new PublicKey('Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh');
export const ER_VRF_QUEUE = new PublicKey('5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc');
export const SEATS = 8;

export const PERMISSION_PROGRAM = new PublicKey('ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1');
export const FEEDS = CATALOG.coins.map((c) => new PublicKey(c.feed));

/** GD §2 Degen Street in chain decimetres: d metres from the plaza mouth (z 540) to the end wall (z -2100). */
const dToZ = (dDm: number) => 540 - dDm;
const mToDm = (mDm: number) => Math.trunc((mDm * 1540) / 2640);
const DISC_X = 70;
const ROW_D = [12, 140, 220, 300, 380, 468];
const RED_ROW_D = [12, 140, 220, 340, 468];
const BLOCK_START = [0, 24, 48, 72, 92, 94];
const REFUGE_D = [10, 26, 42, 70, 86, 102, 130, 146, 162, 190, 206, 222, 252];

/** Map constants, mirrored from programs/crasho/src/logic.rs (decimetres; +z is uphill toward the plaza). */
export const MAP = {
  plaza: [0, 900] as const,
  pawnShop: [0, 900] as const,
  shopRadius: 40,
  baseRadius: 80,
  bases: [[0, 640], [184, 716], [260, 900], [184, 1084], [0, 1160], [-184, 1084], [-260, 900], [-184, 716]] as const,
  streetTop: 540,
  streetHalfWidth: 220,
  streetEnd: dToZ(2640),
  blockStart: BLOCK_START,
  blockLength: 60,
  bandLength: 48,
  refugeD: REFUGE_D,
  /** 40 listings a minute on 94 sockets; slot 40 is the hidden Insider. */
  streetSlots: 40,
  insiderSlot: 40,
  sockets: 94,
  vaultBlock: 4,
  vaultPlate: [0, dToZ(2340), 16] as const,
  vaultPlateIn: [0, dToZ(2460), 16] as const,
  vaultWallZ: dToZ(2400),
  /** The Tolyscar: falls from the sky once a match. Any runner can carry it and any rival can steal it. */
  award: 64,
  refugeX: [70, 140] as const,
  refugeHalf: 30,
  refugeZ: REFUGE_D.map((d) => dToZ(d * 10)),
  grabRadius: mToDm(18) + 1,
  tagRadius: mToDm(35) + 1,
  rainRadius: mToDm(14) + 1,
  insiderReveal: 60,
  runSpeed: 80,
  levelCandle: 4,
  bounds: { minX: -600, maxX: 600, minZ: dToZ(2640), maxZ: 1250 },
  crash: { first: 45, every: 48, warn: 5, tailMs: 2500, streetMm: 264_000 },
  dToZ,
  mToDm,
};

/** The bear wave's three speeds (a Room's `crashKind`, a CrashSiren's `kind`). */
export const WAVE = { slow: 0, medium: 1, fast: 2, names: ['Slow', 'Medium', 'Fast'] as const } as const;

export const ROOM_STATUS = ['open', 'seeded', 'live', 'ended', 'settled'] as const;

const le64 = (n: number | bigint) => new BN(n.toString()).toArrayLike(Buffer, 'le', 8);
const pda = (...seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
export const P = {
  programData: PublicKey.findProgramAddressSync([PROGRAM_ID.toBuffer()],new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111'))[0],
  council:pda(Buffer.from('council')),
  release:(digest:Uint8Array)=>pda(Buffer.from('release'),digest),
  pool: pda(Buffer.from('pool')),
  pending: pda(Buffer.from('pending')),
  policy: pda(Buffer.from('policy')),
  awards: (room: PublicKey) => pda(Buffer.from('awards'),room.toBuffer()),
  total: (owner: PublicKey,n: number) => pda(Buffer.from('total'),owner.toBuffer(),le64(n)),
  config: pda(Buffer.from('config')),
  collection: pda(Buffer.from('collection')),
  vault: (owner: PublicKey) => pda(Buffer.from('owned-vault'), owner.toBuffer()),
  keeper: pda(Buffer.from('keeper')),
  market: pda(Buffer.from('market')),
  week: (n: number | bigint) => pda(Buffer.from('week'), le64(n)),
  room: (id: number | bigint) => pda(Buffer.from('room'), le64(id)),
  actions:(room:PublicKey)=>pda(Buffer.from('actions'),room.toBuffer()),
  secret: (room: PublicKey) => pda(Buffer.from('secret'), room.toBuffer()),
  avatar: (room: PublicKey, seat: number) => pda(Buffer.from('avatar'), room.toBuffer(), Buffer.from([seat])),
  avatars: (room: PublicKey) => Array.from({ length: SEATS }, (_, i) => P.avatar(room, i)),
  owned: (owner: PublicKey, seq: number) => {
    const counter = Buffer.alloc(4);
    counter.writeUInt32LE(seq);
    return pda(Buffer.from('owned-v1'), owner.toBuffer(), counter);
  },
  home: (owner: PublicKey) => pda(Buffer.from('home2'), owner.toBuffer()),
  botHome: (room: PublicKey, seat: number) => pda(Buffer.from('bothome2'), room.toBuffer(), Buffer.from([seat])),
  profile: (owner: PublicKey) => pda(Buffer.from('profile'), owner.toBuffer()),
  /** MagicBlock access-control permission PDA of a private account. */
  permission: (account: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from('permission:'), account.toBuffer()], PERMISSION_PROGRAM)[0],
  feeVault: (validator: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from('magic-fee-vault'), validator.toBuffer()], DELEGATION_PROGRAM)[0],
  sessionToken: (signer: PublicKey, owner: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from('session_token_v2'), PROGRAM_ID.toBuffer(), signer.toBuffer(), owner.toBuffer()], SESSION_PROGRAM)[0],
};

/** The season week of a unix time (weeks start Monday 00:00 UTC), as the program computes it. */
export const weekOf = (ts: number) => Math.floor((ts - 4 * 86400) / 604800);

/** Domain separated: never sign server-supplied bytes or an arbitrary transaction. */
export function queueMessage(owner: PublicKey, signer: PublicKey, mode: 'bots' | 'pvp', nonce: string) {
  if (!/^[0-9a-f]{64}$/.test(nonce)) throw Error('Invalid matchmaking challenge.');
  return Buffer.from(['CRASHO queue v1', PROGRAM_ID, owner, signer, mode, nonce].join('\n'));
}

export type Session = { signer: Keypair; token: PublicKey; owner: PublicKey };
/** Who acts: a seat in a room, that seat's Home (room.homes[seat]) and, for a human, their session key. */
export type Seat = { room: PublicKey; seat: number; home: PublicKey; session?: Session };
const randomSeed = () => {
  const b = new Uint8Array(32);
  globalThis.crypto.getRandomValues(b);
  return b;
};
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

/** Anchor-decoded account -> plain JS: integers become numbers (every game value fits in 2^53), keys stay PublicKeys. */
function plain(v: any): any {
  if (BN.isBN(v)) return Number(v.toString());
  if (v instanceof PublicKey || v instanceof Uint8Array) return v;
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}

export type Pad = {
  placedAt: number; heldSince: number; levUntil: number; levEntry: number; creature: number; lev: number; lifted: number;
  claim: number; owned: number; insuredUntil: number;
};
export type HomeState = {
  key: PublicKey; owner: PublicKey; inRoom: PublicKey; cash: number; pile: number; earned: number; seasonPoints: number;
  claimSeq?: number; botDay?: number; botCount?: number;
  collectRem: number; discoveredBits?: string; discovered: number; lockUntil: number; lockReady: number; robbedAt: number; lastSettled: number;
  airdropNext: number; sendReady: number; pads: Pad[]; timesYoinked: number[]; shieldMs: number; activeS: number;
  cycle: number; airdrops: number; upgrades: number[]; bench: number[]; cold: number[]; robbedBy: number; seat: number;
  bot: number; vrfKind: number; swapTier: number; collectionDone: number;
};
export type Listing = { airdrop?: boolean; listedAt: number; creature: number; socket: number };
export type RoomState = {
  key: PublicKey; id: number; status: (typeof ROOM_STATUS)[number]; mode: 'pvp' | 'bots'; humans: number; bots: number;
  created: number; started: number; endsAt: number; nextListing: number; lastIncome: number; crashAt: number; crashEnd: number;
  rainStart: number; vaultOpenUntil: number; sol: { price: number; ts: number }; homes: PublicKey[]; score: number[];
  prod: number[]; coinWen: number[]; gateUntil: number[]; runaways: { start: number; x: number; z: number; id: number; creature: number; from: number }[];
  tieRanks?:number[]; badges?: number[]; victims?: number[];
  credits?: {source: number; points: number}[][];
  street: Listing[]; insider: Listing; insiderX: number; insiderZ: number; players: PublicKey[]; seed: number[];
  points: number[]; ticks: number; yoinks: number[]; rugged: number[]; liquidated: number[]; swept: number[];
  deliveries: number[]; reseeds: number; crashes: number; crashV: number; crashKind: number; vrfPending: number; reseedDue: number; crashMega: number;
  winner: number; vaultStocked: number; devHour: number; rainTaken: number[]; rainBits?: string[];
};
export type AvatarState = {
  key: PublicKey; room: PublicKey; seat: number; authority: PublicKey; bot: boolean; x: number; z: number; level: number;
  respawns: number; carry: number[]; carryFrom: number[]; carryPad: number[]; carryFlags: number[]; carrying: number;
  yoinkSeat: number; yoinkPad: number; crashState: number; steps: number;
  sweptSlot?: number; grabbedSlot?: number; tagSlots?: number[];
  losses?: { at: number; pending: number; tier: number; insured: boolean; revengeUsed: boolean }[];
};
export type WeekState = { key: PublicKey; n: number; coinWen: number[]; top: { owner: PublicKey; points: number }[]; rooms: number };

export function decodeRoom(program: Program, key: PublicKey, data: Buffer): RoomState {
  const raw = program.coder.accounts.decode('room', data);
  const r = plain(raw);
  // Listing._pad[0], independent of Anchor's handling of leading underscores.
  r.street.forEach((l: Listing, i: number) => { l.airdrop = data[8 + 1048 + 16*i + 10] === 1; });
  if(r.nonce & (1<<23))r.tieRanks=Array.from(r.seed).slice(0,8);
  r.victims = Array.from({length:8}, (_,i)=>data[8+856+24*i+23]);
  r.badges = Array.from({ length: 8 }, (_, i) => data[8 + 856 + 24*i + 22]);
  r.credits = Array.from({length: 8}, (_, seat) => Array.from({length: 5}, (_, j) => {
    const at = 8 + 1048 + (seat * 5 + j) * 16 + 11;
    return {source: data[at], points: data.readUInt32LE(at + 1)};
  }));
  r.rainBits = raw.rainTaken.map((n: BN) => n.toString());
  return { ...r, key, status: ROOM_STATUS[r.status], mode: r.mode === 1 ? 'bots' : 'pvp', crashV: r.crashV, sol: r.sol };
}
export function decodeHome(program: Program, key: PublicKey, data: Buffer): HomeState {
  const raw = program.coder.accounts.decode('home', data);
  // Pad._pad is a Home journal. Read the bytes directly so Anchor field
  // name conversion cannot discard a leading underscore.
  const journal = Buffer.from(Array.from({ length: 36 }, (_, k) => data[8 + 160 + Math.floor(k / 3) * 48 + 37 + k % 3]));
  return { ...plain(raw), claimSeq: journal.readUInt32LE(32), botDay: journal.readUIntLE(29, 3), botCount: journal[28], discoveredBits: raw.discovered.toString(), key };
}
export function decodeAvatar(program: Program, key: PublicKey, data: Buffer): AvatarState {
  return { ...plain(program.coder.accounts.decode('avatar', data)), key };
}
export function decodeWeek(program: Program, key: PublicKey, data: Buffer): WeekState {
  const w = plain(program.coder.accounts.decode('week', data));
  return { key, n: w.n, coinWen: w.coinWen, top: w.top.filter((e: any) => e.points > 0), rooms: w.rooms };
}

const OWNED_BIT = 0x80;
// logic::rate. Core v1 metadata keeps its original printed values.
const matchRoster = CATALOG.creatures.map((c, i) => ({
  ...c, rate: i === 14 ? 240 : i >= 37 ? 250 + 10 * (i - 37) : c.rate,
}));
/** Pure helpers mirroring the program's rules, so clients predict what the chain will accept. */
export const rules = {
  creature: (id: number) => matchRoster[id - 1],
  tier: (id: number) => CATALOG.creatures[id - 1].tier,
  rate: (id: number) => matchRoster[id - 1]?.rate ?? 0,
  sellValue: (id: number) => rules.rate(id) * 40,
  within: (a: readonly [number, number], b: readonly [number, number], r: number) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 <= r * r,
  atBase: (p: readonly [number, number], seat: number) => rules.within(p, MAP.bases[seat], MAP.baseRadius),
  atShop: (p: readonly [number, number]) => rules.within(p, MAP.pawnShop, MAP.shopRadius),
  onHighGround: (p: readonly [number, number]) => {
    const ax = Math.abs(p[0]);
    return ax >= MAP.refugeX[0] && ax <= MAP.refugeX[1] && MAP.refugeZ.some((z) => Math.abs(p[1] - z) <= MAP.refugeHalf);
  },
  /** A point on refuge deck `i` (side -1 west, +1 east): a green candle to climb. */
  refugePoint: (i: number, side: -1 | 1): [number, number] => [side * Math.trunc((MAP.refugeX[0] + MAP.refugeX[1]) / 2), MAP.refugeZ[i % 13]],
  /** Street position of socket `s` (listings carry their socket). */
  socketPos: (s: number): [number, number] => {
    const b = BLOCK_START.findIndex((_, i) => i < 5 && s < BLOCK_START[i + 1]);
    const i = s - BLOCK_START[b];
    const side = i % 2 === 0 ? -1 : 1;
    if (b === 4) return [side * DISC_X, dToZ(2580)];
    const outer = Math.trunc(i / 2) % 2;
    const rows = b === 3 ? RED_ROW_D : ROW_D;
    return [side * (DISC_X + 130 * outer), dToZ(10 * MAP.blockLength * b + rows[Math.trunc(i / 4)])];
  },
  carryCap: (lvl: number) => 1 + Math.min(lvl, 2),
  padsPerFloor: 4,
  maxPads: 12,
  bench: 8,
  coldWallet: 2,
  padCap: (floorsLvl: number) => 4 * (1 + Math.min(floorsLvl, 2)),
  floorOf: (pad: number) => Math.floor(pad / 4),
  yoinkHoldMs: (pad: number) => 1500 + 750 * Math.floor(pad / 4),
  /** Upgrade kinds: 0 Run Speed (6), 1 Carry (2), 2 next floor (2), 3 Diamond Lock time (4). GD curves. */
  upgradeMax: [6, 2, 2, 4] as const,
  upgradeCost: (kind: number, level: number) => {
    if (kind === 2) return [46_280, 303_301][Math.min(level, 1)];
    const first = [400, 8_000, 0, 3_000][kind];
    // round-half-up(first x 1.6^level), exactly as the program (integers)
    const num = BigInt(first) * 16n ** BigInt(level);
    const den = 10n ** BigInt(level);
    return Number((2n * num + den) / (2n * den));
  },
  /** Income multiplier after R Next Cycles: 1.5^R. */
  cycleMult: (r: number) => 1.5 ** r,
  ownAfter: (tier: number) => [3600, 10800, 21600, 43200][tier] ?? 86400,
  /** Source index for sell / Moonswap / unstore: pads 0-11, Bench 12-19, Cold Wallet 20-21. */
  src: { bench: 12, cold: 20, end: 22 },
  stored: (raw: number) => ({ id: raw & ~OWNED_BIT, owned: (raw & OWNED_BIT) !== 0 }),
  moonswapFee: (ids: number[]) => Math.ceil((10 * ids.reduce((s, id) => s + rules.rate(id), 0)) / 3),
  premium: (id: number) => 8 * rules.rate(id),
  /** Diamond Lock length in seconds: 60, +30 per floor built (floors level 0-2), +15 per Lock Time level. */
  lockSecs: (floorsLvl: number, lockLvl: number) => 60 + 30 * floorsLvl + 15 * lockLvl,
  /** Run speed in dm/s; carrying a yoinked brainrot slows you to 75%. */
  runSpeed: (speedLvl: number, carryingLoot: boolean) => {
    const s = Math.trunc((80 * (100 + 12 * speedLvl)) / 100);
    return carryingLoot ? Math.trunc((s * 75) / 100) : s;
  },
  airdropDue: (h: HomeState) => h.airdrops === 0 && h.activeS >= h.airdropNext,
  /** Next Cycle cards (banked Wen, required roster ids). */
  cards: [
    [550_000, [17, 27]], [3_000_000, [15, 4, 28, 38]], [6_000_000, [1, 16, 29, 39]], [10_000_000, [2, 3, 5, 40]],
    [16_000_000, [27, 28, 38, 47]], [27_000_000, [16, 16, 39, 40, 48]], [44_000_000, [27, 27, 28, 28, 47, 48]],
    [72_000_000, [38, 38, 39, 39, 40, 47]], [115_000_000, [29, 29, 40, 40, 47, 48, 48]], [185_000_000, [38, 39, 40, 47, 47, 48, 48]],
  ] as [number, number[]][],
  maxStep: (dtMs: number, speedLvl: number, loot: boolean) => {
    const dt = Math.min(Math.max(dtMs, 100), 2000);
    let speed = Math.floor((MAP.runSpeed * (100 + 12 * speedLvl)) / 100);
    if (loot) speed = Math.floor((speed * 75) / 100);
    return Math.floor((speed * dt) / 1000) + 25;
  },
  /** Wave speed in GD mm/s for a wave kind (WAVE.slow / medium / fast; the siren announces it as `room.crashKind`). */
  waveSpeed: (kind: number) => Math.trunc((14_000 * [65, 100, 150][Math.min(kind, 2)]) / 100),
  /** ms after launch the wave front reaches street z (null above the street: homes and the plaza are dry). */
  arrivalMs: (z: number, kind: number) => {
    if (z > MAP.streetTop) return null;
    const gdMm = Math.trunc(((Math.max(z, MAP.streetEnd) - MAP.streetEnd) * MAP.crash.streetMm) / (MAP.streetTop - MAP.streetEnd));
    return Math.trunc((gdMm * 1000) / rules.waveSpeed(kind));
  },
  netWorth: (h: HomeState) => h.cash + h.pile + h.pads.reduce((s, p) => s + rules.sellValue(p.creature), 0),
};

export const rescueReady = (status: string, created: number, end: number, now: number) =>
  status === 'ended' ||
  status === 'settled' ||
  (status === 'live'
    ? end > 0 && now >= end + 600
    : (status === 'seeded' || status === 'open') && created > 0 && now >= created + 600);

export type ClientOpts = { baseUrl: string; erUrl: string; wallet: Keypair; commitment?: anchor.web3.Commitment };

export class CrashoClient {
  readonly base: Connection;
  readonly er: Connection;
  readonly program: Program;
  readonly erProgram: Program;
  private blockhash: { hash: string; at: number } | null = null;

  private constructor(base: Connection, er: Connection, readonly wallet: Keypair, readonly router?: Pick<Connection, 'getAccountInfo'>) {
    this.base = base;
    this.er = er;
    const w = keypairWallet(wallet) as unknown as anchor.Wallet;
    this.program = new Program(idl as anchor.Idl, new anchor.AnchorProvider(base, w, { commitment: 'confirmed' }));
    this.erProgram = new Program(idl as anchor.Idl, new anchor.AnchorProvider(er, w, { commitment: 'confirmed' }));
  }

  static async connect(o: ClientOpts) {
    const fetch = await pooledFetch();
    const base = new Connection(o.baseUrl, { commitment: o.commitment ?? 'confirmed', fetch });
    const er = new Connection(await rollupUrl(o.erUrl, o.wallet), { commitment: 'confirmed', wsEndpoint: undefined, fetch });
    const devnet = ['https://rpc.magicblock.app/devnet', 'https://api.devnet.solana.com'].includes(o.baseUrl.replace(/\/$/, ''));
    return new CrashoClient(base, er, o.wallet, devnet ? await publicRouter() : undefined);
  }

  /**
   * A second client for the same wallet with its own rollup auth token and (in Node) its own connection pool: busy traffic (bots, a
   * game client's movement) can't starve another client's requests.
   */
  async fork(): Promise<CrashoClient> {
    const erUrl = this.er.rpcEndpoint.replace(/([?&])token=[^&]*&?/, '$1').replace(/[?&]$/, '');
    return CrashoClient.connect({ baseUrl: this.base.rpcEndpoint, erUrl, wallet: this.wallet });
  }

  // ------------------------------------------------------------ reads

  /** Raw oracle observations for exponent validation and the keeper's authoritative minute window. */
  async market() {
    const account = await this.er.getAccountInfo(P.market);
    if (!account) throw Error('Market closed');
    return plain(this.program.coder.accounts.decode('market', account.data)) as {
      px: number[]; ts: number[]; bucket: number[][]; bucketNo: number[][];
    };
  }
  async feeds() {
    const rows = await this.er.getMultipleAccountsInfo(FEEDS);
    const sol = await this.er.getAccountInfo(FEEDS[0]);
    return { rows, sol };
  }

  /** Public, movable reads only. Layer-specific state transitions still need an explicit connection. */
  readonly readSources=new Map<string,{source:string;slot:number;reason?:string}>();
  async publicRead(key:PublicKey){
    let reason='Router unavailable';
    if(this.router){
      try{
        const {value,context}=await (this.router as Connection).getAccountInfoAndContext(key,'confirmed');
        if(value&&!value.owner.equals(DELEGATION_PROGRAM))return {info:value,source:'Router',slot:context.slot};
        reason=value?'Delegated':'No Router result';
      }catch(e){reason='Router '+((e as any).code??'unavailable')}
    }
    const base=await this.base.getAccountInfoAndContext(key,'confirmed');
    if(base.value?.owner.equals(DELEGATION_PROGRAM)){
      const direct=await this.er.getAccountInfoAndContext(key,'confirmed');
      const after=await this.base.getAccountInfoAndContext(key,{commitment:'confirmed',minContextSlot:base.context.slot});
      if(!after.value?.owner.equals(DELEGATION_PROGRAM))return {info:after.value,source:'Direct base',slot:after.context.slot,reason:'Delegation returned'};
      return {info:direct.value,source:'Direct TEE',slot:direct.context.slot,reason};
    }
    return {info:base.value,source:'Direct base',slot:base.context.slot,reason};
  }
  async publicAccount(key:PublicKey){
    const {info,...meta}=await this.publicRead(key);
    if(this.readSources.size>=256)this.readSources.delete(this.readSources.keys().next().value!);
    this.readSources.set(String(key),meta);
    return info;
  }

  async currentHome(owner: PublicKey) {
    const key = P.home(owner);
    const info = await this.publicAccount(key);
    if (info?.owner.equals(DELEGATION_PROGRAM)) return this.home(key, 'er');
    return info?.owner.equals(PROGRAM_ID) ? decodeHome(this.program, key, info.data) : null;
  }

  private configuredQueue?: PublicKey;
  async config() {
    const cfg = await (this.program.account as any).config.fetch(P.config);
    this.configuredQueue = cfg.erVrfQueue;
    return cfg;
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

  /** A Home by key (a wallet's: P.home(owner); a bot seat's: P.botHome(room, seat)). */
  async home(key: PublicKey, on: 'er' | 'base' = 'base'): Promise<HomeState | null> {
    const info = await (on === 'er' ? this.er : this.base).getAccountInfo(key, 'confirmed');
    return info ? decodeHome(this.program, key, info.data) : null;
  }

  async homes(keys: PublicKey[], on: 'er' | 'base' = 'er'): Promise<(HomeState | null)[]> {
    const infos = await (on === 'er' ? this.er : this.base).getMultipleAccountsInfo(keys, 'confirmed');
    return infos.map((info, i) => (info ? decodeHome(this.program, keys[i], info.data) : null));
  }

  async week(n: number): Promise<WeekState | null> {
    const key = P.week(n);
    const info = await this.publicAccount(key);
    return info?.owner.equals(PROGRAM_ID) ? decodeWeek(this.program, key, info.data) : null;
  }

  async profile(owner: PublicKey) {
    const a = await this.publicAccount(P.profile(owner));
    return a?.owner.equals(PROGRAM_ID) ? this.program.coder.accounts.decode('profile', a.data) : null;
  }

  /**
   * Live state from the rollup: the room, its 8 avatars and 8 Homes (account subscriptions, ~50 ms blocks), plus
   * program events (YOU GOT RUGGED!, Crash sirens, Airdrops...). Returns an unsubscribe function.
   */
  watch(
    room: PublicKey,
    homes: PublicKey[],
    onState: (s: { room?: RoomState; avatar?: AvatarState; home?: HomeState }) => void,
    onEvent?: (name: string, data: any) => void,
  ) {
    const subs: number[] = [];
    subs.push(this.er.onAccountChange(room, (info) => onState({ room: decodeRoom(this.program, room, info.data) }), { commitment: 'processed' }));
    for (const key of P.avatars(room)) {
      subs.push(this.er.onAccountChange(key, (info) => onState({ avatar: decodeAvatar(this.program, key, info.data) }), { commitment: 'processed' }));
    }
    for (const key of homes) {
      subs.push(this.er.onAccountChange(key, (info) => onState({ home: decodeHome(this.program, key, info.data) }), { commitment: 'processed' }));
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
      const pending = subs.map((s) => this.er.removeAccountChangeListener(s));
      if (logSub !== null) pending.push(this.er.removeOnLogsListener(logSub));
      await Promise.all(pending);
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
    const submit = await this.prepareSponsoredSession(server, baseUrl, owner, signOwner, secs);
    return submit();
  }

  /** Keep the same signed bytes across RPC retries. The sponsor only permits one request per ten minutes. */
  static async prepareSponsoredSession(server: string, baseUrl: string, owner: PublicKey, signOwner: (tx: Transaction) => Promise<Transaction>, secs = 3600) {
    const request = await this.requestSponsoredSession(server, baseUrl, owner, secs);
    return request(signOwner);
  }

  /** A user who dismisses the prompt may explicitly sign the same still-valid
   * sponsored transaction on Retry. No new sponsor request or signer. */
  static async requestSponsoredSession(server: string, baseUrl: string, owner: PublicKey, secs = 3600,booking?:string) {
    const signer = Keypair.generate();
    const r = await fetch(`${server.replace(/\/$/, '')}/session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      body: JSON.stringify({ owner: owner.toBase58(), signer: signer.publicKey.toBase58(), secs }),
    });
    const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
    if (!r.ok) throw new Error(`session sponsor refused: ${j.error ?? r.status}`);
    const tx = Transaction.from(Buffer.from(j.tx, 'base64'));
    const expected = createSessionIx(P.sessionToken(signer.publicKey, owner), signer.publicKey, tx.feePayer!, owner, secs);
    const ix = tx.instructions[0];
    if (
      !ix?.programId.equals(SESSION_PROGRAM) ||
      ix.keys.length !== expected.keys.length ||
      ix.keys.some((k, i) => !k.pubkey.equals(expected.keys[i].pubkey)) ||
      ix.data.length !== 19 ||
      Buffer.compare(ix.data.subarray(0, 10), expected.data.subarray(0, 10)) !== 0 ||
      ix.data[18] !== 0 ||
      Math.abs(Number(Buffer.from(ix.data).readBigInt64LE(10) - expected.data.readBigInt64LE(10))) > 60
    )
      throw Error('Unexpected session terms.');
    validateEnrollment(tx, owner);
    tx.partialSign(signer);
    return async (signOwner: (tx: Transaction) => Promise<Transaction>) => {
      const message = tx.serializeMessage();
      const partial = await signOwner(tx);
      if (!message.equals(partial.serializeMessage()) || !partial.verifySignatures(false))
        throw Error('Wallet changed the session transaction.');
      const response = await fetch(server.replace(/\/$/, '') + '/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
        body: JSON.stringify({ booking,signed: partial.serialize({ requireAllSignatures: false }).toString('base64') }),
      });
      const receipt = await response.json();
      if (!response.ok) throw Error(receipt.error || 'Session sponsorship refused.');
      const signed = Transaction.from(Buffer.from(receipt.tx, 'base64'));
      if (!message.equals(signed.serializeMessage()) || !signed.verifySignatures()) throw Error('Invalid sponsor signature.');
      const base = new Connection(baseUrl, { commitment: 'confirmed', fetch: timedFetch });
      const raw = signed.serialize();
      const sig = bs58.encode(signed.signature!);
      const submit = async (): Promise<Session> => {
        try {
          await base.sendRawTransaction(raw);
        } catch (e) {
          // A lost response can leave an already-landed signature, even after expiry.
          if (!/already been processed/i.test(String(e)) && !(await base.getSignatureStatuses([sig])).value[0]) throw e;
        }
        await confirm(base, sig, 60_000);
        return { signer, token: P.sessionToken(signer.publicKey, owner), owner };
      };
      return Object.assign(submit, { signature: sig });
    };
  }

  // ------------------------------------------------------------ actions (rollup)

  /** A seat in a live room: the room, the seat, that seat's Home (room.homes[seat]) and, for humans, the session key. */
  private act(name: string, me: Seat, args: unknown[], extra: Record<string, PublicKey | null> = {}) {
    const signer = me.session?.signer.publicKey ?? this.wallet.publicKey;
    return (this.erProgram.methods as any)[name](...args).accountsPartial({
      signer,
      config: P.config,
      room: me.room,
      avatar: P.avatar(me.room, me.seat),
      home: me.home,
      sessionToken: me.session?.token ?? null,
      ...extra,
    });
  }

  /** Both peers independently assemble the one permissible join instruction. */
  async joinTransaction(id: number, seat: number, owner: PublicKey, signer: PublicKey, host: PublicKey, blockhash: string) {
    if (!Number.isSafeInteger(id) || id < 0 || !Number.isInteger(seat) || seat < 0 || seat >= SEATS)
      throw Error('Invalid room or seat.');
    const ix = await (this.program.methods as any)
      .joinHome(new BN(id), seat)
      .accountsPartial({
        signer,
        host,
        config: P.config,
        room: P.room(id),
        home: P.home(owner),
        sessionToken: P.sessionToken(signer, owner),
      })
      .instruction();
    return new Transaction({ feePayer: host, recentBlockhash: blockhash }).add(ix);
  }

  async signJoin(
    session: Session,
    request: { id: number; seat: number; blockhash: string },
    host: PublicKey,
    mode: 'pvp' | 'bots',
    players: string[],
  ) {
    const { id, seat, blockhash } = request;
    const tx = await this.joinTransaction(id, seat, session.owner, session.signer.publicKey, host, blockhash);
    const room = await this.room(P.room(id), 'base');
    if (
      !room ||
      room.status !== 'seeded' ||
      room.id !== id ||
      room.mode !== mode ||
      room.humans !== players.length ||
      seat >= room.humans ||
      !room.players[seat].equals(session.owner) ||
      !players.every((p, i) => p === String(room.players[i])) ||
      !room.homes[seat].equals(PublicKey.default)
    )
      throw Error('The room does not match your queue. No signature sent.');
    tx.partialSign(session.signer);
    return bs58.encode(tx.signatures.find((x) => x.publicKey.equals(session.signer.publicKey))!.signature!);
  }

  /** A session uses the normal gasless path. A disconnected host cannot prevent
   * direct signature by the owner, even after the original session has expired. */
  async ownerReleaseHome(
    room: PublicKey,
    session?: Session,
    direct?: {
      owner: PublicKey;
      sign: (tx: Transaction) => Promise<Transaction>;
    },
  ) {
    if (session && direct) throw Error('Choose one Home authority.');
    const signer = session?.signer ?? this.wallet;
    const owner = session?.owner ?? direct?.owner ?? signer.publicKey;
    const state=await this.room(room);
    if(state?.status==='live'){
      const payer=direct?.owner ?? signer.publicKey;
      const end=await (this.erProgram.methods as any).bell().accountsPartial({
        keeper:P.keeper, magicFeeVault:P.feeVault((await this.config()).erValidator),instructions:SYSVAR_INSTRUCTIONS_PUBKEY,config:P.config,room, magicContext:MAGIC_CONTEXT, magicProgram:MAGIC_PROGRAM
      }).remainingAccounts([...P.avatars(room),...state.homes].map(pubkey=>({pubkey,isSigner:false,isWritable:true}))).instruction();
      const freeze=new Transaction({feePayer:payer,recentBlockhash:await this.erBlockhash()}).add(end);
      if(!direct)await this.sendEr(freeze,[signer]);
      else {
        const message=freeze.serializeMessage(), signed=await direct.sign(freeze);
        if(!message.equals(signed.serializeMessage())||!signed.verifySignatures())throw Error('Invalid timeout signature');
        await confirm(this.er,await this.er.sendRawTransaction(signed.serialize()));
      }
    }
    const ix = await (this.erProgram.methods as any)
      .ownerReleaseHome()
      .accountsPartial({
        signer: direct?.owner ?? signer.publicKey,
        home: P.home(owner),
        room,
        sessionToken: session?.token ?? null,
        magicProgram: MAGIC_PROGRAM,
        magicContext: MAGIC_CONTEXT,
      })
      .instruction();
    if (!direct) return this.sendEr(new Transaction().add(ix), [signer]);
    const tx = new Transaction({ feePayer: owner, recentBlockhash: await this.erBlockhash() }).add(ix);
    const message = tx.serializeMessage();
    const signed = await direct.sign(tx);
    if (!message.equals(signed.serializeMessage()) || !signed.verifySignatures()) throw Error('Wallet did not sign the Home rescue.');
    const sig = await this.er.sendRawTransaction(signed.serialize());
    await confirm(this.er, sig);
    return sig;
  }

  /** Solana owner actions use the wallet as fee payer. Sessions and host sponsorship are deliberately absent. */
  private async ownerTx(ix: TransactionInstruction, user: { owner: PublicKey; sign(tx: Transaction): Promise<Transaction> }) {
    const { blockhash } = await this.base.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: user.owner, recentBlockhash: blockhash }).add(ix);
    const message = tx.serializeMessage();
    const signed = await user.sign(tx);
    if (!message.equals(signed.serializeMessage()) || !signed.verifySignatures()) throw Error('Wallet changed the transaction.');
    const sig = await this.base.sendRawTransaction(signed.serialize());
    await confirm(this.base, sig);
    return sig;
  }

  async unjoinHome(room: PublicKey, user: { owner: PublicKey; sign(tx: Transaction): Promise<Transaction> }) {
    const ix = await (this.program.methods as any).unjoinHome()
      .accountsStrict({ signer: user.owner, config: P.config, room, home: P.home(user.owner) }).instruction();
    return this.ownerTx(ix, user);
  }

  async claimIx(owner: PublicKey, payer: PublicKey, src: number, id: number, seq: number): Promise<TransactionInstruction> {
    if (![src, id, seq].every(Number.isInteger) || src < 0 || src >= rules.src.end || id < 1 || id > 64 || seq < 0 || seq >= 0xffffffff)
      throw Error('Invalid claim.');
    return (this.program.methods as any).claimOwned(src, id, seq)
      .accountsStrict({ owner, payer, home: P.home(owner), asset: P.owned(owner, seq), collection: P.collection, core: CORE, systemProgram: SystemProgram.programId }).instruction();
  }

  async sponsoredClaim(server: string, src: number, id: number, seq: number, user: { owner: PublicKey; sign(tx: Transaction): Promise<Transaction> }) {
    const { owner } = user;
    const payer: PublicKey = (await this.config()).host;
    if (payer.equals(owner)) throw Error('A separate sponsor is required.');
    const post = async (body: object) => {
      const res = await fetch(server + '/claim', { method: 'POST', headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS), body: JSON.stringify(body) });
      const j = await res.json();
      if (!res.ok) throw Error(j.error || 'Claim sponsor unavailable.');
      return Transaction.from(Buffer.from(j.tx, 'base64'));
    };
    const offer = await post({ owner: String(owner), src, id, seq });
    const expected = new Transaction({ feePayer: payer, recentBlockhash: offer.recentBlockhash })
      .add(await this.claimIx(owner, payer, src, id, seq));
    const message = expected.serializeMessage();
    if (!message.equals(offer.serializeMessage())) throw Error('Unexpected claim instructions. Nothing signed.');
    const partial = await user.sign(expected);
    if (!message.equals(partial.serializeMessage()) || !partial.verifySignatures(false)) throw Error('Wallet changed the claim.');
    const signed = await post({ signed: partial.serialize({ requireAllSignatures: false }).toString('base64') });
    if (!message.equals(signed.serializeMessage()) || !signed.verifySignatures()) throw Error('Invalid claim sponsorship.');
    const signature = await this.sendSignedBase(signed);
    return { asset: P.owned(owner, seq), signature };
  }

  async claimOwned(src: number, id: number, seq: number, user: { owner: PublicKey; sign(tx: Transaction): Promise<Transaction> }) {
    const owner = user.owner;
    const asset = P.owned(owner, seq);
    const ix = await this.claimIx(owner, owner, src, id, seq);
    return { asset, signature: await this.ownerTx(ix, user) };
  }

  private bridgeAccounts(owner: PublicKey, asset: PublicKey) {
    return { owner, home: P.home(owner), asset, collection: P.collection, vault: P.vault(owner),
      core: CORE, systemProgram: SystemProgram.programId };
  }

  async importOwned(asset: PublicKey, id: number, cold: boolean, user: { owner: PublicKey; sign(tx: Transaction): Promise<Transaction> }) {
    const ix = await (this.program.methods as any).importOwned(id, cold)
      .accountsStrict(this.bridgeAccounts(user.owner, asset)).instruction();
    return this.ownerTx(ix, user);
  }

  async withdrawOwned(asset: PublicKey, src: number, id: number, user: { owner: PublicKey; sign(tx: Transaction): Promise<Transaction> }) {
    const ix = await (this.program.methods as any).withdrawOwned(src, id)
      .accountsStrict(this.bridgeAccounts(user.owner, asset)).instruction();
    return this.ownerTx(ix, user);
  }

  /** A delegated Room on base has a stale clock. Only its ER clock may authorize ER release. */
  async rescueReady(home: HomeState, delegated: boolean, now: number) {
    if (home.inRoom.equals(PublicKey.default)) return false;
    const account = await (delegated ? this.er : this.base).getAccountInfo(home.inRoom, 'confirmed');
    if (!account) return !delegated;
    if (!account.owner.equals(PROGRAM_ID)) return false;
    const r = decodeRoom(this.program, home.inRoom, account.data);
    return rescueReady(r.status, r.created, r.endsAt, now);
  }

  /** Movement: fire-and-forget at ~10 Hz (the chain refuses anything faster than you can run). `level`: 0 street, 1-3
   * your home's floors, 4 on a green candle. */
  async step(me: Seat, x: number, z: number, level = 0, confirm = false) {
    const ix: TransactionInstruction = await this.act('step', me, [Math.round(x), Math.round(z), level]).instruction();
    return this.sendEr(new Transaction().add(ix), this.signers(me), { confirm });
  }

  /** Grab a street listing (`slot` 0-39; 40 = the Insider once revealed). */
  grab(me: Seat, slot: number) { return this.run(this.act('grab', me, [slot]).remainingAccounts([{pubkey:P.actions(me.room),isWritable:false,isSigner:false}]), me); }
  grabRunaway(me: Seat, index: number) { return this.run(this.act('grabRunaway', me, [index]), me); }
  /** Place the last brainrot you carry on `spot` (255 = first free on your floor; overflow goes to the Bench). A yoinked
   * one needs the victim's Home. */
  async place(me: Seat, spot = 255, victimHome: PublicKey | null = null, victimSeat?: number) {
    const seat = victimHome ? (victimSeat ?? (await this.home(victimHome, 'er'))?.seat) : undefined;
    const victimAvatar = seat === undefined ? null : P.avatar(me.room, seat);
    return this.run(this.act('place', me, [spot], { victimHome, victimAvatar }).remainingAccounts([{pubkey:P.actions(me.room),isWritable:false,isSigner:false}]), me);
  }
  yoinkStart(me: Seat, victim: number, pad: number, victimHome: PublicKey) { return this.run(this.act('yoinkStart', me, [victim, pad], { victimHome }), me); }
  yoinkFinish(me: Seat, victimHome: PublicKey) { return this.run(this.act('yoinkFinish', me, [], { victimHome }), me); }
  yoinkCancel(me: Seat, victimHome: PublicKey) { return this.run(this.act('yoinkCancel', me, [], { victimHome }), me); }
  lock(me: Seat) { return this.run(this.act('lock', me, []), me); }
  /** Bank your base's pile (at home). */
  collect(me: Seat) { return this.run(this.act('collect', me, []), me); }
  /** At the Pawn Shop: sell a settled copy (`src`: pad 0-11 or Bench 12-19). */
  sell(me: Seat, src: number) { return this.run(this.act('sell', me, [src]), me); }
  upgrade(me: Seat, kind: number) { return this.run(this.act('upgrade', me, [kind]), me); }
  insure(me: Seat, pad: number) { return this.run(this.act('insure', me, [pad]), me); }
  toCold(me: Seat, pad: number) { return this.run(this.act('toCold', me, [pad]), me); }
  unstore(me: Seat, src: number, pad: number) { return this.run(this.act('unstore', me, [src, pad]), me); }
  nextCycle(me: Seat) { return this.run(this.act('nextCycle', me, []), me); }

  /** At the Pawn Shop: three settled copies of one tier in, a VRF-rolled copy of the next tier out (callback). */
  async moonswap(me: Seat, srcs: [number, number, number]) {
    return this.run(this.act('moonswap', me, [srcs, [...randomSeed()]], { oracleQueue: this.configuredQueue ?? (await this.config()).erVrfQueue }), me);
  }
  /** Claims a due Airdrop (first join, then every 300 active seconds); the rollup VRF callback places it. */
  async claimAirdrop(me: Seat) {
    return this.run(this.act('claimAirdrop', me, [[...randomSeed()]], { oracleQueue: this.configuredQueue ?? (await this.config()).erVrfQueue }), me);
  }

  tag(me: Seat, thief: number) {
    const signer = me.session?.signer.publicKey ?? this.wallet.publicKey;
    const b = (this.erProgram.methods as any).tag(thief).accountsPartial({
      signer, room: me.room, avatar: P.avatar(me.room, me.seat), thief: P.avatar(me.room, thief), home: me.home,
      sessionToken: me.session?.token ?? null,
    });
    return this.run(b, me);
  }

  /** Send It 2x / 5x / 10x on a settled pad: needs its coin's live window in the market history. */
  sendIt(me: Seat, pad: number, lev: 2 | 5 | 10) {
    const signer = me.session?.signer.publicKey ?? this.wallet.publicKey;
    const b = (this.erProgram.methods as any).sendIt(pad, lev).accountsPartial({
      signer, room: me.room, avatar: P.avatar(me.room, me.seat), home: me.home, market: P.market, sessionToken: me.session?.token ?? null,
    });
    return this.run(b, me);
  }

  /** Anyone: liquidates a sent brainrot whose real coin fell past its line. */
  liquidate(room: PublicKey, seat: number, home: PublicKey, pad: number) {
    return this.run((this.erProgram.methods as any).liquidate(seat, pad).accountsPartial({ room, home, market: P.market }));
  }

  /** Solana, anyone: marks a resting Home's long-held copies Owned. */
  async matureHome(home: PublicKey) {
    const ix = await (this.program.methods as any).matureHome().accountsPartial({ home }).instruction();
    return this.sendBase(new Transaction().add(ix), [this.wallet]);
  }

  private signers(me?: Seat) {
    return me?.session ? [me.session.signer] : [this.wallet];
  }

  private async run(builder: any, me?: Seat) {
    const ix: TransactionInstruction = await builder.instruction();
    return this.sendEr(new Transaction().add(ix), this.signers(me));
  }

  /** Independent post-settlement cleanup. The caller pays the rollup commit.
   * No claimant can select a destination or release a rebound Home. */
  async releaseSettled(id: number) {
    const room = P.room(id);
    const final = await this.room(room, 'base');
    if (final?.status !== 'settled') throw Error('Room has not settled.');
    const keys = final.homes.filter(k => !k.equals(PublicKey.default));
    const secret = P.secret(room);
    const infos = await this.base.getMultipleAccountsInfo([...keys, secret], 'confirmed');
    const homes = keys.filter((key, i) => {
      const a = infos[i];
      return a?.owner.equals(DELEGATION_PROGRAM) && decodeHome(this.program, key, a.data).inRoom.equals(room);
    });
    const accounts = { host: this.wallet.publicKey, config: P.config, room, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM };
    const methods = this.erProgram.methods as any;
    const receipts: string[] = [];
    for (let i = 0; i < homes.length; i += 4) {
      const group = homes.slice(i, i + 4).map(pubkey => ({ pubkey, isWritable: true, isSigner: false }));
      const ix = await methods.releaseHomes().accountsPartial(accounts).remainingAccounts(group).instruction();
      receipts.push(await this.sendEr(new Transaction().add(ix), [this.wallet]));
    }
    if (infos.at(-1)?.owner.equals(DELEGATION_PROGRAM)) {
      const ix = await methods.releaseSecret().accountsPartial({ ...accounts, secret }).instruction();
      receipts.push(await this.sendEr(new Transaction().add(ix), [this.wallet]));
    }
    return receipts;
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
  async sendEr(tx: Transaction, signers: Keypair[], o: { confirm?: boolean; timeoutMs?: number } = {}): Promise<string> {
    tx.feePayer = signers[0].publicKey;
    tx.recentBlockhash = await this.erBlockhash();
    tx.sign(...signers);
    let sig: string;
    try {
      sig = await this.er.sendRawTransaction(tx.serialize(), { skipPreflight: o.confirm === false });
    } catch (e) {
      // the same signed bytes already landed (an unchanged rollup blockhash makes a repeat identical): report what
      // that transaction did, not a rejection
      if (/already been processed/i.test((e as Error).message) && tx.signature) {
        sig = bs58.encode(tx.signature);
        await confirm(this.er, sig, o.timeoutMs);
        return sig;
      }
      const x = e as { logs?: string[] };
      throw new Error(`rollup rejected the transaction: ${(e as Error).message}\n${(x.logs ?? []).join('\n')}`);
    }
    if (o.confirm === false) return sig;
    await confirm(this.er, sig, o.timeoutMs);
    return sig;
  }

  async sendBase(tx: Transaction, signers: Keypair[]): Promise<string> {
    tx.feePayer = signers[0].publicKey;
    tx.recentBlockhash = (await this.base.getLatestBlockhash('confirmed')).blockhash;
    tx.sign(...signers);
    return this.sendSignedBase(tx);
  }

  beforeBaseSend?: (signature:string,tx:Transaction)=>boolean;
  preflightRejected?: (signature:string)=>void;
  async sendSignedBase(tx: Transaction): Promise<string> {
    const raw = tx.serialize();
    const firstSend=this.beforeBaseSend?.(bs58.encode(tx.signature!),tx);
    const sig = await this.base.sendRawTransaction(raw).catch((e: any) => {
      // A transport failure can still have landed. Release only a definitive
      // first-send simulation rejection, never an AlreadyProcessed response.
      if (firstSend && e.constructor?.name === 'SendTransactionError' && /simulation failed/i.test(e.message) && !/already.*processed/i.test(e.message))
        this.preflightRejected?.(bs58.encode(tx.signature!));
      throw new Error(`Solana rejected the transaction: ${e.message}\n${(e.logs ?? []).join('\n')}`);
    });
    // public devnet RPCs drop transactions: re-broadcast the same signed bytes (same signature) until it lands
    const again = setInterval(() => this.base.sendRawTransaction(raw, { skipPreflight: true }).catch(() => {}), 2_000);
    try {
      await confirm(this.base, sig, 60_000);
    } finally {
      clearInterval(again);
    }
    return sig;
  }
}

/** Polls a signature until confirmed; throws with its logs if it failed. */
/** Every RPC request gets a deadline: a stuck HTTP request must fail (and be retried or reported), never hang a room. */
const RPC_TIMEOUT_MS = 20_000;
const timedFetch = ((input: any, init?: any) =>
  fetch(input, { ...init, signal: AbortSignal.timeout(RPC_TIMEOUT_MS) })) as unknown as typeof fetch;

/**
 * In Node every client gets its own HTTP/1.1 connection pool. Node's global fetch ran a process's requests to the
 * rollup one at a time (~100 ms each), so in a server running bots a room's lifecycle transactions waited 20 s while
 * a second process got 100 ms. Browsers keep the plain fetch (they manage their own connections).
 */
async function pooledFetch(): Promise<typeof fetch> {
  if (typeof process === 'undefined' || !process.versions?.node) return timedFetch;
  const name = 'undici';
  const { Agent, fetch: ufetch } = await import(/* @vite-ignore */ name);
  const dispatcher = new Agent({ connections: 48, allowH2: false, keepAliveTimeout: 30_000 });
  return ((input: any, init?: any) =>
    ufetch(input, { ...init, dispatcher, signal: AbortSignal.timeout(RPC_TIMEOUT_MS) })) as unknown as typeof fetch;
}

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
    await new Promise((r) => setTimeout(r, Date.now() - t0 < 2_000 ? 250 : 750));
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

type At = readonly [number, number];
/** The flat centre lane is 4 m either side of x = 0; stairs start at its edge. */
const LANE = 40;
/** The green structure (stairs and deck) that covers z, if any, with a body's width to spare. */
const bay = (z: number) => MAP.refugeZ.find((c) => Math.abs(z - c) <= MAP.refugeHalf + 4);
const inBay = (p: At) => Math.abs(p[0]) > LANE && Math.abs(p[0]) <= MAP.refugeX[1] + 5 && bay(p[1]) !== undefined;
const open = (a: At, b: At) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
  for (let i = 1; i < n; i++)
    if (inBay([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])) return false;
  return true;
};
/**
 * The next point to run at on Degen Street: down the middle, straight across once level with the target, and up a
 * green deck only by its stairs. `reach` is how far (dm) the runner can still get before the Crash; when the walk
 * round to the stairs is longer than that, it goes straight for the deck. A chase passes 0 and always goes straight.
 */
export function streetLane(from: At, to: At, reach = Infinity): [number, number] {
  const [x, z] = from;
  const straight: [number, number] = [to[0], to[1]];
  if (reach <= 0 || (z > MAP.streetTop && to[1] > MAP.streetTop)) return straight;
  const dz = to[1] - z;
  const away = Math.abs(x);
  const deck = rules.onHighGround(to) ? to[1] : undefined;
  if (deck !== undefined) {
    const lateral = Math.max(0, away - LANE);
    if (lateral + Math.abs(dz) + MAP.refugeX[0] - LANE > reach) return straight;
    // On its stairs or deck already, or in the lane and level with them: climb.
    if (Math.abs(dz) <= 12 || (inBay(from) && bay(z) === deck && x * to[0] > 0)) return straight;
  } else if (Math.abs(dz) <= (away > LANE ? 120 : 40) && open(from, to)) return straight;
  if (z <= MAP.streetTop && away > LANE) {
    // Out to the lane, down the stairs if on them, or past the end of a deck when behind one.
    const c = bay(z);
    if (c !== undefined && away > MAP.refugeX[1] + 5) return [x, c + (dz < 0 ? -1 : 1) * (MAP.refugeHalf + 8)];
    return [0, z];
  }
  const start = Math.min(z, MAP.streetTop);
  if (to[1] > MAP.streetTop && start >= MAP.streetTop - 60) return straight;
  const next = dz < 0 ? Math.max(to[1], start - 80) : Math.min(to[1], start + 80);
  // Close to its stairs, hold the line instead of swinging back to the centre.
  return [deck !== undefined && Math.abs(dz) <= 80 ? Math.max(-LANE + 5, Math.min(LANE - 5, x)) : 0, next];
}
