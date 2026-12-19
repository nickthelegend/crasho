import { rules } from '@crasho/sdk'
import {
  owned,
  ownTicks,
  value,
  active,
  amt,
  atHome,
  cardCost,
  cast,
  caps,
  contested,
  dist,
  drop,
  free,
  groups,
  home,
  incoming,
  locked,
  lot,
  make,
  names,
  needed,
  note,
  own,
  pad,
  price,
  printed,
  rate,
  ranking,
  roll,
  sale,
  score,
  shop,
  thresholds,
  tracks,
  U,
  wen,
  type Item,
  type Player,
  type State,
  zone,
  point,
} from './state'
import { ratio, type Feed } from '../market/oracle'

export function collect(s: State, p: Player, manual = false) {
  if (!p.pile) return
  p.remainder += p.pile
  p.bank += p.pile
  score(s, p, Number(p.remainder / (U * 5000n)), 'collected Wen')
  p.remainder %= U * 5000n
  if (manual)
    note(
      s,
      'coin',
      'Collected ' + Math.floor(amt(p.pile)).toLocaleString('en-US') + ' Wen',
      0,
      p.i,
      undefined,
      { kind: 'collected', amount: amt(p.pile) },
    )
  p.pile = 0n
}
export function secure(s: State, p: Player) {
  for (const a of s.ps) {
    if (a.hold?.victim === p.i) a.hold = null
    if (a !== p && lot(a) === p.i) Object.assign(a, home(p.i), { vx: 0, vd: 0 })
  }
}
export function lock(s: State, p: Player) {
  if (!atHome(p) || p.ready > s.t || locked(s, p) || p.bank < wen(500)) return false
  p.bank -= wen(500)
  p.manual = s.t + rules.lockSecs(p.up[2], p.up[3]) * 60
  p.ready = p.manual + 7200
  secure(s, p)
  score(s, p, 20, 'lock')
  note(s, 'lock', 'Diamond Lock · keys swallowed', 0, p.i)
  return true
}
export function finishOrder(s: State, p: Player) {
  p.order = null
  p.sendReady = s.t + 7200
  s.dirty = true
}
export function observe(s: State, feed: Feed) {
  s.feed = feed
  // UTC day return. Only a real, near-midnight print can anchor the comparison.
  const latest = feed.SOL?.at(-1)
  if (latest) {
    const midnight = Math.floor(latest.time / 86400) * 86400
    if (s.solOpen && s.solOpen.time < midnight) s.solOpen = null
    if (!s.solOpen && latest.time - midnight < 60) s.solOpen = latest
    s.solLast = latest
  }
  s.bigDay = !!(
    latest &&
    s.solOpen &&
    (ratio(latest, s.solOpen, 500) >= 0 || ratio(latest, s.solOpen, -500) <= 0)
  )
  if (!s.bigDay && !s.dev && s.stock.some((o) => cast[o.item.k].tier === 7))
    s.stock = s.stock.filter((o) => cast[o.item.k].tier !== 7)
  for (const p of s.ps) {
    const order = p.order
    if (!order) continue
    const q = feed[order.coin],
      a = p.items.find((a) => a.uid === order.uid)
    if (!a || !q || q.length < 61) continue
    const last = q.at(-1)!
    if (last.closed || last.time <= (order.armedAt ?? order.lastAt ?? order.entry.time)) continue
    if (order.armedAt !== undefined) {
      order.entry = last
      order.lastAt = last.time
      delete order.armedAt
      note(s, 'send', 'Entry set · ' + order.coin, a.k, p.i)
      continue
    }
    order.lastAt = last.time
    if (order.left > 1 && ratio(last, order.entry, -100 / order.lev) <= 0) {
      const msg =
        order.lev +
        '× ' +
        order.coin +
        ' ' +
        ((last.price / order.entry.price - 1) * 100).toFixed(3) +
        '% · LIQUIDATED!'
      p.items.splice(p.items.indexOf(a), 1)
      for (const other of s.ps) if (other.hold?.uid === a.uid) other.hold = null
      a.policy = 0
      a.rescued = true
      a.held = 0
      s.loose.push(drop(pad(p.i, a.slot), a, p.i, s.t))
      finishOrder(s, p)
      note(s, 'liquid', msg, a.k, p.i)
    } else if (--order.left <= 0) {
      p.pile += order.heldBonus ?? 0n
      finishOrder(s, p)
      score(s, p, 40, 'Send It')
      note(s, 'success', 'Send It survived. Somehow.', a.k, p.i)
    }
  }
  const sol = feed.SOL
  if (!sol || sol.length < 301) return
  const now = sol.at(-1)!,
    old = sol[0]
  const down = ratio(now, old, -100) < 0,
    up = ratio(now, old, 100) > 0
  if (s.cool > 0) s.cool--
  if (!up && !down) s.reset = true
  if (s.reset && !s.cool && (up || down) && s.trigger !== now.time) {
    s.cool = 300
    s.reset = false
    s.trigger = now.time
    if (up) {
      s.rain = 20
      note(s, 'rain', 'Green Candle Rain · 20s')
    } else {
      s.pending = true
      s.bonus = true
      note(s, 'mega', 'Blood in the streets · Rare listings ×2')
    }
  }
  if (s.rainActive && s.rain === 0) {
    s.coins = []
    s.rainActive = false
  }
  if (s.rain > 0) {
    s.rainActive = true
    for (let z = 0; z < 5; z++) {
      const pads = s.stock.filter((o) => zone(o) === z)
      const d = pads.length ? pads[roll(s, 'rain', pads.length)].d : z === 4 ? 252 : z * 60 + 30
      s.coins.push({ ...point(s.rain % 2 ? 1.5 : -1.5, d), life: 180, value: 50 * 2 ** z })
    }
    s.rain--
  }
}
export const fee = (a: Item[]) => (10n * U * BigInt(a.reduce((v, o) => v + printed(o), 0))) / 3n
export function canCycle(s: State, p: Player) {
  const pool = p.items.filter((a) => !a.edition).map((a) => a.k)
  return (
    p.r < 10 &&
    atHome(p) &&
    !p.bag.length &&
    !p.hold &&
    !incoming(s, p) &&
    p.bank >= wen(cardCost[p.r]) &&
    needed(p).every((k) => {
      const j = pool.indexOf(k)
      if (j < 0) return false
      pool.splice(j, 1)
      return true
    })
  )
}
export function action(s: State, p: Player, cmd: string, id = 0, n = 0, ids: number[] = []): boolean {
  const done = (msg: string, k = 0) => {
    note(s, cmd, msg, k, p.i)
    return true
  }
  if (p.stun > s.t) return false
  if (cmd === 'collect') {
    collect(s, p, true)
    return true
  }
  if (cmd === 'lock') return lock(s, p)
  const list = (cmd === 'swap' ? ids : [id]).map((id) => p.items.find((v) => v.uid === id)!)
  const a = list[0]
  const allowed = (v: Item) => v && !contested(s, v) && !active(p, v)
  if (cmd === 'sell' || cmd === 'swap') {
    if (dist(p, shop) > 2.2 || !list.every((v) => allowed(v) && v.slot !== -2)) return false
    if (cmd === 'sell') {
      p.bank += wen(sale(a))
      p.items.splice(p.items.indexOf(a), 1)
      score(s, p, 10, 'sale')
      return done('Sold for ' + sale(a) + ' Wen. Paper hands.', a.k)
    }
    if (!a) return false
    const tier = cast[a.k]?.tier
    if (
      ids.length !== 3 ||
      new Set(ids).size !== 3 ||
      tier >= 5 ||
      list.some((v) => cast[v.k].tier !== tier) ||
      p.bank < fee(list)
    )
      return false
    const group = groups[tier + 1],
      k = group[roll(s, 'swap' + p.i, group.length)]
    p.bank -= fee(list)
    p.items = p.items.filter((v) => !list.includes(v))
    own(s, p, make(s, k))
    score(s, p, 60, 'Moonswap')
    return done('Moonswap · ' + cast[k].name, k)
  }
  if (!atHome(p)) return false
  if (cmd === 'cycle' && canCycle(s, p)) {
    if (p.manual > s.t) p.ready = s.t + 7200
    if (p.order) finishOrder(s, p)
    Object.assign(p, {
      manual: 0,
      up: [0, 0, 0, 0, 0],
      items: [],
      bank: 0n,
      pile: 0n,
      stored: false,
      covered: false,
    })
    p.r++
    score(s, p, 1000 * p.r, 'Cycle')
    return done('NEXT CYCLE! ×' + (1.5 ** p.r).toFixed(2))
  }
  if (cmd === 'upgrade' && p.up[id] < caps[id] && p.bank >= wen(price(p, id))) {
    p.bank -= wen(price(p, id))
    p.up[id]++
    score(s, p, [30, 75, 50, 40, 25][id], 'upgrade')
    return done(
      id === 2 || id === 3
        ? 'Lock now ' + rules.lockSecs(p.up[2], p.up[3]) + ' s'
        : tracks[id] + ' upgraded!',
    )
  }
  if (cmd === 'skin' && p.total >= thresholds[id]) {
    p.skin = id
    return done('New fit. Same bags.')
  }
  if (!a || contested(s, a)) return false
  if (cmd === 'insure' && !owned(a) && a.slot >= 0 && a.policy <= s.t && p.bank >= wen(printed(a) * 8)) {
    p.bank -= wen(printed(a) * 8)
    a.policy = s.t + 18000
    if (!p.covered) score(s, p, 10, 'insurance')
    p.covered = true
    return done('Rug Insurance · 5:00', a.k)
  }
  if (!allowed(a)) return false
  if (cmd === 'send' && a.slot >= 0 && !p.order && p.sendReady <= s.t && [2, 5, 10].includes(n)) {
    const coin = cast[a.k].coin,
      q = s.feed[coin]
    if (!q || q.length < 61 || q.at(-1)?.closed) return false
    p.order = {
      uid: id,
      lev: n,
      left: 120,
      armedAt: Math.max(q.at(-1)!.time, Math.floor(s.utc / 1000)),
      opened: s.t,
      entry: q.at(-1)!,
      coin,
    }
    p.lastLev = n
    return done(coin + ' · ' + n + '× · It has legs.', a.k)
  }
  if (cmd === 'store' && a.slot >= 0 && p.items.filter((b) => b.slot === -2).length < 2) {
    a.slot = -2
    if (!p.stored) score(s, p, 10, 'Cold Wallet')
    p.stored = true
    return done('Cold Wallet · Half yield. Full nap.', a.k)
  }
  if (cmd === 'move' && a.slot < 0) {
    const b = p.items.find((v) => v.uid === n)
    if (b) {
      if (b.slot < 0 || !allowed(b)) return false
      ;[a.slot, b.slot] = [b.slot, a.slot]
    } else {
      const slot = free(s, p)
      if (slot === -1) return false
      a.slot = slot
    }
    if (!a.safe) a.safe = s.t + 1800
    return done('Back on payroll.', a.k)
  }
  return false
}
export function deliver(s: State, p: Player) {
  const stolen = p.bag.filter((a) => a.from >= 0)
  p.bag = p.bag.filter((a) => a.from === -1)
  for (const a of stolen) {
    const leader = ranking(s)[0]
    const v = s.ps[a.from],
      pay = a.policy > s.t ? sale(a) : 0,
      revenge = p.revenge[v.i] > s.t
    v.lessonPad = null
    v.bank += wen(pay)
    v.losses++
    v.revenge[p.i] = s.t + 5400
    v.robbed = s.t + 1200
    if (v.order?.uid === a.uid) finishOrder(s, v)
    if (!v.i) {
      s.receipts.unshift({ i: p.i, k: a.k, rate: a.lostRate, tick: s.t, pay })
      s.receipts.length = Math.min(10, s.receipts.length)
    }
    const bonus = sale(a) * ((revenge ? 2 : 0) + (a.crown ? 0.25 : 0))
    if (revenge) {
      delete p.revenge[v.i]
      score(s, p, 60, 'revenge')
    }
    if (a.crown) score(s, p, 40, 'bounty')
    p.bank += wen(bonus)
    score(s, p, 25, 'steal banked')
    p.steals++
    if (!p.i && s.lesson === 4) s.lesson = 5
    p.season[0]++
    a.held = 0
    p.yoinks[a.k] = (p.yoinks[a.k] || 0) + 1
    const key = 'win' + v.i
    if (leader === v && !(p.awards[key] > s.t)) score(s, p, 100, 'robbed #1')
    award(
      s,
      p,
      key,
      [220, 255, 300, 350, 400][Math.min(4, cast[a.k].tier)] +
        Math.min(300, Math.floor(printed(a) / 10)),
    )
    own(s, p, a)
    secure(s, v)
    note(s, 'stolen', names[p.i] + ' got away! ' + (pay ? pay + ' covered.' : 'Get revenge.'), a.k, v.i)
    note(
      s,
      'win',
      'Yoink banked! ' + (bonus ? '+' + bonus + ' Wen' : 'Hostile acquisition.'),
      a.k,
      p.i,
      a.slot,
    )
  }
}
export function award(s: State, p: Player, key: string, n: number) {
  if (!(p.awards[key] > s.t)) {
    score(s, p, n, key.startsWith('win') ? 'heist' : key.startsWith('hold') ? 'hold cancelled' : 'tag')
    p.awards[key] = s.t + 3600
  }
}
export function accrue(s: State) {
  let best = 0,
    winner = -1
  for (const p of s.ps) {
    if (p.order?.armedAt && s.t - (p.order.opened ?? s.t) >= 7200) {
      p.order = null
      note(s, 'deny', 'No fresh price · Send It cancelled', 0, p.i)
    }
    for (const a of p.items) {
      const r = rate(s, p, a)
      if (!r) continue
      if (a.slot >= 0 && !owned(a) && ++a.held === ownTicks(a)) {
        p.season[2]++
        a.policy = 0
        for (const b of s.ps) if (b.hold?.uid === a.uid) b.hold = null
        note(s, 'owned', 'Owned · ' + cast[a.k].name + ' · +250 season points', a.k, p.i)
      }
      const coin = cast[a.k].coin
      let unit = BigInt(Math.round(r * 61440))
      const order = p.order
      if (order?.uid === a.uid && !order.armedAt && s.feed[coin]?.length >= 61) {
        const base = BigInt(Math.round((r / order.lev) * 61440))
        // Cash out the extra yield only after surviving the whole window.
        order.heldBonus = (order.heldBonus ?? 0n) + unit - base
        unit = base
      }
      const w = (s.wars[coin] ??= { sum: 0n, mine: 0n, seats: 0, by: {} })
      w.sum += unit
      w.by[a.k] = (w.by[a.k] || 0n) + unit
      w.seats |= 1 << p.i
      if (!p.i) w.mine += unit
      p.pile += unit
    }
    const sum = value(p)
    if (sum > best || (sum && sum === best && s.crown === p.i)) {
      winner = p.i
      best = sum
    }
  }
  s.crown = winner
}
