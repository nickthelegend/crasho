import { Buffer } from 'buffer'
import { sha256 } from '@noble/hashes/sha2'
import { CATALOG } from '../../../backend/sdk/src/catalog.ts'

export const catalogDigest = Buffer.from(
  sha256(
    Buffer.concat(
      CATALOG.creatures.map((c) => {
        const row = Buffer.alloc(6)
        row[0] = c.tier
        row[1] = c.coin
        row.writeUInt32LE(c.rate, 2)
        return row
      }),
    ),
  ),
)

// Finalized loader upgrades, with signatures pinned in backend/tests/archives.
// Bound the last interval to the finalized ledger inspected for this release.
const deployments = [534821625, 534830546, 534830613, 534838669, 534843932, 534850171, 534863762]
export function rulesFor(data: Buffer, opening?: number) {
  if (data[prefix + 2] === 255) {
    if (
      ![3, 4, 5, 6].includes(data[prefix + 3]) ||
      !data.subarray(prefix + 4, prefix + 36).equals(catalogDigest)
    )
      throw Error('Unsupported rules or catalog.')
    return Number(data[prefix + 3])
  }
  const start = deployments.filter((s) => opening !== undefined && s <= opening).at(-1)
  if (!start || !Number.isSafeInteger(opening) || opening! > 534879905)
    throw Error('Unsupported deployment range.')
  return start === 534863762 ? 2 : 1
}

// game.rs::SecretRng. Bags and legacy decks survive reseeds. Each new
// generator discards the previous one's partially used 32-byte block.
const rows = [
  [
    [22, 11, 5, 2, 0],
    [22, 12, 4, 1, 1],
  ],
  [
    [11, 22, 5, 2, 0],
    [10, 24, 4, 1, 1],
  ],
  [
    [4, 22, 10, 4, 0],
    [4, 23, 9, 3, 1],
  ],
]
export class Street {
  constructor(readonly version = 6) {}
  seed = Buffer.alloc(32)
  nonce = 0
  bags: number[][] = [[], [], []]
  private legacyDecks: number[][] = []
  reseed(output: Buffer) {
    this.seed = Buffer.from(sha256(Buffer.concat([this.seed, output])))
  }
  private generator() {
    let bytes = Buffer.alloc(0)
    const below = (n: number) => {
      if (!bytes.length) {
        const counter = Buffer.alloc(8)
        counter.writeBigUInt64LE(BigInt(++this.nonce))
        bytes = Buffer.from(sha256(Buffer.concat([this.seed, counter])))
      }
      const v = Number(bytes.readBigUInt64LE() % BigInt(n))
      bytes = bytes.subarray(8)
      return v
    }
    const shuffle = (a: number[]) => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = below(i + 1)
        ;[a[i], a[j]] = [a[j], a[i]]
      }
      return a
    }
    const species = (tier: number) => {
      const members = CATALOG.creatures.filter((c) => c.tier === tier).map((c) => c.id)
      if (this.version >= 6) return members[below(members.length)]
      if (!this.legacyDecks[tier]?.length) this.legacyDecks[tier] = shuffle(members)
      return this.legacyDecks[tier].shift()!
    }
    return { below, shuffle, species }
  }
  roll = 0
  siren(mega: boolean) {
    this.roll = this.generator().below(100)
    if (!mega) return
    const g = this.generator()
    return [g.species(5), 92 + g.below(2)]
  }
  refresh(mode: number, mega: boolean) {
    const { below, shuffle, species } = this.generator()
    if (!this.bags[mode].length) this.bags[mode] = shuffle([0, 1, 2, 3, 4])
    const row = rows[mode][Number(this.bags[mode].shift()! >= (mode === 2 ? 3 : 4))]
    const ids = Array<number>(40).fill(0),
      sockets = ids.slice()
    let k = 0
    for (let b = 0; b < 4; b++) {
      const idx = Array.from({ length: b === 3 ? 20 : 24 }, (_, i) => 24 * b + i)
      for (let i = 0; i < row[b]; i++) {
        const j = i + below(idx.length - i)
        ;[idx[i], idx[j]] = [idx[j], idx[i]]
      }
      if (!b && !idx.slice(0, row[b]).some((x) => x < 4)) idx[row[b] - 1] = below(2)
      for (const socket of idx.slice(0, row[b])) {
        sockets[k] = socket
        ids[k++] = species(b)
      }
    }
    let vault = row[4] ? species(4) : 0
    if (mode === 2 && below(1000) < 100) vault = species(7)
    const socket = 92 + below(2)
    const insider = [0, 0, 0]
    if (below(1000) < (mega ? 300 : 150)) {
      insider[0] = species(6)
      const d = 50 + below(2300)
      const w = this.version >= 6 ? 210 : 71 // Street half-width less the 10 dm margin.
      insider[1] = below(2 * w + 1) - w
      insider[2] = 540 - (this.version === 1 ? Math.floor((d * 1540) / 2640) : d)
    }
    return { ids, sockets, vault: [vault, socket], insider }
  }
}
export type Sample = { digest?: string; end: number; px: bigint; bp: number }
type Wave = Sample & { v: number; roll: number; speed: number; mode: number }
export type RecordV1 =
  | { kind: 'base'; seed: Buffer; pads: number[][] }
  | { kind: 'dump'; sample: Sample }
  | {
      kind: 'drop'
      time: number
      weakest: number
      award?: boolean
      cycle: number
      tier: number
      socket: number
      creature: number
      dropId?: number
      listing?: number
      seat?: number
    }
  | { kind: 'seed'; output: Buffer }
  | { kind: 'siren'; mega: boolean; whale?: number[]; wave?: Wave }
  | {
      kind: 'listing'
      mode: number
      mega: boolean
      ids: number[]
      sockets: number[]
      displaced?: number[]
      stocked: boolean
      vault?: number[]
      insider?: number[]
    }
export const prefix = 248
export function parseTrace(data: Buffer) {
  const size = data.readUInt16LE(prefix)
  const end = prefix + 2 + size
  if (end > data.length) throw Error('Incomplete private draw record.')
  const records: RecordV1[] = []
  let i = prefix + 2
  const v4 = data[i] === 255 && data[i + 1] >= 4
  if (data[i] === 255) {
    rulesFor(data)
    i += 34
  }
  let drop: Extract<RecordV1, { kind: 'drop' }> | undefined
  const sample = () => {
    const value: Sample = {
      end: data.readUInt32LE(i),
      px: data.readBigUInt64LE(i + 4),
      bp: data.readInt32LE(i + 12),
    }
    i += 16
    if (v4) {
      value.digest = data.subarray(i, i + 32).toString('hex')
      i += 32
    }
    return value
  }
  while (i < end) {
    const tag = data[i++]
    if (tag === 0) {
      records.push({ kind: 'seed', output: data.subarray(i, i + 32) })
      i += 32
    } else if (tag === 1) records.push({ kind: 'siren', mega: false })
    else if (tag === 2) {
      records.push({ kind: 'siren', mega: true, whale: [data[i++], data[i++]] })
    } else if (tag === 3) {
      const prev = records.at(-1)
      if (prev?.kind !== 'siren' || prev.wave) throw Error('Unbound wave')
      const obs = sample()
      prev.wave = {
        ...obs,
        v: data.readUInt16LE(i),
        roll: data[i + 2],
        speed: data[i + 3],
        mode: data[i + 4],
      }
      i += 5
    } else if (tag === 4) {
      const n = data[i++]
      if (records.length || n > 7) throw Error('Invalid starter record')
      const seed = data.subarray(i, i + 32)
      i += 32
      const pads = Array.from({ length: n }, () => {
        const row = [...data.subarray(i, i + 4)]
        i += 4
        return row
      })
      records.push({ kind: 'base', seed, pads })
    } else if (tag === 5 || tag === 16) {
      drop = {
        kind: 'drop',
        // Tag 16 is the later rule: the drop is always The Tolyscar.
        ...(tag === 16 && { award: true }),
        time: data.readUInt32LE(i),
        weakest: data[i + 4],
        cycle: data[i + 5],
        tier: data[i + 6],
        socket: data[i + 7],
        creature: data[i + 8],
      }
      records.push(drop)
      i += 9
      if (data[prefix + 2] === 255 && data[prefix + 3] >= 5) {
        drop.dropId = data[i++]
        drop.listing = data[i++]
      }
    } else if (tag === 6) {
      if (drop?.dropId !== undefined || !drop || drop.seat !== undefined || data[i] > 7)
        throw Error('Unbound drop winner')
      drop.seat = data[i++]
    } else if (tag === 7) {
      records.push({ kind: 'dump', sample: sample() })
    } else if (tag >= 8 && tag <= 14 && (tag & 3) !== 3) {
      records.push({
        kind: 'listing',
        mode: tag & 3,
        mega: tag >= 12,
        ids: [...data.subarray(i, i + 40)],
        sockets: [...data.subarray(i + 40, i + 80)],
        stocked: !!data[i + 80],
        vault: [data[i + 80], data[i + 81]],
        insider: [data[i + 82], data.readInt16LE(i + 83), data.readInt16LE(i + 85)],
      })
      i += 87
    } else if (tag === 15 && v4) {
      const row = records.at(-1)
      if (!drop || drop.seat !== undefined || row?.kind !== 'listing' || row.displaced || data[i] >= 40)
        throw Error('Missing active drop')
      row.displaced = [data[i], data[i + 1], data[i + 2], drop.creature, drop.socket]
      i += 3
    } else throw Error('Unknown draw record.')
  }
  if (i !== end) throw Error('Truncated draw record.')
  return records
}
export function check(
  records: RecordV1[],
  secret: Buffer,
  version = secret[prefix + 2] === 255 ? rulesFor(secret) : 2,
) {
  const street = new Street(version)
  const checks: { label: string; expected: string; actual?: string; ok?: boolean }[] = []
  const compare = (label: string, expected: string, actual?: string) =>
    checks.push({ label, expected, actual, ok: actual === undefined ? undefined : actual === expected })
  const pair = (a: number[]) =>
    a.length === 1 ? '#' + a[0] : a.some(Boolean) ? '#' + a[0] + ' @ ' + a.slice(1).join(', ') : 'Empty'
  let count = 0,
    crashes = 0
  const outputs: string[] = []
  const waveProofs: {
    wave: number
    seedIndex: number
    draw: number
    roll: number
    odds: number[]
    sample?: Wave
    trigger?: Sample
  }[] = []
  const waves: string[] = [],
    drops: string[] = []
  const move = (o: Sample, n: number) =>
    o.bp === -2147483648
      ? 'SOL history incomplete'
      : 'SOL ' + (o.bp < 0 ? '−' : '+') + Math.abs(o.bp) / 100 + '% in ' + n + ' s'
  const species = (tier: number, dice: Buffer) => {
    const ids = CATALOG.creatures.filter((c) => c.tier === tier)
    return ids[Number(dice.readBigUInt64LE() % BigInt(ids.length))].id
  }
  let trigger: Sample | undefined
  if (version >= 3 && records[0]?.kind !== 'base') throw Error('Missing base draw')
  if (records[version >= 3 ? 1 : 0]?.kind !== 'seed') throw Error('Opening VRF callback missing.')
  for (const row of records) {
    if (row.kind === 'base') {
      let nonce = 0
      if (version >= 4 && row.pads.some(([seat], i) => seat !== 8 - row.pads.length + i))
        throw Error('Noncanonical bot order')
      for (const [seat, ...actual] of row.pads) {
        const expected = [0, 3, 6].map((slot) => {
          const bytes = Buffer.alloc(21)
          bytes.writeUInt32LE(++nonce)
          bytes[4] = slot
          return species(slot === 6 ? 1 : 0, Buffer.from(sha256(Buffer.concat([row.seed, bytes]))))
        })
        compare('Base starter · seat ' + seat, expected.join(', '), actual.join(', '))
      }
    } else if (row.kind === 'dump') {
      trigger = row.sample
    } else if (row.kind === 'drop') {
      const time = Buffer.alloc(8)
      time.writeUInt32LE(row.time)
      const dice = Buffer.from(sha256(Buffer.concat([Buffer.from('street drop'), street.seed, time])))
      const socket = 6 + (dice[8] % 2)
      const tier = Math.min(row.weakest + 1, Math.max(3, Math.min(4, row.cycle) + 1))
      compare(
        row.award ? 'Award drop · tier, socket, The Tolyscar' : 'Contested drop · tier, socket, species',
        (row.award ? [7, socket, 64] : [tier, socket, species(tier, dice.subarray(9))]).join(', '),
        [row.tier, row.socket, row.creature].join(', '),
      )
      drops.push(
        'Drop #' +
          row.creature +
          ' · ' +
          (version >= 5
            ? 'awaiting action receipts'
            : row.seat === undefined
              ? 'unclaimed'
              : 'seat ' + row.seat + ' grabbed it (legacy trace)'),
      )
    } else if (row.kind === 'seed') {
      street.reseed(row.output)
      outputs.push(row.output.toString('hex'))
    } else if (row.kind === 'siren') {
      crashes++
      const draw = street.nonce + 1
      const whale = street.siren(row.mega)
      const proof = {
        wave: crashes,
        seedIndex: outputs.length - 1,
        draw,
        roll: street.roll,
        odds: [] as number[],
        sample: row.wave,
        trigger,
      }
      waveProofs.push(proof)
      if (version >= 3) {
        const w = row.wave
        if (!w || w.roll >= 100 || w.mode > 1 || w.speed > 2 || (w.v > 10000 && w.v !== 65535))
          throw Error('Missing or invalid wave')
        const v = w.v === 65535 ? 0 : w.v
        const [slow, medium] = [
          [60, 90],
          [25, 75],
          [10, 40],
        ][Math.floor((v * 3) / 10001)]
        proof.odds = trigger ? [0, 0, 100] : [slow, medium - slow, 100 - medium]
        const speed = trigger ? 2 : street.roll < slow ? 0 : street.roll < medium ? 1 : 2
        compare('Wave ' + crashes + ' · roll', String(street.roll), String(w.roll))
        compare('Wave ' + crashes + ' · Mega', String(!!trigger), String(row.mega))
        compare('Wave ' + crashes + ' · speed', String(speed), String(w.speed))
        const interval = w.mode === 1 && !row.mega && v < 6668 ? 80 : 48
        waves.push(
          (trigger ? move(trigger, 300) : move(w, 30)) +
            ' · ' +
            (trigger ? 'Mega override' : 'context') +
            ' · ' +
            (row.mega ? 'Mega Crash' : ['Slow', 'Medium', 'Fast'][w.speed]) +
            ' · ' +
            [9.1, 14, 21][w.speed] +
            ' m/s · ' +
            interval +
            ' s · roll ' +
            w.roll +
            ' · ' +
            (w.v === 65535 ? '60 s incomplete' : '60 s RV ≈ ' + (w.v * 0.006).toFixed(2) + ' bp') +
            ' · Slow/Medium/Fast ' +
            proof.odds.join('/') +
            '% · close ' +
            w.px +
            ' @ ' +
            w.end,
        )
        trigger = undefined
      }
      if (whale)
        compare(
          'Mega ' + crashes + ' · Whale',
          pair(whale.slice(0, row.whale?.length)),
          row.whale && pair(row.whale),
        )
    } else {
      const d = street.refresh(row.mode, row.mega)
      const name = 'Refresh ' + ++count + ' · '
      if (row.displaced) {
        const [slot, creature, socket, prize, landing] = row.displaced
        const hit = d.sockets.findIndex((s, i) => s === landing && !!d.ids[i])
        const expected = hit >= 0 ? hit : Math.max(0, d.ids.indexOf(0))
        compare(
          name + 'Displaced draw',
          pair([expected, d.ids[expected], d.sockets[expected]]),
          pair([slot, creature, socket]),
        )
        d.ids[expected] = prize
        d.sockets[expected] = landing
      }
      for (let i = 0; i < 40; i++) {
        if (!d.ids[i] && !row.ids[i] && !row.sockets[i]) continue
        compare(
          name + 'Slot ' + (i + 1),
          pair([d.ids[i], d.sockets[i]]),
          pair([row.ids[i], row.sockets[i]]),
        )
      }
      compare(name + 'Vault stock', String(!!d.vault[0]), String(row.stocked))
      // Legacy Listed recorded occupancy only. A reveal adds the ID but no socket.
      const vault = (a: number[]) =>
        row.vault?.length === 2
          ? (a[0] ? '#' + a[0] : 'Empty') + ' · socket ' + a[1]
          : a[0]
            ? '#' + a[0]
            : 'Empty'
      compare(
        name + 'Vault',
        vault(d.vault),
        row.vault ? vault(row.vault) : row.stocked ? undefined : 'Empty',
      )
      compare(name + 'Insider', pair(d.insider), row.insider && pair(row.insider))
    }
  }
  if (!count) throw Error('No settled listing history.')
  compare('SHA-256 blocks', String(street.nonce), String(secret.readBigUInt64LE(72)))
  compare('Final seed', street.seed.toString('hex'), secret.subarray(40, 72).toString('hex'))
  return { checks, outputs, count, crashes, waves, drops, waveProofs }
}

// Exactly the positive-integer arithmetic in market::sol_v_bp. Do not
// substitute a flat price for a missing second, even after hitting the cap.
export function verifyWindow(sample: Sample, bytes: Buffer, span: 60 | 300, v?: number) {
  if (
    bytes.length !== 4 + 8 * (span + 1) ||
    Buffer.from(sha256(bytes)).toString('hex') !== sample.digest ||
    bytes.readUInt32LE() !== sample.end
  )
    throw Error('Market window commitment mismatch')
  const closes = Array.from({ length: span + 1 }, (_, i) => bytes.readBigUInt64LE(4 + 8 * i))
  if (closes.at(-1) !== sample.px) throw Error('Market close mismatch')
  const context = closes.slice(span === 60 ? 30 : 0)
  const change = context.includes(0n)
    ? -2147483648
    : Math.min(2147483647, Number(((sample.px - context[0]) * 10000n) / context[0]))
  if (change !== sample.bp) throw Error('Price move mismatch')
  if (span === 300) {
    if (closes.includes(0n) || sample.px * 100n >= closes[0] * 99n) throw Error('Invalid Mega trigger')
    return
  }
  let rv = 65535
  if (!closes.includes(0n)) {
    const cap = 6000000n
    let sum = 0n
    for (let i = 1; i <= 60; i++) {
      const r = ((closes[i] - closes[i - 1]) * 1000000000n) / closes[i - 1]
      sum += r * r
    }
    let lo = 0n,
      hi = cap + 1n
    while (hi - lo > 1n) {
      const mid = (lo + hi) / 2n
      if (mid * mid <= sum) lo = mid
      else hi = mid
    }
    rv = Number((lo * 10000n) / cap)
  }
  if (rv !== v) throw Error('60-second volatility mismatch')
  return rv
}
