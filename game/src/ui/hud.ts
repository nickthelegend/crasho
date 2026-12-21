import { carryYield, thresholdWatcher } from './marketHud'
import { crashClock } from '../game/crashClock'
import { escapeTimes, destination, stockGoal, waypoint, raidTarget, lessonProgress } from '../game/guide'
import { MAP, rules } from '@crasho/sdk'
import { picker } from './floors'
import {
  reserved,
  preferred,
  atHome,
  price,
  cast,
  ranking,
  dist,
  home,
  incoming,
  locked,
  names,
  point,
  shop,
  zones,
  amt,
  income,
  rate,
  type Point,
  type State,
} from '../game/state'
import { holdTicks } from '../game/home'
import { mood } from '../market/oracle'
import { clearIn, loaded, context, eta, rideCandle, safe } from '../game/physics'
import { store } from '../save'
import { logo, art, short } from './format'
import { icon, btn, ico } from './icons'
import { controls, paint } from './combat'
export const face = (k: number, c = '') =>
  '<img draggable="false" class="face ' +
  c +
  '" alt="' +
  (cast[k]?.name || 'Mertpooh') +
  '" src="' +
  art(k) +
  '">'
export const coin = logo('XAU')
export const practice = 'Practice mode: no real money'
export const alias = (n: number) => store.prefs.keys[n].replace('Key', '')
export const key = (n: number) => '<kbd>' + alias(n) + '</kbd>'
export function title(s: State, fly: boolean) {
  return `<section id="title" class="${fly ? 'fly' : ''}"><div class="poster"><div class="castFan">${[64, 28, 47, 6, 2, 48, 1].map((k) => face(k)).join('')}</div></div><div class="tint"></div><div class="tmenu">
 ${ico('help', 'How to play', 'CircleHelp')}${ico('fly', fly ? 'Show artwork' : 'Street flythrough', fly ? 'Eye' : 'Camera')}${ico('mute', 'Sound', store.prefs.mute ? 'VolumeX' : 'Volume2')}${ico('settings', 'Settings', 'Settings')}</div>
 <div class="launch"><div class="mark"><div class="street"><i></i> DEGEN STREET <i></i></div>
 <h1 aria-label="CRASHO">${[...'CRASHO'].map((c, i) => '<span data-letter="' + c + '"  style="--i:' + i + ';--r:' + [-9, -5, -2, 2, 6, 10][i] + 'deg;--y:' + [6, 0, -3, -3, 0, 6][i] + '%">' + c + '</span>').join('')}</h1>
 <div class="slogan">GRAB. RUN. <em>GET RICH.</em></div></div>
 <div class="start modes">${btn('pvp', icon('Users', 30) + 'Play online (PvP)', 'play')}${btn('bots', icon('Bot', 25) + 'Solo vs 7 bots (online)', 'learn blue')}${btn('play', icon('Play', 23) + 'Practice (offline)', 'learn')}</div></div>
 </section>`
}
export const nav = { pin: 0, base: -1, pawn: false, listing: undefined as number | undefined }
export function direction(p: Point, q: Point, yaw: number) {
  const angle = Math.atan2(q.x - p.x, q.d - p.d) - yaw
  return (
    '<b class="pointer" style="transform:rotate(' +
    angle +
    'rad)">' +
    icon('Navigation', 22) +
    '</b> ' +
    Math.round(dist(p, q)) +
    ' m'
  )
}
export function focusGoal(s: State): [Point, string, number, number?] {
  const p = s.ps[0],
    b = incoming(s, p),
    h = home(0)
  if (nav.pin && nav.listing !== undefined && !s.stock.some((o) => o.item.uid === nav.listing))
    nav.pin = 0
  if (
    nav.pin &&
    nav.listing === undefined &&
    dist(p, point(0, Math.min(4, cast[nav.pin].tier) * MAP.blockLength + 10)) < 2
  )
    nav.pin = 0
  const coached = destination(s)
  if (coached && (escapeTimes(s) || /^(Climb|Safe)/.test(coached[1]))) return coached
  if (p.hold && !s.lesson) {
    const victim = s.ps[p.hold.victim]
    const target = victim.items.find((a) => a.uid === p.hold?.uid)
    if (target) return [p, 'Hold to steal · ' + names[victim.i], target.k]
  }
  const raid = s.defence
  if (raid && !b)
    return [
      s.ps[raid.thief],
      'Intercept ' + names[raid.thief],
      p.items.find((a) => a.uid === raid.uid)?.k ?? 0,
    ]
  if (b) return [b, 'Bonk ' + names[b.i], b.bag.find((a) => !a.from)?.k || 0]
  if (atHome(p) && p.bag.length) return [p, 'Place', p.bag[0].k]
  if (p.bag.some((a) => a.uid === p.airBag)) return [h, 'Bank the Airdrop', p.lastGift]
  if (coached && (s.wave.active || p.bag.length || !(nav.pin || nav.pawn || nav.base >= 0)))
    return coached
  if (p.bag.length && !nav.pin && !nav.pawn && nav.base < 0) return [h, 'Home', p.bag[0].k]
  if (nav.pawn) return [shop, 'Pawn Shop', 0]
  if (nav.base >= 0) return [home(nav.base), nav.base ? names[nav.base] : 'Your base', 0]
  const air = s.stock.find((o) => o.landing)
  if (air && p.bag.length <= p.up[1])
    return [
      air,
      air.landing! > s.t
        ? 'Airdrop · ' + Math.ceil((air.landing! - s.t) / 60) + 's'
        : 'Grab the Airdrop!',
      air.item.k,
    ]
  const courier = s.ps.slice(1).find((b) => b.bag.some((a) => a.uid === b.airBag && a.from < 0))
  if (courier && p.bag.length <= p.up[1])
    return [courier, 'Steal it back · Touch ' + names[courier.i], courier.lastGift]
  if (!s.lesson && !s.wave.active && s.wave.launch - s.t <= 600 && !p.hold) {
    const candle = rideCandle(s)
    if (candle) return [candle, 'Ride the Crash · +35 pts · candle', 0]
    const raid = raidTarget(s, true)
    if (raid) return [raid.at, names[raid.owner] + '’s base unguarded', raid.k, raid.seconds]
    if (p.d < 0) return [h, 'Stay dry · Keep earning Wen', 0]
  }
  const loose = s.loose.find((o) => !o.owner)
  if (loose) return [loose, 'LIQUIDATED! Grab it', loose.item.k]
  const washed = s.stock.find(
    (o) => o.owner > 0 && dist(p, o) < 24 && (!s.wave.active || eta(s, o) < -2.5),
  )
  if (washed && !nav.pin && !p.bag.length) return [washed, 'Washed ashore · Grab it!', washed.item.k]
  if (!nav.pin && !p.bag.length && !s.lesson) {
    const target = raidTarget(s, s.wave.active)
    if (target)
      return [
        target.at,
        s.wave.active
          ? names[target.owner] + '’s base unguarded'
          : 'Raid ' + names[target.owner] + ' · +' + short(target.gain) + ' Wen/s',
        target.k,
        target.seconds,
      ]
  }
  if (!nav.pin && !p.bag.length && p.items.filter((a) => a.slot >= 0).length >= rules.padCap(p.up[2])) {
    if (p.up[2] < 2 && amt(p.bank + p.pile) >= price(p, 2)) return [h, 'Build floor ' + (p.up[2] + 2), 0]
    return [shop, 'Pads full · Sell or Moonswap', 0]
  }
  const a =
    nav.pin && nav.listing !== undefined
      ? s.stock.find((o) => o.item.uid === nav.listing)
      : stockGoal(s, nav.pin)
  if (a)
    return [
      a,
      nav.pin
        ? cast[nav.pin].name
        : mood(s.feed[cast[a.item.k].coin]) > 1
          ? 'Hot ' + cast[a.item.k].coin
          : p.d < 0
            ? 'Run to Green'
            : dist(p, a) < 2.08
              ? 'Grab now!'
              : 'Grab · +' + short(cast[a.item.k].base) + '/s',
      a.item.k,
    ]
  if (nav.pin)
    return [
      point(0, Math.min(4, cast[nav.pin].tier) * MAP.blockLength + 10),
      'Next listing · ' + zones[cast[nav.pin].tier],
      nav.pin,
    ]
  return [h, 'Your base', 0]
}
export function hud(_s: State) {
  return '<section id="hud">' + controls(false) + '</section>'
}
export const $ = (id: string) => document.getElementById(id)!
export function fill(id: string, t: string) {
  const el = $(id)
  if (el && el.dataset.txt !== t) {
    el.innerHTML = t
    el.dataset.txt = t
  }
}
const watch = thresholdWatcher()
const progress = lessonProgress()
export function updateHud(s: State, yaw: number, overview = false) {
  const p = s.ps[0],
    t = s.t,
    c = context(s, p),
    [goal, label, toy] = focusGoal(s),
    step = waypoint(s, goal),
    hold = p.hold
  const duration = hold
    ? holdTicks(s.ps[hold.victim].items.find((a) => a.uid === hold.uid)?.slot ?? 0)
    : 90
  fill(
    'practice-place',
    c.verb === 'Place all' ? picker(p.up[2], (j) => reserved(s, p, j), preferred(s, p)) : '',
  )
  const u = s.promotion
  $('promotion').hidden =
    !u ||
    u.expires <= t ||
    !p.items.some((a) => a.uid === u.promoted && a.slot === u.pad) ||
    !p.items.some((a) => a.uid === u.benched && a.slot === -1)
  const phase =
    !$('modal').hasChildNodes() && !s.auto && s.lesson && s.lesson !== 3 && !s.wave.active
      ? s.lesson + '/' + p.bag.length
      : ''
  $('guide').classList.toggle(
    'stuck',
    progress(hold ? '' : phase, dist(p, step), performance.now(), !!phase && label === 'Hold to steal'),
  )
  const escape = /^(Climb|You won’t|Safe|Ride)/.test(label)
  const active =
    !escape &&
    !c.verb.startsWith('Need Speed') &&
    !(s.lesson && c.verb === 'Home') &&
    (!!c.id || !['Full stack', 'Protected', 'Grab', 'Washed'].includes(c.verb))
  const verb = escape
    ? label.startsWith('Safe')
      ? 'Safe'
      : label.startsWith('Ride')
        ? 'Ride'
        : 'Climb'
    : active
      ? c.verb === 'Pawn Shop'
        ? 'Sell'
        : c.verb.split(' ')[0]
      : p.bag.length
        ? 'Home'
        : 'Grab'
  const travel =
    !active && c.verb !== 'Washed' && ['Home', 'Ride', 'Climb'].includes(verb) && dist(p, step) > 0.7
  $('interact').toggleAttribute('data-travel', travel)
  const coin = p.bag.length ? cast[p.bag.at(-1)!.k].coin : 'SOL'
  const lock = locked(s, p)
  ;($('pLock') as HTMLButtonElement).disabled = !atHome(p) || lock || t < p.ready || amt(p.bank) < 500
  const clock = crashClock(
    s.wave.active ? eta(s, p) : null,
    safe(s, p) && p.ground && p.d >= 0,
    s.lesson ? undefined : (s.wave.launch - t) / 60,
  )
  const carried = p.bag.at(-1)
  const quote = s.feed[coin]
  const crossing = watch(
    p.items
      .filter((a) => a.slot >= 0)
      .map((a) => {
        const q = s.feed[cast[a.k].coin]
        return {
          slot: a.slot,
          id: a.uid,
          rate: rate(s, p, a),
          mood: mood(q),
          live: q?.length >= 61 && !q.at(-1)?.closed,
          basis: p.r + '/' + (p.order?.uid === a.uid ? p.order.lev : 1),
        }
      }),
    performance.now(),
  )
  paint(false, {
    plate:
      Math.abs(p.x) < 4 && Math.min(Math.abs(p.d - 234), Math.abs(p.d - 246)) < 5
        ? s.gate > s.t
          ? s.gate - s.t > 480
            ? 'Opening'
            : 'Open ' + Math.ceil((s.gate - s.t) / 60) + 's'
          : p.plateUsed
            ? 'Step off'
            : s.shut > s.t
              ? 'Wait ' + Math.ceil((s.shut - s.t) / 60) + 's'
              : p.plate
                ? 'Hold ' + Math.floor((p.plate * 100) / 36) + '%'
                : 'Stand on gold'
        : undefined,
    safeSeconds: s.wave.active && p.d < 0 ? clearIn(s) : undefined,
    stun: (p.stun - t) / 60,
    lost: p.washed.length,
    crossing,
    yieldText: carried
      ? carryYield(
          rate(s, p, { ...carried, slot: 0 }),
          cast[carried.k].base * 1.5 ** p.r,
          quote?.at(-1)?.closed ? 'Closed' : !quote?.length ? 'Stale' : quote.length < 61 ? '…' : '',
        )
      : undefined,
    p,
    goal,
    step,
    bases: s.ps.map((b) => home(b.i)),
    seat: 0,
    yaw,
    label,
    toy,
    rank: ranking(s).indexOf(p) + 1,
    score: p.score,
    coin,
    price: s.feed[coin]?.at(-1)?.closed ? undefined : s.feed[coin]?.at(-1)?.price,
    bank: amt(p.bank),
    pile: amt(p.pile),
    rate: income(s, p),
    ...clock,
    crash: s.wave.active,
    shield: t < 36000 || lock ? 'ShieldCheck' : 'ShieldAlert',
    gift: (s.nextDrop - t) / 60,
    lock: ((lock ? Math.max(p.manual, p.robbed) : p.ready) - t) / 60,
    lockMax: lock ? rules.lockSecs(p.up[2], p.up[3]) : 120,
    auto: s.auto,
    verb,
    disabled: !active && !travel,
    hold: hold ? (t - hold.start) / duration : 0,
    juke: loaded(p) && !p.juked,
    home: atHome(p),
    lesson: !!s.lesson,
    overview,
  })
}
