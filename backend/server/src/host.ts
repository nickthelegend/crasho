/**
 * The matchmaker's host key runs a room's whole life on MagicBlock:
 *   Solana   open_room + request_seed (VRF) -> seat signatures -> profiles + persistent Homes -> join_home / open_bot_home -> open_secret
 *            -> delegate 8 Homes and the RoomSecret, then the room
 *   Rollup   spawn_runners -> seal_secret (private TEE permission, no members) -> request_reseed (rollup VRF seeds the hidden street)
 *            -> start_room (schedules the room crank) ... the crank ticks, bots play, the market crank records prices ...
 *   Rollup   the bell: the crank commits + undelegates the room with the settle Magic Action (profiles + the Week)
 *            -> despawn_runners, release_homes (4 per commit), release_secret
 *   Solana   close_room: bot Homes and the secret's rent back to the host
 */
import type { Products } from './products.ts';
import { getAssociatedTokenAddressSync as ata } from '@solana/spl-token';
import { BN } from '@coral-xyz/anchor';
import { ComputeBudgetProgram, Keypair, PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY, Transaction, TransactionInstruction } from '@solana/web3.js';
import { randomBytes } from 'node:crypto';
import {
  CrashoClient, DELEGATION_PROGRAM, decodeHome, type RoomState, ER_VRF_QUEUE, FEEDS, MAGIC_CONTEXT, MAGIC_PROGRAM, P, SEATS, VRF_QUEUE, weekOf,
} from '../../sdk/src/index.ts';
import { signedJoin, type Consent, releasePlan, recoveryPhase } from './trust.ts';
import { landOnce, retryPhase, type Observer } from './reliability.ts';

export const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 23), ...a);


export async function until<T>(what: string, ms: number, f: () => Promise<T | null | undefined | false>, every = 400): Promise<T> {
  const t0 = Date.now();
  let lastErr: unknown;
  while (Date.now() - t0 < ms) {
    try {
      const v = await f();
      if (v) return v as T;
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, every));
  }
  throw new Error(`timed out after ${ms} ms waiting for ${what}${lastErr ? `: ${(lastErr as Error).message}` : ''}`);
}

const metas = (keys: PublicKey[], isWritable = true) => keys.map((pubkey) => ({ pubkey, isSigner: false, isWritable }));
/** Market crank parts: the catalog's feeds split so each scheduled market_tick stays well inside a transaction. */
export const MARKET_PARTS = [FEEDS.slice(0, 11), FEEDS.slice(11, 22), FEEDS.slice(22)];

// Drain every write before recovery can inspect or release a partially opened room.
async function finishWrites(writes:Promise<unknown>[]){
 const settled=await Promise.allSettled(writes);
 for(const row of settled)if(row.status==='rejected')throw row.reason;
}
export type Prepared = { id: number; room: PublicKey; homes: PublicKey[]; botSeats: number[]; timings?:Record<string,number> };

export class Host {
  constructor(readonly c: CrashoClient, readonly host: Keypair, readonly products?: Products, readonly queues={base:VRF_QUEUE, er:ER_VRF_QUEUE}) {}

  private runners(room: PublicKey, close=false) {
    const keys=Object.fromEntries(P.avatars(room).map((key,i)=>['a'+i,key]));
    return this.em[close?'despawnRunners':'spawnRunners']().accountsPartial({
      host:this.host.publicKey, config:P.config, room, keeper:P.keeper, ...keys,
      ephemeralVault:new PublicKey('MagicVau1t999999999999999999999999999999999'),
      magicAccountProgram:new PublicKey('EphSystem1111111111111111111111111111111111'),
    }).instruction() as Promise<TransactionInstruction>;
  }

  private receipt(id:number, label:string, sig:string, er=false) {
    this.products?.record(id)(label,sig,er?'er':'tx');
    return sig;
  }

  // Devnet drill only. Route the real pre-write status RPC to a closed
  // loopback port for 45 s. Never redirect signing, keys or transactions.
  private cutUntil = 0;
  private unreachable?: Promise<CrashoClient>;
  private async phaseRoom(id: number, room: PublicKey) {
    if (process.env.CRASHO_QA_CUT_ROOM === String(id) && this.c.base.rpcEndpoint === 'https://rpc.magicblock.app/devnet') {
      if (!this.cutUntil) {
        this.cutUntil = Date.now() + 45_000;
        log('QA: start and abort readiness RPC for room', id, 'routed to 127.0.0.1:4198 until', new Date(this.cutUntil).toISOString());
      }
      if (Date.now() < this.cutUntil) {
        this.unreachable ??= CrashoClient.connect({ baseUrl: this.c.base.rpcEndpoint,
          erUrl: 'http://127.0.0.1:4198', wallet: Keypair.generate() });
        try { return await (await this.unreachable).room(room); }
        catch (e) {
          const error = e as Error & { cause?: Error };
          throw new Error([error.message, error.cause?.message].filter(Boolean).join(': '), { cause: e });
        }
      }
    }
    return this.c.room(room);
  }

  get m() {
    return this.c.program.methods as any;
  }
  get em() {
    return this.c.erProgram.methods as any;
  }
  private base(ixs: TransactionInstruction[]) {
    return this.c.sendBase(new Transaction().add(...ixs), [this.host]);
  }
  private er(ixs: TransactionInstruction[]) {
    // lifecycle transactions get a long confirmation window: a slow confirm must not fail a room whose tx landed
    return this.c.sendEr(new Transaction().add(...ixs), [this.host], { timeoutMs: 90_000 });
  }

  private async ensureProfiles(players: PublicKey[], grants: Consent[]) {

    const keys = players.map((p) => P.profile(p));
    const infos = await this.c.base.getMultipleAccountsInfo(keys, 'confirmed');
    const ixs: TransactionInstruction[] = [];
    for (let i = 0; i < players.length; i++) {
      if (infos[i]) continue;

      const name = Buffer.alloc(16);
      name.write('degen');
      ixs.push(await this.m.createProfile(players[i], [...name]).accountsPartial({ payer: this.host.publicKey, profile: keys[i] }).instruction());
    }
    for (let i = 0; i < ixs.length; i += 4) await this.base(ixs.slice(i, i + 4));
  }

  /** Every human gets a persistent Home on first play (the host sponsors the rent). */
  private async ensureHomes(players: PublicKey[], grants: Consent[]) {

    const keys = players.map((p) => P.home(p));
    const infos = await this.c.base.getMultipleAccountsInfo(keys, 'confirmed');
    const ixs: TransactionInstruction[] = [];
    for (let i = 0; i < players.length; i++) {
      if (infos[i]) continue;

      ixs.push(await this.m.createHome(players[i]).accountsPartial({ payer: this.host.publicKey, home: keys[i] }).instruction());
    }
    for (let i = 0; i < ixs.length; i += 4) await this.base(ixs.slice(i, i + 4));
  }

  private async ensureTotals(players: PublicKey[], week: number) {
    const keys = players.map(owner => P.total(owner,week));
    const infos = await this.c.base.getMultipleAccountsInfo(keys);
    const ixs: TransactionInstruction[] = [];
    for (const [i,owner] of players.entries()) if (!infos[i])
      ixs.push(await this.m.openTotal(owner,new BN(week)).accountsPartial({payer:this.host.publicKey,total:keys[i]}).instruction());
    for (let i=0;i<ixs.length;i+=4) await this.base(ixs.slice(i,i+4));
  }

  /** Opens this week's and next week's season tables if missing, so every settle can write into one. */
  async ensureWeeks() {
    const now = weekOf(Math.floor(Date.now() / 1000));
    const weeks=[now,now+1,now+1e9,now+1e9+1];
    const known=await this.c.base.getMultipleAccountsInfo(weeks.map(n=>P.week(n)),'confirmed');
    for(const [i,n] of weeks.entries()){
      if(known[i])continue;
      const ix = await this.m.openWeek(new BN(n)).accountsPartial({ payer: this.host.publicKey, week: P.week(n) }).instruction();
      await this.base([ix]);
      log(`season week ${n} opened`);
    }
  }

  /**
   * The market crank: MagicBlock's scheduler runs market_tick once a second on the rollup, recording every catalog
   * feed into the Market history that rooms read (mood, Send It windows, the Crash volatility, the SOL latch).
   * Schedules it (a day's worth) unless SOL's last observation is fresh.
   */
  async ensureMarketCrank(force = false) {
    const info = await this.c.er.getAccountInfo(P.market, 'confirmed');
    if (!info || !info.owner.equals(this.c.program.programId)) {
      throw new Error('Setup required: the Market is not delegated to the rollup (run scripts/setup.ts)');
    }
    const mk = (this.c.program.coder.accounts as any).decode('market', info.data);
    const solTs = Number(mk.ts[0].toString());
    const now = Math.floor(Date.now() / 1000);
    if (!force && now - solTs <= 5) return { fresh: true, solAge: now - solTs };
    for (const [part, feeds] of MARKET_PARTS.entries()) {
      const ix = await this.em.scheduleMarket(part, new BN(86_400)).accountsPartial({
        host: this.host.publicKey, config: P.config, market: P.market, keeper: P.keeper, magicProgram: MAGIC_PROGRAM,
      }).remainingAccounts(metas(feeds, false)).instruction();
      await this.er([ix]);
    }
    await until('the market crank to record SOL', 30_000, async () => {
      const i = await this.c.er.getAccountInfo(P.market, 'confirmed');
      const m = (this.c.program.coder.accounts as any).decode('market', i!.data);
      return Math.floor(Date.now() / 1000) - Number(m.ts[0].toString()) <= 5;
    }, 1000);
    log('market crank scheduled on the rollup (3 parts, 1 Hz, 24 h)');
    return { fresh: false, solAge: now - solTs };
  }

/**
   * Guard: the rollup must run a program build that knows this server's instructions (another checkout deploying an
   * older build to the same program id silently breaks every live room). Simulates spawn_runners against an empty
   * address: a matching build fails on the accounts, an older one doesn't recognise the instruction at all.
   */
  async checkProgramBuild() {
    const room = Keypair.generate().publicKey;
    const ix = await this.runners(room);
    const tx = new Transaction().add(ix);
    tx.feePayer = this.host.publicKey;
    tx.recentBlockhash = (await this.c.er.getLatestBlockhash()).blockhash;
    tx.sign(this.host);
    const sim = await this.c.er.simulateTransaction(tx);
    if (!sim.value.logs?.some(l => l.endsWith('Instruction: SpawnRunners'))) {
      throw new Error('Setup required: the rollup runs a program build without this server\'s instructions (an older deploy replaced it). Redeploy this build: scripts/build-v3.sh && scripts/deploy-devnet.sh');
    }
  }

  async nextId(): Promise<number> {
    const cfg = await this.c.config();
    return Number(cfg.rooms.toString());
  }

  /** Room ids are claimed one at a time (two rooms opening together would race for the same id). */
  private opening: Promise<unknown> = Promise.resolve();

  /** Solana: open + VRF seed, seat the Homes, open the secret, delegate everything. Returns once the rollup sees it. */
  async prepare(players: PublicKey[], mode: 'pvp' | 'bots', grants:Consent[], opened?: (id: number, room: PublicKey) => void, observe?: Observer): Promise<Prepared> {
    if(!players.length || players.length!==grants.length)throw Error('Every seat requires wallet consent.');
    const turn = this.opening.then(() => this.open(players, mode, observe));
    this.opening = turn.catch(() => {});
    const openedRoom = await turn;
    opened?.(openedRoom.id, openedRoom.room);
    return this.seat(openedRoom, players, grants, observe);
  }

  /** True once every key is owned by the delegation program (its delegate transaction landed). */
  private async delegated(keys: PublicKey[]) {
    const infos = await this.c.base.getMultipleAccountsInfo(keys, 'confirmed');
    return infos.every((i) => i?.owner.equals(DELEGATION_PROGRAM));
  }

  night?:()=>string|undefined;
  reserve?: (id:number,tx:Transaction,slot:number)=>Promise<void>;
  private async open(players: PublicKey[], mode: 'pvp' | 'bots', observe?: Observer) {
    const id = await retryPhase(-1, 'base-room-id', () => this.nextId(), observe);
    const room=P.room(id),night=this.night?.();
    const [exists,{mint},{active}]=await Promise.all([
      retryPhase(id,'base-room-check',()=>this.c.base.getAccountInfo(room),observe),
      (this.c.program.account as any).policy.fetch(P.policy),
      (this.c.program.account as any).council.fetch(P.council)]);
    if(exists)throw Error('Room counter changed. Retry matchmaking.');
    const open = await this.m.openRoom(new BN(id), mode === 'bots' ? 1 : 0, players).accountsPartial({
      host: this.host.publicKey, config: P.config, room, receipt:P.awards(room), pool:P.pool, policy:P.policy,mint,vault:ata(mint,P.policy,true), release:active,programData:P.programData,
    }).remainingAccounts(night?metas([new PublicKey(night)]):[]).instruction();
    const seed = await this.m.requestSeed([...randomBytes(32)]).accountsPartial({
      host: this.host.publicKey, config: P.config, room, oracleQueue: this.queues.base,
    }).instruction();
    const {value:recent,context}=await this.c.base.getLatestBlockhashAndContext('confirmed');
    const signed=new Transaction({feePayer:this.host.publicKey,...recent}).add(...(players.length===8?[open]:[open,seed]));
    signed.sign(this.host);
    await this.reserve?.(id,signed,context.slot);
    const t0 = Date.now();
    // openings are serialised (this.opening), so a room account at this id after a lost confirmation is ours
    await landOnce(id, 'base-open', async () => !!(await this.c.base.getAccountInfo(room, 'confirmed')), async () => this.receipt(id,players.length===8?'Room opened':'Base VRF request',await this.c.sendSignedBase(signed)), observe);
    log(`room ${id} opened on Solana`,players.length===8?"all human":"VRF requested");
    return { id, room, t0,openedAt:Date.now() };
  }

  private async seat({ id, room, t0,openedAt }: { id: number; room: PublicKey; t0: number;openedAt:number }, players: PublicKey[], grants:Consent[], observe?: Observer): Promise<Prepared> {
    const av = P.avatars(room);
    const [r,{blockhash},prior]=await Promise.all([
      until('the VRF seed',45_000,async()=>{const r=await this.c.room(room,'base');return r?.status==='seeded'&&r},250),
      retryPhase(id,'base-blockhash',()=>this.c.base.getLatestBlockhash('confirmed'),observe),
      this.c.base.getMultipleAccountsInfo(players.map(p=>P.home(p)),'confirmed')]);
    const seeded=Date.now();

    // seat the Homes: humans bring their persistent Home, bots get a throwaway one with starter pads from the seed
    const botSeats = Array.from({ length: SEATS }, (_, s) => s).filter((s) => r.bots & (1 << s));
    const seatIx: TransactionInstruction[] = [];

    // Each player signs their join once; a retry re-broadcasts the same signed bytes (same signature).
    const joins = await Promise.all(
      players.map((owner, seat) => signedJoin(this.c, this.host, owner, { id, seat, blockhash }, grants[seat])),
    );
    // Only after all exact joins are co-signed do we reserve persistent rent (both steps skip what already exists).
    const signedAt=Date.now();
    await finishWrites([retryPhase(id,'base-profiles',()=>this.ensureProfiles(players,grants),observe),
      retryPhase(id,'base-homes',()=>this.ensureHomes(players,grants),observe)]);
    const homesAt=Date.now();
    await finishWrites(joins.map(async (_,s)=>{
      await landOnce(id, `base-join-${s}`, async () => !!(await this.c.home(P.home(players[s]), 'base'))?.inRoom.equals(room),
        async () => log('room', id, 'signed join', this.receipt(id,'Session join · seat '+s,await this.c.sendSignedBase(joins[s]))), observe);
    }));
    const joinedAt=Date.now();
    const seatKeys: PublicKey[] = [];
    for (const s of botSeats) {
      seatIx.push(await this.m.openBotHome(new BN(id), s).accountsPartial({ host: this.host.publicKey, config: P.config, room, home: P.botHome(room, s) }).instruction());
      seatKeys.push(P.botHome(room, s));
    }
    seatIx.push(await this.m.openSecret(new BN(id)).accountsPartial({ host: this.host.publicKey, config: P.config, room, secret: P.secret(room) }).instruction());
    seatKeys.push(P.secret(room));
    for (let i = 0; i < seatIx.length; i += 3) {
      const keys = seatKeys.slice(i, i + 3);
      await landOnce(id, `base-seat-${i / 3}`, async () => (await this.c.base.getMultipleAccountsInfo(keys, 'confirmed')).every(Boolean),
        () => this.base(seatIx.slice(i, i + 3)), observe);
    }
    const homes = Array.from({ length: SEATS }, (_, s) => (s < players.length ? P.home(players[s]) : P.botHome(room, s)));
    log(`room ${id}: ${players.length} Homes joined, ${botSeats.length} bot Homes opened, RoomSecret opened`);

    const seated=Date.now();
    // delegate: Homes and the secret first (they read the room, which must still be ours), the room last
    const del: { ix: TransactionInstruction; key: PublicKey }[] = [];
    for (let s = 0; s < players.length; s++) {
      del.push({ key: homes[s], ix: await this.m.delegateHome(new BN(id), players[s]).accountsPartial({ host: this.host.publicKey, config: P.config, room, home: homes[s] }).instruction() });
    }
    for (const s of botSeats) {
      del.push({ key: homes[s], ix: await this.m.delegateBotHome(new BN(id), s).accountsPartial({ host: this.host.publicKey, config: P.config, room, home: homes[s] }).instruction() });
    }
    del.push({ key: P.secret(room), ix: await this.m.delegateSecret(new BN(id)).accountsPartial({ host: this.host.publicKey, config: P.config, room, secret: P.secret(room) }).instruction() });
    const batches: (typeof del)[] = [];
    for (let i = 0; i < del.length; i += 2) batches.push(del.slice(i, i + 2));
    const timings:Record<string,number>={freshSeats:prior.filter(x=>!x).length,consentMs:signedAt-seeded,profileHomeMs:homesAt-signedAt,joinsMs:joinedAt-homesAt,botsAndSecretMs:seated-joinedAt};
    await finishWrites(batches.map(async (b,n)=>{
      const sent=Date.now();
      await landOnce(id,'base-delegate-'+n,()=>this.delegated(b.map(d=>d.key)),()=>this.base(b.map(d=>d.ix)),observe);
      timings['delegateBatch'+n+'Ms']=Date.now()-sent;
    }));
    const delegatedAt=Date.now();
    const delRoom = await this.m.delegateRoom(new BN(id)).accountsPartial({ host: this.host.publicKey, config: P.config, room }).instruction();
    await landOnce(id, 'base-delegate-room', () => this.delegated([room]), async () => this.receipt(id,'Rollup delegation',await this.base([delRoom])), observe);
    const landed=Date.now();
    const all = [room, ...homes, P.secret(room)];
    await until('the rollup to see the room, Homes and RoomSecret', 45_000, async () => {
      const infos = await this.c.er.getMultipleAccountsInfo(all, 'confirmed');
      return infos.every((i) => i && i.owner.equals(this.c.program.programId));
    });
    const propagated=Date.now();
    const spawn = await this.runners(room);
    await landOnce(id, 'spawn-runners', async () =>
      (await this.c.er.getMultipleAccountsInfo(av)).every(a=>a?.owner.equals(this.c.program.programId)),
      async () => this.receipt(id,'Ephemeral Accounts · 8 Avatars',await this.er([spawn]),true),observe);
    await until('eight ER-only Avatars',15000,async ()=>
      (await this.c.avatars(room)).every((a,i)=>a.room.equals(room)&&a.seat===i));
    void this.products?.attest(id).catch(()=>log('TEE evidence unavailable',id));
    this.playersProof(id,players,grants);
    log(`room ${id} delegated to the rollup (${Date.now() - t0} ms since open)`);
    return { id, room, homes, botSeats,timings:{...timings,delegateRoomMs:landed-delegatedAt,propagationMs:propagated-landed,spawnMs:Date.now()-propagated,openMs:openedAt-t0,baseSeedWaitMs:players.length===8?0:seeded-openedAt,seatMs:seated-seeded,delegateMs:Date.now()-seated} };
  }

  /**
   * Rollup: seal the RoomSecret (MagicBlock access-control permission, private, no members: no RPC client can read
   * the street draws), seed it with the rollup VRF, then start the match and its crank.
   */
  async start(p: Prepared, observe?: Observer, refreshMarket?:()=>Promise<void>,phase?:(s:string)=>void) {
    const { room, id } = p;
    const secret = P.secret(room);
    const read = async () => {
      const r = await this.c.room(room);
      if (!r || !['seeded', 'live'].includes(r.status)) throw Error('Expected a seeded or live room');
      return r;
    };
    phase?.('Sealing private street');
    const sealAt=Date.now();
    const seal = await retryPhase<TransactionInstruction>(id, 'seal-ix', () => this.em.sealSecret().accountsPartial({
      host: this.host.publicKey, config: P.config, room, secret, permission: P.permission(secret),
    }).instruction(), observe);
    await retryPhase(id, 'seal', async (attempt) => {
      const r = await read();
      if (r.status === 'live' || r.reseeds || r.vrfPending) return;
      // A sealed secret is private. Only positive permission evidence can
      // establish a previous seal, never a missing RPC response.
      if (attempt > 1 && await this.c.er.getAccountInfo(P.permission(secret), 'confirmed')) return;
      log(`room ${id} seal confirmed`, this.receipt(id,'Private rollup · seal',await this.er([seal]),true));
    }, observe);
    phase?.('Waiting for private VRF');
    const sealedAt=Date.now();
    await retryPhase(id, 'reseed', async () => {
      const r = await read();
      if (r.status === 'live' || r.reseeds || r.vrfPending) return;
      log(`room ${id} reseed requested`, this.receipt(id,'Rollup VRF request',await this.reseed(room),true));
    }, observe);
    await until('the rollup VRF to seed the secret', 45_000, async () => {
      const r = await read();
      return !r.vrfPending && r.reseeds > 0;
    }, 500);
    phase?.('Starting scheduler');
    const erSeeded=Date.now();
    // Reads and idempotent Week/Totals setup: a dropped RPC request here is retried, never fatal.
    const week = await retryPhase(id, 'week', async () => {
      const [cfg,roster]=await Promise.all([this.c.config(),read(),this.ensureWeeks()]);
      const n = weekOf(Math.floor(Date.now() / 1000) + Number(cfg.matchSecs));
      const week = P.week(n);
      await this.ensureTotals(roster.players.slice(0,roster.humans),n+(roster.humans===1?1e9:0));
      if (!(await this.c.base.getAccountInfo(week, 'confirmed'))?.owner.equals(this.c.program.programId))
        throw Error('Cannot start until the settlement Week is open.');
      return week;
    }, observe);
    // Building the instruction lets Anchor read accounts over RPC, so it is retried like every other read.
    const ix = await retryPhase<TransactionInstruction>(id, 'start-ix', () => this.em.startRoom().accountsPartial({
      host: this.host.publicKey, config: P.config, week, room, market: P.market, secret, keeper: P.keeper, oracleQueue: this.queues.er,
      magicProgram: MAGIC_PROGRAM, instructions: SYSVAR_INSTRUCTIONS_PUBKEY,
    }).remainingAccounts([...metas(P.avatars(room)), ...metas(p.homes)]).instruction(), observe);
    const arm = async () => this.arm(p,observe);
    await refreshMarket?.();
    await retryPhase(id, 'start', async () => {
      const r = await this.phaseRoom(id, room);
      if (!r || !['live', 'seeded'].includes(r.status)) throw Error('Expected a seeded or live room');
      if (r.status === 'live') return;
      if (r.vrfPending || !r.reseeds) throw Error('VRF pending');
      this.receipt(id,'Hydra · schedule and start',await this.er([ComputeBudgetProgram.setComputeUnitLimit({ units: 1_000_000 }), ix]),true);
    }, observe);
    phase?.('Arming Bell');
    const started=Date.now();
    await arm();
    Object.assign(p.timings??={}, {sealMs:sealedAt-sealAt,erSeedMs:erSeeded-sealedAt,startMs:started-erSeeded,armMs:Date.now()-started});
    return until('armed live room',15000,async()=>{const r=await read();return r.status==='live'&&r.winner===254&&r});
  }

  async arm(p:Prepared,observe?:Observer){
    const {id,room}=p,secret=P.secret(room),cfg=await retryPhase(id,'bell-config',()=>this.c.config(),observe);
    const bell = await retryPhase<TransactionInstruction>(id,'bell-ix',()=>this.em.armBell().accountsPartial({
      host: this.host.publicKey, config: P.config, room, secret, keeper: P.keeper,
      magicFeeVault: P.feeVault(cfg.erValidator), magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
      instructions: SYSVAR_INSTRUCTIONS_PUBKEY,
    }).remainingAccounts([...metas(P.avatars(room)), ...metas(p.homes)]).instruction(),observe);
    await retryPhase(id,'bell',async()=>{
      const r=await this.c.room(room);
      if(r?.status==='live'&&r.winner===255&&Date.now()<r.endsAt*1000)
        this.receipt(id,'Hydra · ArmBell',await this.er([bell]),true);
    },observe);
  }

  private playersProof(id:number, players:PublicKey[], grants:Consent[]) {
    players.forEach((owner,i)=>this.products?.record(id)('Session key · seat '+i,String(P.sessionToken(grants[i].signer,owner)),'account'));
  }

  /** Rollup VRF re-roll of the hidden seed stream (at start and at each Crash siren). Fails loudly. */
  async reseed(room: PublicKey) {
    const ix = await this.em.requestReseed([...randomBytes(32)]).accountsPartial({
      host: this.host.publicKey, config: P.config, room, secret: P.secret(room), oracleQueue: this.queues.er,
    }).instruction();
    const first=await this.c.er.getSlot('confirmed');
    await until('new VRF slot',5000,async()=>await this.c.er.getSlot('confirmed')>first+1,40);
    const r=await this.c.room(room);
    if(!r||r.vrfPending||(r.reseeds&&!r.reseedDue))throw Error('VRF already requested');
    return this.er([ix]);
  }

  /** Rebuilds a room's Prepared from chain state (for recovery after a server crash). */
  async preparedOf(id: number): Promise<Prepared> {
    const room = P.room(id);
    const base = await this.c.base.getAccountInfo(room, 'confirmed');
    const r = await this.c.room(room, base?.owner.equals(this.c.program.programId) ? 'base' : 'er');
    if (!r) throw new Error(`room ${id} not found on the rollup or Solana`);
    const botSeats = Array.from({ length: SEATS }, (_, s) => s).filter((s) => r.bots & (1 << s));
    return { id, room, homes: r.homes, botSeats: botSeats.filter((s) => !r.homes[s].equals(PublicKey.default)) };
  }

  /**
   * Recovery: brings a room abandoned by a crashed server home. Waits for its bell (ending it by host if the crank
   * died), then settles, releases the Homes, avatars and secret, and closes it.
   */
  async recover(id: number, observe?: Observer, snapshot?: (room: RoomState) => void) {
    const p = await retryPhase(id, 'lookup', () => this.preparedOf(id), observe, () => true);
    const neverPlayed = await retryPhase(id, 'abort', async () => {
      const base = await this.c.base.getAccountInfo(p.room, 'confirmed');
      const local = base?.owner.equals(this.c.program.programId);
      const state = local ? await this.c.room(p.room, 'base') : await this.phaseRoom(id, p.room);
      if (!state) throw Error('Room not visible during recovery');
      const phase = recoveryPhase(!!local, state.status, state.started);
      if (phase === 'close') return true;
      if (phase === 'wrap') return false;
      if (phase === 'base') {
        // Settle first: even a half-delegated room must present a valid clock on the ER.
        const ix = await this.m
          .abortRoomBase()
          .accountsPartial({ host: this.host.publicKey, config: P.config, room: p.room })
          .instruction();
        log('room', id, 'aborted on Solana', await this.base([ix]));
        return true;
      }
      const ix = await this.em.abortRoom().accountsPartial({
        host: this.host.publicKey, config: P.config, room: p.room, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
      }).instruction();
      log(`room ${id} never started: aborted on the rollup`, await this.er([ix]));
      return true;
    }, observe, () => true);
    if (neverPlayed) {
      // Abort confirmation precedes the delegation commit. ReleaseHomes
      // needs the returned clock on BOTH layers, not the old seeded copy.
      await until('aborted room back on Solana', 90_000, async () => {
        const info = await this.c.base.getAccountInfo(p.room, 'confirmed');
        return info?.owner.equals(this.c.program.programId) &&
          (await this.c.room(p.room, 'base'))?.status === 'settled';
      }, 500);
      const related = await this.c.base.getMultipleAccountsInfo([...p.homes, P.secret(p.room)], 'confirmed');
      if (related.some(a => a?.owner.equals(DELEGATION_PROGRAM))) {
        await until('aborted room visible to release instructions', 30_000, async () => {
          const info = await this.c.er.getAccountInfo(p.room, 'confirmed');
          return info?.owner.equals(this.c.program.programId) &&
            (await this.c.room(p.room))?.status === 'settled';
        }, 350);
      }
      await this.releaseAndClose(p, observe);
      return 'never started' as const;
    }
    // A lost start confirmation must not cause an active game to be aborted.
    const live = await this.c.room(p.room);
    if (live?.status === 'live') {
      if(live.winner===255)await this.arm(p,observe).catch(e=>log('Re-arm failed, retaining delayed fallback',id));
      await until('the bell', Math.max(1, (live.endsAt + 21) * 1000 - Date.now()),
        async () => (await this.c.room(p.room))?.status !== 'live', 2000).catch(() => false);
      await this.endByHost(p, observe);
    }
    return this.wrapUp(p, snapshot, observe);
  }

  /** The host's own end, only if the crank never rang the bell. */
  async endByHost(p: Prepared, observe?: Observer) {
    const ix = await this.em.endRoom().accountsPartial({
      host: this.host.publicKey, config: P.config, room: p.room, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
    }).remainingAccounts([...metas(P.avatars(p.room)), ...metas(p.homes)]).instruction();
    await retryPhase(p.id, 'endByHost', async () => {
      const base = await this.c.room(p.room, 'base');
      if (base?.status === 'ended' || base?.status === 'settled') return;
      const r = await this.c.room(p.room);
      if (r?.status === 'ended' || r?.status === 'settled') return;
      if (r?.status !== 'live') throw Error('Cannot confirm a live room for fallback');
      if (Date.now() < (r.endsAt + 15) * 1000) throw Error('Host bell grace period still active');
      log(`room ${p.id}: crank missed bell, ending by host at tick ${r.ticks}`);
      log(`room ${p.id} endByHost confirmed`, await this.er([ix]));
    }, observe, () => true);
  }

  /**
   * After the bell: waits for the room to come home and for the settle Magic Action (profiles + the Week); settles by
   * hand only if the action never lands (Magic Actions are not atomic with the undelegation). Then sends the Homes,
   * and secret home, closes the ER Avatars and reclaims the rent. Returns who settled it.
   */
  async wrapUp(p: Prepared, snapshot?: (room: RoomState) => void, observe?: Observer): Promise<'magic action' | 'by hand'> {
    const { room, id } = p;
    await until('the room back on Solana', 90_000, async () => {
      const info = await this.c.base.getAccountInfo(room, 'confirmed');
      return info?.owner.equals(this.c.program.programId) && ['ended', 'settled'].includes((await this.c.room(room, 'base'))!.status);
    }, 1000);
    let by: 'magic action' | 'by hand' = 'magic action';
    const settled = await until('the settle Magic Action', 30_000, async () => (await this.c.room(room, 'base'))?.status === 'settled', 1000).catch(() => false);
    if (!settled) {
      const r = (await this.c.room(room, 'base'))!;
      if (r.status === 'ended') {
        const owners=r.players.slice(0,r.humans), n=weekOf(r.endsAt)+(r.humans===1?1e9:0);
        await this.ensureTotals(owners,n);
        const accounts = [...owners.map(P.profile), P.week(n), P.awards(room), ...owners.map(o=>P.total(o,n))];
        const ix = await this.m.settleRoom().accountsPartial({room,config:P.config,instructions:SYSVAR_INSTRUCTIONS_PUBKEY})
          .remainingAccounts([...metas(accounts),{pubkey:this.host.publicKey,isSigner:true,isWritable:false}]).instruction();
        log(`room ${id} manual settlement confirmed`, await this.base([ix]));
        by = 'by hand';
      }
    }
    const final = await until('settled receipt', 15_000, async () => {
      const r = await this.c.room(room, 'base');
      return r?.status === 'settled' && r;
    });
    if (this.products) await this.products.settled(final);
    snapshot?.(final);
    await this.releaseAndClose(p, observe);
    void this.products?.flush().catch(()=>log('Rewards pending',id));
    log(`room ${id} settled (${by}) and closed; Homes home, rent back to the host`);
    return by;
  }

  /** Solana: once the room, Homes, avatars and secret are all home, closes the room and the bot Homes. */
  private async closeOut(p: Prepared) {
    const { room, id } = p;
    const av = P.avatars(room);
    const close = await this.m.closeRoom(new BN(id)).accountsPartial({
      host: this.host.publicKey, config: P.config, room, secret: P.secret(room),pool:P.pool,receipt:P.awards(room),
      a0: av[0], a1: av[1], a2: av[2], a3: av[3], a4: av[4], a5: av[5], a6: av[6], a7: av[7],
    }).remainingAccounts([
      ...metas(p.botSeats.map((s) => p.homes[s])),
      ...metas(p.homes.filter((key,i) => !p.botSeats.includes(i) && !key.equals(PublicKey.default)),false),
    ]).instruction();
    log('room', id, 'close confirmed', this.receipt(id,'Solana close receipt',await this.base([close])));
  }

  private async releaseAndClose(p: Prepared, observe?: Observer) {
    // Retrying a partial release must only send accounts still delegated.
    // Check the actual binding too: ownership alone isn't proof of release.
    await retryPhase(p.id, 'release', async () => {
      await this.release(p);
      const homes = p.homes.filter((key) => !key.equals(PublicKey.default));
      const keys = [...homes, ...P.avatars(p.room), p.room, P.secret(p.room)];
      await until(
        'confirmed release of all Homes, avatars, secret and room',
        12_000,
        async () => {
          const infos = await this.c.base.getMultipleAccountsInfo(keys, 'confirmed');
          return infos.every((account, i) => {
            if (!account) return i === keys.length - 1 || (i >= homes.length && i < homes.length + SEATS);
            if (i >= homes.length) return account.owner.equals(this.c.program.programId);
            return (
              (account.owner.equals(this.c.program.programId) || account.owner.equals(DELEGATION_PROGRAM)) &&
              !decodeHome(this.c.program, keys[i], account.data).inRoom.equals(p.room)
            );
          });
        },
        750,
      );
    }, observe, () => true);
    log(`room ${p.id} release verified: all recorded Homes clear of this room`);
    await retryPhase(p.id, 'close', async (attempt) => {
      if (attempt > 1 && !await this.c.base.getAccountInfo(p.room, 'confirmed')) return;
      await this.closeOut(p);
    }, observe, () => true);
  }

  async release(p: Prepared) {
    const { room } = p;
    // only what is still on the rollup (a recovery may run after a partial release)
    const away = async (keys: PublicKey[]) => {
      const rows = await this.c.base.getMultipleAccountsInfo(keys, 'confirmed');
      return keys.filter((_, i) => rows[i]?.owner.equals(DELEGATION_PROGRAM));
    };
    const keys = p.homes.filter((k) => !k.equals(PublicKey.default));
    const homes: PublicKey[] = [];
    if (keys.length) {
      const infos = await this.c.base.getMultipleAccountsInfo(keys, 'confirmed');
      for (const [i, key] of keys.entries()) {
        const info = infos[i];
        if (!info) throw Error('Missing Home during release');
        const plan = releasePlan(room, decodeHome(this.c.program, key, info.data).inRoom, info.owner);
        if (plan === 'release') homes.push(key);
        else if (plan === 'unjoin') {
          const ix = await this.m
            .unjoinHome()
            .accountsPartial({ signer: this.host.publicKey, config: P.config, home: key, room })
            .instruction();
          log('room', p.id, 'local Home released', await this.base([ix]));
        }
      }
    }
    for (const group of [homes.slice(0, 4), homes.slice(4)].filter((g) => g.length)) {
      const ix = await this.em.releaseHomes().accountsPartial({
        host: this.host.publicKey, config: P.config, room, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
      }).remainingAccounts(metas(group)).instruction();
      log('room', p.id, 'release Homes', group.map(String).join(','), await this.er([ix]));
    }
    // Old rooms may still have base Avatars. Never send an ephemeral
    // account to the delegation program or wait for it to exist on Solana.
    const baseRunners = await this.c.base.getMultipleAccountsInfo(P.avatars(room));
    if (baseRunners.every(a=>!a?.data.length)) {
      const avatars = await this.c.er.getMultipleAccountsInfo(P.avatars(room));
      if (avatars.some(a=>a?.owner.equals(this.c.program.programId))) {
        this.receipt(p.id,'Ephemeral Accounts · close',await this.er([await this.runners(room,true)]),true);
      }
    }
    const av = await away(P.avatars(room));
    for (const group of [av.slice(0, 4), av.slice(4)].filter((g) => g.length)) {
      const ix = await this.em.releaseAvatars().accountsPartial({
        host: this.host.publicKey, config: P.config, room, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
      }).remainingAccounts(metas(group)).instruction();
      await this.er([ix]);
    }
    if ((await away([P.secret(room)])).length) {
      const rs = await this.em.releaseSecret().accountsPartial({
        host: this.host.publicKey, config: P.config, room, secret: P.secret(room), magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
      }).instruction();
      await this.er([rs]);
    }
  }

}
