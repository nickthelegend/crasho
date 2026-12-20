import { mood } from '../market/oracle'
import {
  atHome,
  free,
  income,
  rate,
  locked,
  lot,
  names,
  cast,
  dist,
  home,
  pad,
  point,
  visibleTo,
  type State,
  type Point,
} from './state'
import { eligible, speed, context, eta, loaded, refuge, route, safe } from './physics'

export type Destination = [Point, string, number]
export function stockGoal(s: State, pin = 0) {
  const p = s.ps[0]
  const score = (o: State['stock'][number]) =>
    (dist(p, o) + 4) /
    Math.pow(cast[o.item.k].base * mood(s.feed[cast[o.item.k].coin]), s.lesson ? 0.08 : 0.43)
  const pool = s.stock.filter((o) => !o.landing && visibleTo(p, o) && (!pin || o.item.k === pin))
  // Avoid sending a new runner through an oncoming wall for a marginal upgrade.
  const reachable = pool.filter(
    (o) => !s.wave.active || eta(s, o) < -2.5 || dist(p, o) / 7 + 1.5 < eta(s, o),
  )
  if (s.lesson === 5 && pool.some((o) => o.d >= 15))
    return pool.filter((o) => o.d >= 15).sort((a, b) => score(a) - score(b))[0]
  // A street grab costs no Wen. Budget one short trip before favouring higher rates.
  const nearby = reachable.filter((o) => dist(p, o) < 45)
  return (nearby.length ? nearby : reachable.length ? reachable : pool).sort(
    (a, b) => score(a) - score(b),
  )[0]
}
export function escapeTimes(s: State) {
  const p = s.ps[0]
  if (!p.bag.length || p.d < 0 || !s.wave.active) return
  const wave = eta(s, p),
    homeTime = dist(p, home(0)) / speed(p) + 1.5
  if (wave > -2.5 && homeTime >= wave) return { home: homeTime, wave: Math.max(0, wave) }
}
export function lessonTarget(s: State) {
  const p = s.ps[0]
  return s.ps
    .slice(1)
    .flatMap((v) =>
      v.items
        .filter(
          (a) =>
            a.slot >= 0 &&
            a.slot < 4 &&
            (p.hold?.uid === a.uid || (dist(v, home(v.i)) > 15 && eligible(s, p, v, a))),
        )
        .map((a) => ({ a, v, at: pad(v.i, a.slot) })),
    )
    .sort((a, b) => dist(p, a.at) - dist(p, b.at))[0]
}
export function raidTarget(s: State, unguarded = false) {
  const p = s.ps[0]
  const limit = 10 * income(s, p)
  const floor =
    free(s, p) >= 0 ? 0 : Math.min(...p.items.filter((a) => a.slot >= 0).map((a) => rate(s, p, a)))
  return s.ps
    .slice(1)
    .flatMap((v) => {
      const gate = home(v.i),
        away = dist(v, gate)
      if (locked(s, v) || (unguarded && away < 10)) return []
      return v.items
        .filter((a) => eligible(s, p, v, a))
        .map((a) => {
          const at = pad(v.i, a.slot)
          const gain = rate(s, p, { ...a, slot: 0 })
          const distance = dist(p, at)
          const seconds = Math.ceil(
            (dist(at, gate) + dist(gate, home(0))) / ((7 + 0.7 * p.up[0]) * 0.75),
          )
          return { at, owner: v.i, k: a.k, gain, distance, seconds, away }
        })
        .filter((o) => unguarded || (o.distance <= 42 && o.gain > floor))
    })
    .sort(
      (a, b) =>
        Number(a.gain > limit) - Number(b.gain > limit) ||
        (unguarded ? b.away - a.away : 0) ||
        b.gain - a.gain ||
        a.distance - b.distance,
    )[0]
}

export function destination(s: State): Destination | null {
  const p = s.ps[0],
    c = context(s, p)
  const escape = escapeTimes(s)
  if (
    s.wave.active &&
    p.d >= 0 &&
    eta(s, p) > -2.5 &&
    (escape || s.lesson === 6 || (safe(s, p) && p.ground) || (!p.bag.length && eta(s, p) < 7))
  )
    return safe(s, p) && p.ground && Math.abs(p.x) > 9.8
      ? [p, 'Safe · Stay here', 0]
      : [
          refuge(p),
          escape && s.lesson !== 6 ? 'You won’t make it. Climb, then home' : 'Climb a green candle!',
          0,
        ]
  if (p.bag.length && (s.lesson || loaded(p) || p.bag.length > p.up[1]))
    return [
      home(0),
      loaded(p) ? 'Run home · Loot −25%' : atHome(p) ? 'Place on a pad' : 'Return to the blue stripe',
      p.bag[0].k,
    ]
  if (!s.lesson) return null
  if (s.lesson === 3) return [p, 'You’re earning Wen!', p.items.at(-1)?.k ?? 0]
  if (s.lesson === 4) {
    const target = lessonTarget(s)
    if (target)
      return [target.at, c.verb === 'Yoink' ? 'Hold to steal' : 'Raid ' + names[target.v.i], target.a.k]
    return [point(-9, -10), 'Scout an open base', 0]
  }
  const o = stockGoal(s)
  return o
    ? [
        o,
        c.verb === 'Grab' && c.id && (s.lesson !== 5 || p.d >= 14)
          ? 'Grab it!'
          : s.lesson === 5
            ? 'Grab one farther down'
            : 'Run to this brainrot',
        o.item.k,
      ]
    : null
}
export function waypoint(s: State, target: Point) {
  const p = s.ps[0]
  if (lot(p) >= 0 && lot(p) !== lot(target)) return route(s, p, target)
  if (p.d >= 0 && target.d < 0) return route(s, p, point(-3, -1))
  return route(s, p, target)
}

// Keep the prompt inside the real reach of the hand even at the outer edge.
export const grabPrompt = (distance: number, showing: boolean) =>
  distance <= (showing ? 2.08 : 2.08 - 0.3)

export function lessonProgress() {
  let last = '',
    baseline = Infinity,
    since = 0
  return (phase: string, distance: number, now: number, hold: boolean) => {
    const key = hold ? 'hold' : phase
    if (last !== key || (!hold && baseline - distance >= 1)) {
      last = key
      baseline = distance
      since = now
    }
    return !!phase && now - since >= (hold ? 30000 : 12000)
  }
}
