import { formatPrice } from '../market/oracle'
import { picker, crashChart, floorTitle } from '../ui/floors'
import { rules, P, PROGRAM_ID, CATALOG, MAP, type Pad } from '@crasho/sdk'
import { icon, btn, ico } from '../ui/icons'
import { face } from '../ui/hud'
import { logo, short as amount } from '../ui/format'
import { store } from '../save'
import type { Game } from './match'
import { address, short, now, escape, read } from './network'
import { fresh, levels, income, length, line, xy, mood } from './rules'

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
const money = (v: bigint) => Number(v).toLocaleString('en-US')
const win = (g: Game) =>
  g.r.bases
    .map((b, i) => ({ i, worth: rules.netWorth(b) }))
    .sort((a, b) => Number(b.worth - a.worth) || a.i - b.i)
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
      'Avatar ' + address(g.me.key),
      'Owner ' + address(g.me.authority),
      'Session ' + address(g.access.session.token),
      'Sponsor tx ' + txLink(g.access.signature),
      'VRF seed <span id="net-seed"></span>',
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
  fill('net-ticks', String(g.r.ticks))
  fill(
    'net-txs',
    g.sigs.map((s) => '<div>' + s.name + ' ' + txLink(s.sig, g.m.erUrl) + '</div>').join('') ||
      'No moves yet',
  )
}
function price(g: Game, c: number, v = g.r.coinPrice[c]) {
  const exp = g.decimals.get(c)
  if (!v || exp == null || !g.validPrice(c)) return '—'
  return '$' + formatPrice(Number(v) / 10 ** exp)
}
function quote(g: Game, c: number) {
  const { symbol } = CATALOG.coins[c],
    r = g.r,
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
      : r.coinPrice[c]
        ? 'Market closed'
        : 'Waiting') +
    '</em>'
  )
}
function pad(g: Game, p: Pad, j: number) {
  if (!p.creature) return ''
  const k = p.creature,
    c = rules.creature(k),
    t = now(),
    sent = p.levUntil > t
  return (
    '<div class="net-pad"><div>' +
    face(k) +
    '<strong>' +
    c.name +
    '<small>' +
    quote(g, c.coin) +
    ' · ' +
    income(g.r, p, t) +
    ' Wen/s</small></strong>' +
    btn('sell:' + j + ':' + k, 'Sell +' + rules.sellValue(k), 'yellow', g.busy || g.stale) +
    '</div>' +
    (sent
      ? '<b>Sent ' +
        p.lev +
        '× · Entry ' +
        price(g, c.coin, p.levEntry) +
        ' · LIQUIDATED at ' +
        price(g, c.coin, line(p.levEntry, p.lev)) +
        '</b>'
      : '<div class="net-lev">Send It ' +
        [2, 5, 10]
          .map((n) =>
            btn(
              'send:' + j + ':' + n + ':' + k,
              n + '× <small>↓ ' + price(g, c.coin, line(g.r.coinPrice[c.coin], n)) + '</small>',
              'lime',
              g.busy || g.stale || !g.validPrice(c.coin) || !fresh(g.r, c.coin, t),
            ),
          )
          .join('') +
        '</div>') +
    '</div>'
  )
}
function standings(g: Game) {
  const crown = g.r.bases.reduce((a, b, i, arr) => (b.cash >= arr[a].cash ? i : a), 0)
  return win(g)
    .map(
      ({ i, worth }, j) =>
        '<div class="net-row ' +
        (i === g.seat ? 'mine' : '') +
        '"><span>' +
        (j === 0 ? icon('Trophy', 18) : '#' + (j + 1)) +
        ' ' +
        (i < g.r.humans ? address(g.r.players[i], g.names[i]) : address(g.av[i].key, g.names[i])) +
        (i === crown && !g.ended && !g.pendingEnd ? ' · Bounty' : '') +
        '</span><b>' +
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
    body =
      '<div class="net-row">Earned ' +
      money(b.earned) +
      ' Wen <b>Cash ' +
      money(b.cash) +
      ' Wen</b></div><div class="net-up">' +
      ['Run speed', 'Carry', 'Base pads', 'Lock time']
        .map((a, i) => {
          const l = b.upgrades[i],
            cost = rules.upgradeCost(i, l),
            max = l >= levels[i]
          return btn(
            'upgrade:' + i,
            i === 2
              ? floorTitle(l)
              : a + ' · ' + l + '<small>' + (max ? 'Max' : '+1 · ' + cost + ' Wen') + '</small>',
            'blue',
            g.busy || g.stale || (i === 2 && g.previousLayout) || max || b.cash < BigInt(cost),
          )
        })
        .join('') +
      '</div><small>' +
      (g.previousLayout
        ? 'Earlier devnet room · First free spot only. New floors require the updated program.'
        : '4 spots per floor · Top floor = 3.0 s to steal') +
      '</small><h3>Pawn Shop · ' +
      b.pads.filter((p) => p.creature).length +
      '/' +
      rules.padCap(b.upgrades[2]) +
      ' pads</h3>' +
      (b.pads.map((p, j) => pad(g, p, j)).join('') ||
        '<p>Grab a brainrot on the street, then place it inside your coloured circle.</p>') +
      '<small>Send It multiplies income. The number below each multiplier is the estimated liquidation line. A fresh oracle price is required.</small>'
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
    title = 'Net worth'
    body =
      '<p>Cash + sale value of every placed brainrot. Yoink the richest cash balance for a 25% bonus.</p>' +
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
    '<main id="net-play"><div id="net-bank" class="net-glass"></div><div id="net-clock" class="net-glass"></div>' +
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
    else if (['upgrade', 'send', 'sell', 'lock'].includes(k)) void g.act(k, +j, +v)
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
        ? picker(
            level,
            (j) => !!b.pads[j].creature || (g.previousLayout && j !== g.preferred),
            g.preferred,
            g.previousLayout,
          )
        : '',
    )
    fill(
      'net-house',
      !r.crashTop && (home || g.overview)
        ? btn('view', icon('House', 16) + (g.overview ? 'Back to runner' : 'View home')) +
            (level < 2 ? btn('base', floorTitle(level), 'yellow') : '')
        : '',
    )
    const alarm = !!r.crashTop && t < r.crashAt + MAP.crash.warn + MAP.crash.rise + MAP.crash.hold
    get('net-play').classList.toggle('surge', alarm)
    get('net-play').classList.toggle('wave-moving', alarm && t >= r.crashAt + MAP.crash.warn)
    const rate = b.pads.reduce((sum, p) => sum + income(r, p, t), 0)
    fill(
      'net-bank',
      logo('XAU') +
        amount(Number(b.cash)) +
        ' Wen <small>+' +
        amount(rate) +
        '/s · #' +
        (win(g).findIndex((x) => x.i === g.seat) + 1) +
        '/8</small>',
    )
    const wave = rules.waveFront(r.crashAt, r.crashTop, t)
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
    const shield = r.started + 30 - t
    fill(
      'net-alarm',
      g.stale
        ? 'Rollup interrupted · Reconnecting…'
        : g.offline
          ? 'Game server offline · Rollup still live'
          : !sec
            ? 'Waiting for the final crank…'
            : alarm
              ? icon('Waves') +
                ' ' +
                (r.mega ? 'MEGA CRASH' : 'CRASH') +
                ' · ' +
                'Lava reaches ' +
                (r.crashTop >= 280
                  ? 'Green'
                  : r.crashTop >= 30
                    ? 'the Food Trucks'
                    : r.crashTop >= -240
                      ? 'Orange'
                      : 'Red') +
                '!<br>' +
                (a.high
                  ? 'Green candle · Safe'
                  : a.z >= r.crashTop
                    ? 'You’re above the lava'
                    : 'Climb a green candle!')
              : r.rainUntil > t
                ? 'Green Candle Rain · 2× Wen'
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
            ? rules.creature(r.street[c.id!].creature).name
            : goal.label) +
        '<small>' +
        (a.carrying
          ? a.carrying + '/' + rules.carryCap(b.upgrades[1]) + ' carried'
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
    lock.disabled = b.lockReady > t || g.busy || g.stale
    fill(
      'net-lock',
      icon('LockKeyhole', 18) +
        (b.lockUntil > t
          ? 'Locked ' + (b.lockUntil - t) + 's'
          : b.lockReady > t
            ? 'Cool ' + (b.lockReady - t) + 's'
            : 'Lock'),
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
              ? 'Place ' + ((g.preferred ?? 0) + 1)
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
              scores: 'Net worth',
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
  const winner = g.over?.winner ?? g.r.winner
  if (!get('net-results')) {
    get('labels').replaceChildren()
    get('toast').replaceChildren()
    ui.innerHTML =
      '<div class="net-screen final"><section id="net-results" class="net-card"><div class="net-eyebrow">GAME OVER · ROOM ' +
      g.r.id +
      '</div><h2 id="winner"></h2><div id="settlement"></div><div class="net-cols"><section><h3>Net worth</h3><div id="net-ranks"></div></section><section><h3>' +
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
    first.worth === second.worth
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
        : g.names[winner]
          ? g.names[winner] + ' wins!'
          : 'Waiting for winner',
  )
  fill('net-ranks', standings(g))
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
