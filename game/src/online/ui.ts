import { showReserve } from '../ui/reserve'
import { pointRules } from '../ui/points'
import { boardWeek, ownerWeek, soloLimits } from '../ui/weekly'
import { crashClock } from '../game/crashClock'
import { lessonProgress } from '../game/guide'
import { finalizedAwards, receipt } from './sheet'
import { proof, updateProof } from './proof'
import { moonReveal, rankRow, scoreInfo, row } from '../ui/shared'
import { portrait } from '../render/runner'
import { clearLane } from '../ui/lane'
import { controls, paint } from '../ui/combat'
import { thresholdWatcher, carryYield, marketPage } from '../ui/marketHud'
import { traditional } from '../market/accounts'
import { sendBlock, dashboard, season, album } from './home'

import { picker } from '../ui/floors'
import { P, rules, CATALOG, MAP, weekOf } from '@crasho/sdk'
import { icon, btn, ico } from '../ui/icons'
import { short as amount } from '../ui/format'
import { store } from '../save'
import type { Game } from './match'
import { address, now, escape, read } from './network'
import {
  rematchUrl,
  decodeAward,
  refuges,
  length,
  nextListing,
  income,
  settled,
  sources,
  minuteChange,
  mood,
  fresh,
  roomOnly,
  placementHint,
  ranks,
  homeRate,
  xy,
} from './rules'

export function phoneSeal(attestation: Game['attestation']) {
  if (attestation === undefined) return 'TEE pending'
  return attestation ? 'TEE verified' : '<strong class="tee-warning">TEE failed</strong>'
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
        rankRow(
          j,
          i,
          escape(g.ended ? g.names[i].split(' ').at(-1) : g.names[i]),
          money(points),
          i === g.seat,
          'expand:' + i,
        ) +
        (g.expanded === i
          ? row(icon('Coins') + money(worth), g.ended ? '' : ico('pinBase:' + i, 'Pin base', 'MapPin'))
          : ''),
    )
    .join('')
}
function panel(g: Game) {
  if (!g.panel) return ''
  const titles: Record<string, string> = {
    review: g.review?.lev ? 'Send It' : 'Review sale',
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
    leave: 'Leave this match?',
  }
  let body = ''
  switch (g.panel) {
    case 'reveal':
      body = moonReveal(g.swapInputs, g.swapResult, 'dismiss', store.prefs.reduce)
      break
    case 'book':
      body = album(g.base, g.bookFilter, g.bookDetail)
      break
    case 'market': {
      const t = now()
      const producers = g.base.pads
        .filter((p) => p.creature && !p.lifted)
        .map((p) => {
          const c = rules.creature(p.creature)
          const mult = p.lev && p.levEntry && p.levUntil > t && g.validPrice(c.coin) ? p.lev : 1
          return {
            coin: c.symbol,
            rate: income(g.market, p, t, g.base.cycle),
            neutral: Math.floor(c.rate * mult * rules.cycleMult(g.base.cycle)),
          }
        })
      body = marketPage(
        producers,
        g.me.carry.slice(0, g.me.carrying).map((k) => rules.creature(k).symbol),
        (c) => marketPrice(g, feedIndex.get(c)!, t),
        g.marketPage,
      )
      break
    }
    case 'scores':
      body = standings(g)
      break
    case 'rules':
      body = scoreInfo() + btn('scores', 'Back', 'wide')
      break
    case 'leave':
      body =
        '<div class="stage26">' +
        icon('DoorOpen', 58) +
        '<h3>' +
        time(Math.max(0, g.r.endsAt - now())) +
        '</h3>' +
        btn('dismiss', 'Resume', 'wide lime') +
        btn('leaveNow', icon('DoorOpen') + 'Leave match', 'wide') +
        '</div>'
      break
    case 'exit':
      body =
        '<div class="stage26">' +
        icon('TimerReset', 64) +
        '<h3>' +
        time(Math.max(0, g.r.endsAt - now())) +
        '</h3><div class="menuGrid">' +
        btn('base', icon('House') + 'Base') +
        btn('book', icon('BookOpen') + 'Collection') +
        btn('pawn', icon('Store') + 'Pawn Shop') +
        btn('market', icon('TrendingUp') + 'Market') +
        btn('recenter', icon('Compass') + 'Recenter') +
        btn('scores', icon('Trophy') + 'Standings') +
        btn('preferences', icon('Settings') + 'Settings') +
        btn('proof', icon('ShieldCheck') + 'Proof') +
        '</div>' +
        btn('leave', icon('DoorOpen') + 'Leave match', 'wide') +
        btn('dismiss', 'Resume', 'wide lime') +
        '</div>'
      break
    default:
      body = dashboard(g.base, g)
  }
  const title = titles[g.panel]
  const raid = ['base', 'item', 'inventory', 'pawn', 'book', 'swapShop', 'lockInfo'].includes(g.panel)
    ? '<div class="raidStrip"><time>' +
      icon('Clock3', 17) +
      time(Math.max(0, g.r.endsAt - now())) +
      '</time>' +
      (g.defence >= 0
        ? btn('defend:' + g.defence, 'Defend pad ' + (g.defence + 1), 'lime')
        : g.raidOutcome
          ? btn('ackRaid', escape(g.raidOutcome) + icon('Check', 16))
          : '') +
      '</div>'
    : ''
  return (
    '<section class="net-pop"><article role="dialog" aria-modal="true" aria-label="' +
    title +
    '"><header>' +
    title +
    (g.panel === 'scores' ? ico('rules', 'Rules', 'Info') : '') +
    ico('dismiss', 'Close', 'X') +
    '</header>' +
    raid +
    '<div class="net-scroll">' +
    body +
    '</div></article></section>'
  )
}
export function hud(g: Game) {
  const watch = thresholdWatcher()
  let verifiedAt = 0
  ui.innerHTML =
    '<main id="net-play">' +
    controls(true) +
    '<button data-go="proof" id="teeStatus" role="status"></button>' +
    proof(g) +
    '<div id="net-overlay"></div></main>'
  const lock = get('net-lock') as HTMLButtonElement
  const stalled = lessonProgress()
  let lastPanel = '',
    lastPage = ''
  ui.onclick = (e) => {
    const a = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset.go
    if (!a) return
    const [k, j, v, id] = a.split(':')
    if (k === 'prices') {
      g.marketPage = +j
      g.dirty = true
      return
    }
    if (k === 'ackRaid') {
      g.raidOutcome = ''
      g.dirty = true
      return
    }
    if (k === 'defend') {
      if (g.defence !== +j) return
      g.changePanel('')
      g.overview = false
      const chase = g.goal
      if (chase?.defend) {
        g.yaw = Math.atan2(chase.step[0] - g.xy.x, g.xy.z - chase.step[1])
        g.auto = true
      }
      return
    }
    if (k === 'market') g.marketPage = 0
    if (k === 'auto') {
      g.auto = !g.auto
      g.dirty = true
    } else if (k === 'refuge') {
      if (g.stunSeconds || (g.r.crashEnd > now() && g.me.z > MAP.streetTop)) return
      const pos = xy(g.xy)
      const at = [...refuges].sort((a, b) => length(pos, a) - length(pos, b))[0]
      g.overview = false
      g.highlightedRefuge = at
      g.yaw = Math.atan2(at[0] - pos[0], pos[1] - at[1])
      g.toast('Green stairs')
    } else if (k === 'proof') {
      if (g.panel) g.changePanel('')
      const el = get('proof') as HTMLDetailsElement
      el.open = !el.open
    } else if (k === 'expand') {
      g.expanded = g.expanded === +j ? -1 : +j
      g.dirty = true
    } else if (k === 'item') {
      g.itemSlot = +j
      g.changePanel('item')
    } else if (k === 'pinToy') {
      g.changePanel('')
      g.pinnedBase = -1
      g.routeShop = false
      g.pinToy(+j)
      const target = g.goal?.step
      if (target) g.yaw = Math.atan2(target[0] - g.xy.x, g.xy.z - target[1])
    } else if (k === 'pinBase') {
      g.pinnedToy = undefined
      g.changePanel('')
      g.routeShop = false
      g.pinnedBase = +j
      g.auto = true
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
    else if (k === 'leaveNow' && g.panel === 'leave') location.replace(location.pathname)
    else if (k === 'guideMe') {
      g.auto = true
      g.dirty = true
    } else if (k === 'recenter') {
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
        'leave',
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
    else if (k === 'routeShop') {
      g.changePanel('')
      g.pinnedBase = -1
      g.routeShop = true
      g.auto = true
    } else if (k === 'send' || k === 'sell') {
      const slot = +j,
        creature = +(k === 'send' ? id : v)
      if (!creature || sources(g.base)[slot] !== creature) return
      g.review = { slot, k: creature, lev: k === 'send' ? +v : 0, at: g.base.pads[slot]?.placedAt }
      g.changePanel('review')
    } else if (k === 'confirmTrade' && g.panel === 'review' && g.review) {
      const { slot, k: creature, lev, at } = g.review
      if (
        g.stale ||
        g.busy ||
        sources(g.base)[slot] !== creature ||
        g.base.pads[slot]?.placedAt !== at ||
        !settled(g.base, slot) ||
        (lev ? sendBlock(g, slot, now()) : !rules.atShop(xy(g.me)) || g.me.level)
      )
        return
      g.review = undefined
      g.changePanel(lev ? 'item' : 'pawn')
      void g.act(lev ? 'send' : 'sell', slot, lev || creature)
    } else if (k === 'pick') {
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
    if (!g.attestation) verifiedAt = 0
    else verifiedAt ||= performance.now()
    const seal = get('teeStatus')
    seal.hidden = !!g.panel || (!!verifiedAt && performance.now() - verifiedAt > 4500)
    fill('teeStatus', phoneSeal(g.attestation))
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
    const nextGift = nextListing(r, t)
    lock.disabled = !home || b.cash < 500 || b.lockReady > t || b.lockUntil > t || g.busy || g.stale
    const arrival = rules.arrivalMs(Math.min(a.z, MAP.streetTop), r.crashKind)!
    const clock = crashClock(
      alarm ? r.crashAt + MAP.crash.warn + arrival / 1000 - t : null,
      a.level === 4,
      r.crashAt > t && r.crashAt < r.endsAt ? r.crashAt - t : undefined,
    )
    const refuge = g.refugeAction
    const next =
      refuge || goal?.defend || g.routeShop
        ? undefined
        : (placementHint(
            c,
            roomOnly(r, b, c.cmd === 'yoink' ? c.id! + 1 : a.carryFrom[a.carrying - 1], t),
            home,
          ) ?? goal?.next)
    const verb =
      refuge ||
      (next && next.action !== 'Steal' ? next.action : '') ||
      (g.holdStart || (g.held && c.cmd === 'yoink')
        ? 'Yoink'
        : c.cmd === 'place'
          ? 'Place'
          : c.cmd === 'grab'
            ? 'Grab'
            : c.cmd === 'runaway'
              ? 'Catch'
              : c.cmd === 'tag'
                ? 'Bonk'
                : c.cmd === 'yoink'
                  ? 'Yoink'
                  : a.carrying
                    ? 'Home'
                    : 'Grab')
    const tip = get('net-tip')
    const offer = stalled(
      g.coaching && !g.auto && !g.panel && !refuge && !g.held && !c.cmd && goal ? goal.label : '',
      Math.hypot(p.x - target.x, p.d - target.d),
      performance.now(),
      false,
    )
    tip.classList.toggle('stuck', offer)
    tip.dataset.go = offer ? 'guideMe' : 'recenter'
    const vault = r as typeof r & { plateSince?: number; plateArmed?: number }
    const plate = Math.min(
      length(xy(a), [0, MAP.vaultPlate[1]]),
      length(xy(a), [0, MAP.vaultPlateIn[1]]),
    )
    const crossing = watch(
      b.pads.flatMap((pad, slot) => {
        if (!pad.creature || pad.lifted) return []
        const index = rules.creature(pad.creature).coin
        return [
          {
            slot,
            id: pad.creature,
            rate: income(g.market, pad, t, b.cycle),
            mood: mood(g.market, index, t),
            live: fresh(g.market, index, t),
            basis: b.cycle + '/' + (pad.levUntil > t ? pad.lev : 0),
          },
        ]
      }),
      performance.now(),
    )
    const carried = a.carrying ? rules.creature(a.carry[a.carrying - 1]) : undefined
    const quote = marketPrice(g, feedIndex.get(coin)!, t)
    const baseRate = carried ? Math.floor(carried.rate * rules.cycleMult(b.cycle)) : 0
    paint(true, {
      crossing,
      yieldText: carried
        ? carryYield(
            Math.floor(
              Math.floor((carried.rate * mood(g.market, carried.coin, t)) / 10000) *
                rules.cycleMult(b.cycle),
            ),
            baseRate,
            quote.closed
              ? 'Closed'
              : !quote.value
                ? 'Stale'
                : !fresh(g.market, carried.coin, t)
                  ? '…'
                  : '',
          )
        : undefined,
      p,
      goal: target,
      step: goal ? toPoint(goal.step) : p,
      bases: MAP.bases.map(toPoint),
      seat: g.seat,
      yaw: g.yaw,
      next,
      plate:
        plate < 50
          ? r.vaultOpenUntil > t
            ? 'Open ' + (r.vaultOpenUntil - t) + 's'
            : vault.plateArmed === 0
              ? 'Step off'
              : r.vaultOpenUntil + 2 > t
                ? 'Wait ' + (r.vaultOpenUntil + 2 - t) + 's'
                : plate <= 16 && vault.plateSince
                  ? 'Hold ' +
                    Math.max(0, Math.min(99, Math.floor((Date.now() / 1000 - vault.plateSince) * 100))) +
                    '%'
                  : 'Stand on gold'
          : undefined,
      safeSeconds: alarm && a.z > MAP.streetTop ? r.crashEnd - t : undefined,
      stun: g.stunSeconds,
      lost: g.lostOnSweep,
      label: goal?.label || 'Grab',
      toy: goal?.id,
      matchTime: time(sec),
      rank: ranks(r).findIndex((x) => x.i === g.seat) + 1,
      score: r.points[g.seat],
      coin,
      price: quote.value,
      bank: b.cash,
      pile: b.pile,
      rate: homeRate(g.market, b, t),
      ...clock,
      crash: alarm,
      shield: g.attestation ? 'ShieldCheck' : g.attestation === undefined ? 'Clock3' : 'ShieldAlert',
      gift: nextGift === undefined ? 0 : nextGift - t,
      lock: (b.lockUntil > t ? b.lockUntil : b.lockReady) - t,
      lockMax: b.lockUntil > t ? rules.lockSecs(b.upgrades[2], b.upgrades[3]) : 120,
      auto: g.auto,
      verb,
      disabled:
        next?.blocker === 'Wrong floor' || next?.action === 'Use stairs'
          ? true
          : refuge
            ? refuge === 'Safe' || g.stale || g.busy
            : !g.held &&
              ((!c.cmd && (!goal || (!(a.carrying && !home) && verb !== 'Ride' && verb !== 'Sell'))) ||
                g.busy ||
                g.stale),
      hold: g.holdStart ? (performance.now() - g.holdStart) / g.holdMs : 0,
      juke: g.canJuke,
      home,
      lesson: g.coaching,
      overview: g.overview,
    })
    if (g.stale || g.offline) {
      const el = get('net-tip')
      el.hidden = false
      delete el.dataset.last
      el.innerHTML = icon('RotateCw') + (g.stale ? 'Reconnecting' : 'Offline')
    }
    updateProof(g, fill)
    const overlay = get('net-overlay'),
      scroll = overlay.querySelector('.net-scroll')?.scrollTop || 0
    const nextPanel = panel(g)
    if (lastPanel !== nextPanel) {
      // Keep the pointer target stable as the crank changes cash every second.
      if (!g.panel || !overlay.childElementCount || lastPage !== g.panel) {
        lastPage = g.panel
        overlay.innerHTML = nextPanel
        lastPanel = ''
        if (g.panel === 'leave') overlay.querySelector<HTMLButtonElement>('.lime')?.focus()
      } else {
        const template = document.createElement('template')
        template.innerHTML = nextPanel
        patch(overlay.firstChild!, template.content.firstChild!)
      }
      if (overlay.querySelector('.net-scroll'))
        overlay.querySelector('.net-scroll')!.scrollTop = lastPanel ? scroll : 0
      lastPanel = nextPanel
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
function centerRank() {
  const list = get('net-ranks')
  const me = list.querySelector<HTMLElement>('.mine')
  if (!me || !list.clientHeight) return
  const rows = Array.from(list.querySelectorAll<HTMLElement>('.rank26'))
  const count = Math.max(
    1,
    Math.floor(list.clientHeight / (rows[1]?.offsetTop - rows[0]?.offsetTop || me.offsetHeight)),
  )
  const first =
    rows[Math.max(0, Math.min(rows.length - count, rows.indexOf(me) - Math.floor(count / 2)))]
  if (first) {
    list.style.paddingBottom = '0px'
    const top = first.offsetTop - rows[0].offsetTop
    list.style.paddingBottom = Math.max(0, top + list.clientHeight - list.scrollHeight) + 'px'
    list.scrollTop = top
  }
}
export function results(g: Game) {
  const authoritative = g.r.status === 'ended' || g.r.status === 'settled'
  if (!get('net-results')) {
    get('modal').replaceChildren()
    get('labels').replaceChildren()
    clearLane()
    ui.innerHTML =
      '<div class="net-screen final"><section id="net-results" class="net-card"><h2 id="winner"></h2><div id="podium"></div><div class="finishTiles"><div><i>' +
      icon('House') +
      '</i><div id="personal"></div></div><div><i>' +
      icon('Trophy') +
      '</i><div id="prize" role="status"></div></div><div><i>' +
      icon('Layers') +
      '</i><div id="settlement"></div></div></div><div id="reserve"></div><div class="proofBar"><div id="replay-link"></div>' +
      btn('proof', icon('ShieldCheck', 18) + 'Proof') +
      '</div><div class="recap"><details><summary>Details</summary><nav class="recapTabs">' +
      btn('tab:net-ranks', 'Standings', 'lime') +
      btn('tab:breakdown', 'Points') +
      btn('tab:season', 'Season') +
      '</nav><div id="net-ranks"></div><div id="breakdown" hidden></div><div id="season" hidden><div id="myWeeks"></div><div id="week"></div><details><summary>Career</summary><div id="net-profile"></div></details><details><summary>Wins</summary><div id="net-leaders"></div></details></div></details></div><div class="net-actions">' +
      (g.r.mode === 'pvp' || new URLSearchParams(location.search).has('night')
        ? btn('rematch', icon('RotateCw') + 'Rematch', 'lime')
        : btn('again', icon('RotateCw') + 'Again', 'lime')) +
      btn('home', 'Home') +
      '</div></section>' +
      proof(g) +
      '</div>'
    ui.onclick = (e) => {
      const a = (e.target as Element).closest('button')?.dataset.go
      if (a?.startsWith('tab:')) {
        for (const key of ['net-ranks', 'breakdown', 'season']) {
          get(key).hidden = a !== 'tab:' + key
          document
            .querySelector('[data-go="tab:' + key + '"]')
            ?.classList.toggle('lime', !get(key).hidden)
        }
        centerRank()
      }
      if (a?.startsWith('expand:')) {
        const seat = Number(a.split(':')[1])
        g.expanded = g.expanded === seat ? -1 : seat
        fill('net-ranks', standings(g))
      }
      if (a === 'proof') (get('proof') as HTMLDetailsElement).open = true
      if (a === 'rematch') location.assign(rematchUrl(new URL(location.href), g.r.id))
      if (a === 'again') location.reload()
      if (a === 'home') location.replace(location.pathname)
    }
  }
  updateProof(g, fill)
  const rows = win(g),
    rank = rows.findIndex((row) => row.i === g.seat) + 1,
    drops = g.r.deliveries[g.seat]
  let rest = rows[rank - 1].points
  const credits = []
  for (const [name, value] of g.credits) {
    if (value <= 0 || value > rest) continue
    credits.push(
      '<details class="sourceRule" name="credit"><summary>' +
        name +
        '<b>+' +
        value +
        '</b></summary>' +
        (pointRules[name] ?? 'Rule unavailable') +
        '</details>',
    )
    rest -= value
  }
  if (rest) credits.push(row('Unattributed', '+' + rest))
  fill(
    'breakdown',
    '<div class="creditList">' +
      credits.join('') +
      '</div>' +
      row('Total', String(rows[rank - 1].points)),
  )
  const ordinal = rank + (['', 'st', 'nd', 'rd'][rank] || 'th')
  fill(
    'winner',
    (authoritative || g.over ? '' : 'Provisional · ') +
      ordinal +
      ' of ' +
      rows.length +
      ' · ' +
      rows[rank - 1].points +
      ' match points',
  )
  fill('personal', drops + (drops === 1 ? ' delivery' : ' deliveries'))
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
          '<small>' +
          rows[j].points.toLocaleString('en-US') +
          '</small></div>',
      )
      .join(''),
  )
  fill('net-ranks', standings(g))
  fill(
    'settlement',
    g.r.status === 'settled' || g.over?.settledBy
      ? 'Room settled'
      : g.offline
        ? 'Unconfirmed'
        : 'Pending',
  )
  fill(
    'replay-link',
    '<a href="/replay/' +
      g.r.id +
      '" target="_blank" rel="noopener" aria-label="Draw verification">Draws #' +
      g.r.id +
      ' ↗</a>',
  )
  const final = g.over
  const weekPath = g.r.endsAt ? '/week/' + weekOf(g.r.endsAt) : '/week'
  const week = weekOf(g.r.endsAt)
  let limits: ReturnType<typeof soloLimits>
  const refreshCounters = async () => {
    const accounts = await g.access.client.base.getMultipleAccountsInfo(
      [false, true].map((solo) => P.total(g.me.authority, boardWeek(week, solo))),
      'finalized',
    )
    if (final !== g.over || !get('net-results')?.isConnected) return
    fill(
      'myWeeks',
      accounts
        .map((account, i) => {
          const counter = ownerWeek(account)
          return row(
            i ? 'Solo' : 'Competitive',
            counter
              ? counter.total +
                  ' · ' +
                  counter.settled +
                  (i
                    ? limits
                      ? '/' +
                        limits.games +
                        ' · ' +
                        Math.max(0, limits.games - counter.settled) +
                        ' left'
                      : ' games'
                    : ' games · ' + counter.submitted + ' submitted')
              : 'Pending',
          )
        })
        .join(''),
    )
  }
  const refreshWeek = () => {
    void refreshCounters().catch(() => {})
    void read(weekPath)
      .then((w) => {
        if (final === g.over) fill('week', season(w))
      })
      .catch(() => fill('week', 'Season unavailable'))
  }
  const loadLimits = async () => {
    limits = soloLimits((await read('/health').catch(() => null))?.rewardRules?.solo)
    if (limits && final === g.over) void refreshCounters().catch(() => {})
  }
  let loading = loadLimits()
  refreshWeek()
  const recap = document.querySelector<HTMLDetailsElement>('#net-results .recap details')
  if (recap)
    recap.ontoggle = () => {
      if (recap.open) {
        centerRank()
        refreshWeek()
      }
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
  if (!final && !authoritative) return
  const prize = get('prize')
  if (prize && !prize.dataset.room) {
    prize.dataset.room = String(g.r.id)
    const showPrize = async (attempt = 0) => {
      if (!prize.isConnected) return
      const key = P.awards(P.room(g.r.id))
      let retry = true
      let message = 'Rewards pending'
      try {
        const info = await g.access.client.base.getAccountInfo(key, 'finalized')
        if (!prize.isConnected) return
        const award =
          info && decodeAward(info, g.r.id, g.key, weekOf(g.r.endsAt), g.seat, g.me.authority)
        if (award) {
          const { delta, units, policy } = award
          const solo = policy === 4
          if (solo && !limits) {
            if (attempt) loading = loadLimits()
            await loading
          }

          if (!prize.isConnected) return
          g.awardPolicy = policy
          if (!award.wen && units && award.unlockAt) void showReserve(g, award.unlockAt, units)
          else {
            const mount = get('reserve')
            mount.dataset.closed = 'true'
            mount.replaceChildren()
          }
          let receipts = ''
          let { weekly, wen } = award
          if (weekly || wen) {
            // A decoded consumed bit is not enough for a tick: the finalized Redeem / payment receipts must match.
            try {
              const rows = await finalizedAwards(g.r.id, weekOf(g.r.endsAt))
              const mine = rows.find((x) => x.seat === g.seat && x.owner === String(g.me.authority))
              if (!mine || Number(mine.delta) !== Number(delta) || Number(mine.units) !== Number(units))
                throw Error('Award mismatch')
              weekly = weekly && !!mine.ranked
              wen = wen && !!mine.paid
              if (weekly) receipts += receipt({ kind: 'tx', label: 'SOAR', value: mine.ranked }, true)
              if (wen) receipts += receipt({ kind: 'tx', label: 'WEN', value: mine.paid }, true)
            } catch {
              weekly = wen = false
            }
          }
          if (!prize.isConnected) return
          const credit = solo
            ? '+' +
              delta +
              ' Solo · ' +
              (limits
                ? 'Cap ' +
                  limits.cap +
                  ' · Game ' +
                  award.sequence +
                  (award.sequence > limits.games ? ' · Limit ' + limits.games : '/' + limits.games)
                : 'Rules pending')
            : '+' + delta + ' Week · SOAR ' + (weekly ? '✓' : 'pending')
          const reward = units ? '+' + units + ' devnet WEN ' + (wen ? '✓' : 'pending') : 'No WEN'
          retry = solo ? !limits : !weekly || !!(units && !wen)
          message = credit + ' · ' + reward
          if (attempt === 0 || !retry) refreshWeek()
          g.awardHTML =
            '<details><summary>Rewards</summary>' +
            message +
            '<p>' +
            (solo ? 'Solo ' : '') +
            'Week ' +
            week +
            ' · Total ' +
            award.total +
            '</p>' +
            address(key, 'Award account') +
            ' · No cash value' +
            receipts +
            '</details>'
          updateProof(g, fill)
        }
      } catch {
        message = 'Rewards pending · Retrying'
      }
      if (!prize.isConnected) return
      fill('prize', message)
      if (retry) setTimeout(() => void showPrize(attempt + 1), attempt >= 36 ? 12000 : 5000)
    }
    fill('prize', 'Rewards pending')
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
