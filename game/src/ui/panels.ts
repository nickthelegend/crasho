import { touchUI, controlsCopy } from './guide'
import { formatPrice } from '../market/oracle'
import { rules } from '@crasho/sdk'
import { floorTitle } from './floors'
import {
  active,
  amt,
  atHome,
  cardCost,
  cards,
  cast,
  caps,
  contested,
  dist,
  eventOne,
  free,
  groups,
  home,
  income,
  locked,
  names,
  needed,
  pinned,
  price,
  printed,
  radius,
  ranking,
  rate,
  sale,
  shop,
  skins,
  thresholds,
  tiers,
  tracks,
  value,
  wen,
  zone,
  zones,
  type Item,
  type Player,
  type State,
} from '../game/state'
import { action, canCycle, fee } from '../game/economy'
import { change, mood } from '../market/oracle'
import { coins } from '../market/accounts'
import { store, save, defaults } from '../save'
import { btn, ico, icon } from './icons'
import { face, coin, nav, practice, $, alias } from './hud'
import { owned as isOwned, seasonPoints, seasonLength, seasonStart } from '../game/state'
import { progress, coinOf, logo, art, clock, pct, short, time, usd } from './format'
import { card } from './cards'
const heads: Record<string, string> = {
  help: 'How to play',
  settings: 'Settings',
  menu: 'Heist menu',
  home: 'Your base',
  upgrade: 'Upgrades',
  skins: 'Garage skins',
  book: 'Collection',
  detail: 'Collection',
  item: 'Your creature',
  season: 'Season',
  scores: 'Town standings',
  base: 'Scout a base',
  local: 'Local top 50',
  wars: 'Coin Wars',
  gift: 'Airdrop',
  cycle: 'Next Cycle',
  market: 'Live market',
  pawn: 'Pawn Shop',
  swap: 'Pawn Shop',
  receipt: 'Rug receipts',
  share: 'Share card',
  pause: 'Town paused',
  reveal: 'Moonswap',
  confirm: 'Check the trade',
  send: 'Send It',
  bind: 'Controls',
  cover: 'Rug Insurance',
  restore: 'Restoring town',
}
const homePages = ['home', 'upgrade', 'skins', 'receipt'],
  boards = ['scores', 'season', 'local', 'wars']
const settingsLabels = [
  'Forward',
  'Back',
  'Left',
  'Right',
  'Jump',
  'Interact',
  'Diamond Lock',
  'Collect',
  'Recenter',
  'Autopilot',
  'Home',
  'Next Cycle',
  'Collection',
  'Standings',
  'Market',
  'Menu',
]
const date = (ms: number) => new Date(ms).toISOString().slice(0, 10)
function row(a: string, b = '', small = '') {
  return (
    '<div class="line"><div class="grow">' +
    a +
    (small ? '<small>' + small + '</small>' : '') +
    '</div>' +
    b +
    '</div>'
  )
}
const tabs = (list: string[], id: string) =>
  '<nav class="tabs">' + list.map((k) => btn(k, heads[k], k === id ? 'active' : '')).join('') + '</nav>'
const badge = (k: number) =>
  '<span class="rarity r' +
  cast[k].tier +
  '" style="--tier:var(--t' +
  cast[k].tier +
  ')">' +
  icon('Star', 12) +
  ' ' +
  tiers[cast[k].tier] +
  '</span>'
const source = (a: Item) =>
  a.slot === -1 ? 'Bench' : a.slot === -2 ? 'Cold Wallet' : 'Pad ' + (a.slot + 1)
const cash = (n: bigint) => short(Math.floor(amt(n))) + ' Wen'
function affected(p: Player, a: Item[]) {
  return a
    .filter((k) => pinned(p, k))
    .map((v) => cast[v.k].name)
    .join(', ')
}
// Preserve focus, scroll position and in-flight pointer gestures during live price and score updates.
function syncPanel(current: Element, next: Element) {
  for (const attr of [...current.attributes])
    if (!next.hasAttribute(attr.name)) current.removeAttribute(attr.name)
  for (const attr of next.attributes)
    if (current.getAttribute(attr.name) !== attr.value) current.setAttribute(attr.name, attr.value)
  const incoming = [...next.childNodes]
  while (current.childNodes.length > incoming.length) current.lastChild!.remove()
  incoming.forEach((node, i) => {
    const old = current.childNodes[i]
    if (!old) current.append(node)
    else if (old.nodeName !== node.nodeName) old.replaceWith(node)
    else if (old instanceof Element && node instanceof Element) {
      // A different action under a pressed pointer must require a fresh click.
      if (old.getAttribute('data-go') !== node.getAttribute('data-go')) old.replaceWith(node)
      else syncPanel(old, node)
    } else if (old.nodeValue !== node.nodeValue) old.nodeValue = node.nodeValue
  })
}
export function panels(
  s: State,
  h: {
    close: () => void
    play: () => void
    leave: () => void
    toast: (t: string, k?: number) => void
    audio: (k: number) => void
    reset: () => void
    gaming: () => boolean
  },
) {
  const p = s.ps[0],
    pf = store.prefs,
    modal = $('modal')
  let page = '',
    id = 0,
    level = 0,
    sel: number[] = [],
    trade = false,
    step = 0,
    filter = -1,
    out: Awaited<ReturnType<typeof card>> | undefined,
    yes = false,
    listen = -1
  let prevContent = '',
    hold = 0
  function close() {
    if (out) URL.revokeObjectURL(out.url)
    out = undefined
    modal.innerHTML = ''
    page = ''
    hold = 0
    listen = -1
    sel = []
    h.close()
  }
  function open(name: string, n = 0, keep = false) {
    $('toast').replaceChildren()
    h.reset()
    hold = 0
    listen = -1
    page = name
    id = n
    yes = false
    if (!keep) sel = []
    if (page === 'book' && !keep) filter = -1
    if (page === 'help') step = 0
    if (page === 'pawn' || page === 'swap') trade = page === 'swap'
    render(true)
  }
  function tile(a: Item, shop = false) {
    const v = cast[a.k],
      busy = contested(s, a) || active(p, a)
    return btn(
      shop ? 'select:' + a.uid : 'item:' + a.uid,
      face(a.k) +
        '<b>' +
        v.name +
        '</b><small>' +
        coinOf(a.k) +
        short(rate(s, p, a)) +
        ' Wen/s</small><small>' +
        coinOf(a.k) +
        short(sale(a)) +
        ' Wen</small>' +
        progress(a) +
        '<span class="tag">' +
        (shop ? source(a) : a.slot >= 0 ? a.slot + 1 : source(a)) +
        (busy ? ' ◆' : pinned(p, a) ? ' ★' : '') +
        '</span>',
      'tile ' + (sel.includes(a.uid) ? 'picked' : ''),
      shop && (busy || (trade && v.tier > 4)),
    )
  }
  function info(a: Item) {
    const v = cast[a.k]
    return (
      '<div class="detail">' +
      face(a.k) +
      '<div>' +
      badge(a.k) +
      ' ' +
      coinOf(a.k) +
      v.coin +
      '<h3>' +
      v.name +
      '</h3>' +
      short(rate(s, p, a)) +
      ' Wen/s · Sell ' +
      sale(a) +
      ' Wen<small>' +
      source(a) +
      ' · ' +
      progress(a) +
      (a.safe > s.t ? ' · Protected ' + time(a.safe - s.t) : '') +
      (a.edition ? ' · #' + a.edition : '') +
      '</small></div></div>'
    )
  }
  function buy(label: string, n: bigint, cmd: string, off = false) {
    return p.bank < n && p.bank + p.pile >= n
      ? btn('collect', 'Collect ' + cash(p.pile), 'yellow')
      : btn(
          cmd,
          off ? label + ' · Go home' : p.bank < n ? 'Need ' + cash(n - p.bank) + ' more' : label,
          'lime',
          p.bank < n || off,
        )
  }
  function contents(): string {
    const homeNow = atHome(p),
      bank = p.bank,
      banked = cash(bank),
      a = p.items.find((a) => a.uid === id),
      atShop = dist(p, shop) <= 2.2
    const shopItems = p.items.filter((a) => a.slot !== -2).sort((a, b) => sale(b) - sale(a))
    const chosen = shopItems.filter((a) => sel.includes(a.uid))
    const away = homeNow
      ? ''
      : btn(
          'goBase:0',
          icon('Navigation') + ' Return home · ' + Math.ceil(dist(p, home(0))) + ' m',
          'wide blue',
        )
    switch (page) {
      case 'help': {
        const steps = [
          [
            'Grab and climb',
            touchUI()
              ? 'Run with the stick. Tap the hand beside a creature. When the siren sounds, climb the striped steps onto a green candle.'
              : 'Move with WASD or arrows. Drag to look. Press E near a creature. When the siren sounds, get up the nearest striped stairs and stay until the tail clears.',
            1,
          ],
          [
            'Place and collect',
            touchUI()
              ? 'Run home to your blue stripe. Tap the hand to place. Tap your Wen to collect.'
              : 'Return to the blue stripe at your base. Press E to place. Bank the pile with F. Buy upgrades at Home or trade three of a tier at the Pawn Shop.',
            6,
          ],
          [
            'Hold to Yoink',
            touchUI()
              ? 'Stand on a rival pad. Hold the hand until the ring fills. Run home before you get tagged.'
              : 'Climb to a rival spot. Hold E for 1.5, 2.25 or 3 seconds from ground to top. Sprint back to your stripe before the owner tags you.',
            10,
          ],
          [
            'Defend your bags',
            touchUI()
              ? 'Lock at home or run into the thief to rescue your brainrot.'
              : 'Press L for Diamond Lock or touch the thief. Collect Waiting For A Tweet Cheese, Foundation Sold Noodles and 975,000 Wen for your first Next Cycle.',
            14,
          ],
        ]
        const [title, line, k] = steps[step]
        return (
          '<div class="center">' +
          face(+k, 'heroFace') +
          '<h3>' +
          (step + 1) +
          '/4 · ' +
          title +
          '</h3><p>' +
          line +
          '</p><p class="tip">' +
          (touchUI()
            ? 'Drag the stick. Tap the hand to interact, double chevron to jump. Drag the street to look.'
            : 'Space jumps · Q recenters · T toggles Auto') +
          '</p></div><div class="actions">' +
          (step ? btn('backHelp', 'Back') : '') +
          btn('exitHelp', h.gaming() ? 'Back to town' : 'Back') +
          btn('nextHelp', step === 3 ? 'Got it' : 'Next ' + icon('ArrowRight'), 'lime') +
          '</div>'
        )
      }
      case 'pause':
        return (
          '<p>Positions and active clocks are saved. Prices will warm up again.</p>' +
          btn('play', icon('Play') + ' Resume', 'wide lime')
        )
      case 'restore':
        return '<p>Rebuilding the street…</p>' + btn('retryGPU', 'Retry low quality', 'wide')
      case 'menu':
        return (
          '<div class="menuGrid">' +
          [
            ['close', 'Resume'],
            ['home', 'Base & shop'],
            ['upgrade', 'Upgrades'],
            ['pawn', 'Pawn Shop'],
            ['cycle', 'Next Cycle'],
            ['gift', 'Airdrop · ' + time(18000 - (s.t % 18000))],
            ['market', 'Live market'],
            ['recenter', 'Recenter camera'],
            ['mute', pf.mute ? 'Unmute' : 'Mute'],
            ['auto', s.auto ? 'Stop Auto' : 'Auto run'],
            ['scores', 'Standings'],
            ['book', 'Collection'],
            ['help', 'How to play'],
            ['settings', 'Settings'],
            ['leave', 'Title screen'],
          ]
            .map(([k, n]) => btn(k, n, k === 'close' ? 'lime' : ''))
            .join('') +
          '</div>'
        )
      case 'settings':
        return (
          '<div class="tip">' +
          practice +
          '<br>Owned = practice. Real ownership comes later.' +
          '</div><div class="actions">' +
          btn('close', h.gaming() ? 'Resume' : 'Back', 'lime') +
          btn('help', 'How to play') +
          btn('bind', 'Controls') +
          '</div>' +
          row(
            'Sound',
            btn('set:mute', icon(pf.mute ? 'VolumeX' : 'Volume2') + (pf.mute ? 'Muted' : 'On')),
          ) +
          (['volume', 'music', 'effects', 'voice', 'sens'] as const)
            .map((k) =>
              row(
                k === 'sens' ? 'Look sensitivity' : k[0].toUpperCase() + k.slice(1),
                '<input aria-label="' +
                  k +
                  '" type="range" data-setting="' +
                  k +
                  '" min="' +
                  (k === 'sens' ? 0.5 : 0) +
                  '" max="' +
                  (k === 'sens' ? 2 : 100) +
                  '" step="' +
                  (k === 'sens' ? 0.1 : 1) +
                  '" value="' +
                  pf[k] +
                  '"><output>' +
                  pf[k] +
                  '</output>',
              ),
            )
            .join('') +
          row(
            'Graphics',
            ['Auto', 'High', 'Low']
              .map((q) => btn('quality:' + q, q, pf.quality === q ? 'active' : ''))
              .join(''),
          ) +
          row(
            'Text size',
            [100, 125, 150]
              .map((q) => btn('scale:' + q, q + '%', pf.scale === q ? 'active' : ''))
              .join(''),
          ) +
          Object.entries({
            reduce: 'Reduced motion',
            captions: 'Captions',
            shake: 'Camera shake',
            flash: 'Flashes',
            contrast: 'High contrast',
            mirror: 'Left-handed',
            big: 'Larger touch controls',
            invert: 'Invert Y',
          })
            .map(([k, v]) =>
              row(
                v,
                btn(
                  'set:' + k,
                  pf[k as keyof typeof pf] ? 'On' : 'Off',
                  pf[k as keyof typeof pf] ? 'active' : '',
                ),
              ),
            )
            .join('') +
          '<div class="actions">' +
          btn('reset', 'Restore defaults') +
          (h.gaming() ? btn('leave', 'Return to title · ' + p.score + ' pts', 'red') : '') +
          '</div>'
        )
      case 'bind':
        if (touchUI()) return controlsCopy() + btn('settings', 'Back')
        return (
          btn('settings', 'Back') +
          '<p>Choose a binding and press a key or gamepad button. Conflicts swap.</p>' +
          settingsLabels
            .map((n, i) =>
              row(
                n,
                btn('bindkey:' + i, listen === i ? 'Press key…' : alias(i)) +
                  (i >= 4
                    ? btn('bindpad:' + i, listen === i + 20 ? 'Press pad…' : 'Pad ' + pf.buttons[i - 4])
                    : ''),
              ),
            )
            .join('')
        )
      case 'home': {
        const open = rules.padCap(p.up[2])
        const best = p.items.filter((a) => a.slot === -1).sort((a, b) => sale(b) - sale(a))[0],
          low = p.items.filter((a) => a.slot >= 0).sort((a, b) => sale(a) - sale(b))[0]
        const tip =
          best && (!low || sale(best) > sale(low) || free(s, p) >= 0)
            ? btn(
                'item:' + best.uid,
                'Bench ↑ ' +
                  cast[best.k].name +
                  ' · ' +
                  (free(s, p) >= 0 ? 'Place on a free pad' : 'Swap for ' + cast[low.k].name),
                'wide lime',
              )
            : ''
        return (
          away +
          tip +
          row(
            'Base value · ' + short(value(p)) + ' Wen',
            btn('shareBase', icon('Share2', 18) + ' Share', 'blue'),
            clock(s, p) +
              (s.t < 36000 ? ' · Shield ' + time(36000 - s.t) : '') +
              (s.crown === 0 ? ' · Bounty +25%' : ''),
          ) +
          '<p class="ownHint">Top floor = 3.0 s to steal. Hold a spot to own it. Owned = practice. Real ownership comes later.</p><h3>Printing · ' +
          short(income(s, p)) +
          ' Wen/s</h3><small>Tap a creature for Send It, insurance or Cold Wallet. ★ marks a Cycle ingredient.</small><div class="grid pads">' +
          Array.from({ length: 12 }, (_, j) => {
            const a = p.items.find((a) => a.slot === j),
              v = s.ps.some((b) => b.bag.some((a) => a.from === 0 && a.slot === j))
            return a
              ? tile(a)
              : btn(
                  'upgrade',
                  (j < open ? icon(v ? 'ShieldAlert' : 'ArrowDownToLine') : icon('LockKeyhole')) +
                    '<small>' +
                    (j < open ? (v ? 'Reserved' : 'Empty') : 'Pad ' + (j + 1)) +
                    '</small>',
                  'tile locked',
                  j < open,
                )
          }).join('') +
          '</div>' +
          [-2, -1]
            .map((slot) => {
              const items = p.items.filter((a) => a.slot === slot)
              return (
                '<h3>' +
                (slot === -2 ? 'Cold Wallet · ' + items.length + '/2' : 'Bench · ' + items.length) +
                '</h3><small>' +
                (slot === -2 ? 'Safe from Yoinks · earns 50%' : 'Overflow only · earns nothing') +
                '</small><div class="grid">' +
                items.map((a) => tile(a)).join('') +
                '</div>'
              )
            })
            .join('') +
          '<div class="actions">' +
          btn('cycle', 'Next Cycle', 'yellow') +
          btn('pawn', 'Pawn Shop') +
          '</div>'
        )
      }
      case 'upgrade':
        return (
          away +
          tracks
            .map((name, j) => {
              const rank = p.up[j],
                cost = price(p, j),
                effect = (n: number) =>
                  [
                    (7 + n * 0.7).toFixed(1) + ' m/s',
                    n ? 1 + n + ' riders' : '1 rider',
                    rules.padCap(n) + ' spots',
                    rules.lockSecs(p.up[2], n) + 's',
                    radius[n] + ' m',
                  ][j]
              return row(
                icon((['Footprints', 'Layers', 'House', 'LockKeyhole', 'Target'] as const)[j]) +
                  ' ' +
                  (j === 2 ? floorTitle(rank) : name) +
                  ' · ' +
                  rank +
                  '/' +
                  caps[j],
                rank >= caps[j]
                  ? '<b>MAX</b>'
                  : buy(cost.toLocaleString('en-US') + ' Wen', wen(cost), 'upgradeBuy:' + j, !homeNow),
                effect(rank) +
                  (rank < caps[j]
                    ? ' → ' +
                      effect(rank + 1) +
                      (bank >= wen(cost) ? ' · leaves ' + cash(bank - wen(cost)) : '')
                    : ''),
              )
            })
            .join('')
        )
      case 'skins':
        return (
          away +
          '<p>' +
          p.total +
          ' lifetime points. No performance enhancement. Allegedly.</p>' +
          skins
            .map((name, j) =>
              row(
                '<i class="skins" style="background:' +
                  ['#ef423d', '#b34aea', '#ffbc21', '#75fa32', '#ff80c5', '#b9bed1'][j] +
                  '"></i> ' +
                  name,
                btn(
                  'skin:' + j,
                  p.skin === j
                    ? 'Equipped'
                    : p.total >= thresholds[j]
                      ? 'Equip'
                      : thresholds[j] + ' pts',
                  p.skin === j ? 'active' : '',
                  !homeNow || p.total < thresholds[j],
                ),
              ),
            )
            .join('')
        )
      case 'item':
      case 'send':
      case 'cover': {
        if (!a) return '<p>This creature left the building.</p>' + btn('home', 'Back')
        const q = s.feed[cast[a.k].coin],
          last = q?.at(-1),
          order = p.order,
          eligible = homeNow && q?.length >= 61 && !order && p.sendReady <= s.t && !contested(s, a)
        let content = info(a) + away
        if (page === 'cover')
          return (
            content +
            '<p>Pay ' +
            printed(a) * 8 +
            ' Wen for 5 minutes. A confirmed theft pays ' +
            sale(a) +
            ' Wen. No payout for sale, Moonswap, Next Cycle or liquidation.</p>' +
            buy('Buy Rug Insurance', wen(printed(a) * 8), 'insure:' + id, !homeNow)
          )
        if (page === 'send')
          return (
            content +
            '<p>' +
            level +
            '× for 120 eligible seconds. ' +
            short(level * rate(s, p, a)) +
            ' Wen/s. It can leave. It has legs.</p><div class="tip">' +
            coinOf(a.k) +
            'Entry USD ' +
            (last ? formatPrice(last.price) : '—') +
            '<br>LIQUIDATED at or below USD ' +
            (last ? formatPrice(last.price * (1 - 0.01 / level)) : '—') +
            ' (−' +
            1 / level +
            '%). Anyone can catch it.</div><div class="actions">' +
            btn('item:' + id, 'Cancel') +
            btn('sendNow:' + id, 'Confirm ' + level + '×', 'red', !eligible) +
            '</div>'
          )
        if (a.slot < 0)
          return (
            content +
            '<p>Place on an open pad or exchange with a settled earner.</p>' +
            btn('move:0', 'Place on pad', 'lime', free(s, p) < 0 || !homeNow) +
            '<div class="grid">' +
            p.items
              .filter((v) => v.slot >= 0)
              .map((v) =>
                btn(
                  'move:' + v.uid,
                  face(v.k) + 'Swap · ' + source(v),
                  'tile',
                  !homeNow || active(p, v) || contested(s, v),
                ),
              )
              .join('') +
            '</div>' +
            btn('home', 'Back')
          )
        if (active(p, a) && order?.armedAt)
          return (
            content +
            '<p>Armed · Waiting for the first new price. Extra Wen unlocks after 120 live seconds. A drop of ' +
            1 / order.lev +
            '% costs the brainrot.</p>'
          )
        if (active(p, a) && order) {
          const line = order.entry.price * (1 - 0.01 / order.lev)
          content +=
            '<div class="tip">Send It ' +
            order.lev +
            '× · ' +
            order.left +
            's<br>' +
            coinOf(a.k) +
            'Entry USD ' +
            formatPrice(order.entry.price) +
            '<br>Now USD ' +
            (last ? formatPrice(last.price) : '—') +
            ' · Liquidation USD ' +
            formatPrice(line) +
            '<br>' +
            (q?.length >= 61
              ? ((last!.price / line - 1) * 100).toFixed(3) + '% above line'
              : 'Waiting for fresh prices. Base income continues.') +
            '</div>'
        } else {
          content +=
            '<h3>Send It</h3><small>' +
            (!last
              ? 'Waiting for a live price · Base income continues'
              : last.closed
                ? 'market closed'
                : q.length < 61
                  ? 'Warming up · ' + (61 - q.length) + 's to go'
                  : order
                    ? 'One active contract at a time'
                    : p.sendReady > s.t
                      ? 'Cooldown ' + time(p.sendReady - s.t)
                      : coinOf(a.k) + 'USD ' + formatPrice(last.price) + ' · earn more or run for it') +
            '</small><div class="actions">' +
            [2, 5, 10]
              .map((n) => btn('leverage:' + n, n + '× · −' + 1 / n + '%', 'yellow', !eligible))
              .join('') +
            '</div>'
        }
        return (
          content +
          '<h3>Protection</h3><div class="actions">' +
          btn(
            'cover:' + id,
            isOwned(a)
              ? 'Owned · steal-proof'
              : a.policy > s.t
                ? 'Insured ' + time(a.policy - s.t)
                : 'Rug Insurance · ' + printed(a) * 8,
            'blue',
            !homeNow || isOwned(a) || a.policy > s.t,
          ) +
          btn(
            'store:' + id,
            'Cold Wallet · 50%',
            '',
            !homeNow || active(p, a) || p.items.filter((v) => v.slot === -2).length >= 2,
          ) +
          '</div><div class="actions">' +
          btn('home', 'Back to base') +
          btn('pawn', 'Pawn Shop') +
          '</div>'
        )
      }
      case 'cycle': {
        if (p.r >= 10) return '<h3>All ten cleared. Touch grass?</h3>'
        const cost = cardCost[p.r],
          need = needed(p)
        return (
          away +
          '<h3>R' +
          (p.r + 1) +
          ' · ×' +
          (1.5 ** (p.r + 1)).toFixed(2) +
          ' production</h3>' +
          row(
            'Banked ' + banked,
            'Goal ' + cost.toLocaleString('en-US') + ' Wen',
            'Shortfall ' + short(Math.max(0, cost - amt(bank))) + ' Wen',
          ) +
          [...new Set(need)]
            .map((k) =>
              row(
                face(k) + ' ' + cast[k].name,
                btn('pin:' + k, icon('MapPin', 17) + ' ' + zones[cast[k].tier]),
                p.items.filter((a) => a.k === k && !a.edition).length +
                  ' / ' +
                  need.filter((v) => v === k).length +
                  ' in base',
              ),
            )
            .join('') +
          '<p class="tip">Reset all Wen, upgrades, creatures, policies and contracts. Keep Collection, score, skins and timers. Empty your hands and resolve raids first.</p>' +
          btn('cycleHold', 'Hold 1s · Next Cycle', 'wide holdbtn', !canCycle(s, p))
        )
      }
      case 'gift':
        return (
          '<div class="center">' +
          face(p.lastGift, 'heroFace') +
          '<h3>Last Airdrop · ' +
          cast[p.lastGift].name +
          '</h3><p>' +
          coinOf(p.lastGift) +
          cast[p.lastGift].base +
          ' Wen/s · ' +
          cast[p.lastGift].base * 40 +
          ' Wen</p><h3>Next drop in ' +
          time(18000 - (s.t % 18000)) +
          '</h3>Delivered automatically. No gas. No forms.</div>' +
          tiers.map((v, j) => row(v, [52, 28, 15, 5, 0, 0, 0, 0][j] + '%')).join('') +
          '<small>Welcome draw · 80% Common / 20% Rare</small>'
        )
      case 'book':
        return (
          '<h3>' +
          p.seen.length +
          '/64 discovered · Choose a tier</h3><div class="tabs bookTabs">' +
          ['All', ...tiers]
            .map((v, i) => btn('filter:' + (i - 1), v, filter === i - 1 ? 'active' : ''))
            .join('') +
          '</div><div class="grid">' +
          cast
            .map((c, k) =>
              !k || (filter >= 0 && filter !== c.tier)
                ? ''
                : btn(
                    'detail:' + k,
                    (c.tier === 6 && !p.seen.includes(k) ? face(k).replace(c.name, '???') : face(k)) +
                      '<b>' +
                      (p.seen.includes(k) || c.tier !== 6 ? c.name : '???') +
                      '</b>' +
                      badge(k),
                    'tile ' + (p.seen.includes(k) ? 'found' : c.tier === 6 ? 'unknown' : 'preview'),
                  ),
            )
            .join('') +
          '</div><h3>Limited editions</h3>' +
          [16, 17]
            .map((k, j) =>
              row(
                cast[k].name,
                p.editions.filter((e) => e.startsWith('0' + (j + 1))).join(' ') || '—',
                date(eventOne + j * 604800000) + ' · 18:00 UTC',
              ),
            )
            .join('')
        )
      case 'detail': {
        const c = cast[id],
          seen = p.seen.includes(id),
          owned = p.items.filter((a) => a.k === id)
        return (
          '<div class="center">' +
          (seen || c.tier !== 6
            ? '<div id="turntable" data-id="' + id + '"></div>'
            : face(id, 'heroFace unknown').replace(c.name, '???')) +
          '<h3>' +
          (seen || c.tier !== 6 ? c.name : '???') +
          '</h3>' +
          badge(id) +
          ' · ' +
          zones[c.tier] +
          (seen || c.tier !== 6
            ? '<p>' +
              logo(c.coin) +
              c.coin +
              ' · ' +
              c.base +
              ' Wen/s base · ' +
              c.base * 40 +
              ' Wen sale</p><p>In base ' +
              owned.length +
              ' · ' +
              short(owned.reduce((v, a) => v + rate(s, p, a), 0)) +
              ' Wen/s · Times yoinked ' +
              (p.yoinks[id] || 0) +
              '</p>' +
              btn('chant:' + id, icon('Volume2') + ' “' + c.line + '”')
            : '') +
          '</div><div class="actions">' +
          ico('detail:' + (id === 1 ? 64 : id - 1), 'Previous', 'ChevronLeft') +
          btn('bookBack', 'Back') +
          (c.tier === 6 && !seen ? '' : btn('pin:' + id, 'Pin route', 'lime')) +
          ico('detail:' + ((id % 64) + 1), 'Next', 'ChevronRight') +
          '</div>'
        )
      }
      case 'pawn':
      case 'swap':
      case 'confirm': {
        const z = chosen.length ? cast[chosen[0].k].tier : 0
        const feeUnits = fee(chosen),
          cost = amt(feeUnits),
          sumRate = chosen.reduce((n, a) => n + rate(s, p, a), 0)
        const amount =
          Math.floor(cost) +
          (Number(feeUnits % 3686400n) ? (feeUnits % 3686400n === 1228800n ? '⅓' : '⅔') : '')
        const text = trade
          ? 'Moonswap · ' + amount + ' Wen'
          : 'Sell · ' +
            (chosen.length ? coinOf(chosen[0].k) : '') +
            '+' +
            (chosen.length ? sale(chosen[0]) : 0) +
            ' Wen'
        const warn = affected(p, chosen)
        const quote = chosen.length
          ? '<div class="tip">' +
            chosen.map((a) => coinOf(a.k)).join('') +
            (sumRate ? '−' : '') +
            short(sumRate) +
            ' Wen/s · Balance ' +
            short(amt(bank) + (trade ? -cost : sale(chosen[0]))) +
            ' Wen' +
            (warn ? '<br>★ Cycle ingredient · ' + warn : '') +
            '</div>'
          : ''
        if (page === 'confirm')
          return (
            '<div class="center">' +
            chosen.map((a) => face(a.k, 'heroFace')).join('') +
            '<h3>' +
            text +
            '</h3></div>' +
            quote +
            '<div class="actions">' +
            btn('backTrade', 'Back') +
            btn(
              'commit',
              warn && !yes ? 'Use pinned copies' : 'Confirm ' + (trade ? 'Moonswap' : 'sale'),
              'lime',
              !atShop || chosen.length !== (trade ? 3 : 1),
            ) +
            '</div>'
          )
        return (
          (!atShop
            ? btn(
                'goShop',
                icon('Navigation') + ' Find Pawn Shop · ' + Math.ceil(dist(p, shop)) + ' m',
                'wide blue',
              )
            : '') +
          (trade
            ? '<p>Three of one tier → one better bag. Three Mythics make a Whale. Insider and Genesis are event finds.</p><div class="row">' +
              [0, 1, 2]
                .map((j) =>
                  chosen[j] ? btn('select:' + chosen[j].uid, face(chosen[j].k)) : btn('', '+', '', true),
                )
                .join('') +
              '</div>' +
              (chosen.length
                ? groups[z + 1]
                    .map((k) =>
                      row(
                        face(k) + ' ' + cast[k].name,
                        '1 in ' + groups[z + 1].length,
                        coinOf(k) + cast[k].base + ' Wen/s · ' + cast[k].base * 40 + ' Wen',
                      ),
                    )
                    .join('')
                : '')
            : '<p>Sell at 40× base income. Withdraw Cold Wallet copies first.</p>') +
          '<div class="grid shopgrid">' +
          shopItems.map((a) => tile(a, true)).join('') +
          '</div><div class="sticky">' +
          quote +
          buy(
            chosen.length === (trade ? 3 : 1)
              ? text
              : trade
                ? 'Select ' + (3 - chosen.length) + ' more ' + (chosen.length ? tiers[z] : 'creatures')
                : 'Select a creature',
            trade ? feeUnits : 0n,
            'review',
            !atShop || chosen.length !== (trade ? 3 : 1),
          ) +
          '</div>'
        )
      }
      case 'reveal':
        return (
          '<div class="center reveal"><div class="reel"><div>' +
          [...groups[cast[id].tier], ...groups[cast[id].tier], id]
            .map((k) => face(k, 'heroFace'))
            .join('') +
          '</div></div>' +
          '<h3>' +
          cast[id].name +
          '</h3>' +
          badge(id) +
          '<p>Three went in. One came out with a better job.</p>' +
          btn('pawn', 'Done', 'lime') +
          '</div>'
        )
      case 'season': {
        const end = seasonStart + (s.seasonId + 1) * seasonLength
        return (
          '<div class="tip">Season ' +
          (s.seasonId + 1) +
          ' · ends ' +
          date(end) +
          ' UTC<br>Yoink +100 · Defend +60 · Owned +250 · Escape +25</div><p>Local practice · 14 days · no prizes</p>' +
          [...s.ps]
            .sort((a, b) => seasonPoints(b) - seasonPoints(a) || a.i - b.i)
            .map((b, i) =>
              row(
                '#' + (i + 1) + ' ' + names[b.i] + (s.crown === b.i ? ' ♛ Bounty' : ''),
                '<b>' + short(seasonPoints(b)) + ' pts</b>',
                b.season.map((v, j) => v + ' ' + ['Yoink', 'defend', 'Owned', 'escape'][j]).join(' · '),
              ),
            )
            .join('') +
          '<p>Owned = practice. Real ownership comes later.</p>'
        )
      }
      case 'scores':
        return (
          '<div class="tip">+35 pts per Crash ridden out · +15 per bag · +50 Mega</div><div class="tip">♛ Richest base · ' +
          (names[s.crown] || 'Pending') +
          ' · Yoink for +25% of sale price</div><div class="scores">' +
          ranking(s)
            .map((b, i) =>
              btn(
                'base:' + b.i,
                '<b>#' +
                  (i + 1) +
                  '</b><span class="grow">' +
                  (s.crown === b.i ? '♛ ' : '') +
                  names[b.i] +
                  '<small>R' +
                  b.r +
                  ' · ' +
                  b.deliveries +
                  ' placed · ' +
                  b.steals +
                  ' Yoinks · ' +
                  b.tags +
                  ' tags</small></span><span>' +
                  short(b.score) +
                  ' pts<small>' +
                  clock(s, b) +
                  '</small></span>',
                b.i ? '' : 'active',
              ),
            )
            .join('') +
          '</div>' +
          row('Your base · ' + short(value(p)) + ' Wen', btn('shareBase', 'Share'))
        )
      case 'base': {
        const b = s.ps[id]
        return (
          '<h3>' +
          names[id] +
          ' · ' +
          clock(s, b) +
          '</h3>' +
          row(
            short(income(s, b)) + ' Wen/s · ' + short(value(b)) + ' Wen',
            btn('goBase:' + id, 'Pin gate', 'blue'),
            (zones[zone(b)] || 'Plaza') +
              ' · ' +
              (b.route || 'Guarding') +
              (p.revenge[id] > s.t ? ' · Revenge ' + time(p.revenge[id] - s.t) : ''),
          ) +
          b.items
            .filter((a) => a.slot >= 0)
            .map((a) =>
              row(
                face(a.k) + ' ' + cast[a.k].name,
                short(rate(s, b, a)) + ' Wen/s',
                coinOf(a.k) +
                  sale(a) +
                  ' Wen · ' +
                  progress(a) +
                  ' · ' +
                  (a.safe > s.t ? 'Protected ' + time(a.safe - s.t) : 'On pad'),
              ),
            )
            .join('') +
          btn('scores', 'All rivals')
        )
      }
      case 'local':
        return (
          '<p>Projected #' +
          (store.history.filter((v) => v.score >= p.score).length + 1) +
          ' · ' +
          short(p.score) +
          ' points</p>' +
          (store.history
            .map((v, i) =>
              row(
                '#' + (i + 1) + ' You ' + (v.auto ? '· Auto' : ''),
                short(v.score) + ' pts',
                date(v.date) +
                  ' · ' +
                  time(v.duration) +
                  ' · R' +
                  v.cycle +
                  ' · ' +
                  v.deliveries +
                  ' placed · ' +
                  v.steals +
                  ' Yoinks · ' +
                  v.tags +
                  ' tags',
              ),
            )
            .join('') || 'Return to the title to bank your first run.')
        )
      case 'wars': {
        const sum = Object.values(s.wars).reduce((n, w) => n + w.sum, 0n)
        const list = [...coins].sort(
          (a, b) =>
            Number((s.wars[b]?.sum || 0n) - (s.wars[a]?.sum || 0n)) ||
            count(s.wars[b]?.seats) - count(s.wars[a]?.seats) ||
            a.localeCompare(b),
        )
        function count(n = 0) {
          return n.toString(2).replaceAll('0', '').length
        }
        return (
          '<h3>This town · you + 7 bots</h3><small>Weekly production · Mondays 00:00 UTC</small>' +
          list
            .map((c, j) => {
              const w = s.wars[c],
                n = w?.sum || 0n,
                delta = s.lastRank.indexOf(c)
              return row(
                j + 1 + '. ' + logo(c) + c + ' · ' + cash(n),
                btn(
                  'war:' + coins.indexOf(c),
                  (sum ? ((Number(n) * 100) / Number(sum)).toFixed(1) + '%' : '—') +
                    icon('ChevronRight', 16),
                ),
                'You ' +
                  cash(w?.mine || 0n) +
                  (delta >= 0 ? ' · Δ ' + (delta - j) : '') +
                  (id === coins.indexOf(c) + 1
                    ? '<br>' +
                      cast
                        .map((v, k) => (v.coin === c ? v.name + ' ' + cash(w?.by[k] || 0n) : ''))
                        .filter(Boolean)
                        .join(' / ')
                    : ''),
              )
            })
            .join('')
        )
      }
      case 'market':
        return (
          '<div class="tip">Rising coins earn 50% more. Falling coins earn 30% less. Send It needs a minute of live prices. If updates stop, boosts pause. Your base keeps earning.<br>Genesis · ' +
          (s.bigDay || s.dev ? 'Open' : 'Saturdays at 18:00 UTC or a 5% SOL move') +
          '</div>' +
          coins
            .map((c) => {
              const q = s.feed[c] || [],
                delta = change(q),
                x = mood(q),
                v = q.at(-1)
              return row(
                logo(c) + ' ' + c,
                '<span>' +
                  usd(v?.price) +
                  ' <b class="' +
                  (x < 1 ? 'down' : x > 1 ? 'up' : '') +
                  '">' +
                  (v?.closed ? 'market closed' : pct(delta)) +
                  '</b></span>',
                v?.closed
                  ? 'Closed · Normal income'
                  : !v
                    ? 'Waiting for a price'
                    : delta === null
                      ? 'Warming up · ' + Math.max(1, 61 - q.length) + 's to go'
                      : x > 1
                        ? 'Pumping · +50% income'
                        : x < 1
                          ? 'Dumping · −30% income'
                          : 'Steady · Normal income',
              )
            })
            .join('')
        )
      case 'receipt':
        return (
          s.receipts
            .map((r, i) =>
              row(
                names[r.i] + ' took ' + cast[r.k].name,
                btn('evidence:' + i, 'Post the evidence'),
                cast[r.k].base * 40 -
                  r.pay +
                  ' Wen lost · ' +
                  (r.tick + 5400 > s.t ? 'Revenge ' + time(r.tick + 5400 - s.t) : 'Ticket expired'),
              ),
            )
            .join('') || '<p>No losses. Suspiciously competent.</p>'
        )
      case 'share':
        return out
          ? '<img class="sharePic" alt="CRASHO share card" src="' +
              out.url +
              '"><p>' +
              out.caption +
              '</p><div class="actions">' +
              btn('shareNow', icon('Share2') + ' Share', 'blue') +
              btn('download', icon('Download') + ' Save PNG') +
              btn('copy', 'Copy text') +
              (id >= 0 ? btn('goBase:' + s.receipts[id].i, 'Get revenge', 'lime') : '') +
              '</div>'
          : 'Making receipts…'
    }
    return ''
  }
  function render(reset = false) {
    if (!page) return
    const cashBar =
      homePages.includes(page) ||
      ['cycle', 'pawn', 'swap', 'item', 'cover', 'confirm', 'send'].includes(page)
    const top = homePages.includes(page)
      ? tabs(homePages, page)
      : boards.includes(page)
        ? tabs(boards, page)
        : ['pawn', 'swap'].includes(page)
          ? '<div class="tabs">' +
            btn('pawn', 'Sell', !trade ? 'active' : '') +
            btn('swap', 'Moonswap', trade ? 'active' : '') +
            '</div>'
          : ''
    const markup =
      '<article class="sheet ' +
      ([
        'help',
        'settings',
        'item',
        'cover',
        'cycle',
        'send',
        'gift',
        'detail',
        'pause',
        'confirm',
        'reveal',
      ].includes(page)
        ? 'narrow'
        : '') +
      '" role="dialog" aria-modal="true" aria-label="' +
      heads[page] +
      '"><header><h2>' +
      heads[page] +
      '</h2>' +
      (page === 'pause' || page === 'restore' ? '' : ico('close', 'Close', 'X')) +
      '</header>' +
      top +
      (cashBar
        ? '<div class="headcash"><div class="money">' +
          coin +
          cash(p.bank) +
          '</div>' +
          btn('collect', 'Collect ' + cash(p.pile), 'yellow') +
          '</div>'
        : '') +
      '<div class="scroll">' +
      contents() +
      '</div></article>'
    if (markup === prevContent && !reset) return
    const pos = modal.querySelector('.scroll')?.scrollTop || 0,
      tab = modal.querySelector('.tabs')?.scrollLeft || 0,
      focused = (document.activeElement as HTMLElement)?.dataset.go
    prevContent = markup
    if (!reset && modal.firstElementChild) {
      const template = document.createElement('template')
      template.innerHTML = markup
      syncPanel(modal.firstElementChild, template.content.firstElementChild!)
    } else modal.innerHTML = markup
    if (reset) {
      modal
        .querySelector<HTMLElement>('.tabs .active')
        ?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
      if (page === 'pause') modal.querySelector<HTMLButtonElement>('button')?.focus()
    }
    if (!reset) {
      modal.querySelector('.scroll')!.scrollTop = pos
      const tabs = modal.querySelector('.tabs')
      if (tabs) tabs.scrollLeft = tab
    }
    if (focused && !reset)
      modal
        .querySelector<HTMLButtonElement>('[data-go="' + focused + '"]')
        ?.focus({ preventScroll: true })
  }
  async function run(raw: string) {
    const [cmd, key] = raw.split(':'),
      n = Number(key)
    if (cmd === 'close') {
      close()
      return
    }
    if (cmd === 'play' || cmd === 'exitHelp') {
      close()
      h.play()
      return
    }
    if (cmd === 'leave') {
      close()
      h.leave()
      return
    }
    if (cmd === 'nextHelp') {
      if (++step > 3) {
        close()
        h.play()
        return
      }
    } else if (cmd === 'backHelp') step = Math.max(0, step - 1)
    else if (cmd === 'bookBack') return open('book', 0, true)
    else if (cmd === 'filter') filter = n
    else if (cmd === 'war') id = id === n + 1 ? 0 : n + 1
    else if (cmd === 'chant') {
      h.audio(n)
      return
    } else if (cmd === 'bindkey' || cmd === 'bindpad') listen = n + (cmd === 'bindpad' ? 20 : 0)
    else if (cmd === 'select') {
      const a = p.items.find((a) => a.uid === n),
        b = p.items.find((a) => a.uid === sel[0])
      if (!trade) sel = [n]
      else if (sel.includes(n)) sel = sel.filter((x) => x !== n)
      else if (a && (!b || cast[b.k].tier === cast[a.k].tier) && sel.length < 3) sel.push(n)
      else h.toast('Pick three of the same rarity.')
    } else if (cmd === 'review') return open('confirm', 0, true)
    else if (cmd === 'backTrade') return open(trade ? 'swap' : 'pawn', 0, true)
    else if (cmd === 'commit') {
      if (
        !yes &&
        affected(
          p,
          p.items.filter((a) => sel.includes(a.uid)),
        )
      ) {
        yes = true
        render()
        return
      }
      if (!action(s, p, trade ? 'swap' : 'sell', sel[0], 0, sel))
        h.toast('Trade expired. Check your bags.')
      else if (trade) return open('reveal', s.notices.at(-1)!.k)
      return open(trade ? 'swap' : 'pawn')
    } else if (cmd === 'leverage') {
      level = n
      return open('send', id)
    } else if (['skin', 'store', 'move', 'insure', 'sendNow', 'upgradeBuy', 'collect'].includes(cmd)) {
      if (
        !action(
          s,
          p,
          cmd === 'sendNow' ? 'send' : cmd === 'upgradeBuy' ? 'upgrade' : cmd,
          cmd === 'move' ? id : n,
          cmd === 'move' ? n : level,
        )
      ) {
        h.toast('Check your balance, location or pad.')
        return
      }
      if (cmd === 'sendNow' || cmd === 'insure') return open('item', id)
      if (cmd === 'store' || cmd === 'move') return open('home')
    } else if (['goShop', 'goBase', 'pin'].includes(cmd)) {
      Object.assign(nav, {
        pin: cmd === 'pin' ? n : 0,
        base: cmd === 'goBase' ? n : -1,
        pawn: cmd === 'goShop',
      })
      close()
      return
    } else if (cmd === 'set' || cmd === 'quality' || cmd === 'scale' || cmd === 'reset') {
      if (cmd === 'reset') Object.assign(pf, structuredClone(defaults))
      else if (cmd === 'quality') pf.quality = key
      else if (cmd === 'scale') pf.scale = n
      else Object.assign(pf, { [key]: !pf[key as keyof typeof pf] })
      save(s)
    } else if (cmd === 'evidence' || cmd === 'shareBase') {
      const j = cmd === 'evidence' ? n : -1
      open('share', j)
      const file = await card(s, s.receipts[j])
      if (page !== 'share') {
        URL.revokeObjectURL(file.url)
        return
      }
      out = file
    } else if (out && (cmd === 'download' || cmd === 'shareNow')) {
      if (cmd === 'shareNow' && navigator.canShare?.({ files: [out.file] })) {
        try {
          await navigator.share({ files: [out.file], text: out.caption })
        } catch {}
      } else {
        const a = document.createElement('a')
        a.href = out.url
        a.download = out.file.name
        a.click()
      }
      return
    } else if (cmd === 'copy' && out) {
      try {
        await navigator.clipboard.writeText(out.caption)
        h.toast('Caption copied.')
      } catch {
        h.toast('Copy the caption above.')
      }
      return
    } else if (heads[cmd]) return open(cmd, n || 0)
    render()
  }
  function rebind(code: string | number) {
    if (listen < 0 || (typeof code === 'number') !== listen >= 20) return false
    const a: (string | number)[] = listen >= 20 ? pf.buttons : pf.keys,
      j = listen >= 20 ? listen - 24 : listen,
      b = a.indexOf(code)
    if (b >= 0) a[b] = a[j]
    a[j] = code
    listen = -1
    save(s)
    render()
    return true
  }
  function update(now: number) {
    if (hold) {
      const el = modal.querySelector<HTMLButtonElement>('.holdbtn')
      if (!el || !canCycle(s, p)) {
        hold = 0
        return
      }
      el.style.setProperty('--progress', Math.min(100, (now - hold) / 10) + '%')
      if (now - hold >= 1000) {
        hold = 0
        if (action(s, p, 'cycle')) close()
      }
    } else if (
      page &&
      page !== 'settings' &&
      page !== 'bind' &&
      page !== 'share' &&
      page !== 'reveal' &&
      s.t % 15 < 6
    )
      render()
  }
  return {
    open,
    run,
    close,
    update,
    rebind,
    get page() {
      return page
    },
    startHold() {
      if (page === 'cycle' && canCycle(s, p)) hold = performance.now()
    },
    stopHold() {
      hold = 0
      modal.querySelector<HTMLElement>('.holdbtn')?.style.removeProperty('--progress')
    },
  }
}
