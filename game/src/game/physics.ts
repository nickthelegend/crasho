import { rules, MAP } from '@crasho/sdk'
import { walkFloor, storey } from './home'
import {
  note,
  houseLocal,
  owned,
  atHome,
  cast,
  decks,
  dist,
  home,
  incoming,
  locked,
  lot,
  pad,
  point,
  side,
  shop,
  type Input,
  type Item,
  type Player,
  type Point,
  type State,
} from './state'
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const nearDeck = (d: number) =>
  decks.reduce((a, b) => (Math.abs(a - d) <= Math.abs(b - d) ? a : b))
export const groundedHeight = (s: State, p: Point) =>
  p.d >= 0 && Math.abs(p.x) <= MAP.refugeX[1] / 10 && Math.abs(nearDeck(p.d) - p.d) <= 3
    ? clamp((Math.abs(p.x) - 4) / 6, 0, 1) * (4.6 + s.rise)
    : 0
export const loaded = (p: Player) => p.bag.some((a) => a.from >= 0)
export const speed = (p: Player) => (7 + p.up[0] * 0.7) * (loaded(p) ? 0.75 : 1 - 0.08 * p.bag.length)
export const clearIn = (s: State) =>
  (s.wave.launch - s.t) / 60 + (s.waveStart ?? 264) / s.wave.speed + MAP.crash.tailMs / 1000
export const front = (s: State) => (s.waveStart ?? 264) + ((s.wave.launch - s.t) * s.wave.speed) / 60
export const eta = (s: State, p: Point) => (front(s) - Math.max(p.d, 0)) / s.wave.speed
export const safe = (s: State, p: Player) => p.d < 0 || p.y >= s.wave.h
export const gateOpen = (s: State) => s.gate > s.t && s.t >= s.gate - 480
export const stepTo = (p: Point, q: Point, r: number) => {
  const l = Math.max(dist(p, q), 0.001),
    k = Math.min(r, l) / l
  return point(p.x + (q.x - p.x) * k, p.d + (q.d - p.d) * k)
}
export function route(s: State, p: Player, target: Point): Point {
  const here = lot(p),
    there = lot(target)
  if (here >= 0 && here !== there)
    return Math.abs(p.d - home(here).d) > 1.1
      ? point(p.x, home(here).d)
      : point(side(here) * 13, home(here).d)
  if (
    there >= 0 &&
    here !== there &&
    (Math.abs(p.d - home(there).d) > 1.1 || Math.abs(p.x) < 14.3 || p.x * target.x < 0)
  )
    return point(side(there) * 14.6, home(there).d)
  // Exit a stair bay before aiming at a distant gate. Otherwise a closed vault can pull
  // runners directly into the next solid riser and keep them there until the next wave.
  if (p.d >= 0 && Math.abs(p.x) > 3.74 && Math.abs(target.d - p.d) > 3)
    return point(Math.sign(p.x) * 3.1, p.d)
  if (
    p.d >= 0 &&
    Math.abs(p.x) > 4 &&
    Math.abs(p.d - nearDeck(p.d)) > 3 &&
    Math.abs(target.d - nearDeck(target.d)) < 3
  )
    return point(Math.sign(p.x) * 3.1, p.d)
  if ((p.d - 240) * (target.d - 240) < 0 && !gateOpen(s)) return point(0, p.d > 240 ? 246 : 234)
  if (p.d < 0 && target.d >= 0 && Math.abs(p.x) > 4) return point(Math.sign(p.x) * 3, -1)
  if (p.d >= 0 && target.d < 0 && Math.abs(target.x) > 4) return point(Math.sign(target.x) * 3, -1)
  // Approach the outer discs through their own bay, perpendicular to the ramps.
  if (target.d >= 0 && Math.abs(target.x) > 4 && Math.abs(target.d - p.d) > 0.45)
    return point(Math.sign(target.x) * 3.1, target.d)
  return target
}
export function refuge(p: Player) {
  const d = p.d > 240 ? 252 : Math.min(decks.at(-2)!, nearDeck(p.d)),
    x = p.x < 0 ? -1 : 1
  return Math.abs(p.d - d) > 2.5 ? point(x * 3.75, d) : point(x * 11, d)
}
// The ride is optional. Budget the gate exit, the foot of the ramp and
// the climb, with a second for turns. Emergency refuge stays available.
export function rideCandle(s: State) {
  const p = s.ps[0],
    side = p.x < 0 ? -1 : 1,
    deck = refuge(p).d
  const goal = point(11 * side, deck)
  const foot = point(3.75 * side, deck)
  const gate = lot(p) >= 0 ? home(lot(p)) : p
  const far = Math.abs(p.d - deck) > 2.5
  const mouth = gate.d < 0 ? point(3 * side, -1) : gate
  const path = far
    ? dist(p, gate) + dist(gate, mouth) + dist(mouth, foot) + dist(foot, goal)
    : dist(p, goal)
  if (path / speed(p) + 1 <= (s.wave.launch - s.t) / 60) return goal
}
export function canTag(p: Player, b: Player) {
  return (
    dist(p, b) <= 1.65 &&
    Math.abs(p.y - b.y) <= 1.3 &&
    (lot(p) === lot(b) ||
      (Math.abs(p.d - home(Math.max(lot(p), lot(b))).d) < 1.9 &&
        Math.abs(b.d - home(Math.max(lot(p), lot(b))).d) < 1.9))
  )
}
export const raidTier = (p: Player) => 1 + p.r + p.up[0] + p.up[1]
export function eligible(s: State, p: Player, b: Player, a: Item) {
  return (
    b !== p &&
    cast[a.k].tier <= raidTier(p) &&
    !owned(a) &&
    a.slot >= 0 &&
    a.safe <= s.t &&
    (b.i !== 0 || s.t >= 36000) &&
    !(p.ban[b.i] > s.t) &&
    !locked(s, b) &&
    (!incoming(s, b) ||
      (!b.i &&
        (s.defence?.thief === p.i || s.flank?.thief === p.i) &&
        !s.ps.some((other) => other.hold?.uid === a.uid))) &&
    (!b.i || !canTag(p, b))
  )
}
export const closest = <T extends Point>(p: Point, arr: T[], max = Infinity) => {
  let r: T | undefined
  for (const a of arr) {
    const n = dist(p, a)
    if (n <= max && (!r || n < max)) {
      max = n
      r = a
    }
  }
  return r
}
export function context(s: State, p: Player) {
  const i = lot(p),
    b = s.ps[i],
    room = p.bag.length <= p.up[1]
  if (p.hold) return { verb: 'Yoink', id: p.hold.uid }
  if (p.stun > s.t) return { verb: 'Washed', id: 0 }
  if (atHome(p) && p.bag.length) return { verb: 'Place all', id: 0 }
  if (room && p.ground && (p.y < 0.65 || !!b)) {
    const prize = s.stock.find((o) => o.landing && o.landing <= s.t && dist(p, o) <= (p.i ? 1.8 : 2.08))
    const a =
      prize ??
      closest(
        p,
        [...s.loose.filter((o) => o.d >= 0), ...s.stock].filter(
          (o) => (!o.landing || o.landing <= s.t) && (gateOpen(s) || o.d >= 240 === p.d >= 240),
        ),
        p.i ? 1.8 : 2.08,
      )
    if (a) return { verb: 'Grab', id: a.item.uid }
    if (b && b !== p) {
      const o = closest(
        p,
        b.items
          .filter((a) => eligible(s, p, b, a) && Math.abs(p.floor - rules.floorOf(a.slot)) < 0.05)
          .map((a) => ({ ...pad(i, a.slot), id: a.uid })),
        1.6,
      )
      if (o) return { verb: 'Yoink', id: o.id }
      const beyond = b.items.find(
        (a) =>
          a.slot >= 0 &&
          !owned(a) &&
          a.safe <= s.t &&
          !locked(s, b) &&
          rules.floorOf(a.slot) === Math.round(p.floor) &&
          dist(p, pad(i, a.slot)) <= 1.6 &&
          cast[a.k].tier > raidTier(p),
      )
      if (beyond) return { verb: 'Need Speed ' + (cast[beyond.k].tier - 1 - p.r - p.up[1]), id: 0 }
    }
  }
  if (dist(p, shop) <= 2.2) return { verb: 'Pawn Shop', id: 0 }
  if (dist(p, point(0, -32)) <= 1.8) return { verb: 'Standings', id: 0 }
  if (atHome(p)) {
    const item = closest(
      p,
      p.items
        .filter((a) => a.slot >= 0 && Math.abs(p.floor - rules.floorOf(a.slot)) < 0.05)
        .map((a) => ({ ...pad(i, a.slot), id: a.uid })),
      1.8,
    )
    return { verb: item ? 'Inspect' : 'Home', id: item?.id || 0 }
  }
  return { verb: !room ? 'Full stack' : b ? 'Protected' : 'Grab', id: 0 }
}
function allowed(s: State, p: Player, q: Point) {
  const a = lot(p),
    b = lot(q)
  if (q.d < -47.65 || q.d > 263.65 || Math.abs(q.x) > 31.65) return false
  if (q.d >= 0) {
    if (
      Math.abs(q.x) > MAP.streetHalfWidth / 10 - 0.35 ||
      (Math.abs(q.d - 240) < 0.35 && (!gateOpen(s) || Math.abs(q.x) > 2.65))
    )
      return false
    if (groundedHeight(s, q) > Math.max(p.y, groundedHeight(s, p)) + 0.24) return false
  }
  if (b >= 0 && Math.abs(q.d - home(b).d) > 4.65) return false
  if (a !== b) {
    const id = Math.max(a, b)
    if (Math.abs(q.d - home(id).d) > 1.65 || (b >= 0 && locked(s, s.ps[b]))) return false
  }
  return true
}
const quant = (n: number) => (Math.sign(n) * Math.round(Math.abs(n) * 1e6)) / 1e6
export function move(s: State, p: Player, i: Input) {
  if (p.stun > s.t) return
  if (!loaded(p)) {
    p.juked = false
    p.jukeUntil = 0
  } else if (i.jump && !p.juked) {
    p.juked = true
    p.jukeUntil = s.t + 72
    note(s, 'juke', 'Juke! · 1.2 s', 0, p.i)
  }
  const v = (speed(p) * (p.jukeUntil > s.t ? 2 : 1)) / Math.max(1, Math.hypot(i.x, i.d)),
    dx = i.x * v - p.vx,
    dd = i.d * v - p.vd
  const scale = Math.min(
    1,
    (p.ground ? (i.x || i.d ? 41 : 55) : 14) / 60 / Math.max(0.00001, Math.hypot(dx, dd)),
  )
  p.vx = quant(p.vx + dx * scale)
  p.vd = quant(p.vd + dd * scale)
  if (i.jump && (!loaded(p) || s.t >= p.jukeUntil)) p.jump = s.t + 7
  if (p.jump >= s.t && (p.ground || p.coyote >= s.t)) {
    p.vy = 7
    p.jump = p.coyote = -1
    p.ground = false
  }
  const x = quant(p.x + p.vx / 60),
    d = quant(p.d + p.vd / 60)
  if (allowed(s, p, point(x, p.d))) p.x = x
  else p.vx = 0
  if (allowed(s, p, point(p.x, d))) p.d = d
  else p.vd = 0
  if (Math.hypot(p.vx, p.vd) > 0.1) {
    const diff = Math.atan2(p.vx, p.vd) - p.yaw
    p.yaw += clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), -Math.PI / 15, Math.PI / 15)
  }
  const site = lot(p)
  p.floor = site < 0 ? 0 : walkFloor(...houseLocal(site, p), s.ps[site].up[2], p.floor)
  const floor = groundedHeight(s, p) + p.floor * storey
  p.vy = quant(Math.max(-24, p.vy - 22 / 60))
  const y = p.y + p.vy / 60
  p.ground = y <= floor || (p.ground && p.y - floor < 0.35)
  p.y = quant(p.ground ? floor : y)
  if (p.ground) {
    p.coyote = s.t + 6
    p.vy = 0
  }
}
