import { bankBar, collection, row, badge } from '../ui/shared'
import { time, logo, precisePrice, short as n } from '../ui/format'
import { rules, MAP, CATALOG, type HomeState, type WeekState } from '@crasho/sdk'
import { address, now } from './network'
import { claimButton, claimedAssets, rescueButton } from './rescue'
import { face } from '../ui/hud'

import { btn } from '../ui/icons'
import { floorTitle } from '../ui/floors'
import { discoveries, canRestore, sources, settled, xy, fresh, canSend, line, income } from './rules'

import type { Game } from './match'
/** weekOf() counts Monday-00:00-UTC weeks since the epoch; show the Monday's date, not the raw counter. */
export const weekLabel = (w: number) =>
  'Week of ' +
  new Date((w * 604800 + 4 * 86400) * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
type Rankings = { board: string; rows: {owner:string;entry:string;points:number}[] }
export function season(w: WeekState & {soar?: Rankings}) {
  const wars = w.coinWen
    .map((value, i) => ({ value, s: CATALOG.coins[i].symbol }))
    .filter((x) => x.value)
    .sort((a, b) => b.value - a.value)
  return (
    '<h3>' +
    address(w.key, weekLabel(w.n)) +
    '</h3>' +
    (w.soar?.board
      ? '<p>'+address(w.soar.board,'SOAR leaderboard')+'</p>'+
        (w.soar.rows.map((p,i)=>'<div class="net-row"><span>#'+(i+1)+' '+address(p.owner)+
          '</span><b>'+address(p.entry,n(p.points)+' pts')+'</b></div>').join('') || 'Waiting for the first score')
      : '<p role="alert">SOAR leaderboard unavailable</p>') +
    '<h3>Coin Wars</h3>' +
    (wars
      .slice(0, 8)
      .map(
        (x) => '<div class="net-row"><span>' + logo(x.s) + x.s + '</span>' + n(x.value) + ' Wen</div>',
      )
      .join('') || 'Waiting for the first score')
  )
}
type WenBalance = {mint:string;ata:string;amount:string|null}
function prizeBalance(w?:WenBalance) {
  if (!w?.mint || !w.ata || (w.amount!==null && !/^\d+$/.test(w.amount)))
    return '<p role="alert">WEN token balance unavailable</p>'
  return '<div class="net-row"><span>'+address(w.mint,'WEN · devnet')+'</span><b>'+
    (w.amount===null?'No token account yet':address(w.ata,BigInt(w.amount).toLocaleString('en-US')+' WEN'))+
    '</b></div><small>Human podium · 5 / 3 / 1 tokens for positive scores. Separate from in-game Wen. No cash value.</small>'
}
export function dashboard(h: HomeState & {wen?:WenBalance}, g?: Game) {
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
    (!g ? rescueButton(h) + prizeBalance(h.wen) + claimedAssets(h) : '') +
    (h.botDay === undefined
      ? ''
      : '<small>Bot copies kept today · ' +
        (h.botDay === Math.floor(t / 86400) ? h.botCount : 0) +
        ' / 3 · Resets at midnight UTC. Further bot steals earn points and 60s of Wen in this room only.</small>') +
    (claims
      ? '<p>Insurance pending · ' +
        n(claims) +
        ' Wen at the bell. Raiding the thief back voids that claim.</p>'
      : '') +
    bankBar(n(h.cash) + ' Wen', n(h.pile), !h.pile || !!g?.busy || !!g?.stale, !g) +
    '<div class="net-row">' +
    address(h.key, 'Home') +
    '<span>' +
    n(h.earned) +
    ' earned · ' +
    n(h.seasonPoints) +
    ' pts</span></div>' +
    '<div class="net-row">Cycle ' +
    (h.cycle + 1) +
    ' · Lock: ' +
    time(duration * 60) +
    (rules.airdropDue(h)
      ? button('airdrop', h.vrfKind ? 'Drawing…' : 'Welcome draw', !h.vrfKind, 'yellow')
      : ' · Race to the Airdrop beam in town') +
    '</div>' +
    '<h3>Upgrades</h3><small>' +
    (at
      ? 'Home · Upgrades available'
      : g
        ? 'At home only · Upgrades, Send It, insurance and storage'
        : 'Join a match to make changes') +
    '</small><div class="upList">' +
    ['Run speed', 'Carry', 'Build', 'Lock time']
      .map((name, i) => {
        const max = u[i] >= rules.upgradeMax[i],
          cost = rules.upgradeCost(i, u[i]),
          label = i === 2 ? floorTitle(u[i]) : name,
          hint = max
            ? 'Max level'
            : !at && g
              ? 'Go home'
              : h.cash < cost
                ? h.cash + h.pile >= cost
                  ? 'Collect first'
                  : 'Need ' + n(cost - h.cash) + ' Wen more'
                : '',
          price = n(cost) + ' Wen'
        return row(
          label + ' · ' + u[i] + '/' + rules.upgradeMax[i],
          !g || max
            ? '<b>' + (max ? 'MAX' : price) + '</b>'
            : button('upgrade:' + i, hint || price, at && h.cash >= cost, 'lime'),
          [
            (rules.runSpeed(u[0], false) / 10).toFixed(1) + ' m/s',
            rules.carryCap(u[1]) + (u[1] ? ' riders' : ' rider'),
            cap + ' spots',
            time(duration * 60),
          ][i] + (hint && !max && !hint.startsWith('Need') ? ' · ' + price : ''),
        )
      })
      .join('') +
    '</div>'
  function item(j: number) {
    const id = ids[j],
      p = h.pads[j]
    if (!id) return '<span class="empty">#' + (j + 1) + ' · Empty</span>'
    const c = rules.creature(id),
      ready = settled(h, j),
      owned = p
        ? p.owned || (!g && ready && t >= p.heldSince + rules.ownAfter(c.tier))
        : rules.stored([...h.bench, ...h.cold][j - 12]).owned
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
          ? ' · Own in ' + time((p.heldSince + rules.ownAfter(c.tier) - t) * 60)
          : '') +
      '</small>'
    if (!g && ready && owned) out += claimButton(h, j, id)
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
        '$' + precisePrice(Number(line(BigInt(px || 0), l)) / 10 ** (g.decimals.get(c.coin) ?? 0))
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
            : p.lev +
              '× ' +
              (g.decimals.has(c.coin)
                ? 'Entry $' +
                  precisePrice(p.levEntry / 10 ** g.decimals.get(c.coin)!) +
                  ' · Liquidation ' +
                  value(p.levEntry, p.lev)
                : 'Waiting for price precision')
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
              at && readyToSend && !p.claim && !p.lifted && h.sendReady <= t && !h.pads.some((q) => q.lev),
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
    '<small>Insurance pays up to 4× your premium at the bell. A counterraid within 5 minutes voids a pending claim and blocks reciprocal payouts across rooms.</small>' +
    '<h3>Next Cycle</h3>' +
    (card
      ? n(card[0]) +
        ' banked Wen · ' +
        card[1].map((id) => rules.creature(id).name).join(' + ') +
        button('cycle', 'Next Cycle', at && !!g?.canCycle, 'lime')
      : 'Max cycle') +
    (g ? btn('book', 'Collection', 'cream') : '<h3>Collection</h3>' + album(h))
  )
}
export function album(h: HomeState, filter?: number, detail = 0) {
  const seen = discoveries(h)
  if (detail) {
    const c = rules.creature(detail),
      found = seen.includes(detail)
    return (
      btn('detail:0', '← Collection', 'cream') +
      '<div class="bookDetail ' +
      (found ? '' : 'silhouette') +
      '">' +
      face(detail) +
      '<h3>' +
      (!found && c.tier === 6 ? '???' : c.name) +
      '</h3>' +
      badge(detail) +
      '<p>' +
      logo(c.symbol) +
      c.symbol +
      ' · ' +
      n(c.rate) +
      ' Wen/s</p>' +
      (found ? 'Discovered' : 'Bring one home to discover it') +
      '</div>'
    )
  }
  return collection(seen, filter, filter !== undefined, true)
}
