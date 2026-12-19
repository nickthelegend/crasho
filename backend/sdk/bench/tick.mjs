// Local-validator only. Serialize the real IDL, preload accounts at genesis and simulate (never send).
import {
  Keypair,
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
  ComputeBudgetProgram,
  SYSVAR_INSTRUCTIONS_PUBKEY,
  SYSVAR_SLOT_HASHES_PUBKEY,
} from '@solana/web3.js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import idl from '../src/idl/crasho.json' with { type: 'json' };
const id = new PublicKey(idl.address),
  crank = new PublicKey('Crank11111111111111111111111111111111111111');
const dir = process.argv[2],
  generate = !!dir;
const key = (i) => new PublicKey(Buffer.alloc(32, i % 256).fill(Math.floor(i / 256), 0, 1));
function encode(t, v) {
  if (t.array) return Buffer.concat(Array.from({ length: t.array[1] }, (_, i) => encode(t.array[0], v?.[i])));
  if (t.defined)
    return Buffer.concat(
      idl.types.find((d) => d.name === t.defined.name).type.fields.map((f) => encode(f.type, v?.[f.name])),
    );
  if (t === 'pubkey') return (v || PublicKey.default).toBuffer();
  const n = t === 'bool' ? 1 : +t.slice(1) / 8,
    b = Buffer.alloc(n);
  if (n === 8) b.writeBigInt64LE(BigInt(v || 0));
  else if (t.startsWith('u')) b.writeUIntLE(+v || 0, 0, n);
  else b.writeIntLE(+v || 0, 0, n);
  return b;
}
function save(name, addr, v) {
  if (generate) {
    const data = Buffer.concat([
      Buffer.from(idl.accounts.find((a) => a.name === name).discriminator),
      encode({ defined: { name } }, v),
      Buffer.alloc(name === 'RoomSecret' ? 866 : 0),
    ]);
    writeFileSync(
      dir + '/' + addr + '.json',
      JSON.stringify({
        pubkey: String(addr),
        account: {
          data: [data.toString('base64'), 'base64'],
          executable: false,
          owner: String(id),
          lamports: 1e9,
          rentEpoch: 0,
        },
      }),
    );
  }
  return addr;
}
function pda(name, v, ...extra) {
  const [addr, bump] = PublicKey.findProgramAddressSync(
    [Buffer.from(name === 'RoomSecret' ? 'secret' : name.toLowerCase()), ...extra],
    id,
  );
  return save(name, addr, { ...v, bump });
}
const now = Number(process.env.TICK_TIME),
  arr = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
if (!now) throw Error('Set TICK_TIME to the validator clock target');
if (generate) mkdirSync(dir, { recursive: true });
const ring = (n, head) => arr(n, (i) => head - ((head - i) % n));
const buckets = ring(13, Math.floor(now / 5));
const payer = Keypair.fromSeed(Buffer.alloc(32, 111));
const keeper = pda('Keeper', {}),
  config = pda('Config', { er_vrf_queue: key(999), slot_ms: 500, host: payer.publicKey }),
  market = pda('Market', {
    px: arr(33, () => 100000),
    ts: arr(33, () => now),
    sol: ring(301, now).map((v) => 100000 + (v % 2) * 5),
    sol_sec: ring(301, now),
    bucket: arr(33, () => buckets.map(() => 100000)),
    bucket_no: arr(33, () => buckets),
  });
const executor = PublicKey.findProgramAddressSync([Buffer.from('crank-executor'), keeper.toBuffer()], crank)[0];
const rpc = new Connection('http://127.0.0.1:18991', 'processed');
const clock = new PublicKey('SysvarC1ock11111111111111111111111111111111');
if (!generate) {
  for (;;) {
    const t = Number((await rpc.getAccountInfo(clock)).data.readBigInt64LE(32));
    if (Date.now() / 1000 > now + 15) throw Error('Validator clock timed out');
    if (t > now) throw Error('Validator started late');
    if (t === now) break;
    await new Promise((r) => setTimeout(r, 35));
  }
}
// Simulate closure separately to check the reviewable base-chain log survives account reclamation.
const roomNumber = Buffer.alloc(8);
roomNumber.writeUInt32LE(12345);
const closed = pda('Room', { status: 4, id: 12345 }, roomNumber);
const secretKey = pda('RoomSecret', { room: closed }, closed.toBuffer());
const fixture = Buffer.from(readFileSync(new URL('./replay-v1.hex', import.meta.url), 'utf8').trim(), 'hex');
fixture.set(closed.toBytes(), 8);
fixture[245] = 1;
fixture[246] = 1;
if (generate) {
  const file = dir + '/' + secretKey + '.json';
  const account = JSON.parse(readFileSync(file, 'utf8'));
  account.account.data[0] = fixture.toString('base64');
  writeFileSync(file, JSON.stringify(account));
}
let i = 1;
for (const humans of [1, 8])
  for (const phase of [
    'income',
    'listing',
    'liquidate',
    'sweep',
    'rain',
    'siren',
    'collision',
    'incomeCollision',
  ]) {
    const room = key(i++),
      avatars = arr(8, (seat) =>
        save('Avatar', key(i++), {
          room,
          seat,
          bot: seat >= humans,
          x: 0,
          z: -1000,
          carrying: 3,
          carry: [1, 2, 3],
        }),
      );
    const homes = arr(8, (seat) =>
      save('Home', key(i++), {
        seat,
        in_room: room,
        bot: seat >= humans,
        cycle: 3,
        cold: [4, 23],
        upgrades: [2, 2, 2, 2],
        pads: arr(12, (k) => ({
          creature: ((seat * 12 + k) % 64) + 1,
          held_since: k === 11 ? 1 : now - 100,
          lev: k === 0 && seat < humans ? 10 : 0,
          lev_until: now + 100,
          lev_entry: ['liquidate', 'collision', 'incomeCollision'].includes(phase) ? 120000 : 100000,
        })),
      }),
    );
    const listing = ['listing', 'collision'].includes(phase),
      sweep = ['sweep', 'collision', 'incomeCollision'].includes(phase);
    save('Room', room, {
      id: i,
      humans,
      homes,
      ticks: listing ? 0 : 1,
      status: 2,
      started: now - 65,
      ends_at: now + 300,
      last_income: now - 3,
      next_listing: listing ? now - 4 : now + 50,
      crashes: 1,
      crash_at: sweep ? now - 6 : phase === 'siren' ? now : now + 30,
      crash_end: sweep ? now + 12 : 0,
      rain_start: ['rain', 'collision', 'incomeCollision'].includes(phase) ? now - 8 : 0,
    });
    const secret = pda('RoomSecret', { room, seed: Array(32).fill(11) }, room.toBuffer());
    if (generate) continue;
    const keys = [
      payer.publicKey,
      executor,
      id,
      keeper,
      config,
      room,
      market,
      secret,
      SYSVAR_INSTRUCTIONS_PUBKEY,
      key(999),
      new PublicKey('Magic11111111111111111111111111111111111111'),
      PublicKey.findProgramAddressSync([Buffer.from('identity')],id)[0],
      new PublicKey('Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz'),
      SYSVAR_SLOT_HASHES_PUBKEY,
      PublicKey.default,
      ...avatars,
      ...homes,
    ].map((pubkey, j) => ({
      pubkey,
      isWritable: [0,3,5,7,9].includes(j) || j >= 15,
      isSigner: !j,
    }));
    const tx = new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: Number(process.env.CU_LIMIT || 400000),
      }),
      new TransactionInstruction({
        programId: crank,
        keys,
        data: Buffer.from(idl.instructions.find((a) => a.name === 'tick').discriminator),
      }),
    );
    const v = (await rpc.simulateTransaction(tx, [payer])).value,
      logs = v.logs || [];
    const events = logs
      .filter((l) => l.startsWith('Program data:'))
      .map(
        (l) =>
          idl.events.find((e) =>
            Buffer.from(e.discriminator).equals(Buffer.from(l.slice(14), 'base64').subarray(0, 8)),
          )?.name,
      );
    const count = (name) => events.filter((x) => x === name).length;
    const row = {
      humans,
      phase,
      cu: Number(logs.find((l) => l.startsWith('Program ' + id + ' consumed'))?.split(' ')[3]),
      total: v.unitsConsumed,
      liquidations: count('Liquidated'),
      sweeps: count('Swept'),
      refills: count('Listed'),
      owned: count('Owned'),
      err: v.err,
    };
    console.log(JSON.stringify(row));
    if (
      v.err ||
      !row.cu ||
      row.sweeps !== (sweep ? 8 : 0) ||
      row.refills !== Number(listing) ||
      row.liquidations !== (['collision', 'liquidate', 'incomeCollision'].includes(phase) ? humans : 0)
    ) {
      console.error(logs);
      process.exitCode = 1;
    }
  }
if (generate)
  writeFileSync(
    dir + '/payer.json',
    JSON.stringify({
      pubkey: String(payer.publicKey),
      account: {
        data: ['', 'base64'],
        executable: false,
        owner: String(PublicKey.default),
        lamports: 1e9,
        rentEpoch: 0,
      },
    }),
  );

if (!generate) {
  if (Number((await rpc.getAccountInfo(clock)).data.readBigInt64LE(32)) !== now)
    throw Error('Clock advanced. Repeat the bench.');
  if (process.env.CHECK_RECEIPT) {
    const avatars = arr(
      8,
      (i) => PublicKey.findProgramAddressSync([Buffer.from('avatar'), closed.toBuffer(), Buffer.from([i])], id)[0],
    );
    const keys = [payer.publicKey, config, closed, secretKey, ...avatars].map((pubkey, i) => ({
      pubkey,
      isSigner: i === 0,
      isWritable: i !== 1,
    }));
    const discriminator = idl.instructions.find((x) => x.name === 'close_room').discriminator;
    const tx = new Transaction().add(
      new TransactionInstruction({
        programId: id,
        keys,
        data: Buffer.concat([Buffer.from(discriminator), roomNumber]),
      }),
    );
    const v = (await rpc.simulateTransaction(tx, [payer])).value;
    const log = 'Program data: ' + Buffer.from('crasho-v1').toString('base64') + ' ' + fixture.toString('base64');
    if (v.err || !v.logs.includes(log)) throw Error(JSON.stringify(v.logs));
    console.error('Verified CloseRoom log, ' + fixture.length + ' bytes, ' + v.unitsConsumed + ' CU');
  }
}
