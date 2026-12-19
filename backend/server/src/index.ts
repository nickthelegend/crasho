/**
 * CRASHO game server: real-time matchmaking (WebSocket), the bots, and a small read API.
 *
 *   ws  /mm        {type:'queue', mode:'pvp'|'bots', wallet, name?}  ->  queued ... match {room, seat, erUrl, baseUrl}
 *   POST /session {owner, signer, secs?} -> {tx}: unsigned session quote; POST {signed} for the final sponsor signature
 *   GET /health    /quota    /rooms    /rooms/:id    /profile/:wallet    /home/:wallet    /week[/:n]    /leaderboard
 *
 * PvP: the queue waits up to CRASHO_PVP_WAIT_MS for more humans once two are in (up to 8), and a lone player gets bots
 * after CRASHO_LONE_WAIT_MS. Solo: one human and seven bots when capacity is free. Every room runs on MagicBlock: VRF seed on
 * Solana, the hidden street seeded by the rollup VRF in a private TEE account, the match on an Ephemeral Rollup ticked
 * by a MagicBlock crank, prices recorded by a second crank from MagicBlock's oracle, settlement (profiles + the season
 * Week) by a Magic Action.
 */
import { Keypair, PublicKey } from '@solana/web3.js';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { Transaction } from '@solana/web3.js';
import { CrashoClient, P, createSessionIx, weekOf, rules, PROGRAM_ID, decodeHome } from '../../sdk/src/index.ts';
import { quotaError } from '../../sdk/src/quota.ts';
import { Capacity } from './capacity.ts';
import { Host, log } from './host.ts';
import { diagnostic, transportFailure } from './reliability.ts';
import {scope,reconcile} from './accounting.ts';
import { roomCost,Budget, Challenge, Journal, Offers, clientIp, verifySession, type Consent, type Mode } from './trust.ts';
import { DELEGATION_PROGRAM } from '../../sdk/src/index.ts';
import { Bookings } from './booking.ts';
import { Proofs } from './proofs.ts';
import { Products } from './products.ts';
import { RoomRunner, type RoomInfo } from './rooms.ts';

const env = (k: string, d?: string) => {
  const v = process.env[k] ?? d;
  if (v === undefined) throw new Error(`Setup required: set ${k}`);
  return v;
};
const BASE_URL = env('CRASHO_BASE_URL', 'https://rpc.magicblock.app/devnet');
const ER_URL = env('CRASHO_ER_URL', 'https://devnet-tee.magicblock.app');
const HOST_KEY = env('CRASHO_HOST_KEY', '.keys/devnet-host.json');
const PORT = Number(env('PORT', '8787'));
const PVP_WAIT_MS = Number(env('CRASHO_PVP_WAIT_MS', '8000'));
const LONE_WAIT_MS = Number(env('CRASHO_LONE_WAIT_MS', '25000'));
const MAX_ROOMS = Number(env('CRASHO_MAX_ROOMS', '4'));

const hostKp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(HOST_KEY, 'utf8'))));
const c = await CrashoClient.connect({ baseUrl: BASE_URL, erUrl: ER_URL, wallet: hostKp });
const cfg = await c.config().catch(() => null);
if (!cfg) throw new Error(`Setup required: CRASHO is not initialised on ${BASE_URL} (run scripts/setup.ts)`);
if (!cfg.host.equals(hostKp.publicKey)) throw new Error(`Setup required: ${HOST_KEY} is not the configured host ${cfg.host.toBase58()}`);
const dir = env('CRASHO_DATA_DIR', './data');
if(new URL(ER_URL).origin!=='https://devnet-tee.magicblock.app'||await c.base.getGenesisHash()!=='EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
  throw Error('WEN requires Solana devnet and the devnet TEE');
const nights=new Bookings(dir,c.base,hostKp);
const proofs=new Proofs(dir,BASE_URL,ER_URL);
const products=new Products(c,dir,cfg.erValidator);
const host = new Host(c, hostKp,products);
await host.checkProgramBuild();
await products.wen.check();
await products.ranks.load();
await products.ranks.checkPolicy(products.wen.mint);
await host.ensureWeeks();
log('market crank', await host.ensureMarketCrank());
// the market crank is scheduled for 24 h at a time: top it up when SOL goes stale
setInterval(() => host.checkProgramBuild().catch((e) => log(`PROGRAM BUILD: ${(e as Error).message}`)), 60_000);
setInterval(() => host.ensureMarketCrank().catch((e) => log(`market crank: ${(e as Error).message.split('\n')[0]}`)), 60_000);
// CRASHO_DEBUG: every 5 s, event-loop lag and rollup latency on the host's client vs a fresh one
if (process.env.CRASHO_DEBUG) {
  const probe = await c.fork();
  let last = Date.now();
  setInterval(async () => {
    const lag = Date.now() - last - 5_000;
    last = Date.now();
    const time = async (cl: CrashoClient) => { const t = Date.now(); try { await cl.er.getLatestBlockhash(); return Date.now() - t; } catch { return -1; } };
    const [mine, fresh] = await Promise.all([time(c), time(probe)]);
    if (lag > 200 || mine > 1_000 || fresh > 1_000) log(`probe: loop lag ${lag} ms, rollup host client ${mine} ms, fresh client ${fresh} ms`);
  }, 5_000);
}
setInterval(() => host.ensureWeeks().catch((e) => log(`weeks: ${(e as Error).message.split('\n')[0]}`)), 3_600_000);

const cuts = new Budget(dir, Number(env('CRASHO_IP_LAMPORTS', '250000000')), Number(env('CRASHO_DAY_LAMPORTS', '1000000000')));
const offers = new Offers();
// Separate books prevent a claim receipt being approved at the cheaper session rate.
const claims = new Offers();
const claimBudget = await c.base.getMinimumBalanceForRentExemption(1024) + 100_000;
const sessionRent=await c.base.getMinimumBalanceForRentExemption(144);
// Upper bounds for SOAR player + two score lists, unlocks, ATA and one-shot eATA.
const enrollmentRent=3*await c.base.getMinimumBalanceForRentExemption(320);
const firstRoom=roomCost(1).net+sessionRent+enrollmentRent+15_000;
host.reserve=async id=>{
  const ctx=scope.getStore();
  if(!ctx?.roster)throw Error('Missing roster');
  const balance=await c.base.getBalance(hostKp.publicKey,'finalized');
  if(ctx.roster.some(t=>(t as Ticket).ws.readyState!==1))throw Error('Disconnected before opening');
  cuts.reserveRoom(id,ctx.roster,balance-nights.liability());
  ctx.id=id;
  if(ctx.booking)nights.bind(ctx.booking,id,ctx.roster.map(t=>String(t.wallet)));
};
c.beforeBaseSend=sig=>{const id=scope.getStore()?.id;return id!==undefined && cuts.sent(id,sig)};
c.preflightRejected=sig=>{const id=scope.getStore()?.id;if(id!==undefined)cuts.rejected(id,sig)};
let accounting=false;
async function reconcileClosed(){
  if(accounting)return;
  accounting=true;
  try {
    for(const h of cuts.pending()){
      const sheet=products.sheet(h.id);
      if(!h.closed||sheet?.results?.some(x=>!x.ranked||(x.prize&&!x.paid)))continue;
      await reconcile(c,cuts,h.id).catch(e=>log('Holding ambiguous room cost',h.id,diagnostic(e)));
    }
  }finally{accounting=false}
}
setInterval(reconcileClosed,60_000);
const journal = new Journal<RoomInfo[]>(dir, 'recovering');
const capacity = new Capacity();
type Ticket = { booking?:string; ip: string; consent: Consent; ws: WebSocket; wallet: PublicKey; name: string; mode: 'pvp' | 'bots'; at: number };
const queue: Ticket[] = [];
const rooms = new Map<number, RoomRunner>();
const history: RoomInfo[] = [];
// Keep unresolved releases addressable even after the 50-room history rolls over.
const recovering = new Map<number, RoomInfo>();
const persist = () => journal.save([...recovering.values()]);
// Single host per config. Discover also the crash window between open_room and local registration.
async function resume() {
  for (const old of journal.read([])) recovering.set(old.id, old);
  const count = await host.nextId();
  for (let first = 0; first < count; first += 80) {
    const keys = Array.from({ length: Math.min(80, count - first) }, (_, i) => P.room(first + i));
    const accounts = await c.base.getMultipleAccountsInfo(keys, 'confirmed');
    for (const [i, account] of accounts.entries()) {
      const id = first + i;
      if (!account) {
        recovering.delete(id);
        cuts.close(id);
        continue;
      }
      if (account.data.length !== 2160 || (!account.owner.equals(c.program.programId) && !account.owner.equals(DELEGATION_PROGRAM)))
        continue;
      if (!recovering.has(id))
        recovering.set(id, { ...new RoomRunner(host, c, [], 'pvp').info, id, room: String(keys[i]), status: 'interrupted' });
    }
  }
  persist();
  for (const info of [...recovering.values()]) {
    info.release = 'recovering';
    persist();
    try {
      const by = await scope.run({id:info.id},()=>host.recover(info.id, (retry) => info.retries.push(retry)));
      cuts.close(info.id);
      info.release = 'released';
      info.status = 'closed';
      info.settledBy = by;
      recovering.delete(info.id);
      remember(info);
      log('recovered at startup', info.id, by);
    } catch (e) {
      info.release = 'escalated';
      info.recoveryError = diagnostic(e);
      log('ALERT: startup release unverified', info.id, info.recoveryError);
    }
    persist();
  }
}
function remember(info: RoomInfo) {
  if(info.id>=0 && info.status==='closed')setTimeout(()=>void proofs.build(info.id).catch(()=>log('Proof indexing pending',info.id)),16000);
  history.unshift(info);
  history.splice(50);
}
let starting = 0;

const send = (ws: WebSocket, m: unknown) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));

async function launch(tickets: Ticket[], mode: 'pvp' | 'bots') {
  const booking=tickets[0].booking;
  const sponsor=booking?nights.recap(booking):undefined;
  starting++;
  const players = tickets.map((t) => t.wallet);
  tickets.forEach((t) => send(t.ws, { type: 'matched', sponsor, players: players.map((p) => p.toBase58()), bots: 8 - players.length, status: 'opening room on Solana + VRF seed' }));
  const runner = new RoomRunner(host, c, players, mode);
  let registered = false;
  const over = (info: RoomInfo) => tickets.forEach((t) => send(t.ws, {
    type: 'over', roomId: info.id, winner: info.winner, points: info.points, ranks: info.ranks, settledBy: info.settledBy,
  }));
  try {
    const { id, room } = await runner.prepare(tickets.map(t=>t.consent));
    rooms.set(id, runner);
    registered = true;
    starting--;
    tickets.forEach((t, seat) => send(t.ws, { type: 'match', sponsor, roomId: id, room: room.toBase58(), seat, mode, players: players.map((p) => p.toBase58()), erUrl: ER_URL, baseUrl: BASE_URL, avatar: P.avatar(room, seat).toBase58(), home: P.home(t.wallet).toBase58() }));
    const info = await runner.play((seat, pad, start) => send(tickets[0].ws, { type: 'raid', seat, pad, start }));
    remember(info);
    over(info);
  } catch (e) {
    const info = runner.info;
    const { id } = info;
    const msg = diagnostic(e);
    log(`room ${id} failed: ${msg}`);
    info.error = msg;
    if (id >= 0) {
      info.release = 'recovering';
      recovering.set(id, info);persist();
      rooms.delete(id);
    }
    remember(info);
    tickets.forEach((t) => send(t.ws, { type: 'error', roomId: id, release: info.release, message: quotaError(msg) ?? 'Room failed: ' + msg }));
    if (id >= 0) {
      // A network partition can outlast both retry windows. Keep the alert
      // visible and give only transport failures one final delayed pass.
      for (let pass = 0; pass < 2; pass++) {
        try {
          const by = await host.recover(id, runner.observe, runner.snapshot);
          info.release = 'released';
          recovering.delete(id);persist();
          if (by !== 'never started') {
            info.status = 'closed';
            info.settledBy = by;
            delete info.error;
            over(info);
          }
          log(`room ${id} recovered (${by}), release verified`);
          break;
        } catch (err) {
          info.release = 'escalated';
          info.recoveryError = diagnostic(err);persist();
          const retry = pass === 0 && transportFailure(err);
          log(`ALERT: room ${id} RELEASE UNVERIFIED. ${retry ? 'Final recovery in 12 s' : 'Operator intervention required'}: ${info.recoveryError}`);
          tickets.forEach(t => send(t.ws, { type: 'error', roomId: id, release: info.release, message: info.recoveryError }));
          if (!retry) break;
          await new Promise(resolve => setTimeout(resolve, 12_000));
          info.release = 'recovering';persist();
          log('room', id, 'resuming recovery after escalation');
        }
      }
    }
  } finally {
    // A transport failure can leave a live room on the rollup after recovery retries expire.
    const opening=scope.getStore()?.id;
    if(opening!==undefined&&runner.info.id<0)cuts.cancelUnsent(opening);
    if(booking && (runner.info.id<0 || (runner.info.release==='released' && !runner.info.settledBy)))nights.cancel(booking);
    if (runner.info.release === 'escalated') void waitForEnd(runner.info.id, tickets);
    else capacity.release(tickets);
    if (!registered) starting--;
    if(runner.info.release==='released')cuts.close(runner.info.id);
    rooms.delete(runner.info.id);
  }
}

async function waitForEnd(id: number, tickets: Ticket[]) {
  const room = P.room(id);
  for (;;) {
    try {
      const account = await c.base.getAccountInfo(room, 'confirmed');
      if (!account) break;
      const state = await c.room(room, account.owner.equals(DELEGATION_PROGRAM) ? 'er' : 'base');
      if (state?.status === 'ended' || state?.status === 'settled') break;
    } catch {
      // Keep the reservation while the room clock is unreachable.
    }
    await new Promise(resolve => setTimeout(resolve, 15000));
  }
  capacity.release(tickets);
}

function positions() {
  // Also a heartbeat for clients waiting longer than the socket timeout.
  queue.forEach((ticket, i) => send(ticket.ws, {
    type: 'queued', mode: ticket.mode, position: i + 1, blocked: capacity.blocked(ticket),
  }));
}
setInterval(positions, 15000);

const eventQueue:Ticket[]=[];
function eventTick(){
  const now=Math.floor(Date.now()/1000);
  for(const q of nights.all()){
    if(q.status==='refund pending'){void nights.refund(q.id).catch(e=>log('Refund pending',q.id,diagnostic(e)));continue}
    if(q.status==='bound'&&q.room!==undefined){
      const sheet=products.sheet(q.room),index=proofs.get(q.room);
      if(sheet?.results&&index?.settlement)nights.finish(q.id,q.room,index.settlement,sheet.results);
      else if(sheet?.results&&!index)void proofs.build(q.room).catch(()=>{});
      continue;
    }
    if(q.status!=='paid'||q.start>now)continue;
    const candidates=eventQueue.filter(t=>t.booking===q.id);
    const ready=candidates.filter(t=>!capacity.blocked(t)&&t.ws.readyState===1);
    const group=rooms.size+starting<MAX_ROOMS ?ready:[];
    nights.schedule(q.id,group.map(t=>String(t.wallet)));
    for(const t of candidates){
      eventQueue.splice(eventQueue.indexOf(t),1);
      if(group.length<4||!group.includes(t))send(t.ws,{type:'error',message:'Night cancelled or seat unavailable. No player charge.'});
    }
    if(group.length>=4){
      const chosen=capacity.take([...group],Date.now(),0,0);
      void scope.run({roster:chosen,booking:q.id},()=>launch(chosen,'pvp'));
    }
  }
}
setInterval(()=>{try{eventTick()}catch(e){log('Booking reconciliation pending',diagnostic(e))}},2500);
setInterval(()=>eventQueue.forEach((t,i)=>send(t.ws,{type:'queued',position:i+1,sponsor:nights.recap(t.booking!),mode:'pvp'})),10000);
function matchmake() {
  if (rooms.size + starting >= MAX_ROOMS) return;
  const tickets = capacity.take(queue, Date.now(), PVP_WAIT_MS, LONE_WAIT_MS);
  if (tickets.length) {
    void scope.run({roster:tickets},()=>launch(tickets,tickets[0].mode));
    positions();
  }
}
setInterval(matchmake, 500);

const json = (res: import('node:http').ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(body, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
};

const readBody = (req: import('node:http').IncomingMessage) =>
  new Promise<any>((resolve, reject) => {
    let b = '';
    let size = 0;
    req.on('data', (d) => {
      size += d.length;
      if (size > 4096) return reject(new Error('Session request too large.'));
      b += d;
    });
    req.on('end', () => {
      if (size > 4096) return;
      try {
        resolve(JSON.parse(b || '{}'));
      } catch {
        reject(new Error('bad JSON'));
      }
    });
  });
const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type' });
    return res.end();
  }
  try {
    if(url.pathname==='/booking'&&req.method==='POST'){
      try{
        const b=await readBody(req);
        if(b.action==='quote')return json(res,200,await nights.issue(b.sponsor,b.banner,b.start));
        if(b.action==='verify')return json(res,200,await nights.verify(b.id,b.signature));
        if(b.action==='invite'){nights.invite(b.id,b.token);return json(res,200,nights.recap(b.id))}
        if(b.action==='register'){
          const owner=new PublicKey(b.owner),signer=new PublicKey(b.signer);
          verifySession(owner,signer,await c.base.getAccountInfo(P.sessionToken(signer,owner),'confirmed'),nights.get(b.id).start);
          nights.register(b.id,b.owner,b.signer,b.signature);
          return json(res,200,nights.recap(b.id));
        }
        throw Error('Unknown booking operation');
      }catch(e){return json(res,400,{error:diagnostic(e)})}
    }
    const event=url.pathname.match(/^\/booking\/([a-f0-9]{32})$/);
    if(event){
      try{
        const q=nights.recap(event[1]),sheet=q.room===undefined?undefined:products.sheet(q.room);
        return json(res,200,{...q,awards:sheet?.results,links:sheet?.links,invite:'/?online=pvp&night='+q.id,replay:q.room===undefined?undefined:'/replay/'+q.room});
      }catch{return json(res,404,{error:'Unknown booking'})}
    }
    if (url.pathname === '/claim' && req.method === 'POST') {
      const b = await readBody(req);
      try {
        if (typeof b.signed === 'string') {
          const tx = claims.approve(b.signed, hostKp, () => cuts.reserve(clientIp(req), claimBudget));
          products.claim(tx);
          return json(res, 200, { tx });
        }
        const owner = new PublicKey(b.owner);
        if (owner.equals(hostKp.publicKey) || !PublicKey.isOnCurve(owner.toBytes())) throw Error('Invalid claim owner.');
        const ix = await c.claimIx(owner, hostKp.publicKey, b.src, b.id, b.seq);
        // Refuse impossible quotes before they can consume the shared daily budget.
        const key = P.home(owner);
        const info = await c.base.getAccountInfo(key, 'confirmed');
        if (!info?.owner.equals(PROGRAM_ID)) throw Error('Home unavailable or delegated.');
        const h = decodeHome(c.program, key, info.data);
        const pad = h.pads[b.src];
        const now = Math.floor(Date.now()/1000);
        const stored = rules.stored([...h.bench, ...h.cold][b.src - rules.src.bench]);
        const eligible = pad ? pad.creature === b.id && !pad.lifted && !pad.claim &&
          (!pad.lev || (!pad.levEntry && pad.levUntil <= now)) && (pad.owned || now >= pad.heldSince + rules.ownAfter(rules.tier(b.id)))
          : stored.owned && stored.id === b.id;
        if (!h.owner.equals(owner) || h.bot || !h.inRoom.equals(PublicKey.default) || h.claimSeq !== b.seq || !eligible)
          throw Error('This copy is not available for claim. Refresh My Base.');
        const tx = new Transaction({ feePayer: hostKp.publicKey,
          recentBlockhash: (await c.base.getLatestBlockhash('confirmed')).blockhash }).add(ix);
        return json(res, 200, { tx: claims.offer(tx, owner, owner) });
      } catch (e) {
        const message = diagnostic(e);
        return json(res, /limit|busy/i.test(message) ? 429 : 400, { error: quotaError(message) ?? message });
      }
    }
    if (url.pathname === '/session' && req.method === 'POST') {
      const b = await readBody(req);
      try {
        if (typeof b.signed === 'string') {
          const tx = offers.approve(b.signed, hostKp, (owner) => cuts.reserve(clientIp(req), sessionRent + enrollmentRent + 15000, owner));
          return json(res, 200, { tx });
        }
        const owner = new PublicKey(b.owner),
          signer = new PublicKey(b.signer);
        if (
          owner.equals(signer) ||
          owner.equals(hostKp.publicKey) ||
          signer.equals(hostKp.publicKey) ||
          !PublicKey.isOnCurve(owner.toBytes()) ||
          !PublicKey.isOnCurve(signer.toBytes())
        )
          throw Error('Distinct wallet and session keys required.');
        const secs = Math.trunc(Math.min(Math.max(Number(b.secs) || 3600, 300), 4 * 3600));
        const tx = new Transaction().add(createSessionIx(P.sessionToken(signer, owner), signer, hostKp.publicKey, owner, secs));
        await products.ranks.enroll(tx,owner);
        tx.feePayer = hostKp.publicKey;
        tx.recentBlockhash = (await c.base.getLatestBlockhash('confirmed')).blockhash;
        return json(res, 200, { tx: offers.offer(tx, owner, signer) });
      } catch (e) {
        const message = diagnostic(e);
        return json(res, /limit|sponsored session|busy/i.test(message) ? 429 : 400, { error: quotaError(message) ?? message });
      }
    }
    if (url.pathname === '/quota') {
      res.setHeader('Cache-Control', 'private, no-store');
      const q=cuts.quota(clientIp(req), firstRoom);
      const cost=roomCost(1),float=await c.base.getBalance(hostKp.publicKey,'finalized')-cuts.float()-nights.liability()-50_000_000;
      return json(res,200,{...q,available:q.available&&float>=cost.peak,measuredLamports:cost.measured,peakLamports:cost.peak,returningLamports:cost.net});
    }
    if (url.pathname === '/health') return json(res, 200, { ok: true, products: products.health(), host: hostKp.publicKey.toBase58(), program: c.program.programId.toBase58(), baseUrl: BASE_URL, erUrl: ER_URL.replace(/token=[^&]+/, 'token=…'), queue: queue.length, live: rooms.size });
    if (url.pathname === '/rooms') return json(res, 200, { live: [...rooms.values()].map((r) => r.info), recent: history, recovering: [...recovering.values()] });
    const proof=url.pathname.match(/^\/proof\/(\d+)$/);
    if(proof){
      const id=Number(proof[1]);
      if(!Number.isSafeInteger(id)||id<0||id>=Number((await c.config()).rooms))return json(res,404,{error:'Unknown room'});
      const sheet=products.sheet(id)??{id,links:[]};
      const index=proofs.get(id);
      if(index && !sheet.links.length){
        const links=[['Room opened',index.open,'tx'],['Base VRF callback',index.base,'tx'],
          ...index.callbacks.map(sig=>['Rollup VRF callback',sig,'er']),['Bell',index.bell,'er'],
          ['Settlement',index.settlement,'tx'],['Solana close receipt',index.close,'tx']];
        return json(res,200,{...sheet,index,indexStatus:'indexed',links:links.filter(x=>x[1]).map(([label,value,kind])=>({label,value,kind}))});
      }
      if(!index && !rooms.has(id))void proofs.build(id).catch(()=>{});
      return json(res,200,{...sheet,index,indexStatus:index?'indexed':'pending'});
    }
    const m = url.pathname.match(/^\/rooms\/(\d+)$/);
    if (m) {
      const r = rooms.get(Number(m[1]));
      if (!r) {
        const info = recovering.get(Number(m[1])) ?? history.find(row => row.id === Number(m[1]));
        return info ? json(res, 200, { info }) : json(res, 404, { error: 'no such room' });
      }
      return json(res, 200, { info: r.info, room: r.room, avatars: r.squad?.avatars, homes: r.homes, bots: r.squad?.summary(), events: r.events.slice(-50) });
    }
    const pm = url.pathname.match(/^\/profile\/(\w{32,44})$/);
    if (pm) {
      const p = await c.profile(new PublicKey(pm[1]));
      return p ? json(res, 200, p) : json(res, 404, { error: 'no profile yet' });
    }
    const hm = url.pathname.match(/^\/home\/(\w{32,44})$/);
    if (hm) {
      const owner = new PublicKey(hm[1]), key = P.home(owner);
      const base = await c.base.getAccountInfo(key, 'confirmed');
      const delegated = base?.owner.equals(DELEGATION_PROGRAM);
      const h = base && (delegated ? await c.home(key,'er') : await c.currentHome(owner));
      if (!h) return json(res, 404, { error: 'no Home yet: it is created on first play' });
      const rescue = await c.rescueReady(h, delegated, Math.floor(Date.now() / 1000));
      const wen=await products.wen.balance(h.owner).catch(()=>({error:'WEN balance unavailable'}));
      return json(res, 200, { ...h, rescue, wen });
    }
    const wm = url.pathname.match(/^\/week(?:\/(\d+))?$/);
    if (wm) {
      const n = wm[1] ? Number(wm[1]) : weekOf(Math.floor(Date.now() / 1000));
      const w = await c.week(n);
      return w ? json(res, 200, { ...w, soar: await products.ranks.top(n).catch(()=>({error:'SOAR unavailable'})) }) : json(res, 404, { error: `week ${n} not opened` });
    }
    if (url.pathname === '/leaderboard') {
      const all = await (c.program.account as any).profile.all();
      const rows = all.map((a: any) => ({ owner: a.account.owner.toBase58(), name: Buffer.from(a.account.name).toString().replace(/\0+$/, ''), wins: a.account.wins, games: a.account.games, best: a.account.bestWorth.toString(), yoinks: a.account.yoinks }));
      rows.sort((a: any, b: any) => b.wins - a.wins || Number(BigInt(b.best) - BigInt(a.best)));
      return json(res, 200, rows.slice(0, 50));
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, 500, { error: (e as Error).message });
  }
});

const wss = new WebSocketServer({ server, path: '/mm', maxPayload: 4096 });
wss.on('connection', (ws, req) => {
  const ip = clientIp(req);
  let challenge: Challenge | undefined;
  let busy = false,
    left = false;
  let pending: ((sig?: string) => void) | undefined;
  const leave = () => {
    left = true;
    challenge = undefined;
    pending?.();
    const i = queue.findIndex((t) => t.ws === ws);
    if (i >= 0) queue.splice(i, 1);
    const j=eventQueue.findIndex(t=>t.ws===ws);
    if(j>=0)eventQueue.splice(j,1);
  };
  ws.on('close', leave);
  ws.on('error', leave);
  ws.on('message', async (raw) => {
    try {
      const m = JSON.parse(String(raw));
      if (m.type === 'leave') return leave();
      if (left) return;
      if (m.type === 'consent' && pending) return pending(m.signature);
      if (busy) throw Error('Already queued.');
      if (m.type === 'queue') {
        const mode: Mode = m.mode;
        if (mode !== 'bots' && mode !== 'pvp') throw Error('Choose PvP or Solo.');
        challenge = new Challenge(new PublicKey(m.wallet), new PublicKey(m.signer), mode);
        return send(ws, { type: 'challenge', nonce: challenge.nonce });
      }
      if (m.type !== 'proof' || !challenge) throw Error('Missing matchmaking challenge. Reconnect.');
      const proof = challenge;
      challenge = undefined;
      proof.check(m.signature);
      busy = true;
      const { owner: wallet, signer, mode } = proof;
      const token = await c.base.getAccountInfo(P.sessionToken(signer, wallet), 'confirmed');
      verifySession(wallet, signer, token, Math.floor(Date.now() / 1000));
      if (left || ws.readyState !== ws.OPEN) return;
      if(!await products.ranks.ready(wallet))throw Error('SOAR registration missing. Renew the sponsored session.');
      const consent: Consent = {
        signer,
        charge: (amount) => cuts.reserve(ip, amount),
        sign: (request) =>
          new Promise((resolve, reject) => {
            if (left || ws.readyState !== ws.OPEN) return reject(Error('Disconnected before seat approval.'));
            const timer = setTimeout(() => pending?.(), 20000);
            pending = (sig) => {
              clearTimeout(timer);
              pending = undefined;
              if (sig) resolve(sig);
              else reject(Error('Seat approval expired. No seat was signed.'));
            };
            send(ws, { type: 'join', ...request });
          }),
      };
      const night=mode==='pvp'?nights.forSession(String(wallet),String(signer)):undefined;
      if(night){
        if(eventQueue.some(t=>t.wallet.equals(wallet)))throw Error('Wallet already registered');
        eventQueue.push({booking:night.id,ip,ws,wallet,consent,name:'degen',mode,at:Date.now()});
        return send(ws,{type:'queued',mode,position:eventQueue.filter(t=>t.booking===night.id).length,sponsor:nights.recap(night.id)});
      }
      queue.push({ ip, ws, wallet, consent, name: 'degen', mode, at: Date.now() });
      send(ws, { type: 'queued', mode, position: queue.length, blocked: capacity.blocked(queue.at(-1)!) });
    } catch (e) {
      send(ws, { type: 'error', message: diagnostic(e) });
    }
  });
});
await resume();
for(const q of nights.all()){
  if(q.status==='scheduled')nights.cancel(q.id);
  if(q.status==='bound'&&q.room!==undefined&&!products.sheet(q.room)?.results&&!recovering.has(q.room)&&!await c.base.getAccountInfo(P.room(q.room)))nights.cancel(q.id);
}
setInterval(()=>products.ranks.ensureWeeks().catch(e=>log('SOAR Week',diagnostic(e))),3600000);
const work=()=>products.flush().catch(e=>log('Settlement products',diagnostic(e)));
void work();
setInterval(work,15000);
server.listen(PORT, () => log(`CRASHO server on :${PORT} · host ${hostKp.publicKey.toBase58()} · rollup ${ER_URL.split('?')[0]}`));
