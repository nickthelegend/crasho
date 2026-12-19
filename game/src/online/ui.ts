import { proof, updateProof } from './proof'
import { moonReveal, rankRow, scoreInfo, row } from '../ui/shared'
import { portrait } from '../render/runner'
import { clearLane } from '../ui/lane'
import { controls, paint } from '../ui/combat'
import { quote } from '../ui/marketHud'
import { traditional } from '../market/accounts'
import { dashboard, season, album } from './home'

import { picker } from '../ui/floors'
import { rules, CATALOG, MAP, weekOf } from '@crasho/sdk'
import { icon, btn, ico } from '../ui/icons'
import { short as amount } from '../ui/format'
import { store } from '../save'
import type { Game } from './match'
import { address, now, escape, read } from './network'
import { minuteChange, ranks, homeRate, xy } from './rules'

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
      ({ i, worth, points }, j) =>
        rankRow(j, i, escape(g.names[i]), money(points), i === g.seat, 'expand:' + i) +
        (g.expanded === i
          ? row(icon('Coins') + money(worth), g.ended ? '' : ico('pinBase:' + i, 'Pin base', 'MapPin'))
          : ''),
    )
    .join('')
}
function panel(g: Game) {
  if (!g.panel) return ''
  const titles: Record<string, string> = {
    reveal: 'Moonswap',
    base: 'Your base',
    inventory: 'Inventory',
    item: 'Your creature',
    pawn: 'Pawn Shop',
    swapShop: 'Moonswap',
    gift: 'Airdrop',
    cycleInfo: 'Next Cycle',
    lockInfo: 'Diamond Lock',
    book: 'Collection',
    market: 'Live market',
    scores: 'Match points',
    rules: 'Match points',
    exit: 'Match in progress',
  }
  let body = ''
  switch (g.panel) {
    case 'reveal':
      body = moonReveal(g.swapInputs, g.swapResult, 'dismiss', store.prefs.reduce)
      break
    case 'book':
      body = album(g.base, g.bookFilter, g.bookDetail)
      break
    case 'market':
      body =
        '<div class="prices26">' +
        CATALOG.coins.map((c, i) => quote(c.symbol, marketPrice(g, i))).join('') +
        '</div>'
      break
    case 'scores':
      body = standings(g)
      break
    case 'rules':
      body = scoreInfo() + btn('scores', 'Back', 'wide')
      break
    case 'exit':
      body =
        '<div class="stage26">' +
        icon('TimerReset', 64) +
        '<h3>' +
        time(Math.max(0, g.r.endsAt - now())) +
        '</h3><div class="menuGrid">' +
        ico('base', 'Base & shop', 'House') +
        ico('book', 'Collection', 'BookOpen') +
        ico('pawn', 'Pawn Shop', 'Store') +
        ico('market', 'Live market', 'TrendingUp') +
        ico('recenter', 'Recenter', 'Compass') +
        ico('scores', 'Standings', 'Trophy') +
        ico('preferences', 'Settings', 'Settings') +
        ico('home', 'Leave match', 'ArrowLeft') +
        '</div>' +
        btn('dismiss', 'Resume', 'wide lime') +
        '</div>'
      break
    default:
      body = dashboard(g.base, g)
  }
  const title = titles[g.panel]
  return (
    '<section class="net-pop"><article role="dialog" aria-modal="true" aria-label="' +
    title +
    '"><header>' +
    title +
    (g.panel === 'scores' ? ico('rules', 'Rules', 'Info') : '') +
    ico('dismiss', 'Close', 'X') +
    '</header><div class="net-scroll">' +
    body +
    '</div></article></section>'
  )
}
export function hud(g: Game) {
  ui.innerHTML =
    '<main id="net-play">' + controls(true) + proof(g) + '<div id="net-overlay"></div></main>'
  const lock = get('net-lock') as HTMLButtonElement
  let lastPanel = '',
    lastPage = ''
  ui.onclick = (e) => {
    const a = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset.go
    if (!a) return
    const [k, j, v, id] = a.split(':')
    if (k === 'auto') {
      g.auto = !g.auto
      g.dirty = true
    } else if (k === 'proof') {
      const el = get('proof') as HTMLDetailsElement
      el.open = !el.open
    } else if (k === 'expand') {
      g.expanded = g.expanded === +j ? -1 : +j
      g.dirty = true
    } else if (k === 'item') {
      g.itemSlot = +j
      g.changePanel('item')
    } else if (k === 'pinBase') {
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
    } else if (
      [
        'scores',
        'base',
        'market',
        'book',
        'exit',
        'inventory',
        'pawn',
        'gift',
        'rules',
        'lockInfo',
        'swapShop',
        'cycleInfo',
      ].includes(k)
    )
      g.changePanel(k)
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
    const alarm = !!r.crashEnd && t < r.crashEnd
    const promo = get('net-promotion') as HTMLButtonElement
    promo.hidden = !g.undo
    promo.disabled = !home || g.busy || g.stale
    if (g.coaching && r.yoinks[g.seat] && a.level === 4 && alarm) g.coaching = false
    const toPoint = ([x, z]: readonly number[]) => ({ x: x / 10, d: (MAP.streetTop - z) / 10 })
    const p = toPoint(xy(g.xy)),
      target = goal ? toPoint(goal.at) : p
    const coin = a.carrying ? rules.creature(a.carry[a.carrying - 1]).symbol : 'SOL'
    const prize = r.street.find((o) => o.airdrop && o.creature)
    const nextGift = r.started + 100 + 300 * Math.max(0, Math.ceil((t - r.started - 100) / 300))
    lock.disabled = !home || b.cash < 500 || b.lockReady > t || b.lockUntil > t || g.busy || g.stale
    const verb = g.holdStart
      ? 'Yoink'
      : c.cmd === 'place'
        ? 'Place'
        : c.cmd === 'grab'
          ? 'Grab'
          : c.cmd === 'runaway'
            ? 'Catch'
            : c.cmd === 'tag'
              ? 'Tag'
              : c.cmd === 'yoink'
                ? 'Yoink'
                : alarm && /candle|high ground|climb/i.test(goal?.label || '')
                  ? 'Ride'
                  : a.carrying
                    ? 'Home'
                    : 'Grab'
    paint(true, {
      p,
      goal: target,
      step: target,
      bases: MAP.bases.map(toPoint),
      seat: g.seat,
      yaw: g.yaw,
      label: goal?.label || 'Grab',
      rank: ranks(r).findIndex((x) => x.i === g.seat) + 1,
      score: r.points[g.seat],
      coin,
      price: marketPrice(g, feedIndex.get(coin)!, t).value,
      bank: b.cash,
      pile: b.pile,
      rate: homeRate(g.market, b, t),
      seconds: alarm ? r.crashEnd - t : r.crashAt > t ? Math.min(sec, r.crashAt - t) : sec,
      crash: alarm,
      shield: g.attestation ? 'ShieldCheck' : g.attestation === undefined ? 'Clock3' : 'ShieldAlert',
      gift: (prize?.listedAt ?? nextGift) - t,
      lock: (b.lockUntil > t ? b.lockUntil : b.lockReady) - t,
      lockMax: b.lockUntil > t ? rules.lockSecs(b.upgrades[2], b.upgrades[3]) : 120,
      auto: g.auto,
      verb,
      disabled:
        !g.held &&
        ((!c.cmd && (!goal || (!(a.carrying && !home) && verb !== 'Ride'))) || g.busy || g.stale),
      hold: g.holdStart ? (performance.now() - g.holdStart) / g.holdMs : 0,
      juke: g.canJuke,
      home,
      lesson: g.coaching,
      overview: g.overview,
    })
    if (g.stale || g.offline) {
      const el = get('net-tip')
      delete el.dataset.last
      el.innerHTML = icon('RotateCw') + (g.stale ? 'Reconnecting' : 'Offline')
    }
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
      '<div class="net-screen final"><section id="net-results" class="net-card"><h2 id="winner"></h2><div id="podium"></div><div id="personal"></div><div id="prize"></div><div class="recap"><details><summary>Details</summary><div id="settlement"></div><div id="replay-link"></div><div id="net-ranks"></div><div id="week"></div><div id="net-profile"></div><div id="net-leaders"></div></details></div><div class="net-actions">' +
      btn('again', icon('RotateCw') + 'Play again', 'lime') +
      btn('home', 'Home') +
      '</div></section>' +
      proof(g) +
      '</div>'
    ui.onclick = (e) => {
      const a = (e.target as Element).closest('button')?.dataset.go
      if (a?.startsWith('expand:')) {
        const seat = Number(a.split(':')[1])
        g.expanded = g.expanded === seat ? -1 : seat
        fill('net-ranks', standings(g))
      }
      if (a === 'again') location.reload()
      if (a === 'home') location.replace(location.pathname)
    }
  }
  updateProof(g, fill)
  const rows = win(g),
    rank = rows.findIndex((row) => row.i === g.seat) + 1,
    steals = g.r.yoinks[g.seat],
    drops = g.r.deliveries[g.seat]
  fill(
    'winner',
    winner === g.seat ? 'Victory!' : (authoritative || g.over ? 'Rank ' : 'Provisional ') + '#' + rank,
  )
  fill(
    'personal',
    '<div class="numbers">' +
      icon('Trophy') +
      rows[rank - 1].points +
      icon('ShoppingBag') +
      steals +
      icon('House') +
      drops +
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
          escape(g.names[rows[j].i].split(' ').slice(-2).join(' ')) +
          '</div>',
      )
      .join(''),
  )
  fill(
    'net-ranks',
    (!authoritative && g.ended && !g.over?.points ? '<small>Last known scores</small>' : '') +
      standings(g),
  )
  fill('settlement', g.over?.settledBy ? 'Settled' : g.offline ? 'Unconfirmed' : 'Pending')
  fill(
    'replay-link',
    '<a href="/replay/' + g.r.id + '" target="_blank" rel="noopener">Verify #' + g.r.id + ' ↗</a>',
  )
  const final = g.over
  const weekPath = g.r.endsAt ? '/week/' + weekOf(g.r.endsAt) : '/week'
  const refreshWeek = () =>
    void read(weekPath)
      .then((w) => {
        if (final === g.over) fill('week', season(w))
      })
      .catch(() => fill('week', 'Season unavailable'))
  refreshWeek()
  const recap = document.querySelector<HTMLDetailsElement>('#net-results .recap details')
  if (recap)
    recap.ontoggle = () => {
      if (recap.open) refreshWeek()
    }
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
      const seat =
        proof?.id === g.r.id &&
        proof.results?.find(
          (x: { owner: string; seat: number }) =>
            x.seat === g.seat && x.owner === String(g.me.authority),
        )
      if (!prize.isConnected) return
      if (seat && (!seat.prize || seat.paid) && seat.ranked) {
        fill('prize', seat.paid ? '+' + Number(seat.prize) + ' WEN ✓' : '')
        refreshWeek()
        return
      }
      const message = proof?.errors?.find((s: string) => s.includes('seat ' + g.seat))
      fill(
        'prize',
        message
          ? 'Payout error'
          : !seat
            ? 'Prize receipt unavailable'
            : seat.prize && !seat.paid
              ? 'WEN payout pending'
              : 'SOAR score pending',
      )
      if (attempt < 36) setTimeout(() => void showPrize(attempt + 1), 5000)
    }
    void showPrize()
  }
  void g.access.client
    .profile(g.me.authority)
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
