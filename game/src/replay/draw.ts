import { Buffer } from 'buffer'
import { sha256 } from '@noble/hashes/sha2'
import { CATALOG } from '@crasho/sdk'

// game.rs::SecretRng. Bags and species decks survive reseeds. Each new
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
  seed = Buffer.alloc(32)
  nonce = 0
  bags: number[][] = [[], [], []]
  decks: number[][] = CATALOG.tiers.map(() => [])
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
      if (!this.decks[tier].length)
        this.decks[tier] = shuffle(CATALOG.creatures.filter((c) => c.tier === tier).map((c) => c.id))
      return this.decks[tier].shift()!
    }
    return { below, shuffle, species }
  }
  siren(mega: boolean) {
    this.generator().below(100)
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
      insider[1] = below(143) - 71
      insider[2] = 540 - Math.floor((d * 1540) / 2640)
    }
    return { ids, sockets, vault: [vault, socket], insider }
  }
}
export type RecordV1 =
  | { kind: 'seed'; output: Buffer }
  | { kind: 'siren'; mega: boolean; whale?: number[] }
  | {
      kind: 'listing'
      mode: number
      mega: boolean
      ids: number[]
      sockets: number[]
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
  while (i < end) {
    const tag = data[i++]
    if (tag === 0) {
      records.push({ kind: 'seed', output: data.subarray(i, i + 32) })
      i += 32
    } else if (tag === 1) records.push({ kind: 'siren', mega: false })
    else if (tag === 2) {
      records.push({ kind: 'siren', mega: true, whale: [data[i++], data[i++]] })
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
    } else throw Error('Unknown draw record.')
  }
  if (i !== end) throw Error('Truncated draw record.')
  return records
}
export function check(records: RecordV1[], secret: Buffer) {
  const street = new Street()
  const checks: { label: string; expected: string; actual?: string; ok?: boolean }[] = []
  const compare = (label: string, expected: string, actual?: string) =>
    checks.push({ label, expected, actual, ok: actual === undefined ? undefined : actual === expected })
  const pair = (a: number[]) =>
    a.length === 1 ? '#' + a[0] : a.some(Boolean) ? '#' + a[0] + ' @ ' + a.slice(1).join(', ') : 'Empty'
  let count = 0,
    crashes = 0
  const outputs: string[] = []
  if (records[0]?.kind !== 'seed') throw Error('Opening VRF callback missing.')
  for (const row of records) {
    if (row.kind === 'seed') {
      street.reseed(row.output)
      outputs.push(row.output.toString('hex'))
    } else if (row.kind === 'siren') {
      crashes++
      const whale = street.siren(row.mega)
      if (whale)
        compare(
          'Mega ' + crashes + ' · Whale',
          pair(whale.slice(0, row.whale?.length)),
          row.whale && pair(row.whale),
        )
    } else {
      const d = street.refresh(row.mode, row.mega)
      const name = 'Refresh ' + ++count + ' · '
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
  return { checks, outputs, count, crashes }
}
