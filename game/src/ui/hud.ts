import { pumpWatcher } from './lane'

import {
  grabPrompt,
  lessonProgress,
  escapeTimes,
  raidTarget,
  destination,
  stockGoal,
  waypoint,
} from '../game/guide'
import { touchUI } from './guide'
import { contested, atHome, price, caps, tracks } from '../game/state'
import { WAVE, rules } from '@crasho/sdk'
import { picker, crashChart } from './floors'
import { reserved, preferred } from '../game/state'
import { holdTicks } from '../game/home'
import { practicePrice, marketHud, updateMarket } from './marketHud'
import { mood } from '../market/oracle'
import {
  cast,
  ranking,
  rate,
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
  type Point,
  type State,
} from '../game/state'
import { canCycle } from '../game/economy'
import { loaded, context, eta, safe, refuge, rideCandle } from '../game/physics'

import { store } from '../save'
import { logo, precisePrice, art, short, time, clock } from './format'
import { icon, btn, ico } from './icons'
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
export const nav = { pin: 0, base: -1, pawn: false }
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
  const coached = destination(s)
  if (coached && escapeTimes(s)) return coached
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
  if (b) return [b, 'Tag ' + names[b.i], b.bag.find((a) => !a.from)?.k || 0]
  if (p.bag.some((a) => a.uid === p.airBag)) return [h, 'Bank the Airdrop', p.lastGift]
  if (coached && (s.wave.active || p.bag.length || !(nav.pin || nav.pawn || nav.base >= 0)))
    return coached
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
  const a = stockGoal(s, nav.pin)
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
      point(0, Math.min(4, cast[nav.pin].tier) * 60 + 10),
      'Next listing · ' + zones[cast[nav.pin].tier],
      nav.pin,
    ]
  return [h, 'Your base', 0]
}
export function hud(_s: State) {
  return `<section id="hud">${marketHud(false)}<div class="spot-picker" id="practice-place"></div>${crashChart()}
 <button data-go="collect" class="glass" id="pBank"></button>
 <button class="glass" id="pClock" data-go="report"></button>
 ${ico('menu', 'Menu', 'Menu', 'glass pMenu')}
 <button id="skipLesson" data-go="skipLesson">Skip guide</button>
 <button id="promotion" class="lime" data-go="undoPromotion" hidden></button><button id="send-ready" class="glass" data-go="home" hidden>Send It ready</button>
 <button id="guide" data-go="goal" class="glass"></button>
 <div id="pAlert"></div>
 <div id="quick"><button data-go="lock" class="blue" id="pLock"></button>${btn('home', icon('House', 19) + 'Base & shop')}</div>
 <button class="house-view cream" data-go="houseView">View home</button>
 <div id="order"></div><div id="verb"></div>
 <div id="stick"><div id="thumb"></div></div>
 <div class="touch"><button id="interact" class="lime">${icon('Hand', 30)}<span id="hand"></span></button><button id="jump" class="blue" aria-label="Jump">${icon('ChevronsUp', 32)}</button></div>
 </section>`
}
export const $ = (id: string) => document.getElementById(id)!
export function fill(id: string, t: string) {
  const el = $(id)
  if (el && el.dataset.txt !== t) {
    el.innerHTML = t
    el.dataset.txt = t
  }
}
const watchPumps = pumpWatcher()
const progress = lessonProgress()
let grabId = 0
export function updateHud(s: State, yaw: number, overview = false) {
  const p = s.ps[0],
    t = s.t,
    c = context(s, p),
    b = incoming(s, p),
    [goal, label, k, homeSeconds] = focusGoal(s),
    remaining = s.wave.launch - t,
    near = eta(s, p),
    hold = p.hold
  const duration = hold
    ? holdTicks(s.ps[hold.victim].items.find((a) => a.uid === hold.uid)?.slot ?? 0)
    : 90
  fill(
    'practice-place',
    c.verb === 'Place all' ? picker(p.up[2], (j) => reserved(s, p, j), preferred(s, p)) : '',
  )
  $('hud').classList.toggle('noFlash', store.prefs.reduce || !store.prefs.flash)
  $('hud').classList.toggle('surge', s.wave.active && remaining > 0)
  const lockedNow = locked(s, p),
    warn = s.wave.active && remaining > 0
  const view = document.querySelector<HTMLButtonElement>('.house-view')
  if (view) {
    view.hidden = p.d > 0
    view.textContent = overview ? 'Back to runner' : 'View home'
  }
  $('hud').classList.toggle('overview', overview)
  const touch = touchUI(),
    step = waypoint(s, goal),
    here = dist(p, step) < 1.2
  const wave = s.wave.active && p.d >= 0 && near > -2.5
  const escape = escapeTimes(s)
  const hot = wave && (!!escape || near < 7 || s.lesson === 6)
  const u = s.promotion
  $('promotion').hidden =
    !u ||
    u.expires <= s.t ||
    !p.items.some((a) => a.uid === u.promoted && a.slot === u.pad) ||
    !p.items.some((a) => a.uid === u.benched && a.slot === -1)
  if (u) fill('promotion', 'Promoted! +' + short(u.gain) + ' Wen/s · Undo')
  const juke = loaded(p) && !p.juked
  fill('jump', juke ? 'Juke!' : icon('ChevronsUp', 32))
  $('jump').setAttribute('aria-label', juke ? 'Juke!' : 'Jump')
  const ready = $('send-ready')
  ready.dataset.go = atHome(p) ? 'home' : 'goBase:0'
  fill(
    'send-ready',
    atHome(p) ? 'Send It ready' : 'Send It · at home · ' + Math.ceil(dist(p, home(0))) + ' m',
  )
  ready.hidden =
    !!s.lesson ||
    !!p.order ||
    p.sendReady > t ||
    !p.items.some(
      (a) =>
        a.slot >= 0 &&
        !contested(s, a) &&
        s.feed[cast[a.k].coin]?.length >= 61 &&
        !s.feed[cast[a.k].coin].at(-1)?.closed,
    )
  const shield = 36000 - t
  $('skipLesson').hidden = !s.lesson
  watchPumps(
    p.items
      .filter((a) => a.slot >= 0)
      .map((a) => ({ coin: cast[a.k].coin, rate: rate(s, p, a), mood: mood(s.feed[cast[a.k].coin]) })),
  )
  updateMarket($('hud'), !!s.lesson, () => ({
    rank: ranking(s).indexOf(p) + 1,
    points: p.score,
    gift: s.stock.some((o) => o.landing && o.landing <= t) ? 'Grab!' : time((s.nextDrop ?? 18000) - t),
    mute: store.prefs.mute,
    auto: s.auto,
    pads: p.items.filter((a) => a.slot >= 0).map((a) => ({ coin: cast[a.k].coin, rate: rate(s, p, a) })),
    quote: (coin) => practicePrice(coin, s.feed[coin]),
  }))
  if (view) view.hidden = !overview && (touch || !!s.lesson || !atHome(p))
  fill(
    'pBank',
    short(Math.floor(amt(p.bank))) +
      ' Wen<small>+' +
      short(income(s, p)) +
      '/s · Collect ' +
      short(Math.floor(amt(p.pile))) +
      '</small>',
  )
  fill(
    'pClock',
    (s.lesson && !s.wave.active
      ? 'Practice'
      : s.wave.active
        ? 'Crash LIVE'
        : 'Crash ' + time(remaining)) +
      '<small>' +
      (lockedNow ? clock(s, p) : shield > 0 ? 'Shield ' + time(shield) : 'Base open') +
      '</small>',
  )
  const next = tracks
    .map((n, i) => ({ n, i, v: price(p, i) }))
    .filter((o) => p.up[o.i] < caps[o.i])
    .sort((a, b) => a.v - b.v)[0]
  const grab =
    c.verb === 'Grab' && c.id && (label === 'Grab it!' || label === 'Grab now!')
      ? s.stock.find((o) => o.item.uid === c.id)
      : undefined
  grabId = grab && grabPrompt(dist(p, grab), grabId === c.id) ? c.id : 0
  const [title, gain] = innerWidth < 475 && homeSeconds ? label.split(' · +') : [label]
  const prompt = !grabId && grab ? 'Run to this brainrot' : title
  const phase =
    !$('modal').hasChildNodes() && !s.auto && s.lesson && s.lesson !== 3 && !s.wave.active
      ? s.lesson + '/' + p.bag.length
      : ''
  const stuck = progress(phase, dist(p, step), performance.now(), !!phase && label === 'Hold to steal')
  $('guide').classList.toggle('stuck', stuck)
  const hint =
    escape && !safe(s, p)
      ? 'Home ' + escape.home.toFixed(1) + ' s / wave ' + escape.wave.toFixed(1) + ' s'
      : b || s.defence
        ? 'Touch to tag'
        : juke
          ? touch
            ? 'Tap Juke!'
            : alias(4) + ' · Juke!'
          : hot
            ? 'Stay high until it passes'
            : p.bag.length
              ? p.bag.length + '/' + (1 + p.up[1]) + ' carried'
              : s.lesson === 1
                ? touch
                  ? 'Left stick · Tap hand'
                  : 'WASD to run · E to grab'
                : s.lesson === 3
                  ? 'Collect · Tap bank or stand on blue'
                  : s.lesson === 4
                    ? (touch ? 'Hold the hand' : 'Hold ' + alias(5)) + ' on the pad'
                    : s.lesson === 5
                      ? 'Watch for lava'
                      : canCycle(s, p)
                        ? 'Next Cycle ready!'
                        : next
                          ? next.n + ' · ' + short(next.v) + ' Wen' + (amt(p.bank) >= next.v ? ' ✓' : '')
                          : 'All upgrades built'
  $('guide').classList.toggle('atRisk', !!escape && !safe(s, p))
  const angle = Math.atan2(step.x - p.x, step.d - p.d) - yaw
  fill(
    'guide',
    (k ? face(k) : icon('MapPin')) +
      '<span>' +
      (s.auto ? 'Auto · ' : '') +
      prompt +
      '<small>' +
      (stuck
        ? 'Stuck? Tap to walk me there'
        : s.wave.active && innerWidth >= 900
          ? near < -2.5
            ? 'Clear · Keep running'
            : safe(s, p)
              ? 'Safe · Hold here'
              : escape
                ? hint
                : 'Climb a green candle!'
          : homeSeconds
            ? (gain ? '+' + gain.replace(' Wen/s', '/s') + ' · ' : '') + 'Home ~' + homeSeconds + ' s'
            : hint) +
      '</small></span>' +
      (here && dist(p, goal) < 1.6
        ? ''
        : '<i style="transform:rotate(' +
          angle +
          'rad)">' +
          icon('ArrowUp', 24) +
          '</i>' +
          Math.ceil(dist(p, goal)) +
          ' m'),
  )
  const alert = hot
    ? safe(s, p) && Math.abs(p.x) > 9.8
      ? 'Safe · Hold here'
      : (s.wave.mega ? 'MEGA' : WAVE.names[s.wave.kind]) +
        ' bear wave · ' +
        Math.max(0, near).toFixed(1) +
        's'
    : s.defence && s.flank
      ? 'Two raiders · Pads ' +
        [s.defence, s.flank]
          .map((r) => (p.items.find((a) => a.uid === r.uid)?.slot ?? 0) + 1)
          .join(' & ') +
        (t < s.defence.start ? ' · ' + Math.ceil((s.defence.start - t) / 60) + 's' : ' · Tag now!')
      : s.defence && b && !b.hold
        ? 'Tag ' + names[b.i] + ' before they get home!'
        : s.defence
          ? names[s.defence.thief] +
            (t < s.defence.start ? ' is coming for pad ' : ' is raiding pad ') +
            ((p.items.find((a) => a.uid === s.defence?.uid)?.slot ?? 0) + 1) +
            (t < s.defence.start ? '! ' + Math.ceil((s.defence.start - t) / 60) + 's' : '! Tag now!')
          : warn
            ? 'MARGIN CALL! · ' + WAVE.names[s.wave.kind] + ' wave'
            : shield > 0 && shield <= 900
              ? 'Shield ends in ' + time(shield) + ' · Guard your base!'
              : s.rainActive
                ? 'Green Candle Rain · ' + s.rain + 's'
                : b
                  ? 'Tag the thief!'
                  : s.dev
                    ? 'Dev is doing something'
                    : ''
  const compactWave = innerWidth < 475 && (warn || hot) && !store.error && !store.bad
  $('hud').classList.toggle('shortWave', compactWave)
  const climb = compactWave && p.d >= 0 && !safe(s, p)
  const roof = refuge(p),
    bearing = Math.atan2(roof.x - p.x, roof.d - p.d) - yaw
  const waveLine =
    (s.wave.mega ? 'Mega Crash' : WAVE.names[s.wave.kind] + ' bear wave') +
    ' · ' +
    (climb
      ? 'Climb <i style="display:inline-flex;transform:rotate(' +
        bearing +
        'rad)">' +
        icon('ArrowUp', 18) +
        '</i> ' +
        Math.ceil(dist(p, roof)) +
        ' m'
      : 'Safe')
  fill(
    'pAlert',
    compactWave ? waveLine : store.error || store.bad ? btn('retry', 'Save failed · Retry') : alert,
  )
  const lock = $('pLock') as HTMLButtonElement
  lock.disabled = !atHome(p) || lockedNow || t < p.ready || amt(p.bank) < 500
  fill(
    'pLock',
    icon('LockKeyhole', 17) +
      (lockedNow || t < p.ready
        ? clock(s, p)
        : !atHome(p)
          ? 'Lock at home'
          : amt(p.bank) < 500
            ? 'Lock · Need ' + Math.ceil(500 - amt(p.bank)) + ' Wen'
            : 'Lock ' + time(rules.lockSecs(p.up[2], p.up[3]) * 60) + ' · 500'),
  )
  const o = p.order
  fill(
    'order',
    !o
      ? ''
      : btn(
          'market',
          o.coin +
            ' ' +
            o.lev +
            '× · ' +
            (o.armedAt
              ? 'Waiting for entry'
              : !s.feed[o.coin]?.length
                ? 'Waiting for prices'
                : o.left + 's · Out at $' + precisePrice(o.entry.price * (1 - 0.01 / o.lev))),
          'glass',
        ),
  )
  const blocked = c.verb.startsWith('Need Speed')
  const active =
    !blocked &&
    !(s.lesson && c.verb === 'Home') &&
    (!!c.id || !['Full stack', 'Protected', 'Grab', 'Washed'].includes(c.verb))
  const text = c.verb === 'Yoink' ? 'Hold · Yoink' : c.verb === 'Place all' ? 'Place' : c.verb
  fill('hand', active || blocked ? text : hot ? 'Climb' : p.bag.length ? 'Home' : 'Find')
  ;($('interact') as HTMLButtonElement).disabled = !active
  $('interact').style.setProperty('--fill', hold ? (100 * (t - hold.start)) / duration + '%' : '0%')
  fill(
    'verb',
    blocked && !touch
      ? '<div class="call">' + text + '</div>'
      : active && !touch
        ? '<div class="call">' +
          key(5) +
          text +
          (hold
            ? '<progress max="' + duration + '" value="' + (t - hold.start + 1) + '"></progress>'
            : '') +
          '</div>'
        : '',
  )
}
