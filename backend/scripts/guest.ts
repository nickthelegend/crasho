// Operator smoke tests use the same sponsored session, queue challenge and seat consent as a browser.
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import WebSocket from 'ws';
import { CrashoClient, P, PROGRAM_ID, queueMessage, type Seat } from '../sdk/src/index.ts';

export const server = (process.env.CRASHO_SERVER || 'https://crasho.201-18-198-162.sslip.io').replace(
  /\/$/,
  '',
);
export const baseUrl = 'https://rpc.magicblock.app/devnet';
export const erUrl = 'https://devnet-tee.magicblock.app';
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const identity = (key: Keypair) => ({
  owner: key.publicKey,
  async sign(tx: Transaction) {
    tx.partialSign(key);
    return tx;
  },
});

export async function guest(key: Keypair) {
  const user = identity(key);
  const health = await (await fetch(server + '/health', { signal: AbortSignal.timeout(10000) })).json();
  if (health.program !== String(PROGRAM_ID)) throw Error('Unexpected program');
  const session = await CrashoClient.sponsoredSession(server, baseUrl, user.owner, async (tx) => {
    if (tx.feePayer?.equals(user.owner) || String(tx.feePayer) !== health.host)
      throw Error('Session sponsor mismatch');
    return user.sign(tx);
  });
  const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: session.signer });
  const { host } = await c.config();
  if (String(host) !== health.host) throw Error('Host mismatch');
  return { session, c, host };
}

export async function join(g: Awaited<ReturnType<typeof guest>>, roster: string[], night?: string) {
  const mode = roster.length === 1 ? 'bots' : 'pvp';
  const { session, c, host } = g;
  const { owner, signer } = session;
  const ws = new WebSocket(server.replace(/^http/, 'ws') + '/mm');
  const send = (v: object) => ws.send(JSON.stringify(v));
  const match = await new Promise<{ roomId: number; seat: number }>((resolve, reject) => {
    const timer = setTimeout(() => ws.terminate(), night ? 600000 : 200000);
    ws.once('close', () => {
      clearTimeout(timer);
      reject(Error('Matchmaking disconnected'));
    });
    ws.once('error', reject);
    ws.once('open', () => send({ type: 'queue', wallet: owner, signer: signer.publicKey, mode }));
    let players: string[] | undefined,
      approved = false;
    ws.on('message', async (raw) => {
      try {
        const m = JSON.parse(String(raw));
        if (m.type === 'error') throw Error(m.message);
        if (m.type === 'challenge')
          send({
            type: 'proof',
            signature: bs58.encode(
              nacl.sign.detached(queueMessage(owner, signer.publicKey, mode, m.nonce), signer.secretKey),
            ),
          });
        if (m.type === 'matched') {
          if (night && m.sponsor?.id !== night) throw Error('Wrong scheduled booking');
          if ([...m.players].sort().join() !== [...roster].sort().join())
            throw Error('Unexpected room roster');
          players = m.players;
        }
        if (m.type === 'join' && players && !approved) {
          approved = true;
          send({ type: 'consent', signature: await c.signJoin(session, m, host, mode, players) });
        }
        if (m.type === 'match' && approved && players?.[m.seat] === String(owner)) resolve(m);
      } catch (err) {
        reject(err);
      }
    });
  }).finally(() => ws.close());
  const room = P.room(match.roomId);
  const me: Seat = { room, home: P.home(owner), seat: match.seat, session };
  for (let i = 0; i < 120; i++) {
    const r = await c.room(room);
    if (
      r?.status === 'live' &&
      r.winner !== 255 &&
      r.players[me.seat].equals(owner) &&
      r.humans === roster.length
    )
      return { c, me, id: match.roomId, end: r.endsAt };
    await sleep(1000);
  }
  throw Error('Room did not start');
}
