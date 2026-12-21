import { MAP, rules } from '@crasho/sdk'
import { houseWidth, spotXZ, nearestSpot } from './home'
import { cast as roster } from './cast'
import { mood, type Feed, type Quote } from '../market/oracle'
export const cast = roster.map((c, id) => (c.tier < 3 ? c : { ...c, base: rules.rate(id) }))
export const names = [
  'You',
  '100x Larry',
  'Stable Sid',
  'Forever Bag Benny',
  'Copy Cat Carl',
  'Diamond Dan',
  'Airdrop Andy',
  'Short Sally',
]
export const tiers = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Whale', 'Insider', 'Genesis'],
  zones = [
    'Green',
    'Yellow',
    'Orange',
    'Red',
    'Rug Vault',
    'Mega Crash vault',
    'Secret spots',
    'Genesis window',
  ]
export const groups = tiers.map((_, z) => cast.flatMap((c, k) => (k && c.tier === z ? [k] : [])))
export const legacy = [0, 15, 1, 2, 3, 16, 17, 4, 5, 27, 28, 29, 38, 39, 40, 47, 48]
export const ownTicks = (a: Item) => [1, 3, 6, 12, 24, 24, 24, 24][cast[a.k].tier] * 216000
export const owned = (a: Item) => a.held >= ownTicks(a)
export const seasonPoints = (p: Player) => p.season.reduce((v, n, j) => v + n * [100, 60, 250, 25][j], 0)
export const seasonLength = 14 * 86400000
export const seasonStart = Date.UTC(2026, 11, 14)
export const visibleTo = (p: Point, o: Drop) =>
  cast[o.item.k].tier !== 6 || dist(p, o) <= MAP.insiderReveal / 10
export const secretSpots = [
  [-12, 18],
  [12, 78],
  [-12, 138],
  [12, 198],
]
export const decks = MAP.refugeD
export const cardCost = [
  975000, 3000000, 6000000, 10000000, 16000000, 27000000, 44000000, 72000000, 115000000, 185000000,
]
export const cards = [
  [6, 9],
  [1, 7, 10, 12],
  [2, 5, 11, 13],
  [3, 4, 8, 14],
  [9, 10, 12, 15],
  [5, 5, 13, 14, 16],
  [9, 9, 10, 10, 15, 16],
  [12, 12, 13, 13, 14, 15],
  [11, 11, 14, 14, 15, 16, 16],
  [12, 13, 14, 15, 15, 16, 16],
].map((row) => row.map((k) => legacy[k]))
export const tracks = ['Speed', 'Carry', 'Home floors', 'Diamond Lock', 'Magnet'],
  caps = [6, 2, rules.upgradeMax[2], 4, 4],
  prices = [400, 8000, rules.upgradeCost(2, 0), 3000, 250],
  radius = [0.9, 2, 4, 7, 12]
export const skins = ['Concrete', 'Graffiti', 'Gold', 'Neon', 'Candy', 'Vault steel'],
  thresholds = [0, 500, 1500, 4000, 7500, 12000]
export const U = 3686400n,
  wen = (n: number) => BigInt(Math.round(n * Number(U))),
  amt = (n: bigint) => Number(n) / Number(U)
export type Point = { x: number; d: number }
export const point = (x = 0, d = 0) => ({ x, d }),
  side = (i: number) => (i % 2 ? 1 : -1)
export const home = (i: number) => point(side(i) * 14.5, -6 - 12 * Math.floor(i / 2)),
  shop = point(0, -18)
export const houseLocal = (i: number, p: Point): [number, number] => [
  ((home(i).d - p.d) * side(i)) / houseWidth,
  23 - p.x * side(i),
]
export const housePoint = (i: number, x: number, z: number) =>
  point(side(i) * (23 - z), home(i).d - houseWidth * x * side(i))
export const pad = (i: number, j: number) => housePoint(i, ...spotXZ(j))
export const reserved = (s: State, p: Player, j: number) =>
  p.items.some((a) => a.slot === j) ||
  s.ps.some((b) => b.bag.some((a) => a.from === p.i && a.slot === j))
export const preferred = (s: State, p: Player) =>
  nearestSpot(p.up[2], (j) => reserved(s, p, j), ...houseLocal(p.i, p), p.floor)

export const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.d - q.d)
export const lot = (p: Point) =>
  p.d < 0 && Math.abs(p.x) > 15 ? 2 * Math.floor(-p.d / 12) + (p.x > 0 ? 1 : 0) : -1
export const atHome = (p: Player) =>
  lot(p) === p.i || (p.x * side(p.i) >= 14 && Math.abs(p.d - home(p.i).d) <= 2)
export const zone = (p: Point) => Math.min(4, Math.floor(p.d / MAP.blockLength))
export type Item = {
  held: number
  uid: number
  k: number
  slot: number
  safe: number
  policy: number
  from: number
  crown: boolean
  lostRate: number
  edition: string
  rescued: boolean
}
export type Drop = Point & { landing?: number; item: Item; start: number; back: boolean; owner: number }
export type Contract = {
  uid: number
  entry: Quote
  armedAt?: number
  opened?: number
  lastAt?: number
  heldBonus?: bigint
  lev: number
  left: number
  coin: string
}
export type Hold = { victim: number; uid: number; start: number; crown: boolean }
export const empty = () => ({
  x: 0,
  d: 0,
  jump: false,
  e: false,
  spot: -1,
  press: false,
  lock: false,
  collect: false,
})
export type Input = ReturnType<typeof empty>
export const player = (i: number) => ({
  i,
  ...home(i),
  floor: 0,
  y: 0,
  vx: 0,
  vd: 0,
  vy: 0,
  yaw: i % 2 ? -0.95 : 0.95,
  ground: true,
  coyote: 0,
  jump: 0,
  stun: 0,
  jukeUntil: 0,
  juked: false,
  lessonPad: null as Point | null,
  pursueAt: 0,
  lastE: 0,
  grabUntil: 0,
  bank: 0n,
  pile: 0n,
  remainder: 0n,
  airBag: 0,
  score: 0,
  total: 0,
  season: [0, 0, 0, 0],
  r: 0,
  skin: 0,
  up: [0, 0, 0, 0, 0],
  bag: [] as Item[],
  items: [] as Item[],
  manual: 0,
  ready: 0,
  robbed: 0,
  revenge: {} as Record<number, number>,
  ban: {} as Record<number, number>,
  awards: {} as Record<string, number>,
  hold: null as Hold | null,
  order: null as Contract | null,
  sendReady: 0,
  lastLev: 0,
  seen: [] as number[],
  editions: [] as string[],
  yoinks: {} as Record<number, number>,
  losses: 0,
  covered: false,
  stored: false,
  lastGift: 0,
  deliveries: 0,
  steals: 0,
  tags: 0,
  opened: -1,
  plate: 0,
  plateUsed: false,
  result: '',
  saved: 0,
  impact: point(),
  impactY: 0,
  washed: [] as Item[],
  think: empty(),
  target: null as Point | null,
  raid: -1,
  raidAt: [0, 75, 0, 120, 60, 100, 5, 40][i] * 60,
  wait: 0,
  route: '',
  wasHome: false,
  shopAt: 3600,
  shopTrip: false,
  build: 0,
  lastRaid: -9999,
  chat: '',
  chatEnd: 0,
  trail: [] as { d: number; jump: boolean }[],
  intent: 0,
})
export type Player = ReturnType<typeof player>
export type Receipt = { i: number; k: number; rate: number; pay: number; tick: number }
export type Notice = {
  feed?: import('../ui/lane').FeedEvent
  slot?: number
  kind: string
  msg: string
  k: number
  i: number
}
export type War = { sum: bigint; mine: bigint; seats: number; by: Record<number, bigint> }
export function initial(seed: number, utc: number) {
  return {
    version: 3,
    seasonId: -1,
    lastSeason: [] as number[],
    solOpen: null as Quote | null,
    solLast: null as Quote | null,
    bigDay: false,
    seed,
    t: 0,
    utc,
    streams: {} as Record<string, number>,
    bags: [[], [], []] as number[][],
    uid: 0,
    ps: names.map((_, i) => player(i)),
    feed: {} as Feed,
    stock: [] as Drop[],
    loose: [] as Drop[],
    crown: -1,
    gate: 0,
    shut: 0,
    wave: { launch: 2700, kind: 1, speed: 14, h: 2.1, mega: false, active: false },
    rise: 0,
    report: '',
    pending: false,
    nextMega: 0,
    nextDrop: 18000,
    lastDrop: -18000,
    bonus: false,
    rain: 0,
    rainActive: false,
    coins: [] as (Point & { life: number; value: number })[],
    cool: 0,
    reset: true,
    trigger: 0,
    dev: false,
    windows: [] as string[],
    wars: {} as Record<string, War>,
    previous: {} as Record<string, War>,
    lastRank: [] as string[],
    week: 0,
    notices: [] as Notice[],
    receipts: [] as Receipt[],
    auto: false,
    usedAuto: false,
    session: 0,
    started: false,
    lesson: 0,
    lessonAt: 0,
    defence: null as { thief: number; uid: number; start: number } | null,
    defended: false,
    flank: null as { thief: number; uid: number; start: number } | null,
    nextRaid: 0,
    attempts: 0,
    saves: 0,
    collectTaught: false,
    promotion: null as {
      promoted: number
      benched: number
      pad: number
      gain: number
      expires: number
    } | null,
    waveStart: 264,
    dirty: false,
    banter: 0,
  }
}
export type State = ReturnType<typeof initial>
export function note(
  s: State,
  kind: string,
  msg: string,
  k = 0,
  i = 0,
  slot?: number,
  feed?: Notice['feed'],
) {
  s.notices.push({ kind, msg, k, i, slot, feed })
  s.dirty = true
}
export function roll(s: State, key: string, n: number) {
  let x = s.streams[key]
  if (!x) {
    x = 2166136261
    for (const ch of s.seed + '/' + key) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0
    x = x || 1
  }
  do {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    x >>>= 0
  } while (x > Math.floor(4294967295 / n) * n)
  s.streams[key] = x
  return (x - 1) % n
}
function mix<T>(s: State, key: string, a: T[]) {
  for (let j = a.length - 1; j > 0; j--) {
    const n = roll(s, key, j + 1)
    ;[a[j], a[n]] = [a[n], a[j]]
  }
  return a
}
export const make = (s: State, k: number): Item => ({
  uid: ++s.uid,
  held: 0,
  k,
  slot: -1,
  safe: 0,
  policy: 0,
  from: -1,
  crown: false,
  lostRate: 0,
  edition: '',
  rescued: false,
})
export const drop = (p: Point, item: Item, owner = -1, start = 0): Drop => ({
  ...p,
  x: p.x,
  d: p.d,
  item,
  owner,
  start,
  back: false,
})
export const launchUTC = Date.UTC(2026, 11, 18, 6),
  eventOne = Date.UTC(2026, 11, 19, 18)
export function disconnect(s: State) {
  s.feed = {}
  s.bigDay = false
  if (!s.dev) s.stock = s.stock.filter((o) => cast[o.item.k].tier !== 7)
}
export function calendar(s: State, utc: number) {
  s.utc = Math.max(utc, s.utc)
  const date = new Date(s.utc),
    week = Math.floor((s.utc + 259200000) / 604800000)
  if (week > s.week) {
    s.previous = s.wars
    s.wars = {}
    s.lastRank = []
    s.week = week
    s.dirty = true
  }
  const season = Math.floor((s.utc - seasonStart) / seasonLength)
  if (season > s.seasonId) {
    s.lastSeason = s.ps.map(seasonPoints)
    s.seasonId = season
    for (const p of s.ps) p.season = [0, 0, 0, 0]
    s.dirty = true
  }
  const dev = date.getUTCDay() === 6 && date.getUTCHours() === 18
  if (s.dev && !dev) {
    s.stock = s.stock.filter((o) => !o.item.edition && (s.bigDay || cast[o.item.k].tier !== 7))
    note(s, 'end', 'Dev logged off. The receipts remain.')
  }
  s.dev = dev
}
// Per 50 listings (2,000 draws) these balanced bags allocate 1,000/500/260/140/70/24/5/1.
// Locked special slots return to Green. Whale draws run on actual Mega Crash starts.
function chance(s: State, j: number, n: number) {
  const bag = s.bags[j]
  if (!bag.length)
    bag.push(
      ...mix(
        s,
        'premium' + j,
        Array.from({ length: 50 }, (_, i) => +(i < n)),
      ),
    )
  return !!bag.pop()
}
function replaceGreen(s: State, k: number, x: number, d: number) {
  const idx = s.stock.findLastIndex((o) => !o.landing && cast[o.item.k].tier === 0 && o.d > 8)
  const extra = drop(point(x, d), make(s, k))
  if (idx >= 0) s.stock[idx] = extra
  else s.stock.push(extra)
}
export function megaListing(s: State) {
  if (s.wave.active && s.wave.mega && chance(s, 0, 24)) {
    replaceGreen(s, 54 + roll(s, 'whales', 5), 0, 261)
    note(s, 'whale', 'Whale sighting · Rug Vault')
  }
}
export function refresh(s: State) {
  const hasBonus = s.bonus && s.feed.SOL?.length >= 301
  if (hasBonus) s.bonus = false
  const n = (s.streams.listIndex = ((s.streams.listIndex || 0) % 5) + 1)
  const counts = [20, 10, 5 + +(n === 5), 3 - +(n === 5), 1 + +(n <= 2)]
  counts[0] += 40 - counts.reduce((a, b) => a + b)
  if (hasBonus) {
    counts[1] += 10
    counts[0] -= 10
  } else if (s.dev) {
    counts[0] -= 16
    counts[1] += 8
    counts[2] += 5
    counts[3] += 3
  }
  // Keep recent washed pickups available after the tail even across a reroll.
  const falling = s.stock.filter((o) => o.landing && o.landing + 1200 >= s.t)
  const washed = s.stock.filter((o) => o.owner > 0 && s.t - o.start < 1800)
  const whale = s.stock.find(
    (o) => o.owner < 0 && cast[o.item.k].tier === 5 && s.wave.active && s.wave.mega,
  )
  s.stock = []
  counts.forEach((count, z) => {
    const loc = mix(
      s,
      'pads' + z,
      Array.from({ length: MAP.blockStart[z + 1] - MAP.blockStart[z] }, (_, j) => {
        const [x, zDm] = rules.socketPos(MAP.blockStart[z] + j)
        return point(x / 10, (MAP.streetTop - zDm) / 10)
      }),
    )
    if (!z && !loc.slice(0, count).some((o) => o.d <= 7.5)) loc[count - 1] = loc.find((o) => o.d <= 7.5)!
    let ks: number[] = []
    for (const p of loc.slice(0, count)) {
      if (!ks.length) ks = mix(s, 'faces' + z, [...groups[z]])
      s.stock.push(drop(p, make(s, ks.pop()!)))
    }
  })
  // Rotate the two first-Cycle targets through existing slots. No extra listing or free gift.
  for (const [j, k] of [17, 27].entries()) {
    if (s.t % 7200 !== 0 || s.stock.some((o) => o.item.k === k)) continue
    const slots = s.stock.filter((o) => zone(o) === j + 1)
    slots[roll(s, 'mercy' + j, slots.length)].item.k = k
  }
  if (whale) {
    const i = s.stock.findLastIndex((o) => cast[o.item.k].tier === 0)
    s.stock[i] = whale
  }
  if (chance(s, 1, 5)) {
    const j = roll(s, 'insiders', 4),
      [x, d] = secretSpots[j]
    replaceGreen(s, 59 + j, x, d)
  }
  if ((s.dev || s.bigDay) && chance(s, 2, 1)) replaceGreen(s, 63 + roll(s, 'genesis', 2), 0, 249)
  if (s.dev)
    for (let j = 0; j < 2; j++) {
      const minute = Math.floor((s.utc - eventOne - j * 604800000) / 60000),
        id = '0' + (j + 1) + '-' + (minute / 15 + 1)
      if (minute >= 0 && minute < 60 && minute % 15 === 0 && !s.windows.includes(id)) {
        const o = s.stock.find((o) => o.item.k === 16 + j) ?? s.stock.find((o) => zone(o) === 1)!
        o.item.k = 16 + j
        o.item.edition = id
        s.windows.push(id)
      }
    }
  s.stock.push(...washed, ...falling)
}
export const price = (p: Player, j: number) =>
  j === 2 ? rules.upgradeCost(2, p.up[2]) : Math.round(prices[j] * 1.6 ** p.up[j])
export const score = (s: State, p: Player, n: number, source: string) => {
  if (!p.i && n > 0) note(s, 'points', '+' + n + ' · ' + source)
  p.score += n
  p.total += n
}
export const locked = (s: State, p: Player) => Math.max(p.manual, p.robbed) > s.t
export const incoming = (s: State, p: Player) =>
  s.ps.find((a) => a.hold?.victim === p.i || a.bag.some((b) => b.from === p.i))
export const contested = (s: State, a: Item) => s.ps.some((p) => p.hold?.uid === a.uid)
export const active = (p: Player, a: Item) => p.order?.uid === a.uid
export const printed = (a: Item) => cast[a.k].base
export const sale = (a: Item) => printed(a) * 40
export const free = (s: State, p: Player) =>
  Array.from({ length: rules.padCap(p.up[2]) }, (_, i) => i).find(
    (j) =>
      !p.items.some((a) => a.slot === j) &&
      !s.ps.some((b) => b.bag.some((a) => a.from === p.i && a.slot === j)),
  ) ?? -1
export function rate(s: State, p: Player, a: Item) {
  const q = s.feed[cast[a.k].coin]
  return a.slot === -1
    ? 0
    : printed(a) *
        mood(q) *
        1.5 ** p.r *
        (a.slot === -2 ? 0.5 : 1) *
        (active(p, a) && !p.order?.armedAt && q?.length >= 61 ? p.order!.lev : 1)
}
export const income = (s: State, p: Player) => p.items.reduce((v, a) => v + rate(s, p, a), 0)
export const value = (p: Player) => amt(p.bank + p.pile) + p.items.reduce((n, a) => n + sale(a), 0)
export function own(s: State, p: Player, a: Item, slot = free(s, p)) {
  if (!p.i && slot === -1) {
    // Never shuffle a reserved, insured, locked-in or contracted copy.
    const low = p.items
      .filter((o) => o.slot >= 0 && !contested(s, o) && !active(p, o) && o.policy <= s.t && !owned(o))
      .sort((x, y) => rate(s, p, x) - rate(s, p, y))[0]
    if (low) {
      const gain = rate(s, p, { ...a, slot: low.slot }) - rate(s, p, low)
      if (gain > 0) {
        slot = low.slot
        low.slot = -1
        s.promotion = { promoted: a.uid, benched: low.uid, pad: slot, gain, expires: s.t + 600 }
      }
    }
  }
  Object.assign(a, { slot, from: -1, safe: slot < 0 ? 0 : s.t + 1800, policy: 0 })
  p.items.push(a)
  if (a.edition && !p.editions.includes(a.edition)) p.editions.push(a.edition)
  if (!p.seen.includes(a.k)) {
    p.seen.push(a.k)
    score(s, p, p.seen.length === 64 ? 1100 : 100, 'collection')
  }
  s.dirty = true
}
export function airdrop(s: State) {
  const p = s.ps[0]
  const pads = p.items.filter((a) => a.slot >= 0)
  const weakest = pads.length ? Math.min(...pads.map((a) => cast[a.k].tier)) : 0
  const tier = Math.min(weakest + 1, Math.max(3, p.r + 1), 5)
  const group = groups[tier]
  const item = make(s, group[roll(s, 'air', group.length)])
  const o = drop(point(0, 17.5), item)
  o.landing = s.t + 600
  s.stock.push(o)
  note(s, 'incoming', 'Airdrop in 10s · Race to the beam!', item.k, 0, undefined, {
    kind: 'drop',
    seconds: (o.landing - s.t) / 60,
  })
}
export function gift(s: State, p: Player) {
  const key = 'gift' + p.i,
    n = roll(s, key, 100),
    group = groups[+(n >= 80)],
    k = group[roll(s, key, group.length)]
  own(s, p, make(s, k))
  p.lastGift = k
  score(s, p, 15, 'welcome draw')
  note(s, 'gift', 'Welcome draw · ' + cast[k].name, k, p.i)
}
export function create(seed: number, utc: number) {
  const s = initial(seed, utc)
  calendar(s, utc)
  refresh(s)
  s.ps.forEach((p) => gift(s, p))
  return s
}
export function ranking(s: State) {
  return [...s.ps].sort((a, b) => b.score - a.score || b.deliveries - a.deliveries || a.i - b.i)
}
export const needed = (p: Player) => cards[p.r] || []
export const pinned = (p: Player, a: Item) =>
  p.items
    .filter((v) => v.k === a.k && !v.edition)
    .sort((a, b) => a.slot - b.slot)
    .slice(0, needed(p).filter((k) => a.k === k).length)
    .includes(a)

export function undoPromotion(s: State) {
  const u = s.promotion,
    p = s.ps[0]
  if (!u || s.t > u.expires) return false
  const a = p.items.find((o) => o.uid === u.promoted && o.slot === u.pad)
  const b = p.items.find((o) => o.uid === u.benched && o.slot === -1)
  if (!a || !b || contested(s, a) || active(p, a) || a.policy > s.t) return false
  a.slot = -1
  b.slot = u.pad
  s.promotion = null
  note(s, 'move', 'Original pad restored', b.k)
  return true
}
