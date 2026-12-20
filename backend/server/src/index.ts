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
import {releaseDigest} from '../../sdk/src/manifest.ts';
import {verifyRelease,type Manifest} from './release.ts';
import { Host, log } from './host.ts';
import { diagnostic, transportFailure } from './reliability.ts';
import {scope,reconcile,openingStatus} from './accounting.ts';
import { roomCost,Budget, Challenge, Journal, Offers, clientIp, verifySession, type Consent, type Mode } from './trust.ts';
import { DELEGATION_PROGRAM } from '../../sdk/src/index.ts';
import {recapPage,orderPage} from './pages.ts';
import { reserveQuote } from '../../sdk/src/claim.ts';
import { refundNight } from '../../sdk/src/night.ts';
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
const treasury=process.env.CRASHO_TREASURY_KEY?Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(process.env.CRASHO_TREASURY_KEY,'utf8')))):hostKp;
const nights=new Bookings(dir,c.base,treasury);
let caughtUp=false,scanning=false;
async function scanTreasury(){
  if(scanning)return;scanning=true;
  try{await nights.scan();caughtUp=true}catch(e){caughtUp=false;log('ALERT treasury reconciliation',diagnostic(e))}finally{scanning=false}
}
await scanTreasury();
setInterval(scanTreasury,15000);
const proofs=new Proofs(dir,BASE_URL,ER_URL);
const products=new Products(c,dir,cfg.erValidator);
const host = new Host(c, hostKp,products);
host.night=()=>{const id=scope.getStore()?.booking;return id?nights.get(id).escrow:undefined};
let release:Manifest|undefined;
const releases=new Journal<Record<string,Manifest>>(dir,'releases');
const roomReleases=releases.read({});
async function admission(){
  try{
    const current=await verifyRelease(c);
    await products.wen.check();
    if(!products.ranks.boards.size)await products.ranks.load();
    await products.ranks.checkPolicy(products.wen.mint);
    release=current;
    return current;
  }catch(e){release=undefined;throw e}
}
await admission().catch(e=>log('Admissions paused',diagnostic(e)));
await host.ensureWeeks().catch(e=>log('Week recovery pending',diagnostic(e)));
await host.ensureMarketCrank().catch(e=>log('Market recovery pending',diagnostic(e)));
// the market crank is scheduled for 24 h at a time: top it up when SOL goes stale
setInterval(() => admission().catch((e) => log(`PROGRAM BUILD: ${(e as Error).message}`)), 60_000);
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
const datedCost=roomCost(8);
const sessionCost=sessionRent+enrollmentRent+15000;
const enrollmentHold=(id:string)=>Math.max(0,10-cuts.enrollments(id).length)*sessionCost;
const reserved=(except?:string)=>nights.reserved().filter(q=>q.id!==except);
function protectedFloat(except?:string){
  return cuts.pendingSends()+reserved(except).reduce((n,q)=>n+datedCost.peak+enrollmentHold(q.id),0)+(treasury.publicKey.equals(hostKp.publicKey)?nights.liability():0);
}
function guard(balance:number,ip:string,amount:number,except?:string,day=Math.floor(Date.now()/86400000)){
  const today=Math.floor(Date.now()/86400000);
  const already=reserved(except).filter(q=>Math.floor(q.start/86400)===day).reduce((n,q)=>n+datedCost.net+enrollmentHold(q.id),0);
  const remaining=day===today?cuts.quota(ip,0).dayRemaining:cuts.dayLimit;
  if(!release||!caughtUp||process.env.CRASHO_PAUSE==='1'||remaining<already+amount||
    balance<protectedFloat(except)+cuts.float()+amount+50000000)throw Error('Sponsorship paused or reserved for events');
}
host.reserve=async (id,tx,slot)=>{
  const ctx=scope.getStore();
  if(!ctx?.roster)throw Error('Missing roster');
  const manifest=await admission();
  if(!tx.instructions.find(ix=>ix.programId.equals(PROGRAM_ID))?.keys[9]?.pubkey.equals(P.release(releaseDigest(manifest))))throw Error('Approval changed during opening');
  roomReleases[id]=manifest;releases.save(roomReleases);
  const balance=await c.base.getBalance(hostKp.publicKey,'finalized');
  if(ctx.roster.some(t=>(t as Ticket).ws.readyState!==1))throw Error('Disconnected before opening');
  guard(balance,ctx.roster[0].ip,roomCost(ctx.roster.length).net,ctx.booking);
  cuts.reserveRoom(id,ctx.roster,balance-protectedFloat(ctx.booking));
  ctx.id=id;
  cuts.opening(id,tx,slot,ctx.booking);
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
      await reconcile(c,cuts,h.id,sheet?.links.filter(l=>l.label.endsWith(' relay')).map(l=>new PublicKey(l.value))).catch(e=>log('Holding ambiguous room cost',h.id,diagnostic(e)));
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
  tickets.forEach((t) => send(t.ws, { type: 'matched', sponsor, players: players.map((p) => p.toBase58()), bots: 8 - players.length, status: players.length===8?'opening eight-human room on Solana':'opening room on Solana + VRF seed' }));
  const runner = new RoomRunner(host, c, players, mode);
  runner.joinedAt=Math.min(...tickets.map(t=>t.at));
  let registered = false;
  const over = (info: RoomInfo) => tickets.forEach((t) => send(t.ws, {
    type: 'over', roomId: info.id, winner: info.winner, points: info.points, ranks: info.ranks, settledBy: info.settledBy,
  }));
  try {
    const update=(status:string)=>tickets.forEach(t=>send(t.ws,{type:'phase',status,roomId:runner.info.id}));
    runner.progress=update;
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
    if(booking && ((runner.info.id<0 && !cuts.pending().some(h=>h.opening?.booking===booking)) || (runner.info.release==='released' && !runner.info.settledBy)))nights.cancel(booking);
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
nights.blocked=(id,owner)=>{
  const ticket=eventQueue.find(t=>t.booking===id&&String(t.wallet)===owner);
  return !ticket||ticket.ws.readyState!==1||capacity.blocked(ticket);
};
function eventTick(){
  const now=Math.floor(Date.now()/1000);
  for(const q of nights.all()){
    if(q.escrow && q.payment && !['delivered','refunded'].includes(q.status) &&
       (q.settlement||now>=q.deadline!) && caughtUp){
      void nights.settleNight(q.id).catch(e=>log('Escrow pending',q.id,diagnostic(e)));continue;
    }
    if(!q.escrow&&q.status==='refund pending'&&caughtUp){void nights.refund(q.id).catch(e=>log('Refund pending',q.id,diagnostic(e)));continue}
    if(q.status==='bound'&&q.room!==undefined){
      const sheet=products.sheet(q.room),index=proofs.get(q.room);
      if(sheet?.results&&index?.settlement&&index.joins?.length===q.roster.length)nights.finish(q.id,q.room,index.settlement,sheet.results);
      else if(sheet?.results&&!index)void proofs.build(q.room).catch(()=>{});
      continue;
    }
    if(q.status!=='paid'||q.start>now)continue;
    const candidates=eventQueue.filter(t=>t.booking===q.id);
    const ready=candidates.filter(t=>!capacity.blocked(t)&&t.ws.readyState===1).sort((a,b)=>nights.order(q.id,String(a.wallet))-nights.order(q.id,String(b.wallet))).slice(0,8);
    const group=release&&caughtUp&&process.env.CRASHO_PAUSE!=='1'&&rooms.size+starting<MAX_ROOMS && now<=q.start+30 ?ready:[];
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
  if (!release||process.env.CRASHO_PAUSE==='1'||rooms.size + starting >= MAX_ROOMS) return;
  const imminent=reserved().filter(q=>q.start<Date.now()/1000+480);
  if(rooms.size+starting+imminent.length>=MAX_ROOMS)return;
  const protectedSeats=eventQueue.filter(t=>imminent.some(q=>q.id===t.booking));
  const eligible=queue.filter(t=>!protectedSeats.some(x=>x.ip===t.ip||x.wallet.equals(t.wallet)));
  const tickets = capacity.take(eligible, Date.now(), PVP_WAIT_MS, LONE_WAIT_MS);
  if (tickets.length) {
    for(const t of tickets)queue.splice(queue.indexOf(t),1);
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
    const recap=url.pathname.match(/^\/recap\/([a-f0-9]{32})$/);
    if(url.pathname==='/order'||recap){
      const q=recap?nights.recap(recap[1]):undefined;
      const html=q?recapPage(q,q.settlement&&q.room!==undefined?products.sheet(q.room)?.results:undefined,q.settlement&&q.room!==undefined?proofs.get(q.room)?.thefts:undefined):orderPage();
      res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});return res.end(html);
    }
    const prize=url.pathname.match(/^\/wen\/(\d+)\/([0-7])$/);
    if(prize){
      res.setHeader('Cache-Control','no-store');
      try{return json(res,200,await reserveQuote(c,Number(prize[1]),Number(prize[2]),url.searchParams.has('payer')?new PublicKey(url.searchParams.get('payer')):undefined))}
      catch(e){return json(res,400,{error:diagnostic(e)})}
    }
    const reclaim=url.pathname.match(/^\/refund\/([a-f0-9]{32})$/);
    if(reclaim){
      try{
        const q=nights.get(reclaim[1]);if(!q.escrow)throw Error('Legacy booking');
        const tx=refundNight(q);tx.feePayer=new PublicKey(url.searchParams.get('payer')||q.sponsor);
        const recent=await c.base.getLatestBlockhash('confirmed');tx.recentBlockhash=recent.blockhash;
        return json(res,200,{...recent,unlockAt:q.deadline,sponsor:q.sponsor,escrow:q.escrow,tx:tx.serialize({requireAllSignatures:false}).toString('base64')});
      }catch(e){return json(res,400,{error:diagnostic(e)})}
    }
    const manifest=url.pathname.match(/^\/release\/(\d+)$/);
    if(manifest){const m=roomReleases[Number(manifest[1])];return json(res,m?200:404,m??{error:'Legacy room'})}
    if(url.pathname==='/release')return json(res,release?200:503,release??{error:'Admission paused'});
    if((!release||process.env.CRASHO_PAUSE==='1')&&['/session','/claim'].includes(url.pathname))return json(res,503,{error:'Admission paused'});
    if(url.pathname==='/booking'&&req.method==='POST'){
      try{
        const b=await readBody(req);
        if(b.action==='quote'){
          if(!release||!caughtUp||process.env.CRASHO_PAUSE==='1')throw Error('Admission paused');
          const balance=await c.base.getBalance(hostKp.publicKey,'finalized');
          return json(res,200,await nights.issue(b.sponsor,b.banner,b.start,()=>{
            if(b.start<Date.now()/1000+480&&rooms.size+starting>=MAX_ROOMS)throw Error('All rooms occupied');
            const peak=datedCost.peak+10*sessionCost;
            guard(balance,clientIp(req),peak,undefined,Math.floor(b.start/86400));
            if(b.pair===true)guard(balance-peak,clientIp(req),peak,undefined,Math.floor((b.start+604800)/86400));
          },{pair:b.pair===true,crew:b.crew,rehearsal:b.rehearsal===true,renews:b.renews}));
        }
        if(b.action==='rsvp')return json(res,200,{promoted:nights.rsvp(b.id,b.owner,b.signature)});
        if(b.action==='attest')return json(res,200,nights.attest(b.id,b.owner,b.kind,b.count,b.at,b.signature));
        if(b.action==='interest')return json(res,200,nights.interest(b.id));
        if(b.action==='metric'){nights.metric(b.id,b.kind,b.token);return json(res,200,{ok:true})
        }
        if(b.action==='priority'){nights.prioritize(b.id,b.owners,b.at,b.signature);return json(res,200,{saved:true})}
        if(b.action==='lookup')return json(res,200,{id:nights.lookup(b.signature)});
        if(b.action==='history')return json(res,200,nights.history(b.owner,b.at,b.signature));
        if(b.action==='intent'){nights.intent(b.id,b.signature);return json(res,200,{saved:true})}
        if(b.action==='placement'){nights.placement(b.id,b.owner,b.kind,b.signature);return json(res,200,nights.recap(b.id))}
        if(b.action==='verify')return json(res,200,await nights.verify(b.id,b.signature));
        if(b.action==='invite'){nights.invite(b.id,b.token);return json(res,200,nights.recap(b.id))}
        if(b.action==='register'){
          const owner=new PublicKey(b.owner),signer=new PublicKey(b.signer);
          verifySession(owner,signer,await c.base.getAccountInfo(P.sessionToken(signer,owner),'confirmed'),nights.get(b.id).start+360);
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
        return json(res,200,{...q,awardsPaid:sheet?.results?.filter(x=>x.paid).length??q.awardsPaid,awards:sheet?.results,links:sheet?.links,invite:'/?online=pvp&night='+q.id,replay:q.room===undefined?undefined:'/replay/'+q.room});
      }catch{return json(res,404,{error:'Unknown booking'})}
    }
    if (url.pathname === '/claim' && req.method === 'POST') {
      const b = await readBody(req);
      try {
        if (typeof b.signed === 'string') {
          guard(await c.base.getBalance(hostKp.publicKey,'finalized'),clientIp(req),claimBudget);
          const tx = claims.approve(b.signed, hostKp, () => cuts.reserve(clientIp(req), claimBudget));
          cuts.approved(tx,claimBudget,'claim',String(Transaction.from(Buffer.from(tx,'base64')).instructions[0].keys[0].pubkey));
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
          const amount=sessionCost;
          const balance=await c.base.getBalance(hostKp.publicKey,'finalized');
          const tx = offers.approve(b.signed, hostKp, (owner) => {
            if(b.booking && (!nights.promoted(b.booking,String(owner))||!enrollmentHold(b.booking)))throw Error('Replacement pool full or not promoted');
            guard(balance,clientIp(req),b.booking?0:amount);
            cuts.reserve(clientIp(req),amount,owner);
          });
          const owner=Transaction.from(Buffer.from(tx,'base64')).instructions[0].keys;
          cuts.approved(tx,amount,'session',String(owner[3].pubkey),b.booking);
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
      const cost=roomCost(1),balance=await c.base.getBalance(hostKp.publicKey,'finalized'),ip=clientIp(req);
      const enrollment=sessionRent+enrollmentRent+15000;
      const wallet=url.searchParams.get('wallet');
      const estimate=(n:number,fresh:boolean)=>{
        const extra=fresh?n*enrollment:0, room=roomCost(n),net=room.net+extra;
        try{
          guard(balance,ip,net);
          const roster=Array.from({length:n},(_,i)=>({ip,wallet:!i&&wallet?new PublicKey(wallet):P.avatar(P.config,i)}));
          return {net,peak:room.peak+extra,...cuts.quoteRoom(-1,roster,balance-protectedFloat(),Date.now(),extra)};
        }catch(e){return {net,peak:room.peak+extra,available:false,limitingBudget:diagnostic(e)}}
      };
      const fresh=estimate(1,true);
      return json(res,200,{...q,provisional:!wallet,groupAssumption:'Eight fresh wallets on one network, subject to final roster',fresh,returning:estimate(1,false),grouped:estimate(8,true),eightFreshLamports:datedCost.net+8*enrollment,available:fresh.available,measuredLamports:cost.measured,peakLamports:cost.peak,returningLamports:cost.net});
    }
    if (url.pathname === '/health') return json(res, 200, { ok: !!release&&caughtUp&&process.env.CRASHO_PAUSE!=='1', release, treasury:String(treasury.publicKey),rewardRules:{ties:'First private VRF shuffle after points and deliveries',minimumQualifiers:2,podium:[5,3,1],solo:'First three Solo or lone PvP rooms per UTC Week, up to 500 points each, no WEN'}, products: products.health(), host: hostKp.publicKey.toBase58(), program: c.program.programId.toBase58(), baseUrl: BASE_URL, erUrl: ER_URL.replace(/token=[^&]+/, 'token=…'), queue: queue.length, live: rooms.size });
    if (url.pathname === '/rooms') return json(res, 200, { opening:['fresh','returning'].map(cohort=>{
      const times=history.filter(r=>r.timings?.matchedToLiveMs&&((r.timings.freshSeats>0)===(cohort==='fresh'))).map(r=>r.timings!.matchedToLiveMs).sort((a,b)=>a-b);
      const joins=history.filter(r=>r.timings?.joinToLiveMs&&((r.timings.freshSeats>0)===(cohort==='fresh'))).map(r=>r.timings!.joinToLiveMs).sort((a,b)=>a-b);
      return {cohort,fromQueueIncludingBookedWait:{count:joins.length,p50Ms:joins[Math.ceil(joins.length*.5)-1]??null,p95Ms:joins[Math.ceil(joins.length*.95)-1]??null},count:times.length,p50Ms:times[Math.ceil(times.length*.5)-1]??null,p95Ms:times[Math.ceil(times.length*.95)-1]??null}
    }),live: [...rooms.values()].map((r) => r.info), recent: history, recovering: [...recovering.values()] });
    const rates=url.pathname.match(/^\/failures\/(\d+)$/);
    if(rates){
      try{return json(res,200,await proofs.failures(Number(rates[1])))}
      catch{return json(res,503,{error:'Finalized room history unavailable'})}
    }
    const proof=url.pathname.match(/^\/proof\/(\d+)$/);
    if(proof){
      const id=Number(proof[1]);
      if(!Number.isSafeInteger(id)||id<0||id>=Number((await c.config()).rooms))return json(res,404,{error:'Unknown room'});
      const sheet={...(products.sheet(id)??{id,links:[]}),release:roomReleases[id],failureReport:'/failures/'+id};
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
    const pennant=url.pathname.match(/^\/pennant\/(\w{32,44})$/);
    if(pennant)return json(res,200,nights.pennant(String(new PublicKey(pennant[1]))));
    const hm = url.pathname.match(/^\/home\/(\w{32,44})$/);
    if (hm) {
      const owner = new PublicKey(hm[1]), key = P.home(owner);
      const base = await c.base.getAccountInfo(key, 'confirmed');
      const delegated = base?.owner.equals(DELEGATION_PROGRAM);
      const h=base&&await c.currentHome(owner);
      const source=c.readSources.get(String(key));
      if(base&&!(await c.base.getAccountInfo(key,'confirmed'))?.owner.equals(base.owner))throw Error('Home changed layer. Retry.');
      if (!h) return json(res, 404, { error: 'no Home yet: it is created on first play' });
      const rescue = await c.rescueReady(h, delegated, Math.floor(Date.now() / 1000));
      const [wen, claims] = await Promise.all([
        products.wen.balance(h.owner).catch(()=>({error:'WEN balance unavailable'})),
        Promise.allSettled(products.reserveCandidates(String(owner)).map(({id, seat}) =>
          reserveQuote(c, id, seat, undefined, false))),
      ]);
      const reserves = claims.flatMap(x => x.status === 'fulfilled' && x.value.owner === String(owner)
        && x.value.pending > 0 ? [x.value] : []);
      return json(res, 200, { ...h, rescue, wen, source, pennant:nights.pennant(String(owner)),
        reserves, reserveReadIncomplete: claims.some(x => x.status === 'rejected') });
    }
    const wm = url.pathname.match(/^\/week(?:\/(\d+))?$/);
    if (wm) {
      const n = wm[1] ? Number(wm[1]) : weekOf(Math.floor(Date.now() / 1000));
      const w = await c.week(n);
      if(w){
        const solo=await c.week(n+1e9),soar=await products.ranks.top(n).catch(()=>null);
        const totals=await c.base.getMultipleAccountsInfo(w.top.map(x=>P.total(x.owner,n)),'finalized');
        const reconciliation=w.top.map((x,i)=>{
          const d=totals[i]?.data,submitted=d?.readUInt32LE(20),settled=d?.readUInt32LE(16);
          const score=soar?.rows.find(r=>r.owner===String(x.owner))?.points;
          return {owner:String(x.owner),score,submitted,settled,matched:!!d&&submitted===settled&&x.points===score};
        });
        return json(res,200,{...w,source:c.readSources.get(String(P.week(n))),solo,soar,reconciliation,coverage:{week:'CRASHO settlements',soar:'Policy submissions from room 112',completeFromWeek:2972}});
      }
      return json(res, 404, { error: `week ${n} not opened` });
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
    if(j>=0){const [t]=eventQueue.splice(j,1);nights.checkIn(t.booking!,String(t.wallet),false)}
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
        if(night.start>Date.now()/1000+1800||night.start<=Date.now()/1000)throw Error('Check-in closed');
        verifySession(wallet,signer,token,night.start+360);
        nights.checkIn(night.id,String(wallet),true);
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
let checking=false;
async function checkOpenings(){
  if(checking||starting)return;
  checking=true;
  try{
    for(const h of cuts.pending()){
      if(!h.opening&&!h.signatures.length){cuts.cancelUnsent(h.id);continue}
      if(h.closed||rooms.has(h.id)||recovering.get(h.id)?.release==='recovering'||!h.opening)continue;
      try{
        const verdict=await openingStatus(c,h.opening,h.id);
        if(verdict==='pending')continue;
        if(typeof verdict==='number'){
          cuts.retire(h.id,h.opening.signature,verdict);
          if(h.opening.booking)nights.cancel(h.opening.booking,true);
          continue;
        }
        const by=await scope.run({id:h.id},()=>host.recover(h.id));
        if(by==='never started'&&h.opening.booking)nights.cancel(h.opening.booking);
        recovering.delete(h.id);persist();cuts.close(h.id);
        void proofs.build(h.id).catch(()=>{});
      }catch(e){log('ALERT unresolved opening',h.id,diagnostic(e))}
    }
  }finally{checking=false}
}
await checkOpenings();
setInterval(checkOpenings,20000);
for(const q of nights.all()){
  if(q.status==='scheduled')nights.cancel(q.id);
  if(q.status==='bound'&&q.room!==undefined&&!products.sheet(q.room)?.results&&!recovering.has(q.room)&&!cuts.pending().some(h=>h.opening?.booking===q.id)&&!await c.base.getAccountInfo(P.room(q.room)))nights.cancel(q.id);
}
setInterval(()=>products.ranks.ensureWeeks().catch(e=>log('SOAR Week',diagnostic(e))),3600000);
const work=()=>products.flush().catch(e=>log('Settlement products',diagnostic(e)));
void work();
setInterval(work,15000);
server.listen(PORT, () => log(`CRASHO server on :${PORT} · host ${hostKp.publicKey.toBase58()} · rollup ${ER_URL.split('?')[0]}`));
