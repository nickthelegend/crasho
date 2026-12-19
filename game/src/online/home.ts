import { bankBar, collection, badge, upgrades, nameOf, priceButton } from '../ui/shared'
import { time, logo, short as n } from '../ui/format'
import { rules, CATALOG, type HomeState, type WeekState } from '@crasho/sdk'
import { address, now, runnerName as walletName } from './network'
import { claimButton, claimedAssets, rescueButton } from './rescue'
import { face } from '../ui/hud'

import { btn, ico, icon } from '../ui/icons'
import { discoveries, canRestore, sources, settled, xy, canSend, income } from './rules'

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
export function season(w: WeekState & { soar?: Rankings }) {
  const rows = w.soar?.rows ?? []
  return (
    rows
      .slice(0, 8)
      .map(
        (p, i) =>
          '<details><summary class="rank26">#' +
          (i + 1) +
          portrait(i) +
          '<span>' +
          address(p.owner, walletName(p.owner)) +
          '</span>' +
          n(p.points) +
          '</summary>' +
          address(p.entry, 'SOAR') +
          '</details>',
      )
      .join('') +
    '<h3>Coin Wars</h3>' +
    w.coinWen
      .map((v, i) => ({ v, i }))
      .filter((x) => x.v)
      .sort((a, b) => b.v - a.v)
      .slice(0, 8)
      .map(
        ({ v, i }, j) =>
          '<div class="rank26">#' + (j + 1) + logo(CATALOG.coins[i].symbol) + n(v) + '</div>',
      )
      .join('')
  )
}
type WenBalance = { mint: string; ata: string; amount: string | null }
export function dashboard(h: HomeState & { wen?: WenBalance }, g?: Game) {
  const u = h.upgrades,
    ids = sources(h),
    t = now()
  if (!g) {
    const best = ids.filter(Boolean).sort((a, b) => rules.rate(b) - rules.rate(a))[0] || 0
    const w = h.wen
    return (
      '<div class="stage26">' +
      face(best, 'heroFace') +
      '<div class="numbers">' +
      icon('Coins') +
      n(h.cash) +
      icon('Trophy') +
      n(h.seasonPoints) +
      '</div>' +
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
                ? claimButton(h, i, k)
                : '') +
              '</div>'
            : '',
        )
        .join('') +
      album(h) +
      '</details>' +
      btn('bots', 'START', 'lime wide') +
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
      const next = g.r.started + 100 + 300 * Math.max(0, Math.ceil((t - g.r.started - 100) / 300))
      return art(
        face(6, 'heroFace') +
          '<h3>' +
          icon('Clock3') +
          time((next - t) * 60) +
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
    case 'item': {
      const j = g.itemSlot,
        k = ids[j],
        p = h.pads[j]
      if (!k) return btn('inventory', 'Inventory')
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
      const disabled =
        !ready ||
        !g.validPrice(c.coin) ||
        !canSend(g.market, c.coin, t) ||
        h.sendReady > t ||
        h.pads.some((v) => v.lev)
      const safe = !ready || !!p?.owned || p?.insuredUntil > t || h.cash < rules.premium(k)
      const cold = !ready || !h.cold.includes(0)
      return art(
        head +
          (!at ? btn('pinBase:' + g.seat, icon('Navigation') + 'Return home', 'blue') : '') +
          (p
            ? '<h3>Send It</h3><div class="actions">' +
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
              '</div>'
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
        upgrades(u, rules.upgradeMax, (i) => rules.upgradeCost(i, u[i]), h.cash, at, 'upgrade') +
        '<div class="actions">' +
        btn('cycleInfo', icon('Orbit') + 'Cycle ' + (h.cycle + 1), 'blue') +
        btn('gift', icon('Gift') + 'Welcome draw', 'yellow') +
        '</div>' +
        btn('pawn', icon('Store') + 'Pawn Shop', 'wide lime')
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
    btn('detail:0', 'Back') +
    '</div>'
  )
}
