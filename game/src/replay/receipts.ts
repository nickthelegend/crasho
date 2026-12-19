import { Buffer } from 'buffer'
import bs58 from 'bs58'
import { DELEGATION_PROGRAM, PROGRAM_ID, P, weekOf } from '@crasho/sdk'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import type { Tx } from './oracle'

export type Link = { label: string; value: string; kind: 'tx' | 'er' | 'account'; week?: number }
const ids = new Map(idl.instructions.map((i) => [Buffer.from(i.discriminator).toString('hex'), i]))
const labels: Record<string, string> = {
  open_room: 'Room opened',
  bell: 'Hydra · Bell',
  end_room: 'Host recovery Bell',
  delegate_room: 'Rollup delegation',
  request_seed: 'Base VRF request',
  seed_callback: 'Base VRF callback',
  join_home: 'Session join',
  start_room: 'Hydra · schedule and start',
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
      let label = labels[name]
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
        link.week = [n, n - 1].find((w) => w >= 0 && ix.accounts.some((k) => keys[k] === String(P.week(w))))
      }
      links.push(link)
    }
  }
  return links
}
