import { Buffer } from 'buffer'
import { roster, tieRanks } from '../../../backend/sdk/src/roster.ts'
import { checkApproval, type Manifest } from '../../../backend/sdk/src/manifest.ts'
import bs58 from 'bs58'
import { sha256 } from '@noble/hashes/sha2'
import { Connection, PublicKey } from '@solana/web3.js'
import { P, PROGRAM_ID, DELEGATION_PROGRAM } from '@crasho/sdk'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import { check, verifyWindow, parseTrace, prefix, rulesFor, type RecordV1 } from './draw'

import { scopedData, eventBody, gameOver, roomLinks, type Link } from './receipts'
import { callbacks, requireSeeds, type Receipt, type Tx } from './oracle'

const base = 'https://rpc.magicblock.app/devnet'
const tee = 'https://devnet-tee.magicblock.app'
const replayServer = () =>
  (
    import.meta.env?.VITE_CRASHO_SERVER ||
    (typeof window === 'undefined' && typeof process !== 'undefined' && process.env.CRASHO_SERVER) ||
    'http://localhost:8787'
  ).replace(/\/$/, '')
const disc = (name: string) =>
  Buffer.from(
    [...idl.accounts, ...idl.events, ...idl.instructions].find((a) => a.name === name)!.discriminator,
  )
const events = new Map(idl.events.map((e) => [Buffer.from(e.discriminator).toString('hex'), e.name]))
async function rpc<T>(url: string, method: string, params: unknown[]): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(12000),
      })
      const json = await res.json()
      if (!res.ok || json.error || !json.result) throw Error('Missing RPC result')
      return json.result
    } catch {
      if (i === 3) throw Error('Devnet history unavailable. Retry shortly.')
      await new Promise((r) => setTimeout(r, 400 * 2 ** i))
    }
  }
}
const tx = (url: string, sig: string) =>
  rpc<Tx>(url, 'getTransaction', [sig, { maxSupportedTransactionVersion: 1, commitment: 'finalized' }])
async function signatures(url: string, key: PublicKey) {
  const found: string[] = []
  let before: string | undefined
  for (let page = 0; page < 12; page++) {
    const rows = await rpc<{ signature: string; err: unknown }[]>(url, 'getSignaturesForAddress', [
      String(key),
      { before, limit: 1000, commitment: 'finalized' },
    ])
    found.push(...rows.filter((r) => !r.err).map((r) => r.signature))
    if (rows.length < 1000) return found
    before = rows.at(-1)!.signature
  }
  throw Error('History too long to verify.')
}
// Only accept data while CRASHO is executing, never another program's lookalike log.
function logs(t: Tx) {
  const stack: string[] = [],
    out: string[] = []
  for (const line of t.meta.logMessages) {
    const call = line.match(/^Program (\w+) invoke /)
    if (call) stack.push(call[1])
    else if (/^Program \w+ (success|failed)/.test(line)) stack.pop()
    else if (line.startsWith('Program data: ') && stack.at(-1) === String(PROGRAM_ID))
      out.push(line.slice(14))
  }
  return out
}
export async function baseReceipts(id: number) {
  const room = P.room(id)
  const sigs = await signatures(base, room)
  const links: Link[] = []
  for (let i = 0; i < sigs.length; i += 5) {
    const rows = await Promise.all(
      sigs.slice(i, i + 5).map((sig) =>
        tx(base, sig)
          .then((t) => roomLinks(t, String(room), 'tx'))
          .catch(() => []),
      ),
    )
    links.push(...rows.flat())
  }
  return links
}
export async function rollupHistory(
  room: PublicKey,
  key: PublicKey,
  progress: (s: string) => void,
  legacy: boolean,
) {
  // Historical transactions and logs are public. No ephemeral login or live secret read.
  const url = tee
  const sigs = (await signatures(url, key)).reverse()
  // TEE does not support RPC batches. Fetch concurrently, replay strictly in ledger order.
  let cursor = 0,
    done = 0
  const transactions: Tx[] = []
  const entries: (Buffer | string)[][] = []
  const receipts: Receipt[][] = []
  const evidence: Link[][] = []
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (cursor < sigs.length) {
        const i = cursor++,
          t = await tx(url, sigs[i])
        if (t.meta.err) throw Error('Inconsistent TEE receipt.')
        transactions[i] = t
        const found = (receipts[i] = callbacks(t, sigs[i], room, key))
        evidence[i] = roomLinks(t, String(room), 'er')
        if (legacy) entries[i] = [...found.map((r) => r.output), ...logs(t)]
        if (++done % 10 === 0) progress('Reading TEE transactions · ' + done + ' / ' + sigs.length)
      }
    }),
  )
  const links = evidence
    .flat()
    .filter(
      (l, i, a) => !l.label.includes('tick sample') || i === a.findIndex((p) => p.label === l.label),
    )
  return { receipts: receipts.flat(), entries, links, transactions }
}
function legacyRecords(room: PublicKey, entries: (Buffer | string)[][]) {
  const records: RecordV1[] = []
  let dump = false,
    mega = false,
    pending = false
  let last: Extract<RecordV1, { kind: 'listing' }> | undefined
  let vaultDraw: Exclude<RecordV1, { kind: 'seed' }> | undefined
  for (const item of entries.flat()) {
    if (typeof item !== 'string') {
      records.push({ kind: 'seed', output: item })
      continue
    }
    const data = Buffer.from(item, 'base64')
    if (!data.subarray(8, 40).equals(room.toBuffer())) continue
    const b = data.subarray(40)
    switch (events.get(data.subarray(0, 8).toString('hex'))) {
      case 'BloodInTheStreets':
        dump = pending = true
        break
      case 'CrashClear':
        mega = false
        break
      case 'CrashSiren': {
        mega = !!b[20]
        pending = false
        const siren = { kind: 'siren' as const, mega }
        records.push(siren)
        if (mega) vaultDraw = siren
        break
      }
      case 'Listed':
        last = {
          kind: 'listing',
          ids: [...b.subarray(0, 40)],
          sockets: [...b.subarray(40, 80)],
          mode: b[81] ? 2 : dump ? 1 : 0,
          mega: mega || pending,
          stocked: !!b[80],
        }
        vaultDraw = last
        records.push(last)
        dump = false
        break
      case 'InsiderFound':
        if (last) last.insider = [b[1], b.readInt32LE(2), b.readInt32LE(6)]
        break
      case 'VaultRevealed':
        if (vaultDraw?.kind === 'siren') vaultDraw.whale = [b[0]]
        else if (vaultDraw?.kind === 'listing') vaultDraw.vault = [b[0]]
        vaultDraw = undefined
        break
    }
  }
  return records
}
async function openingSlot(room: PublicKey) {
  const sig = (await signatures(base, room)).at(-1)
  if (!sig) throw Error('Unsupported deployment range.')
  const t = await tx(base, sig)
  if (!roomLinks(t, String(room), 'tx').some((l) => l.label === 'Room opened'))
    throw Error('Unsupported opening receipt.')
  return t.slot
}

function verifyStarters(
  id: number,
  room: PublicKey,
  start: Extract<RecordV1, { kind: 'base' }>,
  bots: Tx[],
) {
  if (
    bots.some(
      (t, i) => t.meta.err || !Number.isSafeInteger(t.slot) || (i > 0 && t.slot! < bots[i - 1].slot!),
    )
  )
    throw Error('Invalid starter receipts')
  const order = bots.flatMap((t) =>
    t.transaction.message.instructions.flatMap((ix) => {
      const m = t.transaction.message,
        b = Buffer.from(bs58.decode(ix.data))
      return m.accountKeys[ix.programIdIndex] === String(PROGRAM_ID) &&
        b.subarray(0, 8).equals(disc('open_bot_home')) &&
        b.readBigUInt64LE(8) === BigInt(id) &&
        ix.accounts.some((k) => m.accountKeys[k] === String(room))
        ? [b[16]]
        : []
    }),
  )
  if (order.join() !== start.pads.map((p) => p[0]).join()) throw Error('Starter order differs')
}

type Index = {
  open: string
  close: string
  base: string
  callbacks: string[]
  bell: string
  settlement: string
  bots: string[]
  joins?: string[]
  actions?: string[]
  start?: string
  requests?: string[]
  sirens?: string[]
  windows?: string[]
  outcomes?: string[]
  tick?: string
  arm?: string
}
async function baseHistory(room: PublicKey) {
  const sigs = (await signatures(base, room)).reverse(),
    all: Tx[] = []
  for (let i = 0; i < sigs.length; i += 5)
    all.push(...(await Promise.all(sigs.slice(i, i + 5).map((s) => tx(base, s)))))
  return all
}
async function checkV5(
  id: number,
  version: number,
  r: ReturnType<typeof roster>,
  receipts: Receipt[],
  result: ReturnType<typeof gameOver>,
) {
  if (version < 5) return
  if (!result?.ranks || tieRanks(P.room(id), receipts[0].output).join() !== result.ranks.join())
    throw Error('VRF tie order mismatch')
  const root = replayServer()
  const manifest = await fetch(root + '/release/' + id, { signal: AbortSignal.timeout(8000) }).then(
    (r) => r.json(),
  )
  await checkApproval(new Connection(base, 'finalized'), manifest, undefined, {
    id,
    open: r.open.slot,
    settle: r.settlement.slot,
    release: r.release,
  })
}
export async function indexed(id: number, index: Index) {
  const room = P.room(id),
    key = P.secret(room)
  const read = async (url: string, sig: string) => {
    if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(sig)) throw Error('Invalid proof hint')
    const t = await tx(url, sig)
    if (t.meta.err || t.transaction.signatures[0] !== sig) throw Error('Invalid receipt')
    return t
  }
  if (!index.callbacks.length || index.callbacks.length > 100 || index.bots.length > 8)
    throw Error('Incomplete index')
  const [open, close, baseDraw, bell, settle, ...rows] = await Promise.all([
    read(base, index.open),
    read(base, index.close),
    index.base ? read(base, index.base) : null,
    read(tee, index.bell),
    read(base, index.settlement),
    ...index.callbacks.map((s) => read(tee, s)),
  ])
  const links = [open, close, ...(baseDraw ? [baseDraw] : []), settle]
    .flatMap((t) => roomLinks(t, String(room), 'tx'))
    .concat(roomLinks(bell, String(room), 'er'))
  for (const [sig, pattern] of [
    [index.open, /Room opened/],
    [index.close, /Solana close/],
    [index.bell, /Bell/],
    [index.settlement, /settlement/],
  ] as const)
    if (!links.some((l) => l.value === sig && pattern.test(l.label))) throw Error('Unbound proof hint')
  const raw = logs(close)
    .find((line) => line.startsWith('Y3Jhc2hvLXYx '))
    ?.split(' ')[1]
  const retained = raw
    ? null
    : (
        await rpc<{ value: { owner: string; data: string[] } | null }>(base, 'getAccountInfo', [
          String(key),
          { encoding: 'base64', commitment: 'finalized' },
        ])
      ).value
  if (!raw && retained?.owner !== String(PROGRAM_ID)) throw Error('Archive requires full history')
  const bytes = Buffer.from(raw || retained!.data[0], 'base64')
  if (
    !bytes.subarray(0, 40).equals(Buffer.concat([disc('RoomSecret'), room.toBuffer()])) ||
    bytes[245] !== 1
  )
    throw Error('Wrong room archive')
  const version = rulesFor(bytes, open.slot)
  const records = parseTrace(bytes)
  const receipts = rows.flatMap((t, i) => callbacks(t, index.callbacks[i], room, key))
  requireSeeds(records, receipts)
  const seed = baseDraw ? callbacks(baseDraw, index.base, room) : []
  const evidence =
    index.joins?.length && index.joins.length <= 8
      ? [open, settle, ...(await Promise.all([...new Set(index.joins)].map((s) => read(base, s))))]
      : await baseHistory(room)
  const rosterProof = roster(id, evidence, version < 3)
  const { owners } = rosterProof,
    humans = owners.length
  links.push(
    ...evidence.flatMap((t) => roomLinks(t, String(room), 'tx')).filter((l) => l.label.includes('join')),
  )
  const skipped = version >= 4 && humans === 8 && !baseDraw
  if (!skipped && seed.length !== 1) throw Error('Base seed signature missing')
  if (version >= 3) {
    const start = records[0]
    if (
      start.kind !== 'base' ||
      start.pads.length !== 8 - humans ||
      !start.seed.equals(skipped ? Buffer.alloc(32) : seed[0].output)
    )
      throw Error('Base seed mismatch')
    const bots = await Promise.all(index.bots.map((sig) => read(base, sig)))
    verifyStarters(id, room, start, bots)
  }
  const result = gameOver(bell, String(room))
  if (!result) throw Error('Scoring GameOver missing')
  await checkV5(id, version, rosterProof, receipts, result)
  const checked = check(records, bytes, version)
  const hints = [
    ...new Set(
      [
        ...(index.requests ?? []),
        ...(index.sirens ?? []),
        ...(index.windows ?? []),
        ...(index.outcomes ?? []),
        index.start,
        ...(index.actions ?? []),
        index.arm,
        index.tick,
      ].filter((s): s is string => !!s),
    ),
  ]
  if (hints.length > 4096) throw Error('Invalid proof length')
  const verified = new Map<string, Tx>()
  for (let i = 0; i < hints.length; i += 6)
    await Promise.all(
      hints.slice(i, i + 6).map(async (sig) => {
        const t = await read(tee, sig)
        const bound = roomLinks(t, String(room), 'er')
        if (!bound.length) throw Error('Unbound rollup receipt')
        links.push(...bound)
        verified.set(sig, t)
      }),
    )
  verified.set(index.bell, bell)
  if (version >= 5) bindDrops(records, checked, verified, room, rosterProof, bell, links)
  const waveLinks = linkWaves(checked, receipts, index, verified, room, rows, version)
  addTimeline(links, verified, room, bell, settle)
  return {
    ...checked,
    result,
    owners,
    waveLinks,
    version,
    signature: index.close,
    legacy: false,
    receipts,
    links,
  }
}

function addTimeline(links: Link[], verified: Map<string, Tx>, room: PublicKey, bell: Tx, settle: Tx) {
  const start = [...verified.values()]
    .map((t) => eventBody(t, String(room), 'RoomStarted'))
    .find((b) => b?.length === 8)
  const end = start && Number(start.readBigInt64LE())
  const intent = bell.meta.logMessages.some((l) =>
    l.includes('ScheduleCommit: parent program id: ' + PROGRAM_ID),
  )
  const label = links.find((l) => l.value === bell.transaction.signatures[0] && l.label.includes('Bell'))
  if (label) {
    if (end) label.label += ' · ends ' + new Date(end * 1000).toISOString()
    if (bell.blockTime) label.label += ' · scored ' + new Date(bell.blockTime * 1000).toISOString()
    if (intent) label.label += ' · commit intent'
  }
  const baseLink = links.find(
    (l) => l.value === settle.transaction.signatures[0] && l.label.includes('settlement'),
  )
  if (baseLink && settle.blockTime && bell.blockTime)
    baseLink.label += ' · ' + (settle.blockTime - bell.blockTime) + ' s from scoring (bank clocks)'
}
function hasVrf(t: Tx) {
  return t.meta.innerInstructions?.some((g) =>
    g.instructions.some(
      (ix) =>
        t.transaction.message.accountKeys[ix.programIdIndex] ===
        'Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz',
    ),
  )
}
export function linkWaves(
  checked: ReturnType<typeof check>,
  receipts: Receipt[],
  index: Pick<Index, 'requests' | 'sirens'>,
  verified: Map<string, Tx>,
  room: PublicKey,
  rows: Tx[],
  version: number,
) {
  const scoring = [...verified.values()].find((t) => gameOver(t, String(room)))
  const witnesses = new Map<string, Buffer>()
  for (const t of verified.values())
    for (const line of scopedData(t)) {
      const [tag, raw] = line.split(' ')
      if (raw && Buffer.from(tag, 'base64').toString() === 'crasho-sol-v4') {
        const data = Buffer.from(raw, 'base64')
        witnesses.set(Buffer.from(sha256(data)).toString('hex'), data)
      }
    }
  return checked.waveProofs.map((w) => {
    const callback = receipts[w.seedIndex]?.signature,
      request = index.requests?.[w.seedIndex],
      event = index.sirens?.[w.wave - 1]
    const req = request && verified.get(request),
      tick = event && verified.get(event)
    const body = tick && eventBody(tick, String(room), 'CrashSiren'),
      cb = rows[w.seedIndex]
    if (!callback || !cb) throw Error('Missing wave seed')
    if (version >= 4 && (!req || !tick)) throw Error('Incomplete wave evidence')
    if (
      req &&
      (!hasVrf(req) ||
        !roomLinks(req, String(room), 'er').some((l) => /VRF request/.test(l.label)) ||
        req.slot! > cb.slot! ||
        (w.seedIndex > 0 && req.slot! < rows[w.seedIndex - 1].slot!))
    )
      throw Error('Wrong VRF request')
    if (
      tick &&
      (!body ||
        body.readUInt16LE() !== w.wave ||
        cb.slot! > tick.slot! ||
        rows[w.seedIndex + 1]?.slot! < tick.slot! ||
        (w.sample && 'speed' in w.sample && body[21] !== w.sample.speed))
    )
      throw Error('Wrong siren')
    if (version >= 4) {
      const sample = w.sample!
      verifyWindow(
        sample,
        witnesses.get(sample.digest!) ?? Buffer.alloc(0),
        60,
        (sample as { v: number }).v,
      )
      if (w.trigger) verifyWindow(w.trigger, witnesses.get(w.trigger.digest!) ?? Buffer.alloc(0), 300)
    }
    const clear = [...verified.entries()]
      .map(([signature, t]) => ({
        signature,
        body: eventBody(t, String(room), 'CrashClear'),
        slot: t.slot,
      }))
      .find((x) => x.body?.readUInt16LE() === w.wave)
    if (clear && tick && clear.slot! < tick.slot!) throw Error('Wrong wave outcome')
    const unfinished = [...verified.values()]
      .map((t) => ({ t, b: eventBody(t, String(room), 'WaveAtBell') }))
      .find((x) => x.b?.readUInt16LE() === w.wave)
    const u = unfinished?.b
    if (u) {
      const result = gameOver(unfinished!.t, String(room))
      if (
        clear ||
        !result ||
        u.length !== 45 ||
        (u[2] | u[3] | u[4]) !== 255 ||
        u[2] & u[3] ||
        u[4] & (u[2] | u[3]) ||
        result.points.some((p, i) => p !== u.readUInt32LE(13 + i * 4))
      )
        throw Error('Invalid unfinished wave')
    }
    if (version >= 5 && !clear && !u) throw Error('Missing wave outcome')
    const launched = body && Number(body.readBigInt64LE(2))
    const duration =
      body && body.length >= 22
        ? Math.ceil((Math.floor(264000000 / [9100, 14000, 21000][body[21]]) + 2500) / 1000)
        : undefined
    const cutShort =
      !!u ||
      !!(
        !clear &&
        launched &&
        duration &&
        scoring?.blockTime &&
        scoring.blockTime >= launched &&
        scoring.blockTime < launched + duration
      )
    const outcomes = u
      ? Array.from({ length: 8 }, (_, i) =>
          u[2] & (1 << i)
            ? 'swept'
            : u[3] & (1 << i)
              ? 'sheltered at Bell · no save points'
              : 'outside band at Bell',
        )
      : clear?.body?.length === 5
        ? Array.from({ length: 8 }, (_, i) =>
            clear.body![3] & (1 << i)
              ? 'scored save'
              : clear.body![4] & (1 << i)
                ? 'swept'
                : 'outside band',
          )
        : undefined
    return {
      ...w,
      callback,
      request,
      event,
      outcomes,
      cutShort,
      clear: clear?.signature ?? unfinished?.t.transaction.signatures[0],
      next: receipts[w.seedIndex + 1]?.signature,
    }
  })
}

export async function history(id: number, progress: (s: string) => void) {
  try {
    const root = replayServer()
    const proof = await fetch(root + '/proof/' + id, { signal: AbortSignal.timeout(1800) }).then((r) =>
      r.json(),
    )
    if (proof.index) return await indexed(id, proof.index)
    if (proof.indexStatus === 'pending')
      for (let i = 0; i < 3; i++) {
        progress('Waiting for finalized receipts…')
        await new Promise((r) => setTimeout(r, 1600))
        const latest = await fetch(root + '/proof/' + id, { signal: AbortSignal.timeout(2400) }).then(
          (r) => r.json(),
        )
        if (latest.index) return await indexed(id, latest.index)
      }
  } catch (e) {
    if (e instanceof Error && /Unsupported/.test(e.message)) throw e
    progress('Index unavailable · reading full history…')
  }
  return fullHistory(id, progress)
}
export async function fullHistory(id: number, progress: (s: string) => void = () => {}) {
  const room = P.room(id),
    key = P.secret(room),
    header = Buffer.concat([disc('RoomSecret'), room.toBuffer()])
  const matches = (bytes: Buffer) =>
    bytes.length >= prefix && bytes.subarray(0, 40).equals(header) && bytes[245] === 1
  async function verify(bytes: Buffer, signature: string, legacy = false) {
    const version = rulesFor(bytes, bytes[prefix + 2] === 255 ? undefined : await openingSlot(room))
    progress('Checking oracle transactions on the TEE…')
    const { receipts, entries, links, transactions } = await rollupHistory(room, key, progress, legacy)
    const records = legacy ? legacyRecords(room, entries) : parseTrace(bytes)
    const all = await baseHistory(room)
    const rosterProof = roster(id, all, version < 3)
    links.push(...all.flatMap((t) => roomLinks(t, String(room), 'tx')))
    if (version >= 3) {
      const start = records[0]

      const seeds = all.flatMap((t) => callbacks(t, t.transaction.signatures[0], room))
      if (
        start?.kind !== 'base' ||
        (!(version >= 4 && !start.pads.length && !seeds.length && start.seed.equals(Buffer.alloc(32))) &&
          (seeds.length !== 1 || !seeds[0].output.equals(start.seed)))
      )
        throw Error('Missing or invalid base seed')
      verifyStarters(id, room, start, all)
    }
    requireSeeds(records, receipts)
    const checked = check(records, bytes, version)
    const verified = new Map(transactions.map((t) => [t.transaction.signatures[0], t]))
    const requests = links
      .filter((l) => /VRF request/.test(l.label) && l.kind === 'er' && hasVrf(verified.get(l.value)!))
      .map((l) => l.value)
    const sirens = transactions
      .filter((t) => eventBody(t, String(room), 'CrashSiren'))
      .map((t) => t.transaction.signatures[0])
    if (version >= 5)
      for (const s of (await signatures(tee, P.actions(room))).reverse())
        if (!verified.has(s)) verified.set(s, await tx(tee, s))
    const readWaves = () =>
      linkWaves(
        checked,
        receipts,
        { requests, sirens },
        verified,
        room,
        receipts.map((r) => verified.get(r.signature)!),
        version,
      )
    // Bell omits the private account. Look up the separate Avatar history.
    const unseen = (await signatures(tee, P.avatar(room, 0))).filter((s) => !verified.has(s))
    let result: ReturnType<typeof gameOver>
    for (const s of unseen) {
      const t = await tx(tee, s),
        bound = roomLinks(t, String(room), 'er')
      if (bound.some((l) => l.label.includes('Bell')) && (result = gameOver(t, String(room)))) {
        verified.set(s, t)
        if (version >= 5) {
          // The action PDA is a discovery hint. A non-SDK client may omit it.
          // In that case page the Room itself and rerun every receipt check.
          const verifyActions = () => {
            const out: Link[] = []
            bindDrops(records, checked, verified, room, rosterProof, t, out)
            links.push(...out)
          }
          try {
            verifyActions()
          } catch {
            const missing = (await signatures(tee, room)).filter((s) => !verified.has(s))
            for (let i = 0; i < missing.length; i += 6)
              await Promise.all(
                missing.slice(i, i + 6).map(async (s) => {
                  verified.set(s, await tx(tee, s))
                }),
              )
            verifyActions()
          }
        }
        links.push(...bound)
        addTimeline(links, verified, room, t, rosterProof.settlement)
        break
      }
    }
    const waveLinks = readWaves()
    if (!result) throw Error('Incomplete history · scoring Bell missing')
    await checkV5(id, version, rosterProof, receipts, result)
    return {
      ...checked,
      version,
      signature,
      legacy,
      receipts,
      links,
      waveLinks,
      result,
      owners: rosterProof.owners,
    }
  }
  const sigs = await signatures(base, key)
  let secret: Buffer | undefined,
    signature = '',
    closed = false
  for (const sig of sigs) {
    const t = await tx(base, sig)
    if (t.meta.err) continue
    const { accountKeys: keys, instructions } = t.transaction.message
    for (const ix of instructions) {
      const b = Buffer.from(bs58.decode(ix.data))
      if (
        keys[ix.programIdIndex] === String(PROGRAM_ID) &&
        b.subarray(0, 8).equals(disc('close_room')) &&
        ix.accounts.some((k) => keys[k] === String(key))
      ) {
        closed = true
        for (const line of logs(t)) {
          const [tag, raw] = line.split(' ')
          if (Buffer.from(tag, 'base64').toString() !== 'crasho-v1' || !raw) continue
          const bytes = Buffer.from(raw, 'base64')
          if (matches(bytes)) return verify(bytes, sig)
        }
      }
      if (
        keys[ix.programIdIndex] === String(DELEGATION_PROGRAM) &&
        keys[ix.accounts[1]] === String(key) &&
        matches(b.subarray(32)) &&
        t.meta.logMessages.includes('Program log: Instruction: ProcessUndelegation')
      ) {
        secret = b.subarray(32)
        signature = sig
      }
    }
    if (closed && secret) break
  }
  if (!closed)
    throw Error('No finalized close yet. Check again after the Home and secret return to Solana.')
  if (!secret || secret.length > prefix) {
    const { value } = await rpc<{ value: { owner: string; data: string[] } | null }>(
      base,
      'getAccountInfo',
      [String(key), { encoding: 'base64', commitment: 'finalized' }],
    )
    if (value?.owner === String(PROGRAM_ID)) {
      const bytes = Buffer.from(value.data[0], 'base64')
      if (matches(bytes) && bytes.length > prefix) return verify(bytes, sigs[0])
    }
    throw Error('Released draw history unavailable.')
  }
  return verify(secret, signature, true)
}

// Match solana-verify's loader-v3 hash. A historical replay must never imply
// that today's upgradeable binary was also the program used at the bell.
export async function currentBuild(url = base) {
  const loader = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111')
  const [address] = PublicKey.findProgramAddressSync([PROGRAM_ID.toBuffer()], loader)
  const { value } = await rpc<{ value: { owner: string; data: string[] } }>(url, 'getAccountInfo', [
    String(address),
    { encoding: 'base64', commitment: 'finalized' },
  ])
  const data = Buffer.from(value.data[0], 'base64')
  if (value.owner !== String(loader) || data.readUInt32LE(0) !== 3 || data.length <= 45)
    throw Error('Program data unavailable')
  let end = data.length
  while (end > 45 && data[end - 1] === 0) end--
  return {
    authority: data[12] === 1 ? data.subarray(13, 45) : Buffer.alloc(0),
    slot: data.readBigUInt64LE(4),
    hash: Buffer.from(sha256(data.subarray(45, end))).toString('hex'),
  }
}

export async function verifyAdmission(m: Manifest) {
  const hash = Buffer.from(sha256(Buffer.from(JSON.stringify(idl)))).toString('hex')
  if (!m || m.program !== String(PROGRAM_ID) || m.idlHash !== hash || !Number.isSafeInteger(m.slot))
    throw Error('Release or IDL mismatch. Refresh before joining.')
  const [build, rollup] = await Promise.all([currentBuild(), rollupBuild()])
  await checkApproval(new Connection(base, 'finalized'), m, build.authority)
  if (build.hash !== m.programHash || build.slot !== BigInt(m.slot) || rollup !== m.programHash)
    throw Error('Runtime release mismatch. Joining paused.')
}

// MagicBlock runs an upgraded program from a LoaderV4 account holding the ELF.
// Its cloned ProgramData copy can lag the upgrade and is not what executes.
export async function rollupBuild(url = tee) {
  const { value } = await rpc<{ value: { owner: string; executable: boolean; data: string[] } | null }>(
    url,
    'getAccountInfo',
    [String(PROGRAM_ID), { encoding: 'base64', commitment: 'confirmed' }],
  )
  if (!value?.executable || value.owner !== 'LoaderV411111111111111111111111111111111111')
    throw Error('Rollup program unavailable')
  const data = Buffer.from(value.data[0], 'base64')
  let end = data.length
  while (end > 0 && data[end - 1] === 0) end--
  return Buffer.from(sha256(data.subarray(0, end))).toString('hex')
}

// Every v5 drop has a canonical spawn record and the Bell commits the number
// of transitions. Hints cannot silently omit a steal or turn a grab into a win.
function bindDrops(
  records: RecordV1[],
  checked: ReturnType<typeof check>,
  txs: Map<string, Tx>,
  room: PublicKey,
  rosterProof: ReturnType<typeof roster>,
  bell: Tx,
  links: Link[],
) {
  const drops = records.filter((row) => row.kind === 'drop')
  const placements = new Set<number>()
  for (const t of txs.values()) {
    const m = t.transaction.message,
      k = m.accountKeys
    for (const data of scopedData(t)) {
      const b = Buffer.from(data, 'base64')
      if (!b.subarray(0, 8).equals(disc('Placed')) || !b.subarray(8, 40).equals(room.toBuffer()))
        continue
      const seat = b[40],
        av = String(P.avatar(room, seat))
      if (seat >= rosterProof.owners.length || placements.has(seat)) continue
      const ix = m.instructions.find(
        (ix) =>
          k[ix.programIdIndex] === String(PROGRAM_ID) &&
          k[ix.accounts[2]] === String(room) &&
          k[ix.accounts[3]] === av &&
          Buffer.from(bs58.decode(ix.data)).subarray(0, 8).equals(disc('place')),
      )
      if (
        !ix ||
        t.meta.err ||
        t.slot! > bell.slot! ||
        ix.accounts[0] >= m.header.numRequiredSignatures ||
        ![rosterProof.owners[seat], rosterProof.signers[seat]].includes(k[ix.accounts[0]])
      )
        throw Error('Invalid placement receipt')
      const theft = eventBody(t, String(room), 'Rugged')
      links.push({
        kind: 'er',
        value: t.transaction.signatures[0],
        label: (theft?.[0] === seat ? 'Completed steal' : 'Placement') + ' · seat ' + seat,
      })
      placements.add(seat)
    }
  }
  const deliveries = gameOver(bell, String(room))?.deliveries
  if (rosterProof.owners.some((_, i) => deliveries?.[i] && !placements.has(i)))
    throw Error('Incomplete placement evidence')
  const summary = eventBody(bell, String(room), 'DropSummary')
  const events = [...txs.values()]
    .flatMap((t) =>
      scopedData(t).flatMap((line) => {
        const buf = Buffer.from(line, 'base64')
        return buf.subarray(0, 8).equals(disc('DropAction')) &&
          buf.subarray(8, 40).equals(room.toBuffer())
          ? [{ t, b: buf.subarray(40) }]
          : []
      }),
    )
    .sort((x, y) => x.t.slot! - y.t.slot! || x.b[3] - y.b[3])
  if (!summary || summary[0] !== events.length) throw Error('Incomplete drop receipts')
  const state = new Map<number, number>()
  for (const { t, b } of events) {
    const [id, listing, creature, action, seat, from, slot] = b,
      d = drops[id - 1],
      at = Number(b.readBigInt64LE(7))
    if (
      t.meta.err ||
      !d ||
      d.dropId !== id ||
      d.listing !== listing ||
      listing >= 40 ||
      creature !== d.creature ||
      action > 3 ||
      t.slot! > bell.slot!
    )
      throw Error('Wrong drop receipt')
    const m = t.transaction.message,
      k = m.accountKeys,
      name = action === 1 ? 'grab' : action === 3 ? 'place' : 'tick'
    const ix = m.instructions.find(
      (ix) =>
        k[ix.programIdIndex] === String(PROGRAM_ID) &&
        k[ix.accounts[2]] === String(room) &&
        Buffer.from(bs58.decode(ix.data)).subarray(0, 8).equals(disc(name)) &&
        (name === 'tick' || k[ix.accounts[3]] === String(P.avatar(room, seat))),
    )
    if (!ix) throw Error('Drop instruction missing')
    if (name === 'tick') {
      if (!roomLinks(t, String(room), 'er').some((l) => l.label.includes('tick sample')))
        throw Error('Unverified drop tick')
    } else {
      const actionEvent = action === 1 ? 'Grabbed' : 'Placed'
      if (
        !scopedData(t).some((line) => {
          const body = Buffer.from(line, 'base64')
          return (
            body.subarray(0, 8).equals(disc(actionEvent)) &&
            body.subarray(8, 40).equals(room.toBuffer()) &&
            body.subarray(40).equals(Buffer.from([seat, creature, slot]))
          )
        })
      )
        throw Error('Missing matching action event')
      const signer = k[ix.accounts[0]]
      if (
        ix.accounts[0] >= m.header.numRequiredSignatures ||
        ![rosterProof.signers[seat] ?? rosterProof.host, rosterProof.owners[seat]].includes(signer)
      )
        throw Error('Unexpected drop signer')
    }
    if (!action) {
      if (state.has(id) || slot !== listing || at !== d.time) throw Error('Wrong drop spawn')
      state.set(id, 255)
      checked.drops[id - 1] = 'Drop ' + id + ' · #' + creature + ' · listing ' + listing + ' · spawned'
    } else {
      if (seat > 7 || at < d.time + 10 || !state.has(id)) throw Error('Drop outside active interval')
      if (action === 1 && (state.get(id) !== 255 || slot >= 40 || bs58.decode(ix.data)[8] !== slot))
        throw Error('Wrong pickup')
      if (
        action === 2 &&
        (state.get(id) !== from ||
          from < rosterProof.owners.length ||
          seat >= rosterProof.owners.length ||
          ![seat, from].every((i) => ix.accounts.some((j) => k[j] === String(P.avatar(room, i)))))
      )
        throw Error('Invalid interception')
      if (action === 3 && (state.get(id) !== seat || !gameOver(bell, String(room))?.deliveries?.[seat]))
        throw Error('Unverified delivery')
      state.set(id, action === 3 ? -1 : seat)
      checked.drops[id - 1] +=
        ' → seat ' + seat + ' ' + ['', 'grabbed', 'intercepted', 'delivered'][action]
    }
    links.push({
      kind: 'er',
      value: t.transaction.signatures[0],
      label:
        'Drop ' +
        id +
        ' · ' +
        ['Spawn', 'Grab', 'Steal', 'Place'][action] +
        (action ? ' · seat ' + seat : ''),
    })
  }
  if (state.size !== drops.length) throw Error('Missing drop spawn')
}
