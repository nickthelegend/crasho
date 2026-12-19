import { touchUI } from '../ui/guide'
import { time } from '../ui/format'
import { rules, MAP, CATALOG, type HomeState, type WeekState } from '@crasho/sdk'
import { address, now } from './network'
import { rescueButton } from './rescue'
import { face } from '../ui/hud'
import { logo } from '../ui/format'
import { btn } from '../ui/icons'
import { floorTitle } from '../ui/floors'
import { canRestore, sources, settled, xy, fresh, canSend, line, income } from './rules'
import { formatPrice } from '../market/oracle'
import type { Game } from './match'
const n = (a: number) => a.toLocaleString('en-US')
/** weekOf() counts Monday-00:00-UTC weeks since the epoch; show the Monday's date, not the raw counter. */
export const weekLabel = (w: number) =>
  'Week of ' +
  new Date((w * 604800 + 4 * 86400) * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
export function season(w: WeekState) {
  const wars = w.coinWen
    .map((value, i) => ({ value, s: CATALOG.coins[i].symbol }))
    .filter((x) => x.value)
    .sort((a, b) => b.value - a.value)
  return (
    '<h3>' +
    address(w.key, weekLabel(w.n)) +
    '</h3>' +
    [...w.top]
      .sort((a, b) => b.points - a.points)
      .map(
        (p, i) =>
          '<div class="net-row">#' +
          (i + 1) +
          ' ' +
          address(p.owner) +
          '<b>' +
          n(p.points) +
          ' pts</b></div>',
      )
      .join('') +
    '<h3>Coin Wars</h3>' +
    (wars
      .slice(0, 8)
      .map(
        (x) => '<div class="net-row"><span>' + logo(x.s) + x.s + '</span>' + n(x.value) + ' Wen</div>',
      )
      .join('') || 'Waiting for the first score')
  )
}
export function dashboard(h: HomeState, g?: Game) {
  const u = h.upgrades,
    t = now(),
    ids = sources(h),
    at = !!g && rules.atBase(xy(g.me), g.seat),
    shop = !!g && !g.me.level && rules.atShop(xy(g.me))
  const cap = rules.padCap(u[2]),
    free = h.pads.findIndex((p, j) => !p.creature && j < cap),
    duration = rules.lockSecs(u[2], u[3])
  const button = (key: string, text: string, allow: boolean, color = 'blue') =>
    g ? btn(key, text, color, !allow || g.stale || g.busy) : ''
  const swap = g?.swap || [],
    picked = swap.map((i) => ids[i]),
    fee = rules.moonswapFee(picked)
  const claims = g?.me.losses?.reduce((sum, loss) => sum + loss.pending, 0) || 0
  let content =
    (!g ? rescueButton(h) : '') +
    (claims
      ? '<p>Insurance pending · ' +
        n(claims) +
        ' Wen at the bell. Raiding the thief back voids that claim.</p>'
      : '') +
    '<div class="net-row">' +
    address(h.key, 'Home') +
    ' <b>' +
    n(h.cash) +
    ' Wen</b> · ' +
    n(h.seasonPoints) +
    ' pts</div><div class="net-row">Pile ' +
    n(h.pile) +
    ' · Earned ' +
    n(h.earned) +
    button('collect', touchUI() ? 'Collect' : 'Collect · F', !!h.pile, 'lime') +
    '</div>' +
    '<div class="net-row">Cycle ' +
    h.cycle +
    ' · Lock: ' +
    duration +
    ' s' +
    (g
      ? ''
      : h.vrfKind
        ? ' · Drawing your prize…'
        : rules.airdropDue(h)
          ? ' · Airdrop ready'
          : ' · Airdrop in ' + time((h.airdropNext - h.activeS) * 60) + ' of play') +
    button(
      'airdrop',
      h.vrfKind
        ? 'Drawing…'
        : rules.airdropDue(h)
          ? 'Claim Airdrop'
          : 'Airdrop in ' + time((h.airdropNext - h.activeS) * 60),
      !h.vrfKind && rules.airdropDue(h),
      'yellow',
    ) +
    '</div>' +
    '<small>' +
    (at
      ? 'Home · Upgrades available'
      : g
        ? 'Return home for upgrades and storage'
        : 'Join a match to make changes') +
    '</small><div class="net-up">' +
    ['Run speed', 'Carry', 'Build', 'Lock time']
      .map((name, i) => {
        const max = u[i] >= rules.upgradeMax[i],
          cost = rules.upgradeCost(i, u[i]),
          text =
            i === 2
              ? floorTitle(u[i])
              : name +
                ' · ' +
                u[i] +
                '<small>' +
                (max ? 'Max' : ' +1 · ' + n(cost) + ' Wen') +
                '</small>'
        return g
          ? button(
              'upgrade:' + i,
              text +
                (max
                  ? ''
                  : !at
                    ? '<small>Go home</small>'
                    : h.cash < cost
                      ? '<small>Need ' + n(cost - h.cash) + ' more</small>'
                      : ''),
              at && !max && h.cash >= cost,
            )
          : '<div>' + text + '</div>'
      })
      .join('') +
    '</div>'
  function item(j: number) {
    const id = ids[j],
      p = h.pads[j]
    if (!id) return '<span class="empty">#' + (j + 1) + ' · Empty</span>'
    const c = rules.creature(id),
      ready = settled(h, j),
      owned = p ? p.owned : rules.stored([...h.bench, ...h.cold][j - 12]).owned
    const text = p
      ? p.lifted
        ? 'In transit'
        : p.claim
          ? 'Under raid'
          : (g ? income(g.market, p, t, h.cycle) : c.rate) + ' Wen/s'
      : j >= 20
        ? 'Cold · 50% income'
        : 'Bench · No income'
    let out =
      '<section class="stash">' +
      face(id) +
      '<b>#' +
      (j + 1) +
      ' ' +
      c.name +
      '</b><small>' +
      text +
      (owned
        ? ' · Owned'
        : p
          ? ' · Own in ' + Math.max(0, p.heldSince + rules.ownAfter(c.tier) - t) + ' s'
          : '') +
      '</small>'
    if (j < 20)
      out +=
        button('sell:' + j + ':' + id, 'Sell +' + n(rules.sellValue(id)), shop && ready, 'yellow') +
        button(
          'pick:' + j,
          swap.includes(j) ? '✓ Undo' : 'Swap',
          shop &&
            ready &&
            c.tier <= 2 &&
            (swap.includes(j) ||
              (swap.length < 3 &&
                (!picked.length || (!!picked[0] && rules.tier(picked[0]) === c.tier)))),
        )
    if (!p && g) {
      if (free >= 0) out += button('unstore:' + j + ':' + free, 'Restore → #' + (free + 1), at)
      else {
        out += '<small>Full house · Exchange with a pad</small>'
        for (let dst = 0; dst < cap; dst++)
          out += button('unstore:' + j + ':' + dst, '⇄ #' + (dst + 1), at && canRestore(h, j, dst))
      }
    } else if (g) {
      out +=
        button(
          'cold:' + j,
          h.cold.includes(0) ? 'Store cold' : 'Cold Wallet full',
          at && ready && h.cold.includes(0),
        ) +
        button(
          'insure:' + j,
          p.insuredUntil > t
            ? 'Insured'
            : owned
              ? 'Owned · Safe'
              : h.cash < rules.premium(id)
                ? 'Insure · Need ' + n(rules.premium(id) - h.cash)
                : 'Insure · ' + n(rules.premium(id)),
          at && ready && !owned && p.insuredUntil <= t && h.cash >= rules.premium(id),
        )
      const value = (px: number, l: number) =>
        '$' + formatPrice(Number(line(BigInt(px || 0), l)) / 10 ** (g.decimals.get(c.coin) ?? 0))
      const live = g.validPrice(c.coin) && fresh(g.market, c.coin, t)
      const readyToSend = live && canSend(g.market, c.coin, t)
      out +=
        '<small>' +
        logo(c.symbol) +
        c.symbol +
        ' · ' +
        (p.lev
          ? !p.levEntry
            ? 'Waiting for the next live price'
            : p.lev + '× Liquidation ' + (g.decimals.has(c.coin) ? value(p.levEntry, p.lev) : '—')
          : h.sendReady > t
            ? 'Cooldown · ' + time((h.sendReady - t) * 60)
            : h.pads.some((p) => p.lev)
              ? 'One boost at a time'
              : live
                ? readyToSend
                  ? 'Send It · Estimated exit below. Entry uses the next price.'
                  : 'Refreshing price…'
                : 'Send It needs a live minute') +
        '</small>'
      if (!p.lev)
        out += [2, 5, 10]
          .map((x) =>
            button(
              'send:' + j + ':' + x + ':' + id,
              x + '×' + (live ? ' ↓ ' + value(g.market.px[c.coin], x) : ''),
              readyToSend && !p.lifted && h.sendReady <= t && !h.pads.some((q) => q.lev),
              'lime',
            ),
          )
          .join('')
    }
    return out + '</section>'
  }
  if (g)
    content +=
      '<h3>Pawn Shop</h3><small>' +
      (shop
        ? 'Sell or swap three of one tier · Common through Epic'
        : 'Go to the gold circle at plaza centre to sell or swap') +
      '</small>' +
      button(
        'swap',
        'Moonswap ' + swap.length + '/3 · ' + fee + ' Wen',
        shop && swap.length === 3 && h.cash >= fee && !h.vrfKind,
        'yellow',
      )
  const strongest = ids.slice(12, 20).sort((a, b) => rules.rate(b) - rules.rate(a))[0]
  const weakest = ids
    .slice(0, cap)
    .map((id, j) => ({ j, id }))
    .sort((a, b) => rules.rate(a.id) - rules.rate(b.id))[0]
  if (strongest && rules.rate(strongest) > rules.rate(weakest.id))
    content +=
      '<p>Bench tip · ' +
      rules.creature(strongest).name +
      ' earns ' +
      n(rules.rate(strongest) - rules.rate(weakest.id)) +
      '/s more on pad ' +
      (weakest.j + 1) +
      '. ' +
      (weakest.id ? 'Use Exchange below.' : 'Bring it out at home.') +
      '</p>'
  for (const [name, j, count] of [
    ['Floor 1', 0, 4],
    ['Floor 2', 4, 4],
    ['Floor 3', 8, 4],
    ['Bench', 12, 8],
    ['Cold Wallet', 20, 2],
  ] as const) {
    content +=
      '<h3>' +
      name +
      (j < 12 ? ' · ' + rules.yoinkHoldMs(j) / 1000 + ' s to steal' : '') +
      '</h3><div class="storage">' +
      (j < 12 && j >= cap
        ? floorTitle(j / 4 - 1)
        : Array.from({ length: count }, (_, i) => item(j + i)).join('')) +
      '</div>'
  }
  const card = rules.cards[h.cycle]
  return (
    content +
    '<small>Insurance pays up to 4× your premium at the bell. Raiding the thief back within 5 minutes voids the claim.</small>' +
    '<h3>Next Cycle</h3>' +
    (card
      ? n(card[0]) +
        ' banked Wen · ' +
        card[1].map((id) => rules.creature(id).name).join(' + ') +
        button('cycle', 'Next Cycle', at && !!g?.canCycle, 'lime')
      : 'Max cycle') +
    '<h3>Collection</h3>' +
    album(h)
  )
}
export function album(h: HomeState) {
  const bits = BigInt(h.discoveredBits ?? h.discovered)
  return (
    '<div class="album">' +
    CATALOG.creatures
      .map(
        (c, i) =>
          '<span title="' + c.name + '">' + ((bits >> BigInt(i)) & 1n ? face(i + 1) : i + 1) + '</span>',
      )
      .join('') +
    '</div>'
  )
}
