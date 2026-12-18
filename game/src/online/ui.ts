import { dashboard, season } from './home'
import { formatPrice } from '../market/oracle'
import { picker, crashChart, floorTitle } from '../ui/floors'
import { rules, WAVE, P, PROGRAM_ID, CATALOG, MAP } from '@crasho/sdk'
import { icon, btn, ico } from '../ui/icons'
import { face } from '../ui/hud'
import { logo, short as amount } from '../ui/format'
import { store } from '../save'
import type { Game } from './match'
import { address, short, now, escape, read } from './network'
import { ranks, loot, band, fresh, homeRate, length, xy, mood } from './rules'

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
const money = (v: bigint | number) => Number(v).toLocaleString('en-US')
const win = (g: Game) =>
  ranks({ ...g.r, points: g.over?.points ?? g.r.points }).map(({ i, points }) => ({
    i,
    points,
    worth: rules.netWorth(g.homes[i]),
  }))
const txLink = (sig: string, rollup?: string) =>
  '<a href="https://explorer.solana.com/tx/' +
  encodeURIComponent(sig) +
  (rollup
    ? '?cluster=custom&amp;customUrl=' + encodeURIComponent(rollup.split('?')[0])
    : '?cluster=devnet') +
  '" title="' +
  sig +
  '" target="_blank" rel="noopener noreferrer">' +
  short(sig) +
  ' ↗</a>'
function proof(g: Game) {
  const r = g.r,
    url = g.m.erUrl.split('?')[0]
  return (
    '<details id="proof"><summary>' +
    icon('ShieldCheck', 19) +
    ' Proof</summary><div class="net-proof"><b>Solana devnet · Seat ' +
    g.seat +
    '</b>' +
    [
      'Program ' + address(PROGRAM_ID),
      'Room #' + r.id + ' ' + address(g.key),
      'Home ' + address(g.base.key),
      'Position <span id="coords"></span>',
      'Wave <span id="proof-wave"></span>',
      'Avatar ' + address(g.me.key),
      'Owner ' + address(g.me.authority),
      'Session ' + address(g.access.session.token),
      'Sponsor tx ' + txLink(g.access.signature),
      'VRF seed <span id="net-seed"></span>',
      'Seat resyncs <span id="net-syncs"></span>',
      'Reseeds <span id="net-reseed"></span> · Ticks <span id="net-ticks"></span>',
      escape(url),
      '<b>MagicBlock rollup transactions</b>',
      '<div id="net-txs"></div>',
    ]
      .map((a) => '<div>' + a + '</div>')
      .join('') +
    '</div></details>'
  )
}
function updateProof(g: Game) {
  fill('net-seed', Buffer.from(g.r.seed).toString('hex').slice(0, 8))
  fill('net-reseed', String(g.r.reseeds))
  fill('coords', [g.me.x, g.me.z, g.me.level].join(','))
  fill('proof-wave', WAVE.names[g.r.crashKind])
  fill('net-syncs', String(g.resyncs))
  fill('net-ticks', String(g.r.ticks))
  fill(
    'net-txs',
    g.sigs.map((s) => '<div>' + s.name + ' ' + txLink(s.sig, g.m.erUrl) + '</div>').join('') ||
      'No moves yet',
  )
}
function price(g: Game, c: number, v = g.market.px[c]) {
  const exp = g.decimals.get(c)
  if (!v || exp == null || !g.validPrice(c)) return '—'
  return '$' + formatPrice(Number(v) / 10 ** exp)
}
function quote(g: Game, c: number) {
  const { symbol } = CATALOG.coins[c],
    r = g.market,
    t = now(),
    m = mood(r, c, t)
  if (!g.validPrice(c)) return logo(symbol) + symbol + ' · Market closed'
  return (
    logo(symbol) +
    symbol +
    ' ' +
    price(g, c) +
    ' <em>' +
    (fresh(r, c, t)
      ? m === 15000
        ? '↑ 1.5×'
        : m === 7000
          ? '↓ 0.7×'
          : '1×'
      : r.px[c]
        ? 'Building 60s window'
        : 'Waiting') +
    '</em>'
  )
}
function standings(g: Game) {
  return win(g)
    .map(
      ({ i, worth }, j) =>
        '<div class="net-row ' +
        (i === g.seat ? 'mine' : '') +
        '"><span>' +
        (j === 0 ? icon('Trophy', 18) : '#' + (j + 1)) +
        ' ' +
        (i < g.r.humans ? address(g.r.players[i], g.names[i]) : address(g.av[i].key, g.names[i])) +
        (g.r.prod[i] > 0 && g.r.prod[i] === Math.max(...g.r.prod) && !g.ended && !g.pendingEnd
          ? ' · Bounty'
          : '') +
        '</span><b>' +
        (g.over?.points?.[i] ?? g.r.points[i]) +
        ' pts · ' +
        money(worth) +
        ' Wen</b></div>',
    )
    .join('')
}
function panel(g: Game) {
  const b = g.base
  if (!g.panel) return ''
  let title = '',
    body = ''
  if (g.panel === 'base') {
    title = 'Your base'
    body = dashboard(b, g)
  } else if (g.panel === 'market') {
    title = 'Live market'
    body =
      '<small>MagicBlock oracle · Room prices</small>' +
      CATALOG.coins
        .map(
          (c, i) =>
            '<div class="net-row"><span>' + quote(g, i) + '</span>' + address(c.feed, 'Feed') + '</div>',
        )
        .join('')
  } else if (g.panel === 'scores') {
    title = 'Match points'
    body =
      '<p>Most points wins. Deliveries break ties. Wen includes bank, pile and pads. Bounties follow production.</p>' +
      standings(g)
  } else {
    title = 'Match in progress'
    body =
      '<p>The clock keeps running while you’re here.</p><p>WASD or stick to run. Drag to look. Q faces downhill. Climb a green candle to escape the Crash. E grabs, places or tags. Use the right stairs for floor 2 and left stairs for floor 3. Hold E on the target floor for 1.5, 2.25 or 3 seconds. H previews your home.</p>' +
      btn('mute', store.prefs.mute ? 'Sound on' : 'Mute') +
      ' ' +
      btn('home', 'Leave match', 'red')
  }
  return (
    '<section class="net-pop"><article><header>' +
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
    '<div id="net-place" class="spot-picker"></div><div id="net-house"></div>' +
    crashChart() +
    '<div id="net-tip"></div><div id="net-alarm"></div><div id="net-controls"><div id="net-stick"><i></i></div>' +
    btn('jump', icon('ChevronsUp', 29), 'blue net-jump').replace('<button', '<button id="net-jump"') +
    btn('action', 'Grab', 'lime').replace('<button', '<button id="net-action"') +
    '</div><div class="net-dock">' +
    btn('lock', '', 'blue')
      .replace('<button', '<button title="Diamond Lock" aria-label="Diamond Lock"')
      .replace('<button', '<button id="net-lock"') +
    btn('base', icon('House', 19) + 'Base & shop') +
    btn('scores', icon('Trophy', 19) + '<span>Rank</span>') +
    ico('exit', 'Options', 'Menu') +
    '</div><button id="net-ticker" data-go="market" class="net-glass"></button><div class="net-help">WASD · Run　 Space · Jump　 Drag · Look　 Q · Centre</div><div id="net-overlay"></div></main>'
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
  let lastPanel = ''
  ui.onclick = (e) => {
    const a = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset.go
    if (!a) return
    const [k, j, v, id] = a.split(':')
    if (k === 'spot') void g.act('place', +j)
    else if (k === 'view') g.overview = !g.overview
    else if (k === 'home') location.replace(location.pathname)
    else if (k === 'mute') {
      store.prefs.mute = !store.prefs.mute
      g.sound.mix()
    } else if (k === 'dismiss') g.changePanel('')
    else if (['scores', 'base', 'market', 'exit'].includes(k)) g.changePanel(k)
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
      c.cmd === 'place'
        ? picker(level, (j) => !!b.pads[j].creature || rules.floorOf(j) !== a.level - 1, g.preferred)
        : '',
    )
    fill(
      'net-house',
      !r.crashEnd && (home || g.overview)
        ? btn('view', icon('House', 16) + (g.overview ? 'Back to runner' : 'View home')) +
            (level < 2 ? btn('base', floorTitle(level), 'yellow') : '')
        : '',
    )
    const alarm = !!r.crashEnd && t < r.crashEnd
    get('net-play').classList.toggle('surge', alarm)
    get('net-play').classList.toggle('wave-moving', alarm && t >= r.crashAt + MAP.crash.warn)
    const rate = homeRate(g.market, b, t)
    fill(
      'net-bank',
      logo('XAU') +
        amount(Number(b.cash)) +
        ' Wen · Collect ' +
        amount(b.pile) +
        '<small>+' +
        amount(rate) +
        '/s · #' +
        (win(g).findIndex((x) => x.i === g.seat) + 1) +
        '/8</small>',
    )
    const wave = band(r, t)
    fill(
      'net-clock',
      '<b>' +
        time(sec) +
        '</b><small>' +
        (alarm
          ? 'Crash ' + (wave === null ? 'in ' + Math.max(0, r.crashAt + 5 - t) + 's' : 'LIVE')
          : 'Crash ' +
            (r.crashAt > t && r.crashAt < r.endsAt ? Math.max(0, r.crashAt - t) + 's' : 'clear')) +
        '</small>',
    )
    const shield = Math.ceil(b.shieldMs / 1000)
    get('net-alarm').classList.toggle('mega', alarm && !!r.crashMega)
    fill(
      'net-alarm',
      g.stale
        ? 'Rollup interrupted · Reconnecting…'
        : g.offline
          ? 'Game server offline · Rollup still live'
          : !sec
            ? 'Waiting for the final crank…'
            : alarm
              ? '<img class="siren-bear" src="./brand/favicon-64.png" alt="Crash Bear"><span>' +
                (t < r.crashAt + MAP.crash.warn ? 'MARGIN CALL!<br>' : '') +
                (r.crashMega ? 'MEGA CRASH · ' : '') +
                WAVE.names[r.crashKind].toUpperCase() +
                ' BEAR WAVE<br>' +
                (a.level === 4
                  ? 'Green candle · Safe'
                  : a.z > MAP.streetTop
                    ? 'Plaza · Safe'
                    : 'Climb a green candle!') +
                '</span>'
              : r.rainStart + 20 > t
                ? 'Green Candle Rain · Catch the coins!'
                : '',
    )
    let tip = ''
    if (goal) {
      const d = length(xy(g.xy), goal.at)
      const angle = Math.atan2(goal.at[0] - g.xy.x, g.xy.z - goal.at[1]) - g.yaw
      tip =
        (goal.id ? face(goal.id) : '') +
        '<div>' +
        (c.cmd === 'place'
          ? 'Place at your base'
          : c.cmd === 'grab'
            ? rules.creature((c.id === MAP.insiderSlot ? r.insider : r.street[c.id!]).creature).name
            : goal.label) +
        '<small>' +
        (a.carrying
          ? loot(a)
            ? 'Carrying loot: -25% speed'
            : a.carrying + '/' + rules.carryCap(b.upgrades[1]) + ' carried'
          : shield > 0
            ? 'Shield ' + shield + 's'
            : 'Shields down') +
        '</small></div>' +
        (d > 25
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
    const tickers = [
      0,
      ...new Set(b.pads.filter((p) => p.creature).map((p) => rules.creature(p.creature).coin)),
    ].filter((v, i, arr) => arr.indexOf(v) === i)
    fill(
      'net-ticker',
      quote(g, tickers[Math.floor(t / 3) % tickers.length]) + icon('ChartNoAxesCombined', 17),
    )
    lock.disabled = b.cash < 500 || b.lockReady > t || g.busy || g.stale
    fill(
      'net-lock',
      icon('LockKeyhole', 18) +
        (b.lockUntil > t
          ? 'Locked ' + (b.lockUntil - t) + 's'
          : b.lockReady > t
            ? 'Cool ' + (b.lockReady - t) + 's'
            : 'Lock ' + rules.lockSecs(b.upgrades[2], b.upgrades[3]) + 's · 500'),
    )
    hand.disabled = !g.held && (!c.cmd || g.busy || g.stale)
    hand.style.setProperty(
      '--pct',
      g.holdStart ? Math.min(100, (100 * (performance.now() - g.holdStart)) / g.holdMs) + '%' : '0%',
    )
    fill(
      'net-action',
      '<b>E</b>' +
        icon('Hand', 22) +
        (g.holdStart
          ? 'Yoink'
          : g.busy
            ? 'Signing…'
            : c.cmd === 'place'
              ? g.preferred === 255
                ? 'Bench'
                : 'Place ' + (g.preferred + 1)
              : c.label),
    )
    updateProof(g)
    const overlay = get('net-overlay'),
      scroll = overlay.querySelector('.net-scroll')?.scrollTop || 0
    const next = panel(g)
    if (lastPanel !== next) {
      // Keep the pointer target stable as the crank changes cash every second.
      if (
        !g.panel ||
        !overlay.childElementCount ||
        overlay.querySelector('header')?.textContent !==
          (
            {
              scores: 'Match points',
              base: 'Your base',
              exit: 'Match in progress',
              market: 'Live market',
            } as Record<string, string>
          )[g.panel]
      )
        overlay.innerHTML = next
      else {
        const template = document.createElement('template')
        template.innerHTML = next
        patch(overlay.firstChild!, template.content.firstChild!)
      }
      if (overlay.querySelector('.net-scroll')) overlay.querySelector('.net-scroll')!.scrollTop = scroll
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
    get('labels').replaceChildren()
    get('toast').replaceChildren()
    ui.innerHTML =
      '<div class="net-screen final"><section id="net-results" class="net-card"><div class="net-eyebrow">GAME OVER · ROOM ' +
      g.r.id +
      '</div><h2 id="winner"></h2><div id="settlement"></div><div class="net-cols"><section><h3>Match points</h3><div id="net-ranks"></div><div id="week"></div></section><section><h3>' +
      address(P.profile(g.me.authority), 'Your profile') +
      '</h3><div id="net-profile">Waiting for settlement…</div><h3>Devnet leaderboard</h3><div id="net-leaders">Loading…</div></section></div><div class="net-actions">' +
      btn('again', icon('RotateCw') + 'Play again', 'lime') +
      btn('home', 'Title') +
      '</div></section>' +
      proof(g) +
      '</div>'
    ui.onclick = (e) => {
      const a = (e.target as Element).closest('button')?.dataset.go
      if (a === 'again') location.reload()
      if (a === 'home') location.replace(location.pathname)
    }
  }
  updateProof(g)
  const [first, second] = win(g)
  const provisional =
    first.points === second.points
      ? 'Tied at the bell'
      : first.i === g.seat
        ? 'You lead'
        : g.names[first.i] + ' leads'
  fill(
    'winner',
    !g.ended
      ? provisional
      : winner === g.seat
        ? 'You win!'
        : winner !== undefined && g.names[winner]
          ? g.names[winner] + ' wins!'
          : 'Final ranking unavailable',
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
  const final = g.over
  void read('/week')
    .then((w) => {
      if (final === g.over) fill('week', season(w))
    })
    .catch(() => fill('week', 'Season unavailable'))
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
  void read('/profile/' + g.me.authority)
    .then((p) => {
      if (final !== g.over) return
      // Anchor BN serializes as hex in the server's JSON response.
      const best = typeof p.bestWorth === 'string' ? BigInt('0x' + p.bestWorth) : BigInt(p.bestWorth)
      fill(
        'net-profile',
        p.games +
          ' games · ' +
          p.wins +
          ' wins · ' +
          p.yoinks +
          ' yoinks<br>Best worth ' +
          money(best) +
          ' Wen',
      )
    })
    .catch(() => fill('net-profile', 'Profile unavailable'))
}
