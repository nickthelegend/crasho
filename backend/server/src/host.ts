/**
 * The matchmaker's host key runs a room's whole life:
 *   Solana   create profiles -> open_room -> request_seed (MagicBlock VRF) -> delegate room + 8 avatars
 *   Rollup   start_room (schedules the MagicBlock crank) ... the crank ticks, bots play, prices refresh ...
 *   Solana   the crank's commit + undelegate lands, the settle Magic Action updates profiles -> close_room (rent back)
 */
import { BN } from '@coral-xyz/anchor';
import { Keypair, PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY, Transaction, TransactionInstruction } from '@solana/web3.js';
import { randomBytes } from 'node:crypto';
import { CrashoClient, ER_VRF_QUEUE, MAGIC_CONTEXT, MAGIC_PROGRAM, P, SEATS, SOL_FEED, VRF_QUEUE } from '../../sdk/src/index.ts';

export const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 23), ...a);

async function until<T>(what: string, ms: number, f: () => Promise<T | null | undefined | false>, every = 400): Promise<T> {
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

export class Host {
  constructor(readonly c: CrashoClient, readonly host: Keypair) {}

  get m() {
    return this.c.program.methods as any;
  }
  get em() {
    return this.c.erProgram.methods as any;
  }

  async ensureProfiles(players: PublicKey[], names: Record<string, string> = {}) {
    const keys = players.map((p) => P.profile(p));
    const infos = await this.c.base.getMultipleAccountsInfo(keys, 'confirmed');
    const ixs: TransactionInstruction[] = [];
    for (let i = 0; i < players.length; i++) {
      if (infos[i]) continue;
      const name = Buffer.alloc(16);
      name.write((names[players[i].toBase58()] ?? 'degen').slice(0, 16));
      ixs.push(await this.m.createProfile(players[i], [...name]).accountsPartial({ payer: this.host.publicKey, profile: keys[i] }).instruction());
    }
    for (let i = 0; i < ixs.length; i += 4) await this.c.sendBase(new Transaction().add(...ixs.slice(i, i + 4)), [this.host]);
  }

  async nextId(): Promise<number> {
    const cfg = await this.c.config();
    return Number(cfg.rooms.toString());
  }

  /** Solana: open, seed with VRF, delegate. Returns the room key once the rollup sees it. */
  async prepare(players: PublicKey[], mode: 'pvp' | 'bots'): Promise<{ id: number; room: PublicKey }> {
    await this.ensureProfiles(players);
    let id = await this.nextId();
    // another host process may have taken the id: step forward until the PDA is free
    while (await this.c.base.getAccountInfo(P.room(id))) id++;
    const room = P.room(id);
    const av = P.avatars(room);
    const open = await this.m.openRoom(new BN(id), mode === 'bots' ? 1 : 0, players).accountsPartial({
      host: this.host.publicKey, config: P.config, room,
      a0: av[0], a1: av[1], a2: av[2], a3: av[3], a4: av[4], a5: av[5], a6: av[6], a7: av[7],
    }).instruction();
    const seed = await this.m.requestSeed([...randomBytes(32)]).accountsPartial({
      host: this.host.publicKey, config: P.config, room, oracleQueue: VRF_QUEUE,
    }).instruction();
    const t0 = Date.now();
    await this.c.sendBase(new Transaction().add(open, seed), [this.host]);
    log(`room ${id} opened on Solana, VRF requested`);
    await until('the VRF seed', 45_000, async () => (await this.c.room(room, 'base'))?.status === 'seeded');
    log(`room ${id} seeded by MagicBlock VRF in ${Date.now() - t0} ms`);
    // avatars first (delegate_avatar reads the room, which must still be ours), the room last
    const ixs: TransactionInstruction[] = [];
    for (let s = 0; s < SEATS; s++) {
      ixs.push(await this.m.delegateAvatar(new BN(id), s).accountsPartial({ host: this.host.publicKey, config: P.config, room, avatar: av[s] }).instruction());
    }
    const batches: Transaction[] = [];
    for (let i = 0; i < ixs.length; i += 3) batches.push(new Transaction().add(...ixs.slice(i, i + 3)));
    await Promise.all(batches.map((tx) => this.c.sendBase(tx, [this.host])));
    const delRoom = await this.m.delegateRoom(new BN(id)).accountsPartial({ host: this.host.publicKey, config: P.config, room }).instruction();
    await this.c.sendBase(new Transaction().add(delRoom), [this.host]);
    await until('the rollup to see the room and avatars', 30_000, async () => {
      const infos = await this.c.er.getMultipleAccountsInfo([room, ...av], 'confirmed');
      return infos.every((i) => i && i.owner.equals(this.c.program.programId));
    });
    log(`room ${id} delegated to the rollup (${Date.now() - t0} ms since open)`);
    return { id, room };
  }

  /** Rollup: start the match and its MagicBlock crank. */
  async start(room: PublicKey) {
    const cfg = await this.c.config();
    const ix = await this.em.startRoom().accountsPartial({
      host: this.host.publicKey, config: P.config, room, solFeed: SOL_FEED, keeper: P.keeper,
      magicFeeVault: P.feeVault(cfg.erValidator), magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
      instructions: SYSVAR_INSTRUCTIONS_PUBKEY,
    }).remainingAccounts(P.avatars(room).map((pubkey) => ({ pubkey, isSigner: false, isWritable: true }))).instruction();
    await this.c.sendEr(new Transaction().add(ix), [this.host]);
    log(`room ${room.toBase58().slice(0, 8)} started on the rollup; crank scheduled`);
  }

  /** Rollup VRF re-roll (at each Crash siren). Fails loudly if the rollup's VRF oracle doesn't answer. */
  async reseed(room: PublicKey) {
    const ix = await this.em.requestReseed([...randomBytes(32)]).accountsPartial({
      host: this.host.publicKey, config: P.config, room, oracleQueue: ER_VRF_QUEUE,
    }).instruction();
    await this.c.sendEr(new Transaction().add(ix), [this.host]);
  }

  /** The host's own end, only if the crank never rang the bell (15 s late). */
  async endByHost(room: PublicKey) {
    const ix = await this.em.endRoom().accountsPartial({
      host: this.host.publicKey, config: P.config, room, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
    }).remainingAccounts(P.avatars(room).map((pubkey) => ({ pubkey, isSigner: false, isWritable: true }))).instruction();
    await this.c.sendEr(new Transaction().add(ix), [this.host]);
  }

  /**
   * After the bell: waits for the room to come home and for the settle Magic Action; settles by hand only if the action
   * never lands (Magic Actions are not atomic with the undelegation), then reclaims the rent. Returns who settled it.
   */
  async wrapUp(room: PublicKey, id: number): Promise<'magic action' | 'by hand'> {
    await until('the room back on Solana', 90_000, async () => {
      const info = await this.c.base.getAccountInfo(room, 'confirmed');
      return info?.owner.equals(this.c.program.programId) && ['ended', 'settled'].includes((await this.c.room(room, 'base'))!.status);
    }, 1000);
    let by: 'magic action' | 'by hand' = 'magic action';
    const settled = await until('the settle Magic Action', 30_000, async () => (await this.c.room(room, 'base'))?.status === 'settled', 1000).catch(() => false);
    if (!settled) {
      by = 'by hand';
      const r = (await this.c.room(room, 'base'))!;
      const profiles = r.players.slice(0, r.humans).map((p) => ({ pubkey: P.profile(p), isSigner: false, isWritable: true }));
      const ix = await this.m.settleRoom().accountsPartial({ room }).remainingAccounts(profiles).instruction();
      await this.c.sendBase(new Transaction().add(ix), [this.host]);
    }
    const av = P.avatars(room);
    // the avatars come home in two commits of four (all nine accounts at once is over the 64-lock limit)
    for (const group of [av.slice(0, 4), av.slice(4)]) {
      const ix = await this.em.releaseAvatars().accountsPartial({
        host: this.host.publicKey, config: P.config, room, magicContext: MAGIC_CONTEXT, magicProgram: MAGIC_PROGRAM,
      }).remainingAccounts(group.map((pubkey) => ({ pubkey, isSigner: false, isWritable: true }))).instruction();
      await this.c.sendEr(new Transaction().add(ix), [this.host]);
    }
    await until('the avatars back on Solana', 90_000, async () => {
      const infos = await this.c.base.getMultipleAccountsInfo(av, 'confirmed');
      return infos.every((i) => i?.owner.equals(this.c.program.programId));
    }, 1000);
    const close = await this.m.closeRoom(new BN(id)).accountsPartial({
      host: this.host.publicKey, config: P.config, room,
      a0: av[0], a1: av[1], a2: av[2], a3: av[3], a4: av[4], a5: av[5], a6: av[6], a7: av[7],
    }).instruction();
    await this.c.sendBase(new Transaction().add(close), [this.host]);
    log(`room ${id} settled (${by}) and closed; rent back to the host`);
    return by;
  }
}
