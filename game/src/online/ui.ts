import { proof, seal, updateProof } from './proof'
import { moonReveal } from '../ui/shared'
import { portrait } from '../render/runner'
import { pumpWatcher, clearLane } from '../ui/lane'
import { touchUI, controlsCopy } from '../ui/guide'
import { marketHud, updateMarket, quote } from '../ui/marketHud'
import { traditional } from '../market/accounts'
import { dashboard, season, album } from './home'

import { picker, crashChart } from '../ui/floors'
import { rules, WAVE, P, CATALOG, MAP, weekOf } from '@crasho/sdk'
import { icon, btn, ico } from '../ui/icons'
import { face } from '../ui/hud'
import { logo, short as amount } from '../ui/format'
import { store } from '../save'
import type { Game } from './match'
import { address, now, escape, read } from './network'
import {
  protection,
  canSend,
  minuteChange,
  income,
  ranks,
  loot,
  band,
  refuges,
  homeRate,
  length,
  xy,
  mood,
} from './rules'

export function phoneSeal(attestation: Game['attestation']) {
  if (attestation === undefined) return 'Checking TEE…'
  return attestation ? 'TEE sealed ✓' : '<strong class="tee-warning">⚠ Unverified</strong>'
}
export const ui = document.getElementById('ui')!
const get = (id: string) => document.getElementById(id)!
export function fill(id: string, html: string) {
  const e = get(id)
  if (e && e.dataset.html !== html) {
    e.innerHTML = html
    e.dataset.html = html
  }
}
const time = (n: number) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
const money = (v: bigint | number) => amount(Number(v))
const win = (g: Game) =>
  ranks({ ...g.r, points: g.over?.points ?? g.r.points }).map(({ i, points }) => ({
    i,
    points,
    worth: rules.netWorth(g.homes[i]),
  }))
const feedIndex = new Map<string, number>(CATALOG.coins.map((c, i) => [c.symbol, i]))
function marketPrice(g: Game, c: number, t = now()) {
  const m = g.market,
    symbol = CATALOG.coins[c].symbol
  if (!g.validPrice(c))
    return { move: null, closed: traditional.has(symbol) && m.ts[c] > 0 && t - m.ts[c] > 3 }
  const bucket = Math.floor(t / 5)
  let start = bucket
  // A boundary can fall between oracle cranks. Count complete adjacent five-second buckets.
  for (
    let j = bucket - 1;
    j >= bucket - 12 && m.bucketNo[c][j % 13] === j && m.bucket[c][j % 13] > 0;
    j--
  )
    start = j
  return {
    value: m.px[c] / 10 ** g.decimals.get(c)!,
    move: minuteChange(m, c, t),
    samples: Math.min(60, t - start * 5 + 1),
  }
}
function standings(g: Game) {
  return win(g)
    .map(
      ({ i, worth }, j) =>
        (g.ended || g.pendingEnd ? '<div' : '<button data-go="pinBase:' + i + '"') +
        ' class="net-row ' +
        (i === g.seat ? 'mine' : '') +
        '"><span>' +
        (j === 0 ? icon('Trophy', 18) : '#' + (j + 1)) +
        ' ' +
        (g.ended || g.pendingEnd
          ? i < g.r.humans
            ? address(g.r.players[i], g.names[i])
            : address(g.av[i].key, g.names[i])
          : escape(g.names[i])) +
        (g.r.prod[i] > 0 && g.r.prod[i] === Math.max(...g.r.prod) && !g.ended && !g.pendingEnd
          ? ' · Bounty'
          : '') +
        '</span><b>' +
        money(g.over?.points?.[i] ?? g.r.points[i]) +
        ' pts · ' +
        money(worth) +
        (g.ended || g.pendingEnd ? ' net worth · ' + money(g.r.score[i]) + ' Wen earned' : ' net worth') + '</b>' +
        (g.ended || g.pendingEnd ? '</div>' : '</button>'),
    )
    .join('')
}
function panel(g: Game) {
  const b = g.base
  if (!g.panel) return ''
  let title = '',
    body = ''
  if (g.panel === 'reveal') {
    title = 'Moonswap'
    body = moonReveal(g.swapInputs, g.swapResult, 'dismiss', store.prefs.reduce)
  } else if (g.panel === 'base') {
    title = 'Your base'
    body = dashboard(b, g)
  } else if (g.panel === 'book') {
    title = 'Collection'
    body = album(b, g.bookFilter, g.bookDetail)
  } else if (g.panel === 'market') {
    title = 'Live market'
    body =
      '<p><b>Devnet price feeds</b> · Rising coins earn 50% more. Falling coins earn 30% less. Send It needs a minute of fresh prices. If updates stop, boosts pause and your base keeps earning.</p>' +
      CATALOG.coins
        .map(
          (c, i) =>
            '<div class="quoteRow">' +
            quote(c.symbol, marketPrice(g, i)) +
            address(c.feed, 'Source') +
            '</div>',
        )
        .join('')
  } else if (g.panel === 'scores') {
    title = 'Match points'
    body =
      '<p>Raids defended ' + g.defended + '/' + (g.defended + g.r.rugged[g.seat]) + '</p>' +
      '<p>Heist +220–400 · +1 per 10 base Wen/s (max +300) · +100 vs #1 · +25 banked · +80 tag · +35 ride · +15 per bag · +50 Mega · +1 per 100 base Wen/s each Crash (max +100). Net worth includes bank, pile and pads. Bounties follow production.</p>' +
      standings(g)
  } else {
    title = 'Match in progress'
    body =
      '<p>The clock keeps running.</p>' +
      controlsCopy() +
      '<div class="menuGrid">' +
      btn('book', 'Collection') +
      btn('market', 'Live market') +
      btn('recenter', 'Recenter camera') +
      btn('mute', store.prefs.mute ? 'Unmute' : 'Mute') +
      btn('scores', 'Standings') +
      btn('preferences', 'Settings') +
      ' ' +
      btn('home', 'Leave match', 'red') +
      '</div>'
  }
  return (
    '<section class="net-pop"><article role="dialog" aria-modal="true" aria-label="' +
    title +
    '"><header>' +
    title +
    ico('dismiss', 'Close', 'X') +
    '</header><div class="net-scroll">' +
    body +
    '</div></article></section>'
  )
}
export function hud(g: Game) {
  ui.innerHTML =
    '<main id="net-play"><button data-go="collect" id="net-bank" class="net-glass"></button><div id="net-clock" class="net-glass"></div>' +
    proof(g) +
    marketHud(true) +
    '<button id="skipLesson" data-go="skip">Skip guide</button><div id="net-place" class="spot-picker"></div><div id="net-house"></div>' +
    crashChart() +
    '<button id="net-promotion" class="lime" data-go="undoPromotion" hidden></button><button id="send-ready" class="net-glass" data-go="base" hidden>Send It ready</button>' +
    '<div id="net-tip"></div><div id="net-alarm"></div><div id="net-controls"><div id="net-stick"><i></i></div>' +
    btn('jump', icon('ChevronsUp', 29), 'blue net-jump').replace('<button', '<button id="net-jump"') +
    btn('action', 'Grab', 'lime').replace('<button', '<button id="net-action"') +
    '</div><div class="net-dock">' +
    btn('lock', '', 'blue')
      .replace('<button', '<button title="Diamond Lock" aria-label="Diamond Lock"')
      .replace('<button', '<button id="net-lock"') +
    btn('base', icon('House', 19) + 'Base & shop') +
    ico('exit', 'Options', 'Menu') +
    '</div><div id="net-overlay"></div></main>'
  const heist = document.createElement('div')
  heist.className = 'heist'
  ui.append(heist)
  ;['3', '2', '1', 'HEIST!', ''].forEach((w, i) =>
    window.setTimeout(() => {
      heist.textContent = w
      if (!w) heist.remove()
      else if (!store.prefs.reduce)
        heist.animate(
          [
            { scale: 1.45, opacity: 0.15 },
            { scale: 1, opacity: 1 },
          ],
          { duration: 220 },
        )
    }, i * 760),
  )
  const hand = get('net-action') as HTMLButtonElement,
    lock = get('net-lock') as HTMLButtonElement
  const watchPumps = pumpWatcher()
  let lastPanel = '',
    lastPage = ''
  ui.onclick = (e) => {
    const a = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset.go
    if (!a) return
    const [k, j, v, id] = a.split(':')
    if (k === 'pinBase') {
      g.pinnedBase = +j
      g.changePanel('')
    } else if (k === 'skip') g.coaching = false
    else if (k === 'undoPromotion') g.undoPromotion()
    else if (k === 'filter' || k === 'detail') {
      if (k === 'filter') g.bookFilter = +j
      g.bookDetail = k === 'detail' ? +j : 0
      get('net-overlay').querySelector('.net-scroll')?.scrollTo(0, 0)
      g.dirty = true
    } else if (k === 'spot') void g.act('place', +j)
    else if (k === 'view') g.overview = !g.overview
    else if (k === 'preferences') g.changePanel('')
    else if (k === 'home') location.replace(location.pathname)
    else if (k === 'recenter') {
      g.overview = false
      g.yaw = 0
      if (g.panel) g.changePanel('')
    } else if (k === 'mute')
      return // Shared preference is saved by the online shell.
    else if (k === 'dismiss') {
      g.bookDetail = 0
      g.changePanel('')
    } else if (['scores', 'base', 'market', 'book', 'exit'].includes(k)) g.changePanel(k)
    else if (k === 'send' && g.base.pads[+j]?.creature !== +id)
      g.toast('Pad changed. Review the new price.', 'deny')
    else if (k === 'pick') {
      g.swap = g.swap.includes(+j) ? g.swap.filter((x) => x !== +j) : [...g.swap, +j]
      g.dirty = true
    } else void g.act(k, Number(j || 0), Number(v || 0))
  }
  return () => {
    const t = now(),
      r = g.r,
      a = g.me,
      b = g.base,
      sec = Math.max(0, r.endsAt - t),
      c = g.intent,
      goal = g.goal
    const level = b.upgrades[2]
    const home = rules.atBase(xy(a), g.seat)
    fill(
      'net-place',
      c.cmd === 'place' && c.label === 'Place'
        ? picker(level, (j) => !!b.pads[j].creature || rules.floorOf(j) !== a.level - 1, g.preferred)
        : '',
    )
    fill(
      'net-house',
      g.overview
        ? btn('view', 'Back to runner')
        : home && !r.crashEnd && !g.coaching
          ? btn('view', 'View home')
          : '',
    )
    watchPumps(
      b.pads
        .filter((p) => p.creature && !p.lifted)
        .map((p) => {
          const c = rules.creature(p.creature)
          return {
            coin: c.symbol,
            rate: income(g.market, p, t, b.cycle),
            mood: mood(g.market, c.coin, t) / 10000,
          }
        }),
    )
    const alarm = !!r.crashEnd && t < r.crashEnd
    const eta = r.crashAt + MAP.crash.warn + (rules.arrivalMs(a.z, r.crashKind) ?? 0) / 1000 - t
    get('net-play').classList.toggle('surge', alarm)
    get('net-play').classList.toggle('noFlash', !store.prefs.flash || store.prefs.reduce)
    get('net-play').classList.toggle('wave-moving', alarm && t >= r.crashAt + MAP.crash.warn)
    const rate = homeRate(g.market, b, t)
    fill(
      'net-bank',
      amount(b.cash) + ' Wen<small>+' + amount(rate) + '/s · Collect ' + amount(b.pile) + '</small>',
    )
    const wave = band(r, t)
    fill(
      'net-clock',
      '<b>' +
        time(sec) +
        '</b><small>' +
        (alarm
          ? 'Crash ' + (wave === null ? 'in ' + Math.max(0, r.crashAt + 5 - t) + 's' : 'LIVE')
          : 'Crash ' + (r.crashAt > t && r.crashAt < r.endsAt ? time(r.crashAt - t) : 'clear')) +
        '</small><small class="tee-state">' +
        (innerWidth < 900 ? phoneSeal(g.attestation) : seal(g)) +
        '</small>',
    )
    const shield = protection(r, b, t)
    const juke = g.canJuke,
      danger = g.danger,
      promo = g.undo
    fill('net-jump', juke ? 'Juke!' : icon('ChevronsUp', 29))
    get('net-jump').setAttribute('aria-label', juke ? 'Juke!' : 'Jump')
    get('net-tip').classList.toggle('atRisk', !!danger)
    const undo = get('net-promotion') as HTMLButtonElement
    undo.hidden = !promo
    undo.disabled = !home || g.busy || g.stale
    if (promo)
      fill(
        'net-promotion',
        'Promoted! +' + amount(promo.gain) + ' base Wen/s · ' + (home ? 'Undo' : 'Undo at home'),
      )
    get('send-ready').dataset.go = home ? 'base' : 'pinBase:'+g.seat
    fill('send-ready',home ? 'Send It ready' : 'Send It · at home · '+Math.ceil(length(xy(a),MAP.bases[g.seat])/10)+' m')
    get('send-ready').hidden =
      g.coaching ||
      g.overview ||
      g.stale ||
      b.sendReady > t ||
      b.pads.some((p) => p.lev) ||
      !b.pads.some((p) => {
        if (!p.creature || p.lifted || p.claim) return false
        const coin = rules.creature(p.creature).coin
        return g.validPrice(coin) && canSend(g.market, coin, t)
      })
    const upgrade = b.upgrades
      .map((lvl, j) => ({ j, lvl, cost: rules.upgradeCost(j, lvl) }))
      .filter((u) => u.lvl < rules.upgradeMax[u.j])
      .sort((a, b) => a.cost - b.cost)[0]
    const shopping =
      upgrade && b.cash + b.pile >= upgrade.cost && !a.carrying && !alarm && !g.coaching
        ? ['Speed', 'Carry', 'Floor', 'Lock'][upgrade.j] + ' ready · ' + amount(upgrade.cost) + ' Wen'
        : ''
    if (g.coaching && r.yoinks[g.seat] && a.level === 4 && alarm) g.coaching = false
    get('skipLesson').hidden = !g.coaching
    updateMarket(get('net-play'), g.coaching, () => ({
      rank: ranks(r).findIndex((row) => row.i === g.seat) + 1,
      points: r.points[g.seat],
      gift: (() => {
        const prize = r.street.find((o) => o.airdrop && o.creature)
        if (prize) return prize.listedAt > t ? time(prize.listedAt - t) : 'Grab!'
        const next = r.started + 100 + 300 * Math.max(0, Math.ceil((t - r.started - 100) / 300))
        return next < r.endsAt ? time(next - t) : rules.airdropDue(b) ? 'Welcome' : 'Next room'
      })(),
      mute: store.prefs.mute,
      pads: b.pads
        .filter((p) => p.creature && !p.lifted)
        .map((p) => ({
          coin: CATALOG.coins[rules.creature(p.creature).coin].symbol,
          rate: income(g.market, p, t, b.cycle),
        })),
      quote: (symbol) => marketPrice(g, feedIndex.get(symbol)!, t),
    }))
    get('net-alarm').classList.toggle('mega', alarm && !!r.crashMega)
    if (!alarm || innerWidth >= 475 || !sec || g.stale || g.offline)
      fill(
        'net-alarm',
        g.stale
          ? 'Rollup interrupted · Reconnecting…'
          : g.offline
            ? 'Game server offline · Rollup still live'
            : !sec
              ? 'Waiting for the final crank…'
              : alarm
                ? '<img class="siren-face" src="./brand/favicon-64.png" alt="Mertpooh"><span>' +
                  (t < r.crashAt + MAP.crash.warn ? 'MARGIN CALL!<br>' : '') +
                  (r.crashMega ? 'MEGA CRASH · ' : '') +
                  WAVE.names[r.crashKind].toUpperCase() +
                  ' BEAR WAVE<br>' +
                  (a.level === 4
                    ? 'Green candle · Safe'
                    : a.z > MAP.streetTop
                      ? 'Plaza · Safe'
                      : eta < -MAP.crash.tailMs / 1000
                        ? 'Clear · Keep running'
                        : eta > 7
                          ? 'Arrives in ' + Math.ceil(eta) + 's'
                          : 'Climb a green candle!') +
                  '</span>'
                : r.rainStart + 20 > t
                  ? 'Green Candle Rain · Catch the coins!'
                  : shield > 0 && shield <= 15
                    ? 'Shield ends in ' + shield + 's · Protect your pads!'
                    : '',
      )
    let tip = ''
    if (goal) {
      const priority = goal.priority
      const [title, gain] = innerWidth < 475 && goal.eta ? goal.label.split(' · +') : [goal.label]
      const d = length(xy(g.xy), goal.at)
      const angle = Math.atan2(goal.at[0] - g.xy.x, g.xy.z - goal.at[1]) - g.yaw
      tip =
        (goal.id ? face(goal.id) : '') +
        '<div>' +
        (priority
          ? title
          : c.cmd === 'place'
            ? c.label === 'Bank · Room only' ? 'Bank · Room only' : g.preferred === 255
              ? 'Place best · Bench overflow'
              : 'Place at your base'
            : c.cmd === 'grab'
              ? rules.creature((c.id === MAP.insiderSlot ? r.insider : r.street[c.id!]).creature).name
              : g.coaching && c.cmd === 'yoink'
                ? 'Hold to steal'
                : title) +
        '<small>' +
        (danger
          ? 'Home ' + danger.home.toFixed(1) + ' s / wave ' + danger.wave.toFixed(1) + ' s'
          : alarm && innerWidth >= 900
            ? a.level === 4 || a.z > MAP.streetTop
              ? 'Safe · Hold here'
              : eta < -MAP.crash.tailMs / 1000
                ? 'Clear · Keep running'
                : 'Climb a green candle!'
            : goal.defend
              ? 'Touch to tag'
              : juke
                ? touchUI()
                  ? 'Tap Juke!'
                  : 'Space · Juke!'
                : a.carrying
                  ? loot(a)
                    ? 'Carrying loot: -25% speed'
                    : a.carrying + '/' + rules.carryCap(b.upgrades[1]) + ' carried'
                  : goal.eta
                    ? (gain ? '+' + gain.replace(' Wen/s', '/s') + ' · ' : '') +
                      'Home ~' +
                      goal.eta +
                      ' s'
                    : shopping || (shield > 0 ? 'Shield ' + time(shield) : 'Shields down')) +
        '</small></div>' +
        (d > 4 && (priority || !['grab', 'place', 'yoink', 'tag'].includes(c.cmd))
          ? '<i style="transform:rotate(' +
            angle +
            'rad)">' +
            icon('ArrowUp') +
            '</i>' +
            Math.ceil(d / 10) +
            ' m'
          : '')
    }
    fill('net-tip', tip)
    if (alarm && innerWidth < 475 && sec && !g.stale && !g.offline) {
      const pos = xy(g.xy)
      const nearest = refuges
        .map(([x, z]) => ({ x, z, d: length(pos, [x, z]) }))
        .sort((a, b) => a.d - b.d)[0]
      const d = nearest.d,
        angle = Math.atan2(nearest.x - g.xy.x, g.xy.z - nearest.z) - g.yaw
      const safe = a.level === 4 || a.z > MAP.streetTop
      fill(
        'net-alarm',
        '<img class="siren-face" src="./brand/favicon-64.png" alt="Mertpooh">' +
          (r.crashMega ? 'Mega Crash' : WAVE.names[r.crashKind] + ' bear wave') +
          ' · ' +
          (safe
            ? 'Safe'
            : eta < -MAP.crash.tailMs / 1000
              ? 'Clear'
              : 'Climb' +
                (d
                  ? '<i style="transform:rotate(' +
                    angle +
                    'rad)">' +
                    icon('ArrowUp', 19) +
                    '</i>' +
                    Math.ceil(d / 10) +
                    ' m'
                  : '')),
      )
    }
    lock.disabled = !home || b.cash < 500 || b.lockReady > t || g.busy || g.stale
    fill(
      'net-lock',
      icon('LockKeyhole', 18) +
        (b.lockUntil > t
          ? 'Locked ' + time(b.lockUntil - t)
          : b.lockReady > t
            ? 'Ready ' + time(b.lockReady - t)
            : !home
              ? 'Lock at home'
              : b.cash < 500
                ? 'Lock · Need ' + (500 - b.cash) + ' Wen'
                : 'Lock ' + time(rules.lockSecs(b.upgrades[2], b.upgrades[3])) + ' · 500'),
    )
    hand.disabled = !g.held && (!c.cmd || g.busy || g.stale)
    hand.style.setProperty(
      '--pct',
      g.holdStart ? Math.min(100, (100 * (performance.now() - g.holdStart)) / g.holdMs) + '%' : '0%',
    )
    fill(
      'net-action',
      (!touchUI() && c.cmd ? '<b>E</b>' : '') +
        icon('Hand', 22) +
        (g.holdStart
          ? 'Yoink'
          : g.busy
            ? 'Signing…'
            : c.cmd === 'place'
              ? c.label === 'Bank · Room only' ? 'Bank · Room only' : g.preferred === 255
                ? 'Place'
                : 'Place ' + (g.preferred + 1)
              : c.label),
    )
    updateProof(g, fill)
    const overlay = get('net-overlay'),
      scroll = overlay.querySelector('.net-scroll')?.scrollTop || 0
    const next = panel(g)
    if (lastPanel !== next) {
      // Keep the pointer target stable as the crank changes cash every second.
      if (!g.panel || !overlay.childElementCount || lastPage !== g.panel) {
        lastPage = g.panel
        overlay.innerHTML = next
        lastPanel = ''
      } else {
        const template = document.createElement('template')
        template.innerHTML = next
        patch(overlay.firstChild!, template.content.firstChild!)
      }
      if (overlay.querySelector('.net-scroll'))
        overlay.querySelector('.net-scroll')!.scrollTop = lastPanel ? scroll : 0
      lastPanel = next
    }
  }
}
function patch(a: Node, b: Node) {
  if (a.nodeName !== b.nodeName) {
    a.parentNode!.replaceChild(b, a)
    return
  }
  if (a.nodeType === 3) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue
    return
  }
  if (!(a instanceof Element) || !(b instanceof Element)) return
  for (const k of a.getAttributeNames()) if (!b.hasAttribute(k)) a.removeAttribute(k)
  for (const k of b.getAttributeNames())
    if (a.getAttribute(k) !== b.getAttribute(k)) a.setAttribute(k, b.getAttribute(k)!)
  const nodes = Array.from(b.childNodes)
  nodes.forEach((v, i) => (a.childNodes[i] ? patch(a.childNodes[i], v) : a.appendChild(v)))
  while (a.childNodes.length > nodes.length) a.lastChild!.remove()
}
export function results(g: Game) {
  const authoritative = g.r.status === 'ended' || g.r.status === 'settled'
  const winner = g.over?.winner ?? (authoritative ? g.r.winner : undefined)
  if (!get('net-results')) {
    get('modal').replaceChildren()
    get('labels').replaceChildren()
    clearLane()
    ui.innerHTML =
      '<div class="net-screen final"><section id="net-results" class="net-card"><div class="net-eyebrow">GAME OVER · ROOM ' +
      g.r.id +
      '</div><h2 id="winner"></h2><div id="personal"></div><div id="podium"></div><div id="settlement"></div><div id="prize" role="status"></div><div id="replay-link"></div><div class="recap"><div id="net-ranks"></div><details><summary>Season, profile & leaderboard</summary><div id="week"></div><h3>' +
      address(P.profile(g.me.authority), 'Your profile') +
      '</h3><div id="net-profile">Waiting for settlement…</div><h3>Devnet leaderboard</h3><div id="net-leaders">Loading…</div></details></div><div class="net-actions">' +
      btn('again', icon('RotateCw') + 'Play again', 'lime') +
      btn('home', 'Home') +
      '</div></section>' +
      proof(g) +
      '</div>'
    ui.onclick = (e) => {
      const a = (e.target as Element).closest('button')?.dataset.go
      if (a === 'again') location.reload()
      if (a === 'home') location.replace(location.pathname)
    }
  }
  updateProof(g, fill)
  const rows = win(g),
    rank = rows.findIndex((row) => row.i === g.seat) + 1,
    steals = g.r.yoinks[g.seat],
    drops = g.r.deliveries[g.seat]
  const best = steals
    ? 'Stole the show'
    : g.rides
      ? 'Surfed the Crash'
      : drops
        ? drops + ' safe ' + (drops === 1 ? 'delivery' : 'deliveries')
        : 'No deliveries this round'
  fill(
    'winner',
    winner === g.seat
      ? 'You win!'
      : (g.ended && !authoritative && !g.over?.points ? 'Last seen' : 'You') + ' · #' + rank + ' of 8',
  )
  fill(
    'personal',
    '<div class="reaction">' +
      face(15) +
      '<div><b>' +
      (winner === g.seat ? 'Bears in shambles!' : rank <= 3 ? 'Podium secured!' : 'Still bullish.') +
      '</b><br>Net worth · ' +
      money(rows[rank - 1].worth) +
      ' Wen · ' +
      steals +
      (steals === 1 ? ' steal' : ' steals') +
      '<br>' +
      best +
      '<br>Candle rides ' +
      g.rides +
      ' · +35 pts each · +15 per bag · +50 Mega</div></div>' +
      '<div class="nextTip">Next time · ' +
      (!drops
        ? 'Grab a street toy and bring it home early.'
        : !steals
          ? 'Raid a pad while its owner is away.'
          : !g.rides
            ? 'Raid #1 for an extra 100 points.'
            : 'Carry a bag onto the candle for +15 pts.') +
      '</div>',
  )
  fill(
    'podium',
    [1, 0, 2]
      .map(
        (j) =>
          '<div>' +
          portrait(rows[j].i) +
          '<b>#' +
          (j + 1) +
          '</b>' +
          escape(g.names[rows[j].i]) +
          '</div>',
      )
      .join(''),
  )
  fill(
    'net-ranks',
    (!authoritative && g.ended && !g.over?.points ? '<small>Last known scores</small>' : '') +
      standings(g),
  )
  fill(
    'settlement',
    g.over?.settledBy === 'magic action'
      ? 'Settled on Solana by a MagicBlock Magic Action'
      : g.over?.settledBy === 'by hand'
        ? 'Settled on Solana by the host'
        : g.offline
          ? 'Game server offline · Settlement unconfirmed'
          : !g.ended
            ? 'Provisional scores · Waiting for the rollup to close'
            : 'Settling on Solana…',
  )
  fill(
    'replay-link',
    seal(g) +
      (g.attestation ? ' · Intel TDX quote and challenge verified' : '') +
      ' · <a href="/replay/' +
      g.r.id +
      '" target="_blank" rel="noopener">Verify room ' +
      g.r.id +
      ' ↗</a>',
  )
  const final = g.over
  const weekPath = g.r.endsAt ? '/week/' + weekOf(g.r.endsAt) : '/week'
  const refreshWeek = () => void read(weekPath)
    .then((w) => {
      if (final === g.over) fill('week', season(w))
    })
    .catch(() => fill('week', 'Season unavailable'))
  refreshWeek()
  const recap = document.querySelector<HTMLDetailsElement>('#net-results .recap details')
  if (recap) recap.ontoggle = () => { if (recap.open) refreshWeek() }
  void read('/leaderboard')
    .then((rows: any[]) => {
      if (final !== g.over) return
      fill(
        'net-leaders',
        rows
          .slice(0, 6)
          .map(
            (a, i) =>
              '<div class="net-row"><span>#' +
              (i + 1) +
              ' ' +
              address(a.owner) +
              '</span><b>' +
              a.wins +
              ' W · ' +
              escape(a.best) +
              '</b></div>',
          )
          .join('') || 'No results yet',
      )
    })
    .catch(() => fill('net-leaders', 'Leaderboard unavailable'))
  if (!final) return
  const prize = get('prize')
  if (prize && !prize.dataset.room) {
    prize.dataset.room = String(g.r.id)
    const showPrize = async (attempt = 0) => {
      if (!prize.isConnected) return
      const proof = await read('/proof/' + g.r.id).catch(() => null)
      const seat = proof?.id === g.r.id && proof.results?.find(
        (x: { owner: string; seat: number }) => x.seat === g.seat && x.owner === String(g.me.authority),
      )
      if (!prize.isConnected) return
      if (seat && (!seat.prize || seat.paid) && seat.ranked) {
        fill('prize', seat.paid ? '+' + Number(seat.prize) + ' WEN · Paid to your wallet · See Proof' : '')
        refreshWeek()
        return
      }
      const message = proof?.errors?.find((s: string) => s.includes('seat ' + g.seat))
      fill('prize', message ? escape(message) : !seat ? 'Prize receipt unavailable' :
        seat.prize && !seat.paid ? 'WEN payout pending' : 'SOAR score pending')
      if (attempt < 36) setTimeout(() => void showPrize(attempt + 1), 5000)
    }
    void showPrize()
  }
  void g.access.client.profile(g.me.authority)
    .then((p) => {
      if (final !== g.over) return
      if (!p) throw Error('Missing profile')
      const best = BigInt(p.bestWorth.toString())
      fill(
        'net-profile',
        money(p.games) +
          (p.games === 1 ? ' game · ' : ' games · ') +
          p.wins +
          (p.wins === 1 ? ' win · ' : ' wins · ') +
          p.yoinks +
          (p.yoinks === 1 ? ' steal' : ' steals') +
          '<br>Best worth ' +
          money(best) +
          ' Wen',
      )
    })
    .catch(() => fill('net-profile', 'Profile unavailable'))
}
