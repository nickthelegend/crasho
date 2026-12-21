import { compareBoards, ranked, type Submission } from '../ui/weekly'
import { zones } from '../game/state'
import { review } from '../ui/review'
import { bankBar, collection, badge, upgrades, nameOf, priceButton } from '../ui/shared'
import { time, logo, short as n } from '../ui/format'
import { rules, CATALOG, type HomeState, type WeekState } from '@crasho/sdk'
import { escape, address, now, runnerName as walletName } from './network'
import { claimButton, claimedAssets, rescueButton } from './rescue'
import { face } from '../ui/hud'

import { btn, ico, icon } from '../ui/icons'
import {
  nextListing,
  line,
  discoveries,
  canRestore,
  sources,
  settled,
  xy,
  canSend,
  income,
} from './rules'

import type { Game } from './match'
import { portrait } from '../render/runner'
/** weekOf() counts Monday-00:00-UTC weeks since the epoch; show the Monday's date, not the raw counter. */
export const weekLabel = (w: number) =>
  'Week of ' +
  new Date((w * 604800 + 4 * 86400) * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
type Rankings = { board: string; rows: { owner: string; entry: string; points: number }[] }
export function season(
  w: WeekState & {
    soar?: Rankings
    solo?: WeekState
    coverage?: { soar?: string; completeFromWeek?: number }
    reconciliation?: Submission[]
  },
  lead = false,
) {
  const coverage = w.coverage?.completeFromWeek
  const legacy = coverage != null && w.n < coverage
  const comparison =
    w.top && w.soar?.rows && w.reconciliation
      ? compareBoards(w.top, w.soar.rows, w.reconciliation, legacy)
      : []
  const place = (i: number) => '<div class="rank26 place' + (i + 1) + '">#'
  const head = (glyph: Parameters<typeof icon>[0], name: string, open = false) =>
    '<details class="weekGroup" name="board"' +
    (open ? ' open' : '') +
    '><summary><i>' +
    icon(glyph, 22) +
    '</i>' +
    name +
    '</summary>'
  const symbols = { matched: '✓', pending: '…', partial: '◐', unknown: '?' }
  // Keep handles readable and leave the whole union available on a phone.
  const pages = (rows: string[], size: number, name = 'compare') =>
    rows.length <= size
      ? rows.join('')
      : '<div class="weekPages">' +
        Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => {
          const start = i * size
          return (
            '<label><input type="radio" name="week-page-' +
            name +
            '"' +
            (i ? '' : ' checked') +
            '>' +
            (start + 1) +
            '–' +
            Math.min(start + size, rows.length) +
            '</label><div>' +
            rows.slice(start, start + size).join('') +
            '</div>'
          )
        }).join('') +
        '</div>'
  const compare = comparison.length
    ? head('ShieldCheck', 'Compare') +
      '<small>' +
      escape(w.coverage?.soar || 'Coverage unknown') +
      '</small>' +
      '<div class="boardComparison"><b>Owner</b><b>Week</b><b>SOAR</b></div>' +
      pages(
        comparison.map(
          ({ owner, week, score, status }) =>
            '<div class="boardComparison"><span>' +
            address(owner, walletName(owner)) +
            '</span><span>' +
            (week ?? '—') +
            '</span><span>' +
            (score ?? '—') +
            '</span><span aria-label="' +
            status +
            '">' +
            symbols[status] +
            '</span></div>',
        ),
        3,
      ) +
      '<small>✓ Matched · … Pending · ◐ Partial · ? Unknown · — Unlisted</small></details>'
    : ''
  const board = (
    glyph: Parameters<typeof icon>[0],
    name: string,
    top: WeekState['top'] | undefined,
    open = false,
  ) => {
    const rows = top && ranked(top)
    return (
      head(glyph, name, open && !!rows?.length) +
      (rows?.length
        ? pages(
            rows.map(
              (r, i) =>
                place(i) +
                (i + 1) +
                portrait(i % 8) +
                '<span>' +
                address(r.owner, walletName(String(r.owner))) +
                '</span>' +
                n(r.points) +
                '</div>',
            ),
            6,
            name,
          )
        : 'Unavailable') +
      '</details>'
    )
  }
  return (
    board('Trophy', 'Competitive Week', w.top, lead) +
    board('Bot', 'Solo Week', w.solo?.top) +
    head('Star', 'SOAR') +
    escape(w.coverage?.soar || 'Coverage unknown') +
    (w.soar?.rows
      .map(
        (p, i) =>
          place(i) +
          (i + 1) +
          portrait(i % 8) +
          '<span>' +
          address(p.owner, walletName(p.owner)) +
          '</span>' +
          address(p.entry, n(p.points)) +
          '</div>',
      )
      .join('') || ' · Pending') +
    '</details>' +
    compare +
    head('Coins', 'Coin Wars') +
    '<small>Game Wen</small>' +
    w.coinWen
      .map((v, i) => ({ v, i }))
      .filter((x) => x.v)
      .sort((a, b) => b.v - a.v)
      .slice(0, 8)
      .map(
        ({ v, i }, j) =>
          place(j) +
          (j + 1) +
          logo(CATALOG.coins[i].symbol) +
          '<span>' +
          CATALOG.coins[i].symbol +
          '</span>' +
          n(v) +
          '</div>',
      )
      .join('') +
    '</details>'
  )
}
type WenBalance = { mint: string; ata: string; amount: string | null }
export function dashboard(
  h: HomeState & {
    wen?: WenBalance
    pennant?: { crew: string; room: number; equippedAt: number } | null
    reserves?: { id: number; seat: number; pending: number; unlockAt: number; vault: string }[]
    reserveReadIncomplete?: boolean
  },
  g?: Game,
) {
  const u = h.upgrades,
    ids = sources(h),
    t = now()
  if (!g) {
    const best = ids.filter(Boolean).sort((a, b) => rules.rate(b) - rules.rate(a))[0] || 0
    const w = h.wen
    const next = rules.upgradeMax
      .flatMap((max, i) =>
        u[i] >= max
          ? []
          : [{ name: ['Speed', 'Carry', 'Floor', 'Lock'][i], cost: rules.upgradeCost(i, u[i]) }],
      )
      .sort((a, b) => a.cost - b.cost)[0]
    return (
      '<div class="stage26">' +
      (h.pennant?.equippedAt
        ? '<b>' +
          escape(h.pennant.crew.replaceAll('_', ' ')) +
          ' · #' +
          Number(h.pennant.room) +
          ' pennant</b>'
        : '') +
      (h.reserves ?? [])
        .map(
          (r) =>
            '<a href="/replay/' +
            Number(r.id) +
            '">' +
            Number(r.pending) +
            ' devnet WEN · room ' +
            Number(r.id) +
            ' · seat ' +
            Number(r.seat) +
            ' · claim from ' +
            escape(new Date(r.unlockAt * 1000).toLocaleString()) +
            ' ↗</a>',
        )
        .join('') +
      (h.reserveReadIncomplete
        ? '<small>Some reserves unavailable. Check the room replay.</small>'
        : '') +
      face(best, 'heroFace') +
      '<div class="numbers">' +
      icon('Coins') +
      'Game Wen ' +
      n(h.cash) +
      icon('Trophy') +
      'Lifetime match points ' +
      n(h.seasonPoints) +
      '</div>' +
      '<b>' +
      discoveries(h).length +
      '/' +
      CATALOG.creatures.length +
      ' discovered' +
      (next
        ? ' · ' + next.name + ' ' + (next.cost <= h.cash ? 'ready' : 'needs ' + n(next.cost - h.cash))
        : '') +
      '</b>' +
      '<small>Devnet WEN · no cash value</small>' +
      rescueButton(h) +
      '<details><summary>Details</summary>' +
      address(h.key, 'Home') +
      (w?.ata && w.amount && /^\d+$/.test(w.amount) ? address(w.ata, w.amount + ' WEN') : '') +
      claimedAssets(h) +
      ids
        .map((k, i) =>
          k
            ? '<div class="stash">' +
              face(k) +
              (settled(h, i) &&
              (i < 12
                ? h.pads[i].owned || t >= h.pads[i].heldSince + rules.ownAfter(rules.tier(k))
                : rules.stored([...h.bench, ...h.cold][i - 12]).owned)
                ? claimReview(h, i, k)
                : '') +
              '</div>'
            : '',
        )
        .join('') +
      album(h) +
      '</details>' +
      btn('bots', 'Start Solo', 'lime wide') +
      '</div>'
    )
  }
  const at = rules.atBase(xy(g.me), g.seat) && !g.busy && !g.stale,
    shop = !g.me.level && rules.atShop(xy(g.me)) && !g.stale && !g.busy
  const tabs =
    '<nav class="tabs iconTabs">' +
    ico('base', 'Your base', 'House', g.panel === 'base' ? 'active' : '') +
    ico('inventory', 'Inventory', 'PackageOpen', g.panel === 'inventory' ? 'active' : '') +
    ico('lockInfo', 'Diamond Lock', 'LockKeyhole') +
    '</nav>'
  const cash = bankBar(n(h.cash), n(h.pile), !h.pile || g.busy || g.stale)
  const card = rules.cards[h.cycle]
  const art = (html: string) => '<div class="stage26">' + html + '</div>'
  switch (g.panel) {
    case 'gift': {
      const next = nextListing(g.r, t)
      return art(
        face(6, 'heroFace') +
          '<h3>' +
          icon('Clock3') +
          (next === undefined ? 'No more drops' : next <= t ? 'Drop live' : time((next - t) * 60)) +
          '</h3>' +
          btn(
            'airdrop',
            icon(!rules.airdropDue(h) || h.vrfKind ? 'LockKeyhole' : 'Gift') + 'Welcome draw',
            'lime wide',
            !rules.airdropDue(h) || !!h.vrfKind || g.busy || g.stale,
          ),
      )
    }
    case 'lockInfo':
      return art(
        icon('LockKeyhole', 74) +
          '<h3>' +
          time(
            60 *
              (h.lockUntil > t
                ? h.lockUntil - t
                : h.lockReady > t
                  ? h.lockReady - t
                  : rules.lockSecs(u[2], u[3])),
          ) +
          '</h3>' +
          priceButton('lock', 500, !at || h.cash < 500 || h.lockReady > t || h.lockUntil > t) +
          btn('base', 'Back'),
      )
    case 'cycleInfo':
      return art(
        icon('Orbit', 64) +
          (card
            ? '<div class="tradeArt">' +
              card[1].map((k) => face(k)).join('') +
              '</div><b>Reset bank · Upgrades · Creatures</b>' +
              btn(
                'cycle',
                icon(at && g.canCycle ? 'RotateCw' : 'LockKeyhole') + 'Confirm · ' + n(card[0]),
                'red wide',
                !at || !g.canCycle,
              )
            : icon('Check')) +
          btn('base', 'Back'),
      )
    case 'review': {
      const r = g.review
      if (!r || ids[r.slot] !== r.k || (r.slot < 12 && h.pads[r.slot].placedAt !== r.at))
        return art('<b>Copy changed</b>' + btn('inventory', 'Back'))
      const p = h.pads[r.slot]
      const base = {
        k: r.k,
        slot: r.slot,
        rate: p ? income(g.market, p, t, h.cycle) : 0,
        confirm: 'confirmTrade',
        cancel: r.lev ? 'item:' + r.slot : 'pawn',
      }
      if (!r.lev)
        return art(
          review({
            ...base,
            sale: rules.sellValue(r.k),
            blocked:
              g.busy || g.stale
                ? 'Updating'
                : !shop
                  ? 'Shop required'
                  : !settled(h, r.slot)
                    ? p.lev
                      ? 'Order active'
                      : 'Contested'
                    : '',
          }),
        )
      const c = rules.creature(r.k).coin
      const price = g.market.px[c] || 0
      const scale = 10 ** (g.decimals.get(c) || 0)
      return art(
        review({
          ...base,
          lev: r.lev,
          boosted: p
            ? income(g.market, { ...p, lev: r.lev, levEntry: price, levUntil: t + 120 }, t, h.cycle)
            : 0,
          entry: price / scale,
          stop: Number(line(BigInt(price), r.lev)) / scale,
          blocked: sendBlock(g, r.slot, t),
        }),
      )
    }
    case 'item': {
      const j = g.itemSlot,
        k = ids[j],
        p = h.pads[j]
      if (!k) return art((g.lastLoss || 'Copy moved') + btn('inventory', 'Inventory'))
      const c = rules.creature(k),
        ready = at && settled(h, j)
      const head =
        face(k, 'heroFace') +
        '<h3>' +
        nameOf(k) +
        '</h3>' +
        badge(k) +
        '<div class="numbers">' +
        logo(c.symbol) +
        (p ? income(g.market, p, t, h.cycle) : c.rate) +
        '/s ' +
        icon('Coins') +
        n(rules.sellValue(k)) +
        '</div>'
      const reason = p ? sendBlock(g, j, t) : ''
      const disabled = !!reason
      const safe = !ready || !!p?.owned || p?.insuredUntil > t || h.cash < rules.premium(k)
      const cold = !ready || !h.cold.includes(0)
      return art(
        head +
          (!at ? btn('pinBase:' + g.seat, icon('Navigation') + 'Return home', 'blue') : '') +
          (p
            ? '<h3>Send It</h3>' +
              (at && reason ? '<b>' + reason + '</b>' : '') +
              '<div class="actions">' +
              [2, 5, 10]
                .map((x) =>
                  btn(
                    'send:' + j + ':' + x + ':' + k,
                    (disabled ? icon('LockKeyhole', 16) : '') + x + '×',
                    'yellow',
                    disabled,
                  ),
                )
                .join('') +
              '</div><div class="actions">' +
              btn(
                'insure:' + j,
                icon(safe ? 'LockKeyhole' : 'ShieldCheck') + 'Protect ' + n(rules.premium(k)),
                'blue',
                safe,
              ) +
              btn('cold:' + j, icon(cold ? 'LockKeyhole' : 'Wallet') + 'Cold Wallet', '', cold) +
              '</div>' +
              (ready
                ? '<small>' +
                  (p.owned
                    ? 'Owned'
                    : p.insuredUntil > t
                      ? 'Covered ' + time((p.insuredUntil - t) * 60)
                      : h.cash < rules.premium(k)
                        ? h.cash + h.pile >= rules.premium(k)
                          ? btn('collect', 'Collect ' + n(h.pile), 'yellow')
                          : 'Need ' + n(rules.premium(k) - h.cash)
                        : '') +
                  (cold ? ' · Storage full' : '') +
                  '</small>'
                : '')
            : '<div class="lootGrid">' +
              h.pads
                .slice(0, rules.padCap(u[2]))
                .map((v, d) =>
                  btn(
                    'unstore:' + j + ':' + d,
                    (v.creature ? face(v.creature) : icon('House')) + '#' + (d + 1),
                    'loot',
                    !at || !canRestore(h, j, d),
                  ),
                )
                .join('') +
              '</div>') +
          btn('inventory', 'Back'),
      )
    }
    case 'pawn':
    case 'swapShop':
    case 'inventory': {
      const inv = g.panel === 'inventory',
        swap = g.panel === 'swapShop',
        picked = g.swap.map((j) => ids[j]),
        fee = rules.moonswapFee(picked)
      const block = !shop || picked.length !== 3 || h.cash < fee || !!h.vrfKind
      return (
        (inv
          ? tabs
          : '<nav class="tabs iconTabs">' +
            ico('pawn', 'Sell', 'Store', swap ? '' : 'active') +
            ico('swapShop', 'Moonswap', 'Orbit', swap ? 'active' : '') +
            '</nav>') +
        cash +
        (!inv && !rules.atShop(xy(g.me))
          ? btn('routeShop', icon('Navigation') + 'Go to shop', 'wide blue')
          : !inv && !shop
            ? '<b>Waiting for update</b>'
            : swap && picked.length === 3 && h.cash < fee
              ? '<b>Need ' + n(fee - h.cash) + ' Wen</b>'
              : !inv && ids.some((k, i) => k && i < 12 && !settled(h, i))
                ? '<b>Locked · ' +
                  [
                    h.pads.some((p) => p.claim || p.lifted) ? 'Contested' : '',
                    h.pads.some((p) => p.lev && p.levUntil > t) ? 'Order active' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') +
                  '</b>'
                : '') +
        (inv && !ids.some(Boolean)
          ? art(
              (g.defence >= 0
                ? 'Raid in progress'
                : g.raidOutcome
                  ? 'No producers'
                  : g.lastLoss || 'No creatures yet') + btn('dismiss', 'Back to street', 'lime'),
            )
          : '') +
        (!inv && !swap ? '<h3>' + icon('Store') + ' Sell</h3>' : '') +
        '<div class="lootGrid">' +
        ids
          .map((k, j) => {
            if (!k || (!inv && j >= 20)) return ''
            const chosen = g.swap.includes(j),
              disabled =
                !inv &&
                (!shop ||
                  !settled(h, j) ||
                  (swap &&
                    (rules.tier(k) > 2 ||
                      (!chosen &&
                        (picked.length === 3 ||
                          (!!picked[0] && rules.tier(picked[0]) !== rules.tier(k)))))))
            return btn(
              inv ? 'item:' + j : swap ? 'pick:' + j : 'sell:' + j + ':' + k,
              face(k) +
                '<b>' +
                icon(disabled ? 'LockKeyhole' : inv ? 'Layers' : 'Coins', 16) +
                (inv ? j + 1 : n(rules.sellValue(k))) +
                '</b>',
              'loot tier' + rules.tier(k) + (chosen && swap ? ' active' : ''),
              disabled,
            )
          })
          .join('') +
        '</div>' +
        (swap
          ? btn(
              'swap',
              icon(block ? 'LockKeyhole' : 'Orbit') + 'Moonswap ' + picked.length + '/3 · ' + fee,
              'wide lime',
              block,
            )
          : '')
      )
    }
    default:
      return (
        tabs +
        cash +
        (!rules.atBase(xy(g.me), g.seat)
          ? btn('pinBase:' + g.seat, icon('Navigation') + 'Return home', 'wide blue')
          : '') +
        upgrades(u, rules.upgradeMax, (i) => rules.upgradeCost(i, u[i]), h.cash, at, 'upgrade') +
        '<div class="actions">' +
        btn('cycleInfo', icon('Orbit') + 'Cycle ' + (h.cycle + 1), 'blue') +
        btn('gift', icon('Gift') + 'Welcome draw', 'yellow') +
        '</div>' +
        btn('pawn', icon('Store') + 'Pawn Shop', shop ? 'wide lime' : 'wide')
      )
  }
}
export function album(h: HomeState, filter?: number, detail = 0) {
  const seen = discoveries(h)
  if (!detail) return collection(seen, filter, filter !== undefined, true)
  const c = rules.creature(detail)
  return (
    '<div class="stage26 ' +
    (seen.includes(detail) ? '' : 'silhouette') +
    '">' +
    face(detail, 'heroFace') +
    (seen.includes(detail)
      ? '<h3>' + nameOf(detail) + '</h3>' + badge(detail) + logo(c.symbol) + c.rate + '/s'
      : '') +
    (c.tier < 6
      ? (seen.includes(detail) ? '' : badge(detail)) +
        '<b>' +
        zones[c.tier] +
        '</b>' +
        btn('pinToy:' + detail, icon('MapPin') + 'Pin route', 'lime')
      : '') +
    btn('detail:0', 'Back') +
    '</div>'
  )
}

export function sendBlock(g: Game, j: number, t: number) {
  const h = g.base,
    p = h.pads[j]
  if (g.stale || g.busy) return 'Updating'
  if (!rules.atBase(xy(g.me), g.seat)) return 'Return home'
  if (!p?.creature || p.lifted || p.claim) return 'Contested'
  if (h.pads.some((v) => v.lev)) return 'Order active'
  if (h.sendReady > t) return 'Cooldown ' + time((h.sendReady - t) * 60)
  const c = rules.creature(p.creature).coin
  if (!g.validPrice(c)) return 'Quote unavailable'
  return canSend(g.market, c, t) ? '' : 'Warming up'
}

function claimReview(h: HomeState, i: number, k: number) {
  const button = claimButton(h, i, k)
  if (!button) return ''
  return (
    '<details><summary>Claim ' +
    nameOf(k) +
    '</summary>' +
    (sessionStorage.getItem('crasho.wallet') ? '' : '<b>Guest · this browser only</b>') +
    '<small>' +
    (i < 12 ? 'Pad ' + (i + 1) + ' · −' + rules.rate(k) + '/s base' : 'Stored · 0/s') +
    ' · Sponsored</small>' +
    button +
    '</details>'
  )
}
