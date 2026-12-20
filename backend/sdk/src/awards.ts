import { Buffer } from 'buffer';
import { PublicKey, Connection } from '@solana/web3.js';
import { P, PROGRAM_ID } from './index.ts';
import { sha256 } from '@noble/hashes/sha2';
import bs58 from 'bs58';
type Ix = { programIdIndex: number; accounts: number[]; data: string };
type Tx = {
  transaction: { signatures: string[]; message: { accountKeys: string[]; instructions: Ix[] } };
  meta: { innerInstructions?: { index: number; instructions: Ix[] }[] };
};

const token = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const soar = new PublicKey('SoarNNzwQHMwcfdkdLc6kvbkoMSxcHy89gTHrjhJYkk');
const ataProgram = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
const disc = (name: string) => Buffer.from(sha256(Buffer.from(name))).subarray(0, 8);
const devnet = 'https://rpc.magicblock.app/devnet';
type Balance = {
  accountIndex: number;
  owner: string;
  mint: string;
  uiTokenAmount: { amount: string; decimals: number };
};
const key = (b: Buffer, i: number) => new PublicKey(b.subarray(i, i + 32));
const pda = (program: PublicKey, ...seeds: Buffer[]) => PublicKey.findProgramAddressSync(seeds, program)[0];
export async function verifyAwards(
  id: number,
  bell: { points: number[]; deliveries?: number[]; ranks?: number[] },
  week: number,
  owners?: string[],
) {
  const rpc = new Connection(devnet, 'finalized'),
    room = P.room(id),
    proof = P.awards(room);
  const [a, p] = await rpc.getMultipleAccountsInfo([proof, P.policy]);
  if (
    !a?.owner.equals(PROGRAM_ID) ||
    !p?.owner.equals(PROGRAM_ID) ||
    !a.data.subarray(0, 8).equals(disc('account:Entitlements')) ||
    !p.data.subarray(0, 8).equals(disc('account:Policy')) ||
    !key(a.data, 8).equals(room) ||
    a.data.readBigUInt64LE(40) !== BigInt(week) ||
    ![1, 3, 4].includes(a.data[48])
  )
    throw Error('Award account mismatch');
  const game = key(p.data, 8),
    mint = key(p.data, 40),
    n = Buffer.alloc(8);
  if (
    String(game) !== '8kVCoYvHH5iLx5cyerKYxsW4eneMEREfFARnPmXUh7DU' ||
    String(mint) !== 'EXH7RRBikastpFnqNP5fUBwCtXFHRRQm1cpYe3xRkqCG'
  )
    throw Error('Wrong product policy');
  n.writeBigUInt64LE(BigInt(week) - p.data.readBigUInt64LE(72) + p.data.readBigUInt64LE(80));
  const board = pda(soar, Buffer.from('leaderboard'), game.toBuffer(), n);
  const rows = Array.from({ length: 8 }, (_, seat) => {
    const b = a.data.subarray(49 + 54 * seat);
    return {
      seat,
      owner: key(b, 0),
      position: b[32],
      delta: b.readUInt32LE(33),
      total: b.readBigUInt64LE(37),
      sequence: b.readUInt32LE(45),
      badges: b[49],
      units: b[50],
      qualified: !!b[51],
      attended: !!b[52],
      consumed: b[53],
    };
  }).filter((x) => !x.owner.equals(PublicKey.default));
  const eligible = rows.filter((r) => r.qualified).length;
  if (!rows.length || (owners && rows.length !== owners.length)) throw Error('Award roster mismatch');
  const ranks = a.data.length >= 497 ? [...a.data.subarray(489, 497)] : undefined;
  if (
    ranks &&
    (ranks.slice().sort().join() !== '0,1,2,3,4,5,6,7' || (bell.ranks && ranks.join() !== bell.ranks.join()))
  )
    throw Error('Incorrect VRF order');
  const podium = rows
    .filter((r) => r.qualified)
    .sort(
      (x, y) =>
        bell.points[y.seat] - bell.points[x.seat] ||
        (bell.deliveries?.[y.seat] ?? 0) - (bell.deliveries?.[x.seat] ?? 0) ||
        (ranks?.[x.seat] ?? x.seat) - (ranks?.[y.seat] ?? y.seat),
    );
  if ((a.data[48] === 4 && rows.length !== 1) || (a.data[48] === 3 && rows.length < 2))
    throw Error('Incorrect reward board');
  for (const [i, r] of rows.entries()) {
    if (bell.deliveries && a.data[48] !== 1) {
      const qualifies = bell.points[i] > 0 && (bell.deliveries[i] > 0 || !!(r.badges & 8));
      if (r.qualified !== qualifies || r.units !== (eligible >= 2 ? ([5, 3, 1][podium.indexOf(r)] ?? 0) : 0))
        throw Error('Podium mismatch');
    }
    const points = bell.points[i],
      expected =
        a.data[48] === 1
          ? points
          : a.data[48] === 4
            ? r.qualified && r.sequence <= 3
              ? Math.min(500, points)
              : 0
            : eligible >= 2 && r.qualified
              ? points
              : 0;
    if (
      i !== r.seat ||
      i !== r.position ||
      !r.sequence ||
      r.delta !== expected ||
      (owners && String(r.owner) !== owners[i])
    )
      throw Error('Award delta or seat mismatch');
  }
  // The journal is optional. Discover final Redeems from the immutable room receipt.
  const sigs: { signature: string; err: unknown }[] = [];
  for (;;) {
    const page = await rpc.getSignaturesForAddress(
      proof,
      { limit: 1000, before: sigs.at(-1)?.signature },
      'finalized',
    );
    if (page.length && sigs.at(-1)?.signature === page.at(-1)?.signature) throw Error('Stale award cursor');
    sigs.push(...page);
    if (page.length < 1000) break;
  }
  const txs: Tx[] = [];
  for (const row of sigs.filter((r) => !r.err)) {
    const res = await fetch(devnet, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getTransaction',
        params: [row.signature, { commitment: 'finalized', maxSupportedTransactionVersion: 1 }],
      }),
    });
    const t = (await res.json()).result;
    if (t?.meta && !t.meta.err && t.transaction.signatures[0] === row.signature) txs.push(t);
  }
  return Promise.all(
    rows.map(async (r) => {
      const player = pda(soar, Buffer.from('player'), r.owner.toBuffer()),
        entry = pda(soar, Buffer.from('player-scores-list'), player.toBuffer(), board.toBuffer());
      const ata = pda(ataProgram, r.owner.toBuffer(), token.toBuffer(), mint.toBuffer());
      let paid = '',
        ranked = '',
        payments = 0,
        submissions = 0;
      for (const t of txs) {
        const m = t.transaction.message,
          keys = m.accountKeys;
        for (const [index, ix] of m.instructions.entries()) {
          if (
            keys[ix.programIdIndex] !== String(PROGRAM_ID) ||
            keys[ix.accounts[1]] !== String(P.policy) ||
            keys[ix.accounts[2]] !== String(proof)
          )
            continue;
          const b = Buffer.from(bs58.decode(ix.data));
          if (b.length !== 10 || !b.subarray(0, 8).equals(disc('global:redeem')) || b[8] !== r.seat) continue;
          for (const inner of t.meta.innerInstructions?.find((g) => g.index === index)?.instructions ?? []) {
            const data = Buffer.from(bs58.decode(inner.data)),
              accounts = inner.accounts.map((i) => keys[i]);
            if (
              b[9] === 1 &&
              r.units &&
              r.consumed & 2 &&
              keys[inner.programIdIndex] === String(token) &&
              accounts[1] === String(ata) &&
              accounts[0] ===
                String(pda(ataProgram, P.policy.toBuffer(), token.toBuffer(), mint.toBuffer())) &&
              accounts[2] === String(P.policy) &&
              data[0] === 3 &&
              data.readBigUInt64LE(1) === BigInt(r.units)
            ) {
              const amount = (rows: Balance[]) =>
                rows.find(
                  (v) =>
                    keys[v.accountIndex] === String(ata) &&
                    v.owner === String(r.owner) &&
                    v.mint === String(mint) &&
                    v.uiTokenAmount.decimals === 0,
                )?.uiTokenAmount.amount;
              const meta = t.meta as Tx['meta'] & {
                preTokenBalances: Balance[];
                postTokenBalances: Balance[];
              };
              if (
                BigInt(amount(meta.postTokenBalances) ?? '-1') -
                  BigInt(amount(meta.preTokenBalances) ?? '0') ===
                BigInt(r.units)
              ) {
                paid = t.transaction.signatures[0];
                payments++;
              }
            }
            if (
              !b[9] &&
              r.consumed & 1 &&
              keys[inner.programIdIndex] === String(soar) &&
              accounts[1] === String(P.policy) &&
              accounts[4] === String(board) &&
              accounts[5] === String(entry) &&
              data.subarray(0, 8).equals(disc('global:submit_score')) &&
              data.readBigUInt64LE(8) === r.total
            ) {
              const [list, counter] = await rpc.getMultipleAccountsInfo([entry, P.total(r.owner, week)]);
              if (
                list?.owner.equals(soar) &&
                counter?.owner.equals(PROGRAM_ID) &&
                counter.data.subarray(0, 8).equals(disc('account:OwnerWeek')) &&
                counter.data.readUInt32LE(20) >= r.sequence &&
                (r.sequence === 1 ||
                  list.data.readBigUInt64LE(78 + 16 * (r.sequence - 2)) + BigInt(r.delta) === r.total) &&
                key(list.data, 8).equals(player) &&
                key(list.data, 40).equals(board) &&
                list.data.readUInt32LE(74) >= r.sequence &&
                list.data.readBigUInt64LE(78 + 16 * (r.sequence - 1)) === r.total
              ) {
                ranked = t.transaction.signatures[0];
                submissions++;
              }
            }
          }
        }
      }
      if (payments > 1 || submissions > 1) throw Error('Duplicate award');
      return {
        ...r,
        owner: String(r.owner),
        total: String(r.total),
        paid,
        ranked,
        unlockAt: a.data.length >= 489 ? Number(a.data.readBigInt64LE(481)) : undefined,
        solo: a.data[48] === 4,
        ata: String(ata),
        entry: String(entry),
      };
    }),
  );
}
