import { destination } from './guide'
import { rules } from '@crasho/sdk'
import { side, housePoint, houseLocal, lot } from './state'
import { action, canCycle, lock } from './economy'
import {
  atHome,
  note,
  names,
  visibleTo,
  income,
  cardCost,
  cast,
  dist,
  empty,
  free,
  home,
  incoming,
  locked,
  needed,
  pad,
  pinned,
  point,
  price,
  printed,
  ranking,
  rate,
  shop,
  wen,
  zone,
  type Player,
  type Point,
  type State,
} from './state'
import { closest, context, eligible, eta, loaded, refuge, route, speed } from './physics'
import { mood } from '../market/oracle'
const margins = [2, -1.5, 5, 0.2, 0.5, 2, 1.25, 0.75],
  defenceAt = 36000 + 60 * 60
const quips = [
  '',
  'My stop loss is a pair of shoes.',
  "I'm just watching.",
  'Added to the family office.',
  'I was doing that.',
  'Keys? I swallowed them.',
  'Generational dust.',
  'Great weather for withdrawals.',
]
function manage(s: State, p: Player) {
  const i = p.i
  if (!i) {
    // Auto can arrange production. It never spends Wen or confirms a Cycle.
    const bench = p.items.filter((a) => a.slot === -1).sort((a, b) => printed(b) - printed(a))
    for (const a of bench) {
      const low = p.items
        .filter((b) => b.slot >= 0 && b.uid !== p.order?.uid && !b.policy)
        .sort((a, b) => printed(a) - printed(b))[0]
      if (free(s, p) >= 0) action(s, p, 'move', a.uid)
      else if (low && printed(a) > printed(low)) action(s, p, 'move', a.uid, low.uid)
    }
    return
  }
  if (canCycle(s, p)) {
    action(s, p, 'cycle')
    return
  }
  const items = p.items.filter((a) => a.slot >= 0).sort((a, b) => printed(b) - printed(a))
  const first = items[0],
    low = items.at(-1)
  if (first) {
    if (i === 3 || (i === 6 && cast[first.k].tier >= 2)) action(s, p, 'insure', first.uid)
    if (i === 1) action(s, p, 'send', first.uid, 10)
    if (i === 7) {
      const cheap = items.findLast((a) => mood(s.feed[cast[a.k].coin]) > 1)
      if (cheap) action(s, p, 'send', cheap.uid, 5)
    }
    if (i === 4) action(s, p, 'send', low!.uid, ranking(s).find((b) => b !== p)!.lastLev)
    if ((i === 2 || i === 5) && !locked(s, p) && p.ready > s.t) action(s, p, 'store', first.uid)
  }
  for (const a of p.items
    .filter((a) => a.slot < 0 && (a.slot === -1 || locked(s, p)))
    .sort((a, b) => printed(b) - printed(a))) {
    if (free(s, p) >= 0) action(s, p, 'move', a.uid)
    else if (low && printed(a) > printed(low) && low.slot >= 0) action(s, p, 'move', a.uid, low.uid)
  }
  const budget = 1 + Math.floor(s.t / 4500) + s.ps[0].up.reduce((a, b) => a + b, 0)
  if (
    (!i || p.up.reduce((a, b) => a + b, 0) < budget) &&
    (p.r === 10 || p.bank < wen(cardCost[p.r] * 0.7))
  ) {
    for (let j = 0; j < 5; j++) {
      const n = (i === 5 ? [3, 0, 2, 1, 4] : [0, 2, 1, 3, 4])[p.build++ % 5]
      if (i === 5 && p.bank < wen(price(p, n) + 500)) continue
      if (action(s, p, 'upgrade', n)) break
    }
  }
  if (i !== 3 && s.t >= p.shopAt && p.items.length >= 4) {
    p.shopTrip = true
    p.shopAt = s.t + 3600
  }
}
function shopBot(s: State, p: Player) {
  const list = p.items
    .filter((a) => a.slot !== -2 && !pinned(p, a))
    .sort((a, b) => printed(b) - printed(a))
  for (let z = 4; z >= 0; z--) {
    const triple = list.filter((a) => cast[a.k].tier === z).slice(0, 3)
    if (
      [1, 4, 5].includes(p.i) &&
      (p.i !== 5 || z === 2) &&
      triple.length === 3 &&
      action(
        s,
        p,
        'swap',
        0,
        0,
        triple.map((a) => a.uid),
      )
    )
      return
  }
  if (list.length && [2, 4, 6, 7].includes(p.i))
    action(s, p, 'sell', (p.i === 7 ? list[0] : list.at(-1)!).uid)
}
// Schedule real runners, with a second, distinct target after minute fifteen.
export function planDefence(s: State) {
  if (s.t < defenceAt || s.t % 12) return
  const victim = s.ps[0]
  for (const side of ['defence', 'flank'] as const) {
    const raid = s[side]
    if (!raid) continue
    const b = s.ps[raid.thief]
    const saved = b.ban[0] > s.t || (victim.manual > s.t && !b.bag.some((a) => a.from === 0))
    if (!saved && (b.hold?.victim === 0 || b.bag.some((a) => a.from === 0))) continue
    if (
      !saved &&
      s.t < raid.start + 3600 &&
      victim.items.some((a) => a.uid === raid.uid && eligible(s, b, victim, a))
    ) {
      b.raid = raid.uid
      continue
    }
    if (saved) s.saves = (s.saves || 0) + 1
    b.raid = -1
    s[side] = null
    s.defended = true
  }
  if (!s.defence && s.flank) {
    s.defence = s.flank
    s.flank = null
  }
  if (s.defence || s.t < (s.nextRaid || 0) || s.wave.active || incoming(s, victim)) return
  const bots = s.ps
    .slice(1)
    .filter((b) => dist(b, home(0)) >= 20 && !b.hold && !loaded(b))
    .sort((a, b) => dist(a, home(0)) - dist(b, home(0)))
  for (const a of [...victim.items].sort((a, b) => rate(s, victim, b) - rate(s, victim, a))) {
    const b = bots.find((b) => eligible(s, b, victim, a))
    if (!b) continue
    bots.splice(bots.indexOf(b), 1)
    b.raid = a.uid
    s[s.defence ? 'flank' : 'defence'] = { thief: b.i, uid: a.uid, start: s.t + 300 }
    s.nextRaid = s.t + 7200
    s.attempts = (s.attempts || 0) + 1
    note(s, 'raid', names[b.i] + ' is coming for pad ' + (a.slot + 1) + '!', a.k)
    if (s.t < 54000 || s.flank) break
  }
}
export function ai(s: State, p: Player) {
  const i = p.i,
    h = home(i),
    b = incoming(s, p),
    out = loaded(p),
    t = s.t
  const input = empty()
  const go = (goal: Point, label: string) => {
    p.target = point(goal.x, goal.d)
    p.route = label
    const a = route(s, p, goal),
      l = dist(p, a)
    if (l > 0.18) {
      input.x = (a.x - p.x) / Math.max(l, 0.6)
      input.d = (a.d - p.d) / Math.max(l, 0.6)
    }
    return input
  }
  if (t < i * 21 || p.stun > t) return input
  if (!i && s.lesson) {
    const dest = destination(s),
      c = context(s, p)
    if (!dest) return input
    if (
      p.hold ||
      (c.verb === 'Yoink' && s.lesson === 4) ||
      c.verb === 'Place all' ||
      (c.verb === 'Grab' && c.id && (s.lesson === 1 || (s.lesson === 5 && p.d >= 14)))
    ) {
      input.e = true
      input.press = !p.hold
      return input
    }
    return go(dest[0], dest[1])
  }
  if (i === 2 && s.lesson > 0 && s.lesson < 5 && (!b || b.hold) && !p.bag.length)
    return go(point(1, 25), 'Scouting')
  if (i && atHome(p) && p.ready <= t && !locked(s, p) && p.bank >= wen(500)) {
    if (
      i === 5 ||
      (i === 2 && s.ps.some((v) => v !== p && dist(v, h) < 6)) ||
      (i === 6 && t % 18000 >= 17880) ||
      (i === 3 && p.items.length >= 4) ||
      (i === 1 && s.stock.some((o) => o.d >= 240)) ||
      (i === 4 && ranking(s)[0].manual > t + 60)
    )
      lock(s, p)
  }
  if (p.hold) {
    input.e = true
    return input
  }
  const gamble = (i === 1 || i === 4) && p.bag.length && s.wave.active
  const time = eta(s, p),
    unsafe = p.d >= 0 && time < (dist(p, refuge(p)) + 7) / speed(p) + margins[i] + 0.7
  if (!gamble && unsafe && p.result !== 'washed') {
    if (p.d < 10 && time > p.d / speed(p) + 0.4) return go(h, 'Dry ground')
    return go(refuge(p), 'Shelter')
  }
  if (out) {
    const owner = s.ps[p.bag.find((a) => a.from >= 0)!.from]
    const future = point(owner.x + owner.vx * 0.6, owner.d + owner.vd * 0.6)
    const toward = dist(p, h),
      dx = (h.x - p.x) / Math.max(0.01, toward),
      dd = (h.d - p.d) / Math.max(0.01, toward)
    if (
      p.d < 0 &&
      Math.abs(p.x) < 13 &&
      toward > 6 &&
      dist(future, point(p.x + dx * 3, p.d + dd * 3)) < 2.9
    ) {
      const choices = [-1, 1]
        .map((j) => point(p.x + dx * 3 - j * dd * 3, p.d + dd * 3 + j * dx * 3))
        .filter((a) => Math.abs(a.x) < 13 && a.d < 0)
      const via = choices.sort((a, b) => dist(future, b) - dist(future, a))[0]
      if (via && dist(p, via) + dist(via, h) < toward + speed(p) * 1.2) return go(via, 'Dodge')
    }
    return go(h, 'Get home')
  }
  const assigned = s.defence?.thief === i ? s.defence : s.flank?.thief === i ? s.flank : null
  if (assigned && p.bag.length && !atHome(p)) return go(h, 'Place all')
  if (assigned && t < assigned.start && !p.bag.length) return input
  if (!assigned && b && !b.hold) {
    if ((p.lessonPad && !b.i) || t < p.pursueAt) return input
    return go(b, 'Chase ' + b.i)
  }
  if (p.bag.length && atHome(p)) {
    input.press = true
    p.wasHome = false
    p.wait = t + 30
    return input
  }
  if (!atHome(p)) p.wasHome = false
  else if (!p.wasHome) {
    p.wasHome = true
    if (!assigned) manage(s, p)
    if (i && s.banter <= t) {
      s.banter = t + 480
      p.chat = quips[i]
      p.chatEnd = t + 120
    }
  }
  if (!assigned) {
    const prize = s.stock.find((o) => o.landing)
    if (p.bag.some((a) => a.uid === p.airBag) || (prize && p.bag.length > p.up[1]))
      return go(h, 'Bank Airdrop')
    if (prize) {
      if (dist(p, prize) > 1.45) return go(prize, 'Race to Airdrop')
      // Give humans a real chance to press Grab before a frame-perfect bot.
      input.press = t >= prize.landing! + (i ? 30 + i * 4 : 0)
      return input
    }
  }
  if (!i && canCycle(s, p)) return go(h, 'Cycle ready!')
  if (!assigned && p.wait > t) return input
  const human = s.ps[0]
  if (
    i &&
    !assigned &&
    !p.bag.length &&
    (p.deliveries >= 1 + Math.floor(t / 4800 + human.deliveries * 1.2) ||
      p.score > human.score * 1.3 + 210 + t / 70)
  ) {
    p.raid = -1
    return go(
      point(
        -side(i) * (4 + 3 * Math.sin(t / 155 + i)),
        -5 - 12 * ((i + 1) % 4) + 3 * Math.cos(t / 120 + i),
      ),
      'Patrol',
    )
  }
  if (
    !assigned &&
    i === 7 &&
    t >= s.wave.launch - 300 &&
    s.wave.launch + 1200 > t &&
    p.raidAt <= t &&
    p.d < 0
  ) {
    p.raidAt = s.wave.launch + 2580
    p.raid = -2
  }
  if (!assigned && i !== 7 && i && t >= p.raidAt && p.d < 0) {
    p.raidAt = t + [0, 75, 600, 120, 60, 100, 300, 75][i] * 60
    if (i !== 2) p.raid = -2
  }
  if (p.raid === -2 && !p.bag.length) {
    p.raid = -1
    let best = 0
    for (const v of s.ps)
      for (const a of v.items) {
        if (
          (s.lesson && v.i === 2) ||
          (i && !v.i && (!s.defended || s.defence)) ||
          !eligible(s, p, v, a) ||
          dist(v, pad(v.i, a.slot)) < 2.5 ||
          (i === 1 && cast[a.k].tier < 3) ||
          (i === 3 && p.seen.includes(a.k)) ||
          (i === 4 && ranking(s)[0].lastRaid < t - 3600) ||
          (i === 5 && printed(a) <= Math.min(...p.items.map(printed)))
        )
          continue
        const weight =
          ((p.revenge[v.i] > t ? 10000 : needed(p).includes(a.k) ? 10 : 1) *
            (v.i === s.crown ? 1.25 : 1) *
            printed(a) *
            1500) /
          rules.yoinkHoldMs(a.slot) /
          (dist(p, home(v.i)) + dist(home(v.i), h) / 0.75 + 10)
        if (weight > best) {
          best = weight
          p.raid = a.uid
        }
      }
    if (i === 7 && atHome(p) && p.raid > 0) lock(s, p)
  }
  if (p.raid > 0) {
    const v = s.ps.find((v) => v.items.some((a) => a.uid === p.raid)),
      a = v?.items.find((a) => a.uid === p.raid)
    if (a && v && eligible(s, p, v, a) && (assigned || dist(v, pad(v.i, a.slot)) >= 2.5)) {
      if (context(s, p).verb === 'Yoink' && (!assigned || context(s, p).id === a.uid)) {
        input.e = input.press = true
        p.lastRaid = t
        return input
      }
      const target = rules.floorOf(a.slot)
      if (lot(p) === v.i && target > p.floor + 0.04) {
        const f = Math.floor(p.floor),
          x = f === 0 ? 4.85 : -4.85
        const [u, z] = houseLocal(v.i, p)
        return go(
          housePoint(v.i, x, p.floor > f || (Math.abs(u - x) < 0.82 && z > 2.3) ? -3.45 : 3.25),
          'Yoink',
        )
      }
      return go(pad(v.i, a.slot), 'Yoink')
    }
    p.raid = -1
  }
  if (p.bag.length > p.up[1]) return go(h, 'Place all')
  if (p.shopTrip) {
    if (dist(p, shop) < 2) {
      p.shopTrip = false
      shopBot(s, p)
    } else return go(shop, 'Pawn Shop')
  }
  if (
    (i === 2 && t >= s.wave.launch - 480 && s.t < s.wave.launch + 480) ||
    (i === 6 && t % 18000 >= 17280) ||
    (i === 7 && t >= s.wave.launch - 1020 && t < s.wave.launch - 300)
  )
    return go(h, 'Guard')
  const runaway = closest(
    p,
    s.loose.filter((o) => o.d >= 0),
    i === 1 ? 300 : 12,
  )
  const rain = closest(
    p,
    s.coins.filter((o) => o.life <= 159),
    3,
  )
  if (rain) return go(rain, 'Green Candle Rain')
  const wanted = needed(p).filter((k) => !p.items.some((a) => a.k === k))
  const leader = i === 4 ? ranking(s).find((a) => a !== p)! : p
  let top = -Infinity,
    goal = runaway
  if (!goal)
    for (const o of s.stock) {
      if (!visibleTo(p, o)) continue
      const z = zone(o),
        k = o.item.k,
        d = dist(p, o)
      if (
        (p.bag.length && d > speed(p) * 4) ||
        (i === 2 && z > 0) ||
        (i === 3 && z > 2) ||
        (i === 5 && z > 3) ||
        (i === 7 && z > 3)
      )
        continue
      let w = -d
      if (i === 0) {
        if (!p.deliveries && !p.r) w = -d
        else {
          const value = printed(o.item)
          const useful =
            p.items.filter((a) => a.slot >= 0).length < rules.padCap(p.up[2]) ||
            p.items.some((a) => a.slot >= 0 && printed(a) < value)
          const prefer = z === 3 && income(s, p) < 1000 ? 135 : 0
          w =
            (wanted.includes(k) ? 20000 : 0) +
            prefer +
            Math.min(4, z) * 54 -
            d * 0.65 +
            (useful ? 110 : 0)
          if (z === 4 && !p.r && p.d < 180) w -= 300
        }
      }
      if (i === 1) w = o.d
      if (i === 3 || i === 6) w += p.seen.includes(k) ? 0 : 500
      if (i === 4) {
        const past = leader.trail?.[0] || leader
        const block = zone({ x: 0, d: past.d })
        w += z === (block < 0 ? 1 : block) ? 500 : 0
        if (leader.trail?.[0]?.jump && p.ground) input.jump = true
      }
      if (i === 5) w += z * 350 + (k === 38 ? 150 : 0)
      if (i && i !== 2 && i !== 4 && wanted.includes(k) && (p.r || t > 18000 || i === 3)) w += 680
      if (i === 7) w += mood(s.feed[cast[k].coin]) < 1 ? 800 : z === 2 ? 500 : 0
      if (w > top) {
        top = w
        goal = o
      }
    }
  if (!goal || (p.d < 0 && eta(s, p) < 3 + margins[i])) return go(h, 'Home')
  if (dist(p, goal) < 1.65 && p.ground) {
    input.press = true
    return input
  }
  return go(goal, cast[goal.item.k].name)
}
