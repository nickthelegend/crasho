import { PublicKey } from '@solana/web3.js'
import { execution } from '../../../backend/sdk/src/hydra.ts'
import { Buffer } from 'buffer'
import bs58 from 'bs58'
import { DELEGATION_PROGRAM, PROGRAM_ID, P, weekOf } from '@crasho/sdk'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import type { Tx } from './oracle'

export type Link = { label: string; value: string; kind: 'tx' | 'er' | 'account'; week?: number }
const ids = new Map(idl.instructions.map((i) => [Buffer.from(i.discriminator).toString('hex'), i]))
const labels: Record<string, string> = {
  open_room: 'Room opened',
  arm_bell: 'Host · schedule Bell',
  grab: 'Grab',
  place: 'Place',
  bell: 'Hydra · Bell',
  end_room: 'Host recovery Bell',
  delegate_room: 'Rollup delegation',
  request_seed: 'Base VRF request',
  seed_callback: 'Base VRF callback',
  join_home: 'Session join',
  start_room: 'Host · schedule ticks and start',
  tick: 'Hydra · tick',
  seal_secret: 'Private rollup · seal',
  request_reseed: 'Rollup VRF request',
  crank_reseed: 'Hydra · Crash VRF request',
  spawn_runners: 'Ephemeral Accounts · 8 Avatars',
  despawn_runners: 'Ephemeral Accounts · close',
  close_room: 'Solana close receipt',
  settle_room: 'Host settlement',
}

// Match the instruction and its room, including inner calls. Merely appearing
// in the same transaction's account list is insufficient.
export function roomLinks(t: Tx, room: string, kind: 'tx' | 'er'): Link[] {
  const { message, signatures } = t.transaction,
    keys = message.accountKeys
  if (t.meta.err || !keys.includes(room)) return []
  const links: Link[] = []
  for (const [i, parent] of message.instructions.entries()) {
    const inner = t.meta.innerInstructions?.find((x) => x.index === i)?.instructions || []
    for (const ix of [parent, ...inner]) {
      if (keys[ix.programIdIndex] !== String(PROGRAM_ID)) continue
      const def = ids.get(Buffer.from(bs58.decode(ix.data)).subarray(0, 8).toString('hex'))
      if (!def || !labels[def.name]) continue
      const name = def.name
      const slot = def.accounts.findIndex((k) => k.name === 'room')
      if (slot < 0 || keys[ix.accounts[slot]] !== room) continue
      if ((name === 'bell' || name === 'end_room') && !gameOver(t, room)) continue
      let label = labels[name]
      if (['tick', 'crank_reseed', 'bell'].includes(name)) {
        const source = execution(t, new PublicKey(room), i, name)
        if (source !== 'eHydra')
          label = name === 'bell' ? 'Recovery or unverified Bell' : name + ' · scheduler unverified'
        else
          label =
            name === 'tick'
              ? 'eHydra · tick sample'
              : name === 'bell'
                ? 'eHydra · scoring Bell'
                : 'eHydra · Crash VRF request'
      }
      if (
        name === 'settle_room' &&
        ix !== parent &&
        keys[parent.programIdIndex] === String(DELEGATION_PROGRAM)
      )
        label = 'Magic Action · settlement'
      if (
        name === 'join_home' &&
        (ix.accounts[5] === undefined || keys[ix.accounts[5]] === String(PROGRAM_ID))
      )
        label = 'Wallet join'
      const link: Link = { label, value: signatures[0], kind }
      if (name === 'settle_room' && t.blockTime) {
        const n = weekOf(t.blockTime)
        link.week = [n, n - 1].find(
          (w) =>
            w >= 0 &&
            ix.accounts.some((k) => [String(P.week(w)), String(P.week(w + 1e9))].includes(keys[k])),
        )
      }
      links.push(link)
    }
  }
  return links
}

export function scopedData(t: Tx) {
  const stack: string[] = [],
    out: string[] = []
  for (const line of t.meta.logMessages ?? []) {
    const call = line.match(/^Program (\w+) invoke /)
    if (call) stack.push(call[1])
    else if (/^Program \w+ (success|failed)/.test(line)) stack.pop()
    else if (stack.at(-1) === String(PROGRAM_ID) && line.startsWith('Program data: '))
      out.push(line.slice(14))
  }
  return out
}
export function eventBody(t: Tx, room: string, name: string) {
  const d = Buffer.from(idl.events.find((e) => e.name === name)!.discriminator)
  return scopedData(t)
    .map((l) => Buffer.from(l, 'base64'))
    .find((b) => b.subarray(0, 8).equals(d) && bs58.encode(b.subarray(8, 40)) === room)
    ?.subarray(40)
}
export function gameOver(t: Tx, room: string) {
  if (t.meta.err) return
  const b = eventBody(t, room, 'GameOver')
  if (!b || ![97, 113].includes(b.length) || b[0] > 7) return
  const tie = eventBody(t, room, 'TieOrder')
  const ranks = tie ? [...tie] : undefined
  if (ranks && ranks.slice().sort().join() !== '0,1,2,3,4,5,6,7') return
  const winner = b[0],
    points = Array.from({ length: 8 }, (_, i) => b.readUInt32LE(1 + 4 * i))
  const deliveries =
    b.length === 113 ? Array.from({ length: 8 }, (_, i) => b.readUInt16LE(97 + 2 * i)) : undefined
  if (
    points[winner] !== Math.max(...points) ||
    (deliveries &&
      points.some(
        (p, i) =>
          p === points[winner] &&
          (deliveries[i] > deliveries[winner] ||
            (deliveries[i] === deliveries[winner] && (ranks?.[i] ?? i) < (ranks?.[winner] ?? winner))),
      ))
  )
    return
  return { winner, points, deliveries, ranks }
}
