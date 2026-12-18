import { WAVE, rules } from '@crasho/sdk'
import { picker, crashChart } from './floors'
import { reserved, preferred } from '../game/state'
import { holdTicks } from '../game/home'
import { formatPrice } from '../market/oracle'
import {
  cast,
  visibleTo,
  dist,
  home,
  incoming,
  locked,
  lot,
  names,
  needed,
  pad,
  point,
  ranking,
  shop,
  zone,
  zones,
  amt,
  income,
  rate,
  sale,
  side,
  type Point,
  type State,
} from '../game/state'
import { canCycle } from '../game/economy'
import { context, eta, clearIn, front, loaded, refuge, safe, closest } from '../game/physics'
import { logo, coinOf } from './format'
import { coins } from '../market/accounts'
import { change } from '../market/oracle'
import { store } from '../save'
import { art, short, pct, usd, time, clock } from './format'
import { icon, btn, ico } from './icons'
export const face = (k: number, c = '') =>
  '<img draggable="false" class="face ' +
  c +
  '" alt="' +
  (cast[k]?.name || 'Crash Bear') +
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
 <div class="practice">${icon('ShieldCheck', 17)} ${practice}</div></section>`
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
export function focusGoal(s: State): [Point, string, number] {
  const p = s.ps[0],
    b = incoming(s, p),
    h = home(0)
  if (b) return [b, 'Tag ' + names[b.i], b.bag.find((a) => !a.from)?.k || 0]
  if (p.bag.length > p.up[1] || loaded(p))
    return [h, loaded(p) ? 'Carrying loot: -25% speed' : 'Bring it home', p.bag[0].k]
  if (nav.pawn) return [shop, 'Pawn Shop', 0]
  if (nav.base >= 0) return [home(nav.base), nav.base ? names[nav.base] : 'Your base', 0]
  const loose = s.loose.find((o) => !o.owner)
  if (loose) return [loose, 'LIQUIDATED! Grab it', loose.item.k]
  const a = closest(
    p,
    s.stock.filter((o) => visibleTo(p, o) && (!nav.pin || o.item.k === nav.pin)),
  )
  if (a)
    return [
      a,
      nav.pin
        ? cast[nav.pin].name
        : p.d < 0
          ? 'Run to Green'
          : dist(p, a) < 2.08
            ? 'Grab now!'
            : 'Grab a creature',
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
export function hud(s: State) {
  const p = s.ps[0]
  return `<section id="hud"><div class="spot-picker" id="practice-place"></div>${crashChart()}
 <div class="cashbox glass"><div class="bank">${coin}<strong id="bank"></strong><small>Wen</small></div><span id="rate"></span></div>
 <button data-go="cycle" class="cycle glass">${icon('RotateCw')}<span id="cycle"></span></button>
 <button class="collect yellow" data-go="collect">${icon('Coins')}<span id="pile"></span>${key(7)}</button>
 <div class="timeline glass" data-go="report"><div class="clockrow"><strong>${icon('Waves', 21)} Crash <b id="waveTime"></b></strong><i></i><span>${icon('TimerReset', 19)} Listings <b id="listing"></b></span></div>
 <div class="ruler">${zones
   .slice(0, 5)
   .map((z, j) => '<div style="background:var(--t' + j + ');flex:' + (j === 4 ? 24 : 60) + '"></div>')
   .join('')}<b id="pos"></b><i id="front"></i></div><div id="where"></div></div>
 <button class="house-view cream" data-go="houseView">View home</button><div id="alerts"></div><div id="goal"></div><div id="attack"></div>
 <button data-go="scores" class="rank glass">${icon('Trophy', 25)}<span id="rank"></span></button>
 <button data-go="gift" class="gift pink">${icon('Gift', 23)}<span id="gift"></span></button>
 ${ico('mute', 'Sound', store.prefs.mute ? 'VolumeX' : 'Volume2', 'mute glass')}${ico('settings', 'Menu', 'Menu', 'menu glass')}
 <button data-go="lock" class="lock blue"><span id="lock"></span>${key(6)}</button>
 <button data-go="auto" class="auto glass">${icon('Bot')}<span id="auto"></span>${key(9)}</button>
 <div class="shortcuts">${btn('home', icon('House') + '<span>Home</span>' + key(10), 'cream')}${btn('book', icon('BookOpen') + '<span>Collection</span>' + key(12), 'cream')}${btn('pawn', icon('Store') + '<span>Pawn Shop</span>', 'cream')}${ico('recenter', 'Recenter camera', 'Compass', 'cream')}</div>
 <div id="cargo"></div><div id="order"></div><div id="verb"></div>
 <div id="stick"><div id="thumb"></div></div>
 <div class="touch"><button id="interact" class="lime">${icon('Hand', 30)}<span id="hand">Grab</span></button><button id="jump" class="blue" aria-label="Jump">${icon('ChevronsUp', 32)}</button></div>
 <button class="ticker" data-go="market" id="ticker"></button>
 <div class="bottomnote">${icon('ShieldCheck', 15)} ${practice}</div>
 <div class="hint">${key(0)}${key(2)}${key(1)}${key(3)} Move　${key(4)} Jump　Drag to look</div>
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
export function updateHud(s: State, yaw: number, overview = false) {
  const p = s.ps[0],
    t = s.t,
    c = context(s, p),
    b = incoming(s, p),
    [goal, label, k] = focusGoal(s),
    remaining = s.wave.launch - t,
    near = eta(s, p),
    mobile = innerWidth < 768,
    hold = p.hold
  const duration = hold
    ? holdTicks(s.ps[hold.victim].items.find((a) => a.uid === hold.uid)?.slot ?? 0)
    : 90
  fill(
    'practice-place',
    c.verb === 'Place all' ? picker(p.up[2], (j) => reserved(s, p, j), preferred(s, p)) : '',
  )
  $('hud').classList.toggle('surge', s.wave.active && remaining > 0)
  const lockedNow = locked(s, p),
    warn = s.wave.active && remaining > 0
  const view = document.querySelector<HTMLButtonElement>('.house-view')
  if (view) {
    view.hidden = p.d > 0
    view.textContent = overview ? 'Back to runner' : 'View home'
  }
  $('hud').classList.toggle('overview', overview)
  fill('bank', short(Math.floor(amt(p.bank))))
  fill('rate', '+' + short(income(s, p)) + ' Wen/s')
  const ready = canCycle(s, p)
  $('cycle').parentElement!.classList.toggle('ready', ready)
  fill(
    'cycle',
    ready
      ? 'Next Cycle<small>Ready!</small>'
      : 'R' + p.r + ' <small>×' + (1.5 ** p.r).toFixed(2) + '</small>',
  )
  fill('pile', 'Collect ' + short(Math.floor(amt(p.pile))))
  fill('waveTime', remaining > 0 ? time(remaining) : 'LIVE')
  fill('listing', time(3600 - (t % 3600)))
  $('pos').style.left = Math.max(0, p.d / 2.64) + '%'
  $('front').style.left = Math.min(100, Math.max(0, front(s) / 2.64)) + '%'
  const z = zone(p)
  fill(
    'where',
    (z < 0
      ? 'Base Plaza'
      : zones[z] + ' · ' + s.stock.filter((a) => zone(a) === z && visibleTo(p, a)).length + ' left') +
      (s.auto ? ' · Auto → ' + p.route : ''),
  )
  fill('rank', '#' + (ranking(s).indexOf(p) + 1) + '/8 <small>' + short(p.score) + ' pts</small>')
  fill('gift', (mobile ? '' : 'Airdrop ') + time(18000 - (t % 18000)))
  fill(
    'lock',
    icon(lockedNow ? 'LockKeyhole' : 'LockKeyholeOpen', 19) +
      (lockedNow
        ? 'Locked ' + time(Math.max(p.manual, p.robbed) - t)
        : p.ready > t
          ? 'Cool ' + time(p.ready - t)
          : mobile
            ? 'Lock ' + rules.lockSecs(p.up[2], p.up[3]) + 's'
            : 'Lock ' + rules.lockSecs(p.up[2], p.up[3]) + 's · 500'),
  )
  fill('auto', s.auto ? 'Auto on' : 'Auto')
  $('auto').parentElement!.classList.toggle('on', s.auto)
  const missing = coins.filter((c) => !s.feed[c])
  let alerts = ''
  if (store.error || store.bad)
    alerts += btn('retry', 'Progress not saved on this device · Retry', 'warn')
  if (missing.length && !mobile)
    alerts += btn(
      'market',
      'Market closed · Live prices unavailable. Retrying…' +
        (missing.length === coins.length
          ? ''
          : missing.length > 2
            ? ' · ' + missing.length + ' feeds'
            : ' · ' + missing.join(', ')),
      'warn',
    )
  if (
    new Date(s.utc).getUTCDay() === 6 &&
    new Date(s.utc).getUTCHours() === 17 &&
    new Date(s.utc).getUTCMinutes() >= 45
  )
    alerts += btn('market', 'Dev hour in ' + time((3600000 - (s.utc % 3600000)) * 0.06), 'warn')
  if (s.dev)
    alerts += btn(
      'market',
      'Dev is doing something · ' + time((3600000 - (s.utc % 3600000)) * 0.06),
      'warn',
    )
  if (s.rainActive) alerts += btn('market', 'Green Candle Rain · ' + s.rain + 's', 'lime')
  if (s.wave.active && (warn || p.d >= 0)) {
    const protectedNow = safe(s, p) || p.d < 0
    const msg = protectedNow
      ? p.d < 0
        ? 'Above the lava'
        : 'Safe · Stay here'
      : warn
        ? 'Climb a green candle!'
        : 'Climb a green candle!'
    if (mobile) alerts = ''
    alerts +=
      '<div class="danger ' +
      (protectedNow ? 'dry' : '') +
      '">' +
      '<img class="face" src="./brand/favicon-64.png" alt="Crash Bear" style="border-radius:50%"><div>' +
      (warn ? 'MARGIN CALL!<br>' : '') +
      (s.wave.mega ? 'MEGA CRASH · ' : '') +
      WAVE.names[s.wave.kind].toUpperCase() +
      ' BEAR WAVE · ' +
      msg +
      '<small>' +
      s.wave.h.toFixed(2) +
      ' m wave · ' +
      (near > 0 && p.d >= 0
        ? 'Arrives in ' + near.toFixed(1) + 's'
        : 'Clear in ' + Math.max(0, clearIn(s)).toFixed(1) + 's') +
      '</small></div>' +
      (protectedNow ? icon('ShieldCheck', 28) : direction(p, refuge(p), yaw)) +
      '</div>'
  }
  fill('alerts', alerts)
  $('hud').classList.toggle('storm', s.wave.active && p.d >= 0)
  $('hud').classList.toggle('focused', !!c.id && c.verb === 'Grab')
  fill(
    'goal',
    b || ready || (s.wave.active && p.d >= 0)
      ? ''
      : btn(
          'goal',
          (k ? face(k) : icon('MapPin')) +
            '<span>' +
            label +
            '<small>' +
            (p.bag.length
              ? 'Your base'
              : nav.pawn
                ? 'Sell or Moonswap'
                : p.d < 0 && t < 36000
                  ? 'Shield ' + time(36000 - t)
                  : 'Degen Street') +
            '</small></span>' +
            direction(p, goal, yaw),
          'glass',
        ),
  )
  const taken = b?.bag.find((a) => !a.from)
  const lost = taken || p.items.find((a) => a.uid === b?.hold?.uid)
  fill(
    'attack',
    b
      ? '<div class="danger">' +
          face(lost?.k || 0) +
          '<div>' +
          (b.hold
            ? 'Raid! ' +
              names[b.i] +
              ' · ' +
              ((holdTicks(lost?.slot ?? 0) - t + b.hold.start) / 60).toFixed(1) +
              's'
            : 'YOU GOT RUGGED! ' + names[b.i]) +
          '<small>' +
          (taken
            ? coinOf(taken.k) + cast[taken.k].name + ' · −' + short(taken.lostRate) + ' Wen/s · Tag now'
            : 'Protect your pad · Diamond Lock') +
          '</small></div>' +
          direction(p, b, yaw) +
          '</div>'
      : '',
  )
  fill(
    'cargo',
    p.bag
      .map(
        (a) =>
          '<span class="cargo ' +
          (a.from >= 0 ? 'hot' : '') +
          '">' +
          face(a.k) +
          cast[a.k].name +
          '</span>',
      )
      .join(''),
  )
  const o = p.order
  const adverse =
    o && s.feed[o.coin]?.length >= 61
      ? 100 * o.lev * (1 - s.feed[o.coin].at(-1)!.price / o.entry.price)
      : 0
  fill(
    'order',
    o
      ? btn(
          'item:' + o.uid,
          (adverse >= 0.8 ? 'One wick from cardio · ' : '') +
            logo(o.coin) +
            o.coin +
            ' ' +
            o.lev +
            '× · ' +
            (s.feed[o.coin]?.length >= 61 ? o.left + 's' : 'Paused') +
            ' · USD ' +
            formatPrice(o.entry.price * (1 - 0.01 / o.lev)) +
            '<progress aria-label="Distance to liquidation" max="1" value="' +
            Math.max(0, 1 - adverse) +
            '"></progress>',
          'glass',
        )
      : '',
  )
  const active = c.id || !['Full stack', 'Protected', 'Grab'].includes(c.verb)
  fill('hand', c.verb)
  $('interact').style.setProperty('--fill', hold ? (100 * (t - hold.start)) / duration + '%' : '0%')
  const target =
    c.verb === 'Yoink'
      ? s.ps[lot(p)]?.items.find((a) => a.uid === c.id)
      : s.stock.find((o) => o.item.uid === c.id)?.item
  fill(
    'verb',
    active && (!mobile || !!target)
      ? '<div class="call">' +
          (target ? face(target.k) : '') +
          key(5) +
          (c.verb === 'Yoink' ? 'Hold · ' : '') +
          c.verb +
          (target
            ? '<small>' + coinOf(target.k) + cast[target.k].name + ' · ' + sale(target) + ' Wen</small>'
            : '') +
          (hold
            ? '<progress max="' + duration + '" value="' + (t - hold.start + 1) + '"></progress>'
            : '') +
          '</div>'
      : '',
  )
  const cells = Array.from({ length: mobile ? 1 : 4 }, (_, j) => {
    const sym = coins[(Math.floor(t / 180) + j) % coins.length],
      q = s.feed[sym] || [],
      v = change(q)
    return (
      '<span>' +
      logo(sym) +
      '<b>' +
      sym +
      '</b> ' +
      usd(q.at(-1)?.price) +
      ' <em class="' +
      (v === null ? '' : v < 0 ? 'down' : 'up') +
      '">' +
      (q.at(-1)?.closed ? 'market closed' : v === null ? Math.max(0, q.length - 1) + '/60' : pct(v)) +
      '</em></span>'
    )
  })
  fill(
    'ticker',
    mobile && missing.length === coins.length
      ? 'Market closed · Retrying…'
      : '<strong>' +
          (mobile && missing.length ? '⚠ ' + missing.length : '') +
          icon('ChartNoAxesCombined', 18) +
          (mobile
            ? ''
            : missing.length === coins.length
              ? 'MARKET'
              : import.meta.env.DEV && location.search === '?replay'
                ? 'REPLAY'
                : 'LIVE') +
          '</strong>' +
          cells.join(''),
  )
}
