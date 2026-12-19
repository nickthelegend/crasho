import { rules, type AvatarState, type HomeState, type RoomState } from '@crasho/sdk'

import { promotion } from './rules'

// The decoder spreads the complete Anchor account, including these two hold fields.
type Runner = AvatarState & { yoinkSlot?: number; yoinkBounty?: number }
export type Snapshot = { r: RoomState; homes: HomeState[]; av: Runner[] }
type Fields = Record<string, unknown>
export type DerivedEvent = { name: string; data: Fields & { stateId: string } }

function landing(old: HomeState, h: HomeState) {
  const swap = promotion(old, h)
  const added: { creature: number; to: number }[] = []
  h.pads.forEach((p, to) => {
    if (p.creature && !old.pads[to].creature) added.push({ creature: p.creature, to })
  })
  h.bench.forEach((id, i) => {
    if (id && !old.bench[i])
      added.push(
        swap?.src === 12 + i ? { creature: swap.id, to: swap.pad } : { creature: id & 127, to: 12 + i },
      )
  })
  // A full inventory converts to cash. A coalesced update can also hide the destination.
  return added.length === 1 ? added[0] : undefined
}

// game.rs::deliver. Only quote a bonus when we saw the specific stolen bag
// before delivery. Cash and earnings alone can include unrelated income.
function bankBonus(prev: Snapshot, victim: number, thief: number, creature: number, at: number) {
  const a = prev.av[thief]
  const prior = a.losses?.[victim]
  if (!prior) return
  const matches = Array.from(a.carry)
    .slice(0, a.carrying)
    .flatMap((id, i) => (id === creature && a.carryFrom[i] === victim + 1 ? [i] : []))
  if (matches.length !== 1) return
  const k = matches[0]
  const p = prev.homes[victim].pads[a.carryPad[k]]
  if (p.lifted !== thief + 1 || p.creature !== creature) return
  if (p.insuredUntil > at) return 0
  const reverse = prior.at > 0 && at - prior.at <= 300
  const revenge =
    reverse &&
    !prior.revengeUsed &&
    !prior.insured &&
    at - prior.at <= 90 &&
    prior.tier >= rules.tier(creature)
  if (reverse && !revenge) return 0
  const price = rules.sellValue(creature)
  return (revenge ? price * 2 : 0) + (a.carryFlags[k] & 1 ? price / 4 : 0)
}

function rainMask(r: RoomState) {
  const bits = r.rainBits ?? r.rainTaken
  if (!bits || bits.some((x) => typeof x === 'number' && !Number.isSafeInteger(x))) return
  return BigInt(bits[0] ?? 0) | (BigInt(bits[1] ?? 0) << 64n)
}

// Each edge has ONE authoritative account. A subscription delivers accounts separately,
// in either order, whereas a reconnect can replace the entire snapshot at once.
export function deriveEvents(seat: number, prev: Snapshot, next: Snapshot): DerivedEvent[] {
  const events: DerivedEvent[] = []
  const { r, av, homes } = next
  if (prev.r.id !== r.id || prev.r.status !== 'live') return events
  function emit(name: string, id: string | number, fields: Fields) {
    events.push({ name, data: { room: r.key, ...fields, stateId: [r.id, name, id].join(':') } })
  }

  if (r.nextListing > prev.r.nextListing) {
    emit('listed', r.nextListing, {
      creatures: r.street.map((s) => s.creature),
      sockets: r.street.map((s) => s.socket),
      vaultStocked: !!r.vaultStocked,
      devHour: !!r.devHour,
    })
  }
  if (
    r.rainStart &&
    r.points[seat] > prev.r.points[seat] &&
    r.points.every((p, i) => i === seat || p === prev.r.points[i])
  ) {
    // Every coin awards a point in this same Room write. The bitmap alone has no owner.
    const before = prev.r.rainStart === r.rainStart ? rainMask(prev.r) : 0n
    const after = rainMask(r)
    if (before !== undefined && after !== undefined) {
      let bits = after & ~before
      for (let coin = 0; bits && coin < 100; coin++, bits >>= 1n) {
        if (bits & 1n)
          emit('rainCoin', r.rainStart + ':' + coin, {
            seat,
            coin,
            value: [50, 100, 200, 400, 800][coin % 5],
          })
      }
    }
  }
  av.forEach((a, thief) => {
    const old = prev.av[thief]
    if (old === a) return
    if (a.yoinkSeat === seat + 1 && (a.yoinkSlot !== old.yoinkSlot || a.yoinkSeat !== old.yoinkSeat)) {
      emit('yoinkAlert', [thief, a.yoinkSlot].join(':'), {
        victim: seat,
        thief,
        pad: a.yoinkPad,
        holdMs: rules.yoinkHoldMs(a.yoinkPad),
        bounty: !!a.yoinkBounty,
      })
    }
    // A gate ejection breaks the hold. Mere disappearance is also a normal cancel,
    // lift, sweep or settlement, so don't turn that into a failed raid.
    if (
      thief === seat &&
      old.yoinkSeat &&
      !a.yoinkSeat &&
      a.respawns > old.respawns &&
      a.sweptSlot === old.sweptSlot &&
      r.status === 'live'
    ) {
      emit('yoinkBroken', old.yoinkSlot ?? a.respawns, {
        thief,
        victim: old.yoinkSeat - 1,
        pad: old.yoinkPad,
      })
    }
    a.tagSlots?.forEach((slot, owner) => {
      if ((owner !== seat && thief !== seat) || slot <= (old.tagSlots?.[owner] ?? 0)) return
      // The slot proves a tag even if both lift and recovery were between polls.
      const removed = old.carry
        .slice(0, old.carrying)
        .filter(
          (_, i) =>
            old.carryFrom[i] === owner + 1 &&
            !a.carryFrom
              .slice(0, a.carrying)
              .some((from, j) => from === owner + 1 && old.carryPad[i] === a.carryPad[j]),
        )
      emit('tagged', [thief, owner, slot].join(':'), {
        thief,
        owner,
        ...(removed.length === 1 && { creature: removed[0] }),
      })
    })
  })

  homes.forEach((h, victim) => {
    const old = prev.homes[victim]
    if (old === h || !h.inRoom.equals(r.key)) return
    const thief = h.robbedBy - 1
    if (h.robbedAt > old.robbedAt && thief >= 0 && (victim === seat || thief === seat)) {
      const lost = h.timesYoinked.flatMap((n, i) => (n > old.timesYoinked[i] ? [i + 1] : []))
      const bonus = lost.length === 1 ? bankBonus(prev, victim, thief, lost[0], h.robbedAt) : undefined
      emit('rugged', [victim, h.robbedAt, thief].join(':'), {
        victim,
        thief,
        ...(lost.length === 1 && { creature: lost[0] }),
        ...(bonus !== undefined && { bonus }),
      })
    }
    if (victim !== seat) return
    h.pads.forEach((p, pad) => {
      const was = old.pads[pad]
      if (p.lifted && was.lifted !== p.lifted) {
        emit('yoinked', [pad, p.placedAt, p.lifted].join(':'), {
          victim,
          thief: p.lifted - 1,
          creature: p.creature,
        })
      }
      if (p.lev && !was.lev) {
        emit('sentIt', [pad, p.levUntil].join(':'), { seat, pad, lev: p.lev, entry: p.levEntry })
      }
    })
    if (h.airdrops > old.airdrops) {
      emit('airdropLanded', h.airdrops, { seat, n: h.airdrops, ...landing(old, h) })
    }
    if (old.vrfKind === 1 && h.vrfKind === 0 && r.status === 'live') {
      const landed = landing(old, h)
      const stamp = landed && landed.to < 12 ? h.pads[landed.to].placedAt : h.activeS
      emit('moonswapLanded', [stamp, landed?.to, landed?.creature].join(':'), { seat, ...landed })
    }
  })
  if (r.status === 'ended' || r.status === 'settled') {
    emit('gameOver', 'bell', { winner: r.winner, points: r.points, wen: r.score })
  }
  return events
}

// Anchor logs lack account slots for most events. Pair occurrences in order within
// the common identifying fields. A repeated account diff never consumes a second log.
// Room-scoped, no wall clock or expiration (even a late log must not replay a toast).
const matchFields: Record<string, string[]> = {
  listed: [],
  gameOver: [],
  yoinkAlert: ['thief', 'victim', 'pad'],
  yoinkBroken: ['thief', 'victim', 'pad'],
  yoinked: ['thief', 'victim', 'creature'],
  rugged: ['thief', 'victim'],
  tagged: ['thief', 'owner'],
  rainCoin: ['seat', 'coin'],
  sentIt: ['seat', 'pad', 'lev'],
  airdropLanded: ['seat', 'n'],
  moonswapLanded: ['seat'],
}
export class EventLedger {
  private seen = new Set<string>()
  private unpaired = new Map<string, number>()
  once(id: string) {
    if (this.seen.has(id)) return false
    this.seen.add(id)
    return true
  }
  accept(name: string, data: Fields) {
    const fields = matchFields[name]
    if (!fields) return true
    const id = data.stateId
    if (typeof id === 'string' && !this.once(id)) return false
    const key = [name, ...fields.map((k) => data[k])].join(':')
    const n = this.unpaired.get(key) ?? 0
    const direction = id ? 1 : -1
    this.unpaired.set(key, n + direction)
    return n * direction >= 0
  }
}
