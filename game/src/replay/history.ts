import { Buffer } from 'buffer'
import bs58 from 'bs58'
import { sha256 } from '@noble/hashes/sha2'
import { Keypair, PublicKey } from '@solana/web3.js'
import { P, PROGRAM_ID, DELEGATION_PROGRAM, rollupUrl } from '@crasho/sdk'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import { check, parseTrace, prefix, type RecordV1 } from './draw'

import { roomLinks, type Link } from './receipts'
import { callbacks, requireSeeds, type Receipt, type Tx } from './oracle'

const base = 'https://rpc.magicblock.app/devnet'
const tee = 'https://devnet-tee.magicblock.app'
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
  rpc<Tx>(url, 'getTransaction', [
    sig,
    { maxSupportedTransactionVersion: 1, commitment: url === base ? 'confirmed' : 'finalized' },
  ])
async function signatures(url: string, key: PublicKey) {
  const found: string[] = []
  let before: string | undefined
  for (let page = 0; page < 12; page++) {
    const rows = await rpc<{ signature: string; err: unknown }[]>(url, 'getSignaturesForAddress', [
      String(key),
      { before, limit: 1000, commitment: url === base ? 'confirmed' : 'finalized' },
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
  const url = await rollupUrl(tee, Keypair.generate())
  const sigs = (await signatures(url, key)).reverse()
  // TEE does not support RPC batches. Fetch concurrently, replay strictly in ledger order.
  let cursor = 0,
    done = 0
  const entries: (Buffer | string)[][] = []
  const receipts: Receipt[][] = []
  const evidence: Link[][] = []
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (cursor < sigs.length) {
        const i = cursor++,
          t = await tx(url, sigs[i])
        if (t.meta.err) throw Error('Inconsistent TEE receipt.')
        const found = (receipts[i] = callbacks(t, sigs[i], room, key))
        evidence[i] = roomLinks(t, String(room), 'er')
        if (legacy) entries[i] = [...found.map((r) => r.output), ...logs(t)]
        if (++done % 10 === 0) progress('Reading TEE transactions · ' + done + ' / ' + sigs.length)
      }
    }),
  )
  const links = evidence
    .flat()
    .filter((l, i, a) => l.label !== 'Hydra · tick' || i === a.findIndex((p) => p.label === l.label))
  return { receipts: receipts.flat(), entries, links }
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
        else if (vaultDraw) vaultDraw.vault = [b[0]]
        vaultDraw = undefined
        break
    }
  }
  return records
}
export async function history(id: number, progress: (s: string) => void) {
  const room = P.room(id),
    key = P.secret(room),
    header = Buffer.concat([disc('RoomSecret'), room.toBuffer()])
  const matches = (bytes: Buffer) =>
    bytes.length >= prefix && bytes.subarray(0, 40).equals(header) && bytes[245] === 1
  async function verify(bytes: Buffer, signature: string, legacy = false) {
    progress('Checking oracle transactions on the TEE…')
    const { receipts, entries, links } = await rollupHistory(room, key, progress, legacy)
    const records = legacy ? legacyRecords(room, entries) : parseTrace(bytes)
    requireSeeds(records, receipts)
    return { ...check(records, bytes), signature, legacy, receipts, links }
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
export async function currentBuild() {
  const loader = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111')
  const [address] = PublicKey.findProgramAddressSync([PROGRAM_ID.toBuffer()], loader)
  const { value } = await rpc<{ value: { owner: string; data: string[] } }>(base, 'getAccountInfo', [
    String(address),
    { encoding: 'base64', commitment: 'finalized' },
  ])
  const data = Buffer.from(value.data[0], 'base64')
  if (value.owner !== String(loader) || data.readUInt32LE(0) !== 3 || data.length <= 45)
    throw Error('Program data unavailable')
  let end = data.length
  while (end > 45 && data[end - 1] === 0) end--
  return {
    slot: data.readBigUInt64LE(4),
    hash: Buffer.from(sha256(data.subarray(45, end))).toString('hex'),
  }
}
