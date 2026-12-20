// Signature hints only. The browser fetches the ledger transactions itself.
import { scopedEvents } from './evidence.ts';
import historical from './historical.json' with { type: 'json' };
import { P, PROGRAM_ID } from '../../sdk/src/index.ts';
import { Journal } from './trust.ts';
import type { PublicKey } from '@solana/web3.js';
import bs58 from 'bs58';
import idl from '../../sdk/src/idl/crasho.json' with { type: 'json' };

export type ProofIndex = {
  open: string;
  openSlot?: number;
  baseCallbackSlot?: number;
  close: string;
  base: string;
  callbacks: string[];
  bell?: string;
  settlement?: string;
  tick?: string;
  arm?: string;
  requests?: string[];
  sirens?: string[];
  windows?: string[];
  outcomes?: string[];
  joins?: string[];
  result?: { winner: number; points: number[]; deliveries?: number[] };
  bots: string[];
};
const names = new Map(idl.instructions.map((ix) => [Buffer.from(ix.discriminator).toString('hex'), ix]));
async function rpc(url: string, method: string, params: unknown[]) {
  for (let n = 0; n < 4; n++) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
        signal: AbortSignal.timeout(7000),
      });
      const data = (await r.json()).result;
      if (data) return data;
    } catch {}
    await new Promise((r) => setTimeout(r, 500 * (n + 1)));
  }
  throw Error('Proof RPC unavailable');
}
async function signatures(url: string, key: PublicKey) {
  const sigs: string[] = [];
  let before: string | undefined;
  for (let i = 0; i < 50; i++) {
    const rows = await rpc(url, 'getSignaturesForAddress', [
      String(key),
      { limit: 1000, before, commitment: 'finalized' },
    ]);
    for (const row of rows) if (!row.err) sigs.push(row.signature);
    if (rows.length < 1000) return sigs;
    before = rows.at(-1).signature;
  }
  throw Error('Incomplete proof history');
}
export class Proofs {
  private journal: Journal<Record<string, ProofIndex>>;
  private store: Record<string, ProofIndex>;
  private jobs = new Map<number, Promise<ProofIndex>>();
  constructor(
    dir: string,
    readonly base: string,
    readonly er: string,
  ) {
    this.journal = new Journal(dir, 'proof-index');
    this.store = { ...this.journal.read({}), ...historical };
  }
  get(id: number) {
    return this.store[id];
  }
  async build(id: number) {
    if (this.store[id]?.sirens) return Promise.resolve(this.store[id]);
    if (this.jobs.has(id)) return this.jobs.get(id)!;
    if (this.jobs.size >= 3) throw Error('Proof index busy');
    const job = this.scan(id).finally(() => this.jobs.delete(id));
    this.jobs.set(id, job);
    return job;
  }
  private async scan(id: number) {
    const room = P.room(id),
      secret = P.secret(room);
    const index: ProofIndex = {
      open: '',
      close: '',
      base: '',
      callbacks: [],
      bots: [],
      requests: [],
      sirens: [],
      windows: [],
      outcomes: [],
      joins: [],
    };
    const read = async (url: string, sigs: string[]) => {
      for (let i = 0; i < sigs.length; i += 5) {
        const chunk = sigs.slice(i, i + 5);
        const ts = await Promise.all(
          chunk.map((sig) =>
            rpc(url, 'getTransaction', [sig, { maxSupportedTransactionVersion: 1, commitment: 'finalized' }]),
          ),
        );
        for (const t of ts) {
          const {
            message: m,
            signatures: [sig],
          } = t.transaction;
          if (t.meta.err) continue;
          const events = scopedEvents(t.meta.logMessages, room);
          const keys = m.accountKeys;
          const ixes = [
            ...m.instructions,
            ...(t.meta.innerInstructions ?? []).flatMap((x: any) => x.instructions),
          ];
          for (const ix of ixes) {
            if (keys[ix.programIdIndex] !== String(PROGRAM_ID)) continue;
            const def = names.get(Buffer.from(bs58.decode(ix.data)).subarray(0, 8).toString('hex'));
            if (!def || keys[ix.accounts[def.accounts.findIndex((a) => a.name === 'room')]] !== String(room))
              continue;
            switch (def.name) {
              case 'open_room':
                index.open = sig;
                index.openSlot = t.slot;
                break;
              case 'close_room':
                index.close = sig;
                break;
              case 'open_bot_home':
                if (!index.bots.includes(sig)) index.bots.push(sig);
                break;
              case 'seed_callback':
                index.base = sig;
                index.baseCallbackSlot = t.slot;
                break;
              case 'reseed_callback':
                index.callbacks.push(sig);
                break;
              case 'join_home':
                index.joins!.push(sig);
                break;
              case 'arm_bell':
                index.arm = sig;
                break;
              case 'crank_reseed':
              case 'request_reseed':
                if (
                  ixes.some((x) => keys[x.programIdIndex] === 'Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz')
                )
                  index.requests!.push(sig);
                break;
              case 'tick':
                if (events.some((e) => e.name === 'CrashSiren')) index.sirens!.push(sig);
                if (events.some((e) => e.name === 'BloodInTheStreets')) index.windows!.push(sig);
                if (events.some((e) => ['CrashClear', 'Swept'].includes(e.name))) index.outcomes!.push(sig);
                index.tick ??= sig;
                break;
              case 'bell':
              case 'end_room':
                for (const e of events)
                  if (e.name === 'GameOver' && [97, 113].includes(e.body.length)) {
                    if (index.bell && index.bell !== sig) throw Error('Duplicate scoring Bell');
                    index.bell = sig;
                    index.result = {
                      winner: e.body[0],
                      points: Array.from({ length: 8 }, (_, i) => e.body.readUInt32LE(1 + 4 * i)),
                      deliveries:
                        e.body.length === 113
                          ? Array.from({ length: 8 }, (_, i) => e.body.readUInt16LE(97 + 2 * i))
                          : undefined,
                    };
                  }
                break;
              case 'settle_room':
                index.settlement = sig;
                break;
            }
          }
        }
      }
    };
    const base = (await signatures(this.base, room)).reverse();
    if (!base.length) throw Error('Unknown room');
    await read(this.base, base);
    if (!index.close) throw Error('Not closed');
    const [sealed, avatars] = await Promise.all([
      signatures(this.er, secret),
      signatures(this.er, P.avatar(room, 0)),
    ]);
    // Ticks touch both accounts. A callback touches the secret but never
    // an Avatar. The scoring Bell touches all Avatars and omits the secret.
    const av = new Set(avatars),
      hidden = new Set(sealed);
    await read(this.er, [...sealed].reverse().concat(avatars.filter((s) => !hidden.has(s)).slice(0, 12)));
    if (index.settlement && (!index.bell || !index.callbacks.length)) throw Error('Missing rollup receipts');
    this.store[id] = index;
    this.journal.save(this.store);
    return index;
  }
}
