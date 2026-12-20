import { rules, MAP } from '@crasho/sdk'
import { roll, preferred, reserved } from './state'
import { holdTicks } from './home'
import { accrue, award, collect, deliver, lock, observe } from './economy'
import {
  megaListing,
  atHome,
  calendar,
  cast,
  dist,
  drop,
  empty,
  free,
  airdrop,
  home,
  lot,
  names,
  note,
  own,
  pad,
  point,
  radius,
  rate,
  refresh,
  score,
  shop,
  wen,
  type Input,
  type Item,
  type Player,
  type State,
} from './state'
import { canTag, context, eta, clearIn, gateOpen, loaded, move, safe, stepTo } from './physics'
import { ai, planDefence } from './bots'
import { rv, type Feed } from '../market/oracle'
function restore(s: State, a: Item) {
  const v = s.ps[a.from]
  v.lessonPad = null
  v.items.push(a)
  a.from = -1
  a.safe = s.t + 1800
  note(s, 'return', 'Recovered · transaction reversed', a.k, v.i)
}
function hit(s: State, p: Player) {
  p.impact = point(p.x, p.d)
  p.impactY = p.y
  p.result = 'washed'
  p.washed = p.bag.map((a) => ({ ...a }))
  p.hold = null
  p.stun = s.t + 72
  for (const a of p.bag) {
    if (a.from >= 0) restore(s, a)
    else if (p.i) {
      // Only street finds wash ashore. Stolen copies always return to their owner.
      const d = Math.max(2, Math.min(230, p.d))
      s.stock.push(drop(point((p.x < 0 ? -1 : 1) * 2, d), a, p.i, s.t))
      if (dist(s.ps[0], p) < 30) note(s, 'drop', 'Washed ashore · Grab it!', a.k)
    }
  }
  p.bag = []
  p.raid = -1
  Object.assign(p, home(p.i), { y: 0, vy: 0, vx: 0, vd: 0, ground: true, yaw: p.i % 2 ? -0.95 : 0.95 })
  note(s, 'hit', 'Washed! Your bags went swimming.', p.washed[0]?.k, p.i)
}
function waves(s: State) {
  const w = s.wave
  const hero = s.ps[0]
  if (!w.active && !s.lesson && s.t + 300 < s.lastDrop + 1200) {
    w.launch = Math.max(w.launch, s.lastDrop + 1200)
    return
  }
  if (s.lesson && !w.active) {
    if (s.lesson === 1 && hero.bag.length) s.lesson = 2
    if (s.lesson === 2 && !hero.bag.length) {
      s.lesson = hero.deliveries ? 3 : 1
      s.lessonAt = s.t
    }
    if (s.lesson === 3 && s.t - s.lessonAt >= 165) s.lesson = 4
    if (s.lesson === 4 && hero.steals) s.lesson = 5
    // Never trap an explorer in a lesson. The siren follows a real pickup.
    if (hero.bag.length && s.lesson >= 5 && hero.d >= 2) {
      s.lesson = 6
      s.waveStart = Math.min(264, hero.d + 26)
      w.launch = s.t + 300
    } else {
      w.launch = s.t + 301
      return
    }
  }
  if (
    !w.active &&
    (s.t >= w.launch - 300 || (s.pending && s.feed.SOL?.length >= 301 && s.t >= (s.nextMega || 0)))
  ) {
    const v = Math.min(1, Math.round((rv(s.feed.SOL) / 0.006) * 10000) / 10000)
    w.mega = !s.lesson && s.pending && s.feed.SOL?.length >= 301 && s.t >= (s.nextMega || 0)
    if (w.mega) s.pending = false
    w.launch = s.t + 300
    const dice = roll(s, 'wave', 100)
    const [low, high] = v < 1 / 3 ? [60, 90] : v < 2 / 3 ? [25, 75] : [10, 40]
    w.kind = s.lesson ? 0 : w.mega ? 2 : dice < low ? 0 : dice < high ? 1 : 2
    w.speed = rules.waveSpeed(w.kind) / 1000
    w.h = 2.1 * (1 + v) * (w.mega ? 2 : 1)
    w.active = true
    if (w.mega) megaListing(s)
    for (const p of s.ps) {
      p.result = ''
      p.washed = []
      p.saved = 0
    }
    note(s, 'warning', 'MARGIN CALL!')
  }
  if (s.t === w.launch) note(s, 'crash', 'The Crash')
  s.rise = Math.min(4.6, Math.max(0, s.rise + ((w.active && w.mega ? 1 : -1) * 4.6) / 45))
  if (w.active && clearIn(s) <= 0) {
    for (const p of s.ps) {
      const base = p.items.reduce((n, a) => n + (a.slot >= 0 ? cast[a.k].base : 0), 0)
      score(s, p, Math.min(100, Math.floor(base / 100)), 'Crash income')
      if (p.result === 'safe') {
        p.season[3]++
        score(s, p, 35 + 15 * p.saved + (w.mega ? 50 : 0), 'rode the Crash')
      }
    }
    const p = s.ps[0]
    s.report =
      (p.result === 'safe'
        ? 'Safe! +' + (35 + 15 * p.saved + (w.mega ? 50 : 0)) + ' pts'
        : p.result === 'washed'
          ? 'Washed! ' + p.washed.length + ' dropped'
          : 'Stayed home') +
      ' · ' +
      s.ps.filter((p) => p.result !== 'washed').length +
      '/8 survived'
    note(s, 'clear', s.report)
    s.waveStart = 264
    s.lesson = 0
    w.active = false
    if (w.mega) s.stock = s.stock.filter((o) => cast[o.item.k].tier !== 5)
    s.nextMega = s.t + 180
    w.launch += 60 * (w.mega || rv(s.feed.SOL) >= 0.004 ? 48 : 80)
  }
}
function plates(s: State, p: Player) {
  const near = Math.hypot(p.x, Math.min(Math.abs(p.d - 234), Math.abs(p.d - 246))) <= 1.6
  if (!near) p.plateUsed = false
  if (!near || !p.ground || p.plateUsed || s.t < s.shut) {
    p.plate = 0
    return
  }
  if (++p.plate >= 36) {
    p.plateUsed = true
    p.plate = 0
    s.gate = s.t + 498
    s.shut = s.gate + 108
    if (p.opened !== Math.floor(s.t / 3600)) {
      p.opened = Math.floor(s.t / 3600)
      score(s, p, 20, 'vault opened')
    }
    note(s, 'vault', 'Rug Vault · 8 seconds', 0, p.i)
  }
}
function hazards(s: State) {
  const live = s.feed.SOL?.length >= 301
  if (live) {
    s.coins = s.coins.filter((c) => {
      if (--c.life <= 0) return false
      if (c.life > 159) return true
      const p = s.ps.find((p) => p.y < 0.65 && dist(c, p) < 1.4)
      if (p) {
        p.bank += wen(c.value)
        score(s, p, 1, 'rain')
        note(s, 'coin', '+' + c.value + ' Wen', 0, p.i)
      }
      return !p
    })
  }
  s.loose = s.loose.filter((o) => {
    const age = s.t - o.start
    if (age < 36) {
      Object.assign(o, stepTo(o, home(o.owner), dist(o, home(o.owner)) / (36 - age)))
      return true
    }
    if (o.d >= 231.99) o.back = true
    const target = o.d < -2 || Math.abs(o.x) > 0.001 ? point(0, -2) : point(0, o.back ? 0 : 232)
    Object.assign(o, stepTo(o, target, 5 / 60))
    return age < 3636 && !(o.d >= 0 && s.wave.active && eta(s, o) <= 0 && eta(s, o) > -2.5)
  })
}
function interact(s: State, p: Player, i: Input) {
  if (p.stun > s.t) return
  // Buffer only a street grab. Never turn an early tap into a raid, sale or interaction.
  if (i.press && !p.i && p.d >= -1.5) p.grabUntil = s.t + 12
  if ((i.press || (!p.i && p.grabUntil >= s.t)) && !p.hold && s.t >= p.lastE) {
    const c = context(s, p)
    if (!i.press && c.verb !== 'Grab') return
    if (c.verb === 'Yoink' && i.e) {
      const v = lot(p)
      p.hold = { victim: v, uid: c.id, start: s.t, crown: v === s.crown }
      note(s, 'hold', names[p.i] + ' is raiding · Lock now!', 0, v)
    } else if (c.verb === 'Grab' && c.id) {
      const list = s.stock.some((o) => o.item.uid === c.id) ? s.stock : s.loose
      const prize = list.find((o) => o.item.uid === c.id)?.landing
      const a = list.splice(
        list.findIndex((o) => o.item.uid === c.id),
        1,
      )[0].item
      p.grabUntil = 0
      if (prize) {
        p.lastGift = a.k
        p.airBag = a.uid
        note(s, p.i ? 'rivalDrop' : 'gift', names[p.i] + ' grabbed the Airdrop!', a.k, 0, undefined, {
          kind: 'pickup',
          actor: p.i,
          local: 0,
          item: a.k,
        })
      }
      p.bag.push(a)
      p.lastE = s.t + 15
      if (!a.rescued) score(s, p, 5, 'grab')
      note(s, 'grab', a.rescued ? 'Position reopened. By hand.' : cast[a.k].line, a.k, p.i)
    } else if (c.verb === 'Place all') {
      for (const a of p.bag) {
        const k = a.k
        const slot =
          i.spot >= 0 && i.spot < rules.padCap(p.up[2]) && !reserved(s, p, i.spot)
            ? i.spot
            : (preferred(s, p) ?? -1)
        own(s, p, a, slot)
        score(
          s,
          p,
          a.rescued ? 25 : [20, 45, 80, 115, 150][Math.min(4, cast[k].tier)],
          a.rescued ? 'rescue' : 'delivery',
        )
        if (!a.rescued) p.deliveries++
        note(
          s,
          'place',
          cast[k].name + (a.slot < 0 ? ' · On the Bench' : ' · Printing Wen'),
          k,
          p.i,
          a.slot,
        )
      }
      p.bag = []
    } else if (!p.i && ['Home', 'Inspect', 'Pawn Shop', 'Standings'].includes(c.verb))
      note(s, 'open', c.verb, c.id)
  }
  const hold = p.hold
  if (!hold) return
  const v = s.ps[hold.victim],
    a = v.items.find((o) => o.uid === hold.uid)
  if (
    !a ||
    Math.abs(p.floor - rules.floorOf(a.slot)) > 0.05 ||
    !p.ground ||
    !i.e ||
    lot(p) !== v.i ||
    dist(p, pad(v.i, a.slot)) > 1.6
  ) {
    p.hold = null
    return
  }
  if (s.t - hold.start + 1 >= holdTicks(a.slot)) {
    a.lostRate = rate(s, v, a)
    a.from = v.i
    a.crown = hold.crown
    p.bag.push(a)
    v.lessonPad = !p.i && s.lesson === 4 && !p.steals ? pad(v.i, a.slot) : null
    v.pursueAt = s.t + Math.ceil(60 * (0.6 + 0.08 * Math.max(0, dist(p, v) - 8)))
    v.items.splice(v.items.indexOf(a), 1)
    p.hold = null
    p.raid = -1
    note(s, 'rug', 'YOU GOT RUGGED! ' + names[p.i], a.k, v.i, undefined, {
      kind: 'stolen',
      rate: a.lostRate,
    })
    note(s, 'lift', 'Get home · −25% speed', a.k, p.i)
  }
}
function tags(s: State, p: Player) {
  if (!p.hold && !loaded(p)) return
  for (const v of s.ps) {
    if (v === p) continue
    if (v.lessonPad && p.bag.some((a) => a.from === v.i)) {
      if (dist(p, v.lessonPad) < 6) continue
      v.lessonPad = null
    }
    if (!canTag(p, v)) continue
    if (v.i && p.hold?.victim === v.i) {
      p.hold = null
      v.season[1]++
      p.ban[v.i] = s.t + 480
      award(s, v, 'hold' + p.i, 25)
      note(s, 'tag', 'Hold cancelled · caught red-handed', 0, p.i)
    }
    const a = p.bag.find((a) => a.from === v.i)
    if (a) {
      p.bag.splice(p.bag.indexOf(a), 1)
      restore(s, a)
      p.ban[v.i] = s.t + 480
      v.tags++
      v.season[1]++
      const before = v.score
      award(s, v, 'tag' + p.i, 80)
      if (!v.i) {
        for (const side of ['defence', 'flank'] as const) {
          if (s[side]?.thief !== p.i) continue
          s.saves = (s.saves || 0) + 1
          s[side] = null
          s.defended = true
          p.raid = -1
        }
      }
      if (!v.i)
        note(
          s,
          'return',
          'Tagged! Bag recovered.' + (v.score > before ? ' +80 pts' : ''),
          a.k,
          0,
          undefined,
          { kind: 'tag', actor: v.i, victim: p.i, local: 0, item: a.k },
        )
      note(s, 'tag', 'Tagged! Bags returned.', a.k, p.i, undefined, {
        kind: 'tag',
        actor: v.i,
        victim: p.i,
        local: 0,
        item: a.k,
      })
    }
  }
}
export function tick(s: State, input: Input = empty(), feed?: Feed, utc?: number) {
  s.t++
  accrue(s)
  if (utc !== undefined) calendar(s, utc)
  if (feed) observe(s, feed)
  if (!(s.t % 3600)) {
    s.lastRank = Object.keys(s.wars).sort((a, b) => Number(s.wars[b].sum - s.wars[a].sum))
    refresh(s)
  }
  s.nextDrop ??= (Math.floor(s.t / 18000) + 1) * 18000
  waves(s)
  if (s.t >= s.nextDrop - 600 && !s.stock.some((o) => o.landing && o.landing >= s.t)) {
    if (!s.lesson && (s.wave.active || Math.abs(s.wave.launch - (s.t + 600)) < 1200))
      s.nextDrop = Math.max(s.t + 601, s.wave.launch + 2100)
    else {
      s.nextDrop = s.t + 600
      s.lastDrop = s.nextDrop
      airdrop(s)
    }
  }
  if (s.t === s.nextDrop) {
    note(s, 'gift', 'Airdrop landed! Grab it!')
    s.nextDrop = (Math.floor(s.t / 18000) + 1) * 18000
  }
  if (s.gate === s.t)
    for (const p of s.ps) if (Math.abs(p.d - 240) <= 0.4) p.d = p.d > 240 ? 240.41 : 239.59
  planDefence(s)
  const order = Array.from({ length: 8 }, (_, j) => s.ps[(s.t + j) % 8])
  for (const p of order) {
    if (!p.i && !s.auto) p.think = { ...input }
    else if (s.t % 12 === p.i || p.hold || p.stun === s.t || (p.route === 'Shelter' && s.t % 3 === 0))
      p.think = ai(s, p)
    else p.think.press = false
    if (s.t % 12 === 0) {
      const tail = (p.trail ??= [])
      tail.push({ d: p.d, jump: p.think.jump || p.vy > 0 })
      if (tail.length > 6) tail.shift()
    }
    if (p.think.lock && !lock(s, p) && !p.i)
      note(
        s,
        'deny',
        !atHome(p)
          ? 'Lock at your base'
          : p.bank < wen(500)
            ? 'Need 500 banked Wen'
            : 'Diamond Lock cooling down',
      )
  }
  for (const p of order) {
    move(s, p, p.think)
    plates(s, p)
    if (p.d >= 0 && p.result !== 'washed' && s.wave.active && eta(s, p) <= 0 && eta(s, p) > -2.5) {
      if (!safe(s, p)) hit(s, p)
      else if (!p.result) {
        p.result = 'safe'
        p.saved = p.bag.length
      }
    }
  }
  hazards(s)
  const runner = s.ps[0]
  for (const bot of s.ps.slice(1)) {
    if (!bot.airBag || runner.bag.length > runner.up[1] || runner.stun > s.t || !canTag(runner, bot))
      continue
    const index = bot.bag.findIndex((a) => a.uid === bot.airBag && a.from < 0)
    if (index < 0) continue
    const [prize] = bot.bag.splice(index, 1)
    bot.airBag = 0
    runner.airBag = prize.uid
    runner.lastGift = prize.k
    runner.bag.push(prize)
    note(s, 'grab', 'Airdrop intercepted! Run home.', prize.k)
  }
  for (const p of order) {
    tags(s, p)
    if (loaded(p) && atHome(p)) deliver(s, p)
  }
  for (const p of order) {
    interact(s, p, p.think)
    const stripe = Math.abs(p.x - home(p.i).x) <= 0.55 && Math.abs(p.d - home(p.i).d) <= 2
    if (!p.i && !s.collectTaught && (p.think.collect || (stripe && p.pile >= wen(1)))) {
      s.collectTaught = true
      note(s, 'coin', 'Collect · Blue stripe banks Wen automatically. Tap your bank anywhere.')
    }
    if (p.think.collect || stripe || dist(home(p.i), p) <= radius[p.up[4]])
      collect(s, p, p.think.collect)
  }
}
