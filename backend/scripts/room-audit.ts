import assert from 'node:assert/strict';
import { Connection, PublicKey } from '@solana/web3.js';
import { P, PROGRAM_ID, DELEGATION_PROGRAM, VRF_QUEUE } from '../sdk/src/index.ts';
import { execution } from '../sdk/src/hydra.ts';
import { checkApproval } from '../sdk/src/manifest.ts';
import { roster } from '../sdk/src/roster.ts';
import { verifyAwards } from '../sdk/src/awards.ts';
import { scopedEvents } from '../server/src/evidence.ts';
import idl from '../sdk/src/idl/crasho.json' with { type: 'json' };
import bs58 from 'bs58';
import { baseUrl, erUrl, server } from './guest.ts';

import { rate, signatures, receipt } from '../server/src/failure-rate.ts';
export { rate, strayCallback, thresholds } from '../server/src/failure-rate.ts';
export async function auditRoom(id: number, seats: number) {
  const room = P.room(id),
    base = new Connection(baseUrl, 'finalized');
  const report = await rate(id);
  console.log('All finalized Room transactions', report);
  const baseTxs: any[] = [];
  const [history, avatars, secret] = await Promise.all([
    signatures(baseUrl, room),
    signatures(erUrl, P.avatar(room, 0)),
    signatures(erUrl, P.secret(room)),
  ]);
  const executions: { signature: string; name: string; slot: number; source: string }[] = [];
  const contests: {
    signature: string;
    slot: number;
    id: number;
    listing: number;
    creature: number;
    action: number;
    seat: number;
    from: number;
  }[] = [];
  let ranks: number[] | undefined, transitions: number | undefined;
  function recordDrop(signature: string, slot: number, body: Buffer) {
    assert.equal(body.length, 15);
    const [id, listing, creature, action, seat, from] = body;
    contests.push({ signature, slot, id, listing, creature, action, seat, from });
  }
  const defs = new Map(idl.instructions.map((x) => [Buffer.from(x.discriminator).toString('hex'), x]));
  const calls = async (url: string, s: string) => {
    const t = await receipt(url, s);
    if (url === baseUrl) baseTxs.push(t);
    const m = t.transaction.message,
      keys = m.accountKeys;
    const hits: string[] = [];
    for (const [i, parent] of m.instructions.entries()) {
      for (const ix of [
        parent,
        ...(t.meta.innerInstructions?.find((x: any) => x.index === i)?.instructions ?? []),
      ]) {
        if (keys[ix.programIdIndex] !== String(PROGRAM_ID)) continue;
        const def = defs.get(Buffer.from(bs58.decode(ix.data)).subarray(0, 8).toString('hex'));
        if (!def || keys[ix.accounts[def.accounts.findIndex((x) => x.name === 'room')]] !== String(room))
          continue;
        if (def.name === 'settle_room')
          assert(
            ix !== parent && keys[parent.programIdIndex] === String(DELEGATION_PROGRAM),
            'Expected settlement CPI',
          );
        if (!t.meta.err && ['tick', 'bell', 'crank_reseed', 'arm_bell', 'start_room'].includes(def.name)) {
          const source = execution(t, room, i, def.name);
          assert.equal(
            source,
            ['start_room', 'arm_bell'].includes(def.name) ? 'host' : 'eHydra',
            'Unverified scheduler ' + s,
          );
          executions.push({ signature: s, name: def.name, slot: t.slot, source: source! });
        }
        hits.push(def.name);
      }
    }
    return { hits, events: scopedEvents(t.meta.logMessages, room), err: t.meta.err, s };
  };
  const settlements: string[] = [],
    bells: string[] = [];
  let ticks = 0,
    points: number[] = [],
    deliveries: number[] = [];
  for (const [s, row] of history)
    if (!row.err) {
      const t = await calls(baseUrl, s);
      for (const h of t.hits) if (h === 'settle_room') settlements.push(s);
    }
  const list = [...new Set([...avatars.keys(), ...secret.keys()])];
  for (let i = 0; i < list.length; i += 6) {
    const batch = await Promise.all(list.slice(i, i + 6).map((s) => calls(erUrl, s)));
    for (const t of batch) {
      if (t.hits.includes('tick')) {
        assert(!t.err && secret.has(t.s), 'Rejected tick');
        ticks++;
      }
      if (!t.err && t.hits.includes('tick'))
        for (const e of t.events) if (e.name === 'DropAction') recordDrop(t.s, secret.get(t.s)!.slot, e.body);
      if (!t.err && t.hits.includes('bell') && t.events.some((e) => e.name === 'GameOver')) {
        const tie = t.events.find((e) => e.name === 'TieOrder');
        ranks = tie && [...tie.body];
        transitions = t.events.find((e) => e.name === 'DropSummary')?.body[0];
      }
      if (!t.err && t.hits.includes('bell'))
        for (const e of t.events)
          if (e.name === 'GameOver') {
            assert.equal(e.body.length, 113);
            bells.push(t.s);
            deliveries = Array.from({ length: 8 }, (_, i) => e.body.readUInt16LE(97 + 2 * i));
            points = Array.from({ length: 8 }, (_, i) => e.body.readUInt32LE(1 + 4 * i));
          }
    }
  }
  assert.equal(settlements.length, 1);
  assert.equal(bells.length, 1);
  assert.equal(ticks, 600);
  const a = await base.getAccountInfo(P.awards(room));
  assert(a?.data[48] === 3);
  const { owners, signers, host, open, settlement, release } = roster(id, baseTxs);
  if (a.data.length === 545) {
    assert(ranks && transitions !== undefined, 'Missing v5 Bell evidence');
    const m = await fetch(server + '/release/' + id, { signal: AbortSignal.timeout(10000) }).then((r) =>
      r.json(),
    );
    await checkApproval(base, m, undefined, { id, open: open.slot, settle: settlement.slot, release });
  }
  const awards = await verifyAwards(
    id,
    { points, deliveries, ranks },
    Number(a.data.readBigUInt64LE(40)),
    owners,
  );
  assert.equal(awards.length, seats);
  const homes = await base.getMultipleAccountsInfo(awards.map((x) => P.home(new PublicKey(x.owner))));
  for (const [i, x] of awards.entries()) {
    const home = homes[i];
    assert(
      home?.owner.equals(PROGRAM_ID) &&
        home.data.subarray(8, 40).equals(new PublicKey(x.owner).toBuffer()) &&
        home.data.subarray(40, 72).equals(Buffer.alloc(32)),
    );
    assert(x.qualified && x.attended && x.ranked && (!x.units || x.paid) && x.delta === points[i]);
  }
  assert.deepEqual(
    awards
      .map((x) => x.units)
      .filter(Boolean)
      .sort(),
    [1, 3, 5],
  );
  const actions: { signature: string; slot: number; seat: number; name: string; signer: string }[] = [];
  const roomHistory = await signatures(erUrl, room);
  const start = executions.find((x) => x.name === 'start_room')?.slot;
  const bell = executions.find((x) => x.name === 'bell' && x.signature === bells[0])?.slot;
  assert(start && bell && bell > start);
  const play = [...roomHistory.values()].filter((row) => row.slot >= start && row.slot <= bell);
  const liveFailures = {
    total: play.length,
    failed: play.filter((r) => r.err).length,
    from: start,
    through: bell,
  };
  const sigs = Array.from(roomHistory.entries())
    .filter(([s, x]) => !x.err && !secret.has(s))
    .reverse();
  for (let i = 0; i < sigs.length; i += 6) {
    const rows = await Promise.all(sigs.slice(i, i + 6).map(([s]) => receipt(erUrl, s)));
    for (const t of rows) {
      const m = t.transaction.message;
      for (const e of scopedEvents(t.meta.logMessages, room))
        if (e.name === 'DropAction') recordDrop(t.transaction.signatures[0], t.slot, e.body);
      for (const ix of m.instructions) {
        if (m.accountKeys[ix.programIdIndex] !== String(PROGRAM_ID)) continue;
        const def = defs.get(Buffer.from(bs58.decode(ix.data)).subarray(0, 8).toString('hex'));
        if (
          !def ||
          !['step', 'grab', 'place', 'yoink_start', 'yoink_finish', 'lock', 'tag'].includes(def.name)
        )
          continue;
        const account = (name: string) =>
          m.accountKeys[ix.accounts[def.accounts.findIndex((a) => a.name === name)]];
        const seat = P.avatars(room).findIndex((a) => String(a) === account('avatar'));
        if (
          seat < 0 ||
          account('room') !== String(room) ||
          !m.accountKeys.slice(0, m.header.numRequiredSignatures).includes(account('signer'))
        )
          continue;
        const signer = account('signer');
        assert([signers[seat] ?? host, owners[seat]].includes(signer), 'Unexpected seat signer');
        actions.push({ signer, signature: t.transaction.signatures[0], slot: t.slot, seat, name: def.name });
      }
    }
  }
  const crank = executions.filter((e) => e.name === 'tick').sort((a, b) => a.slot - b.slot);
  if (transitions !== undefined) assert.equal(contests.length, transitions, 'Missing drop transitions');
  const contested = contests.some((c) => {
    if (c.action !== 1) return false;
    const chain = contests.filter(
      (d) => d.id === c.id && d.listing === c.listing && d.creature === c.creature,
    );
    const steal = chain.find((d) => d.action === 2 && d.from === c.seat && d.slot >= c.slot);
    return (
      chain.some((d) => d.action === 0 && d.slot <= c.slot) &&
      chain.some(
        (d) => d.action === 3 && d.seat === (steal?.seat ?? c.seat) && d.slot >= (steal?.slot ?? c.slot),
      )
    );
  });
  const sustained =
    contested &&
    owners.every(
      (_, seat) =>
        actions.some((a) => a.seat === seat && a.slot < crank[180].slot) &&
        actions.some((a) => a.seat === seat && a.slot > crank[420].slot),
    ) &&
    actions.some((a) => a.seat < seats && ['yoink_finish', 'lock', 'tag'].includes(a.name)) &&
    (seats === 8 || actions.some((a) => a.seat >= seats && a.name === 'step'));
  return {
    report,
    liveFailures,
    contested,
    contests,
    sustained,
    actions,
    executions,
    ticks,
    bells,
    settlements,
    detached: homes.length,
    points,
    awards,
  };
}
