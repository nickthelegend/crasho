import { Buffer } from 'buffer'
import { PublicKey, type AccountInfo } from '@solana/web3.js'
import { P, PROGRAM_ID } from '@crasho/sdk'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import {
  MAP,
  rules,
  type AvatarState,
  type RoomState,
  type HomeState,
  type CrashoClient,
  type Pad,
} from '@crasho/sdk'
export type XY = readonly [number, number]
export type Pos = { x: number; z: number }
export const xy = (p: Pos): XY => [Math.round(p.x), Math.round(p.z)]
export const length = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const loot = (a: AvatarState) => a.carryFrom.slice(0, a.carrying).some(Boolean)
export function limited(from: XY, to: XY, dt: number, lvl: number, stolen: boolean): XY {
  // Reserve the entire 25 dm network grace. Even on a stalled frame keep packets
  // under the smallest legal gap so two consecutive sends can land in one slot.
  const cap = Math.min(
    0.8 * (rules.maxStep(dt, lvl, stolen) - 25),
    0.8 * rules.maxStep(100, lvl, stolen) - 1,
  )
  const k = Math.min(1, cap / (length(from, to) || 1))
  const { minX, maxX, minZ, maxZ } = MAP.bounds
  return [
    Math.max(minX, Math.min(maxX, Math.round(from[0] + k * (to[0] - from[0])))),
    Math.max(minZ, Math.min(maxZ, Math.round(from[1] + k * (to[1] - from[1])))),
  ]
}
export const levels = rules.upgradeMax
export type Market = Awaited<ReturnType<CrashoClient['market']>>
export const refuges = MAP.refugeZ.flatMap((_, i) => [rules.refugePoint(i, -1), rules.refugePoint(i, 1)])
export const sockets = Array.from({ length: MAP.sockets }, (_, j) => rules.socketPos(j))
export function band(r: Pick<RoomState, 'crashEnd' | 'crashAt' | 'crashKind'>, t: number) {
  const elapsed = (t - r.crashAt - MAP.crash.warn) * 1000
  const z = (ms: number) =>
    Math.min(
      MAP.streetTop,
      MAP.streetEnd +
        (Math.max(0, ms) * rules.waveSpeed(r.crashKind) * (MAP.streetTop - MAP.streetEnd)) /
          (1000 * MAP.crash.streetMm),
    )
  return !r.crashEnd ||
    t >= r.crashEnd ||
    elapsed < 0 ||
    elapsed > rules.arrivalMs(MAP.streetTop, r.crashKind)! + MAP.crash.tailMs
    ? null
    : [z(elapsed), z(elapsed - MAP.crash.tailMs)]
}
export function stride(credit: number, ms: number, lvl: number, stolen: boolean) {
  const speed = rules.runSpeed(lvl, stolen)
  return Math.min(
    Math.max(0, credit) + Math.floor((speed * Math.min(ms, 10000)) / 1000),
    Math.floor(speed * 1.5) + 25,
  )
}
export const line = (price: bigint, lev: number) => (price * BigInt(10000 - 100 / lev)) / 10000n
export const live = (r: Market, c: number, t: number) =>
  !!r.px[c] && t - r.ts[c] <= 3 && t - r.ts[c] >= -2
export function fresh(r: Market, c: number, t: number) {
  const b = Math.floor(t / 5)
  if (!live(r, c, t)) return false
  // Same as market::coin_minute_ago. Both endpoints must be real samples.
  let missed = false
  for (let k = 0; k <= 12; k++) {
    const n = b - k
    if (r.bucketNo[c][n % 13] === n && r.bucket[c][n % 13] > 0) continue
    if (k === 0 || k === 12 || missed) return false
    missed = true
  }
  return true
}
// An order arriving one second later must still have a complete window.
// In particular a new 5 s bucket has no guaranteed sample until observed.
export const canSend = (r: Market, coin: number, t: number) => fresh(r, coin, t) && fresh(r, coin, t + 1)

// A crank records at rollup time, which can differ from the oracle publish second.
export function minuteChange(r: Market, c: number, t: number) {
  if (!live(r, c, t)) return null
  // Across a five-second boundary, the last complete sample can still be live.
  const end = fresh(r, c, t) ? t : fresh(r, c, t - 1) ? t - 1 : null
  if (end === null) return null
  return 100 * (r.px[c] / r.bucket[c][(Math.floor(end / 5) - 12) % 13] - 1)
}

export function mood(r: Market, c: number, t: number) {
  if (!fresh(r, c, t)) return 10000
  const prev = r.bucket[c][(Math.floor(t / 5) - 12) % 13],
    bp = Math.trunc(((r.px[c] - prev) * 10000) / prev)
  return bp > 20 ? 15000 : bp < -20 ? 7000 : 10000
}
export function income(r: Market, p: Pad, t: number, cycle = 0) {
  if (!p.creature || p.lifted) return 0
  const c = rules.creature(p.creature)
  const mult = p.lev && p.levEntry && p.levUntil > t && live(r, c.coin, t) ? p.lev : 1
  return Math.floor(Math.floor((c.rate * mood(r, c.coin, t) * mult) / 10000) * rules.cycleMult(cycle))
}
export const padQuote = (m: Market, p: Pad, t: number, viewer: HomeState, own: boolean) =>
  income(m, own ? p : { ...p, lev: 0 }, t, viewer.cycle)
export function runaway(o: RoomState['runaways'][number], t: number) {
  const l = Math.floor(length(xy(o), [0, MAP.streetTop])),
    s = 29 * Math.max(0, t - o.start)
  const leg = MAP.streetTop - MAP.dToZ(2320),
    u = (s - l) % (2 * leg)
  const f = l ? Math.floor((1000 * s) / l) / 1000 : 0
  const at: XY =
    s <= l
      ? [o.x + Math.trunc(-o.x * f), o.z + Math.trunc((MAP.streetTop - o.z) * f)]
      : [0, MAP.streetTop - Math.min(u, 2 * leg - u)]
  return { at, loose: s > l && t - o.start < 60 }
}
export const thiefOf = (a: AvatarState[], seat: number) =>
  a.find((b) => b.carryFrom.slice(0, b.carrying).includes(seat + 1))
export const raidTier = (h: HomeState) =>
  1 + (h.cycle || 0) + (h.upgrades?.[0] || 0) + (h.upgrades?.[1] || 0)
export function eligible(v: HomeState, j: number, t: number, seat: number, thief?: HomeState) {
  const p = v.pads[j]
  return (
    !!p?.creature &&
    (!thief || rules.tier(p.creature) <= raidTier(thief)) &&
    !v.shieldMs &&
    !p.lifted &&
    !p.owned &&
    (!p.claim || p.claim === seat + 1) &&
    t >= Math.max(v.lockUntil, v.robbedAt + 20, p.placedAt + 30)
  )
}
export const sources = (h: HomeState) => [
  ...h.pads.map((p) => p.creature),
  ...[...h.bench, ...h.cold].map((x) => rules.stored(x).id),
]
export const settled = (h: HomeState, j: number) =>
  j >= 12 ||
  (!h.pads[j].claim && !h.pads[j].lifted && (!h.pads[j].lev || h.pads[j].levUntil <= Date.now() / 1000))
// unstore can exchange a stored copy for a settled pad, even in a full Home.
export function canRestore(h: HomeState, src: number, pad: number) {
  return (
    Number.isInteger(src) &&
    src >= 12 &&
    !!sources(h)[src] &&
    Number.isInteger(pad) &&
    pad >= 0 &&
    pad < rules.padCap(h.upgrades[2]) &&
    (!h.pads[pad].creature || settled(h, pad))
  )
}
// ER decisions use whole seconds. A runner advances 29 dm at once, more
// than twice the grab radius. Do not offer a catch on an expiring position.
export function catchable(o: RoomState['runaways'][number], pos: XY, ms: number) {
  const cur = runaway(o, Math.floor(ms / 1000))
  const landing = runaway(o, Math.floor((ms + 450) / 1000))
  return (
    cur.loose &&
    landing.loose &&
    rules.within(pos, cur.at, MAP.grabRadius) &&
    rules.within(pos, landing.at, MAP.grabRadius)
  )
}

// A sweep teleports a runner to Home. Avoid sending a street destination
// across that discontinuity while the authoritative avatar is in flight.
export function sweepDue(
  r: Pick<RoomState, 'crashAt' | 'crashEnd' | 'crashKind'>,
  z: number,
  ms: number,
) {
  if (!r.crashEnd || ms >= r.crashEnd * 1000) return false
  const travel = rules.arrivalMs(z, r.crashKind)
  if (travel === null) return false
  const first = (r.crashAt + MAP.crash.warn + Math.ceil(travel / 1000)) * 1000
  return ms >= first - 450 && ms < first + MAP.crash.tailMs
}

export const airBag = (a: AvatarState) =>
  a.carryPad.slice(0, a.carrying).findIndex((p, j) => p === 255 && !a.carryFrom[j])
export function roomOnly(r: RoomState, h: HomeState, from: number, t: number) {
  return from > r.humans && h.botDay === Math.floor(t / 86400) && (h.botCount ?? 0) >= 3
}
export function context(
  r: RoomState,
  av: AvatarState[],
  i: number,
  t: number,
  homes: HomeState[],
  ms = t * 1000,
) {
  const a = av[i],
    pos = xy(a),
    base = homes[i],
    full = a.carrying >= rules.carryCap(base.upgrades[1]),
    thief = thiefOf(av, i)
  if (thief && rules.within(pos, xy(thief), MAP.tagRadius))
    return { cmd: 'tag', label: 'Bonk', id: thief.seat }
  if (a.carrying && rules.atBase(pos, i) && a.level) {
    if (roomOnly(r, base, a.carryFrom[a.carrying - 1], t))
      return { cmd: 'place', label: 'Bank · Room only' }
    const free = base.pads
      .slice(0, rules.padCap(base.upgrades[2]))
      .map((p, j) => (p.creature ? -1 : j))
      .filter((j) => j >= 0)
    if (free.some((j) => rules.floorOf(j) === a.level - 1)) return { cmd: 'place', label: 'Place' }
    if (!free.length && base.bench.includes(0)) return { cmd: 'place', label: 'Bench' }
    return { cmd: '', label: free.length ? 'Use stairs' : 'Base full' }
  }
  if (full) return { cmd: '', label: 'Go home' }
  if (!a.level) {
    const prize = r.street.findIndex(
      (o) =>
        o.airdrop &&
        o.creature &&
        o.listedAt <= t &&
        rules.within(pos, sockets[o.socket], MAP.grabRadius),
    )
    if (prize >= 0)
      return {
        cmd: 'grab',
        label: r.street[prize].creature === MAP.award ? 'Grab Tolyscar' : 'Grab Airdrop',
        id: prize,
      }
    const loose = r.runaways.findIndex((o) => o.creature && catchable(o, pos, ms))
    if (loose >= 0) return { cmd: 'runaway', label: 'Catch', id: loose }
    if (r.insider.creature && rules.within(pos, [r.insiderX, r.insiderZ], MAP.grabRadius))
      return { cmd: 'grab', label: 'Insider', id: MAP.insiderSlot }
    const slot = r.street.findIndex(
      (o) =>
        o.creature &&
        (!o.airdrop || o.listedAt <= t) &&
        rules.within(pos, sockets[o.socket], MAP.grabRadius),
    )
    if (slot >= 0) return { cmd: 'grab', label: 'Grab', id: slot }
  }
  const victim = MAP.bases.findIndex((_, j) => j !== i && rules.atBase(pos, j))
  if (victim >= 0) {
    const b = homes[victim],
      pads = b.pads
        .map((p, j) => ({ j, v: rules.sellValue(p.creature) }))
        .filter((o) => eligible(b, o.j, t, i, base))
        .sort((a, b) => b.v - a.v)
    const p = pads.find((o) => rules.floorOf(o.j) === a.level - 1)
    const beyond = b.pads.find(
      (p, j) =>
        rules.floorOf(j) === a.level - 1 &&
        eligible(b, j, t, i) &&
        rules.tier(p.creature) > raidTier(base),
    )
    if (!p && beyond && !a.yoinkSeat)
      return {
        cmd: '',
        label: 'Need Speed ' + (rules.tier(beyond.creature) - 1 - (base.cycle || 0) - base.upgrades[1]),
      }
    if (p && !a.yoinkSeat) return { cmd: 'yoink', label: 'Hold · Yoink', id: victim, pad: p.j }
    return {
      cmd: '',
      label: a.yoinkSeat
        ? 'Holding'
        : pads.length
          ? 'Use stairs'
          : t < r.gateUntil[victim]
            ? 'Locked'
            : b.pads.some((p) => p.creature)
              ? 'Protected'
              : 'Empty',
    }
  }
  return { cmd: '', label: a.carrying ? 'Go home' : 'Find' }
}
// game.rs rain_pos hashes the public room address, little-endian start and burst index.
export async function rainPositions(r: Pick<RoomState, 'key' | 'rainStart'>): Promise<XY[]> {
  const bytes = new Uint8Array(41),
    bounds = MAP.blockStart
  bytes.set(r.key.toBytes())
  new DataView(bytes.buffer).setBigInt64(32, BigInt(r.rainStart), true)
  return Promise.all(
    Array.from({ length: 100 }, async (_, i): Promise<XY> => {
      bytes[40] = i
      const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
      const block = i % 5,
        lo = bounds[block],
        slot = lo + (h[0] % (bounds[block + 1] - lo))
      return [MAP.mToDm(15) * (i % 10 < 5 ? 1 : -1), sockets[slot][1]]
    }),
  )
}
export function ranks(r: Pick<RoomState, 'points' | 'deliveries'> & { tieRanks?: number[] }) {
  return r.points
    .map((points, i) => ({ i, points }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        r.deliveries[b.i] - r.deliveries[a.i] ||
        (r.tieRanks?.[a.i] ?? a.i) - (r.tieRanks?.[b.i] ?? b.i),
    )
}

export function homeRate(m: Market, h: HomeState, t: number) {
  const cold = h.cold.reduce((total, raw) => {
    const id = rules.stored(raw).id
    if (!id) return total
    const c = rules.creature(id)
    return (
      total + Math.floor(Math.floor((c.rate * mood(m, c.coin, t)) / 20000) * rules.cycleMult(h.cycle))
    )
  }, 0)
  return h.pads.reduce((total, p) => total + income(m, p, t, h.cycle), cold)
}

// Advance via a tangent when the direct segment crosses a closed base.
// Keep the waypoint just outside the chain's circle to avoid alternating
// between "enter" and "blocked" at the boundary.
export function aroundGates(from: XY, to: XY, gates: readonly number[], t: number): XY {
  const distance = length(from, to)
  if (!distance) return to
  const x = (to[0] - from[0]) / distance,
    z = (to[1] - from[1]) / distance
  let out = to,
    first = distance
  MAP.bases.forEach((base, i) => {
    if (gates[i] <= t || rules.atBase(from, i) || rules.atBase(to, i)) return
    const dx = base[0] - from[0],
      dz = base[1] - from[1]
    const along = x * dx + z * dz,
      lateral = x * dz - z * dx
    if (along <= 0 || along >= first || Math.abs(lateral) > MAP.baseRadius + 3) return
    first = along
    const side = lateral > 0 ? 1 : -1
    const r = Math.hypot(dx, dz)
    const angle = Math.atan2(-dz, -dx) + side * Math.min(0.68, Math.acos(MAP.baseRadius / r) + 0.21)
    out = [
      base[0] + Math.cos(angle) * (MAP.baseRadius + 16),
      base[1] + Math.sin(angle) * (MAP.baseRadius + 16),
    ]
  })
  return out
}

export function protection(
  r: Pick<RoomState, 'mode' | 'started'>,
  h: Pick<HomeState, 'shieldMs'>,
  t: number,
) {
  const remaining = Math.ceil(h.shieldMs / 1000)
  return r.mode === 'bots' ? Math.min(remaining, Math.max(0, r.started + 90 - t)) : remaining
}
export function rideGoal(pos: XY, level: number, stolen: boolean, seconds: number) {
  const at = [...refuges].sort((a, b) => length(pos, a) - length(pos, b))[0]
  if (length(pos, at) / (0.8 * rules.runSpeed(level, stolen)) + 1 <= seconds) return at
}
export function bagEscape(r: RoomState, a: AvatarState, lvl: number, t: number) {
  if (!a.carrying || !r.crashEnd || a.level === 4) return
  const ms = rules.arrivalMs(a.z, r.crashKind)
  if (ms === null) return
  const wave = r.crashAt + MAP.crash.warn + ms / 1000 - t
  const home = length(xy(a), MAP.bases[a.seat]) / (0.8 * rules.runSpeed(lvl, loot(a))) + 1.5
  if (wave > -MAP.crash.tailMs / 1000 && home >= wave) return { home, wave: Math.max(0, wave) }
}
export function raidGoal(
  av: AvatarState[],
  homes: HomeState[],
  seat: number,
  pos: XY,
  t: number,
  blocked: (i: number) => boolean,
) {
  return MAP.bases
    .map((at, i) => ({ at, i }))
    .filter(
      ({ i, at }) =>
        i !== seat &&
        !blocked(i) &&
        length(xy(av[i]), at) > 150 &&
        homes[i].pads.slice(0, 4).some((_, j) => eligible(homes[i], j, t, seat, homes[seat])),
    )
    .sort((a, b) => length(pos, a.at) - length(pos, b.at))[0]
}
export function nearbyRaid(
  r: RoomState,
  av: AvatarState[],
  homes: HomeState[],
  seat: number,
  pos: XY,
  t: number,
  blocked: (i: number) => boolean,
  market?: Market,
  unguarded = !!r.crashEnd,
) {
  const h = homes[seat],
    slots = h.pads.slice(0, rules.padCap(h.upgrades[2]))
  const limit =
    10 *
    (market
      ? homeRate(market, h, t)
      : slots.reduce((sum, p) => sum + (p.lifted ? 0 : rules.rate(p.creature)), 0))
  const floor = Math.min(
    ...slots.map((p) =>
      market ? income(market, p, t, h.cycle) : p.creature ? rules.rate(p.creature) : 0,
    ),
  )
  return MAP.bases
    .flatMap((at, i) => {
      const away = length(xy(av[i]), at),
        d = length(pos, at)
      if (
        i === seat ||
        blocked(i) ||
        r.gateUntil[i] > t ||
        (unguarded ? i < r.humans || away < 100 : d > 420)
      )
        return []
      return homes[i].pads.slice(0, rules.padCap(homes[i].upgrades[2])).flatMap((p, j) => {
        if (!eligible(homes[i], j, t, seat, homes[seat])) return []
        const rate = market ? padQuote(market, p, t, h, false) : rules.rate(p.creature)
        return !unguarded && !roomOnly(r, h, i + 1, t) && rate <= floor
          ? []
          : [
              {
                i,
                at,
                away,
                d,
                rate,
                id: p.creature,
                seconds: Math.ceil(
                  length(at, MAP.bases[seat]) / (0.8 * rules.runSpeed(h.upgrades[0], true)),
                ),
              },
            ]
      })
    })
    .sort(
      (a, b) =>
        Number(a.rate > limit) - Number(b.rate > limit) ||
        (unguarded ? b.away - a.away : 0) ||
        b.rate - a.rate ||
        a.d - b.d,
    )[0]
}
export function jukeReady(a: AvatarState) {
  return loot(a) && !a.carryFlags.slice(0, a.carrying).some((f) => f >> 1)
}
export function promotion(old: HomeState, h: HomeState) {
  // A chain promotion fills a previously empty Bench slot with the displaced pad.
  // Do not turn an explicit exchange or a cold withdrawal into another promotion.
  for (const [pad, p] of h.pads.entries()) {
    const before = old.pads[pad]
    if (
      !before.creature ||
      !p.creature ||
      p.placedAt <= before.placedAt ||
      p.creature === before.creature
    )
      continue
    const j = h.bench.findIndex((id, j) => !old.bench[j] && id === before.creature)
    const gain = rules.rate(p.creature) - rules.rate(before.creature)
    if (j >= 0 && gain > 0)
      return { pad, src: 12 + j, benched: before.creature, id: p.creature, gain, at: p.placedAt }
  }
}

// Prefer the SDK's lossless decimal representation. A JS number cannot encode
// a Genesis discovery and the low Common bits at the same time.
export function discoveries(h: Pick<HomeState, 'discoveredBits' | 'discovered'>) {
  const mask = BigInt(h.discoveredBits ?? h.discovered)
  return Array.from({ length: 64 }, (_, i) => i + 1).filter((k) => (mask & (1n << BigInt(k - 1))) !== 0n)
}

export function nextListing(room: Pick<RoomState, 'street' | 'started' | 'endsAt'>, t: number) {
  const listed = room.street.find((o) => o.airdrop && o.creature)?.listedAt
  const first = room.started + 100
  const deadline = listed ?? first + 300 * Math.max(0, Math.floor((t - first) / 300) + 1)
  return deadline < room.endsAt ? deadline : undefined
}

// The collection remainder increments only for banked pile income (5,000 Wen/point).
// An unrelated deposit, e.g. a rain coin, must not trigger a collection toast.
export function collectedCredit(
  before: Pick<HomeState, 'cash' | 'collectRem'>,
  after: Pick<HomeState, 'cash' | 'collectRem'>,
) {
  const amount = after.cash - before.cash
  return amount > 0 && (before.collectRem + amount) % 5000 === after.collectRem ? amount : 0
}

// Anchor Entitlements is Borsh (no C padding). The two consumed bits and
// their external writes commit atomically in Redeem. Policy 2 is reserved
// before settlement and must never be interpreted as an earned zero.
export function decodeAward(
  account: Pick<AccountInfo<Buffer>, 'data' | 'owner'>,
  id: number,
  room: PublicKey,
  week: number,
  seat: number,
  owner: PublicKey,
) {
  const data = account.data
  const disc = idl.accounts.find((a) => a.name === 'Entitlements')!.discriminator
  if (
    !Number.isSafeInteger(id) ||
    id < 0 ||
    !P.room(id).equals(room) ||
    !account.owner.equals(PROGRAM_ID) ||
    !Number.isInteger(seat) ||
    seat < 0 ||
    seat > 7 ||
    ![481, 489, 497, 545].includes(data.length) ||
    !data.subarray(0, 8).equals(Buffer.from(disc)) ||
    !data.subarray(8, 40).equals(room.toBuffer())
  )
    throw Error('Wrong award account')
  const policy = data[48]
  if (policy === 0 || policy === 2) return null
  if (data.length >= 497 && [...data.subarray(489, 497)].sort().join() !== '0,1,2,3,4,5,6,7')
    throw Error('Invalid tie order')
  const off = 49 + 54 * seat
  if (
    ![1, 3, 4].includes(policy) ||
    data.readBigUInt64LE(40) !== BigInt(week) ||
    owner.equals(PublicKey.default) ||
    !data.subarray(off, off + 32).equals(owner.toBuffer()) ||
    data[off + 32] !== seat ||
    data[off + 51] > 1 ||
    data[off + 52] > 1 ||
    data[off + 53] > 3
  )
    throw Error('Wrong award')
  const delta = data.readUInt32LE(off + 33),
    total = data.readBigUInt64LE(off + 37),
    sequence = data.readUInt32LE(off + 45),
    units = data[off + 50],
    consumed = data[off + 53]
  if (
    !sequence ||
    total < BigInt(delta) ||
    ![0, 1, 3, 5].includes(units) ||
    (units && !data[off + 51]) ||
    (!units && consumed & 2) ||
    (policy === 4 && (units || consumed))
  )
    throw Error('Invalid award state')
  return {
    policy,
    unlockAt: policy === 3 && data.length >= 489 ? Number(data.readBigInt64LE(481)) : undefined,
    delta,
    total,
    sequence,
    units,
    qualified: !!data[off + 51],
    weekly: !!(consumed & 1),
    wen: !!(consumed & 2),
  }
}

export function rematchUrl(current: URL, id: number) {
  const params = current.searchParams
  const crew = params.get('night') || params.get('crew')
  const next = new URL(current.pathname, current.origin)
  next.searchParams.set('online', 'pvp')
  // Preserve the same public invite across rematches. Reusing a settled
  // night as a registration would try to enter a closed booking.
  next.searchParams.set('crew', crew && /^(?:[a-f0-9]{32}|[0-9]{1,16})$/.test(crew) ? crew : String(id))
  const invite = params.get('invite')
  if (invite && /^[a-zA-Z0-9_-]{1,64}$/.test(invite)) next.searchParams.set('invite', invite)
  return next
}

export function retainActions(list: { name: string; sig: string }[], name: string, sig: string) {
  if (list.some((x) => x.sig === sig)) return list
  const action =
    ({ grab: 'Grab', place: 'Place', finish: 'Steal' } as Record<string, string>)[name] || name
  let recent = 0
  return [{ name: action, sig }, ...list].filter(
    (x) => ['Grab', 'Place', 'Steal'].includes(x.name) || ++recent <= 5,
  )
}

export type NextAction = {
  action: 'Collect' | 'Sell' | 'Place' | 'Bench' | 'Bank' | 'Home' | 'Steal' | 'Use stairs'
  destination: 'bank' | 'shop' | 'here' | 'home' | 'rival'
  blocker?: 'Base full' | 'Wrong floor'
  persistent: boolean
}
export function placementHint(
  c: ReturnType<typeof context>,
  temporary: boolean,
  home: boolean,
): NextAction | undefined {
  if (c.cmd === 'yoink') return { action: 'Steal', destination: 'rival', persistent: !temporary }
  if (c.cmd === 'place')
    return {
      action: temporary ? 'Bank' : c.label === 'Bench' ? 'Bench' : 'Place',
      destination: 'here',
      persistent: !temporary,
    }
  if (c.label === 'Base full')
    return { action: 'Sell', destination: 'shop', blocker: 'Base full', persistent: true }
  if (c.label === 'Use stairs')
    return { action: 'Use stairs', destination: 'here', blocker: 'Wrong floor', persistent: true }
  if (c.label === 'Go home')
    return {
      action: home ? 'Use stairs' : 'Home',
      destination: home ? 'here' : 'home',
      persistent: !temporary,
    }
}
