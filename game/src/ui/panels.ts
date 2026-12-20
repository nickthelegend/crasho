import { lessonCard } from './lesson'
import { review } from './review'
import { clearLane } from './lane'
import { mood } from '../market/oracle'
import { practicePrice, marketPage } from './marketHud'
import {
  moonReveal,
  row,
  badge,
  collection,
  bankBar,
  upgrades,
  nameOf,
  priceButton,
  rankRow,
  scoreInfo,
} from './shared'
import { rules } from '@crasho/sdk'
import {
  active,
  amt,
  locked,
  atHome,
  cardCost,
  cast,
  caps,
  contested,
  dist,
  free,
  home,
  names,
  needed,
  zones,
  pinned,
  price,
  printed,
  ranking,
  rate,
  sale,
  shop,
  skins,
  thresholds,
  value,
  type Item,
  type Player,
  type State,
  owned as isOwned,
  seasonPoints,
} from '../game/state'
import { action, canCycle, fee } from '../game/economy'
import { coins } from '../market/accounts'
import { store, save, defaults } from '../save'
import { btn, ico, icon, type Icon } from './icons'
import { face, nav, $, alias } from './hud'
import { precisePrice, coinOf, logo, short, time } from './format'
import { card } from './cards'
const heads: Record<string, string> = {
  help: 'How to play',
  settings: 'Settings',
  display: 'Display',
  inputs: 'Controls',
  menu: 'Heist menu',
  home: 'Your base',
  upgrade: 'Upgrades',
  inventory: 'Inventory',
  lockInfo: 'Diamond Lock',
  rules: 'Match points',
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
  swap: 'Moonswap',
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
const homePages = ['home', 'inventory', 'skins', 'receipt'],
  boards = ['scores', 'season', 'local', 'wars']
const symbols: Record<string, Icon> = {
  settings: 'Volume2',
  display: 'Eye',
  inputs: 'Hand',
  home: 'House',
  inventory: 'PackageOpen',
  skins: 'Sparkles',
  receipt: 'Download',
  scores: 'Trophy',
  season: 'CalendarDays',
  local: 'UserRound',
  wars: 'Coins',
  pawn: 'Store',
  swap: 'Orbit',
}
const tabs = (list: string[], page: string) =>
  '<nav class="tabs iconTabs">' +
  list.map((k) => ico(k, heads[k], symbols[k], page === k ? 'active' : '')).join('') +
  '</nav>'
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
    swapInputs: number[] = [],
    sel: number[] = [],
    trade = false,
    step = 0,
    bindPage = 0,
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
    clearLane()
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
  function contents(): string {
    const at = atHome(p),
      shopOpen = dist(p, shop) <= 2.2,
      balance = amt(p.bank)
    const a = p.items.find((v) => v.uid === id)
    const back = ico('home', 'Your base', 'House')
    const navHome = at
      ? ''
      : btn(
          'goBase:0',
          icon('Navigation') + 'Return home · ' + Math.ceil(dist(p, home(0))) + ' m',
          'blue',
        )
    const grid = (html: string) => '<div class="lootGrid">' + html + '</div>'
    const center = (html: string) => '<div class="stage26">' + html + '</div>'
    const bag = (k: number) => face(k, 'heroFace') + '<h3>' + nameOf(k) + '</h3>' + badge(k)
    const stats = (k: number, r = cast[k].base) =>
      '<div class="numbers">' +
      coinOf(k) +
      short(r) +
      '/s ' +
      icon('Coins') +
      short(cast[k].base * 40) +
      '</div>'
    const cards = (items: Item[], pick = false) =>
      grid(
        items
          .map((v) => {
            const taken = active(p, v) || contested(s, v)
            const block =
              pick &&
              (taken ||
                (trade &&
                  (cast[v.k].tier >= 5 ||
                    (!sel.includes(v.uid) &&
                      (sel.length >= 3 ||
                        (!!sel.length &&
                          cast[p.items.find((a) => a.uid === sel[0])?.k || 0].tier !==
                            cast[v.k].tier))))))
            return btn(
              (pick ? 'select:' : 'item:') + v.uid,
              face(v.k) +
                '<b>' +
                icon(
                  block
                    ? 'LockKeyhole'
                    : pick
                      ? 'Coins'
                      : v.slot === -2
                        ? 'ShieldCheck'
                        : v.slot === -1
                          ? 'PackageOpen'
                          : 'Layers',
                  16,
                ) +
                (pick ? short(sale(v)) : v.slot >= 0 ? v.slot + 1 : '') +
                '</b>',
              'loot tier' + cast[v.k].tier + (sel.includes(v.uid) ? ' active' : ''),
              block,
            )
          })
          .join(''),
      )
    switch (page) {
      case 'help': {
        return center(
          lessonCard(step) +
            '<div class="actions">' +
            ico('backHelp', 'Back', 'ChevronLeft') +
            btn('nextHelp', step + 1 + '/4 ' + icon(step === 3 ? 'Play' : 'ChevronRight'), 'lime') +
            '</div>',
        )
      }
      case 'pause':
        return center(face(0, 'heroFace') + btn('play', icon('Play') + 'Resume', 'lime wide'))
      case 'restore':
        return center(icon('RotateCw', 72) + btn('retryGPU', 'Retry', 'wide lime'))
      case 'menu':
        return (
          '<div class="menuGrid">' +
          (
            [
              ['home', 'Base', 'House'],
              ['inventory', 'Inventory', 'PackageOpen'],
              ['pawn', 'Pawn Shop', 'Store'],
              ['book', 'Collection', 'BookOpen'],
              ['market', 'Market', 'TrendingUp'],
              ['scores', 'Standings', 'Trophy'],
              ['gift', 'Airdrop', 'Gift'],
              ['lockInfo', 'Lock', 'LockKeyhole'],
              ['upgrade', 'Upgrades', 'ArrowUpCircle'],
              ['recenter', 'Recenter', 'Compass'],
              ['help', 'Help', 'CircleHelp'],
              ['settings', 'Settings', 'Settings'],
              ['shareBase', 'Share', 'Share2'],
              ['leave', 'Title', 'ArrowLeft'],
            ] as const
          )
            .map(([k, label, symbol]) => btn(k, icon(symbol, 19) + label))
            .join('') +
          '</div>' +
          btn('close', icon('Play') + 'Resume', 'lime wide')
        )
      case 'settings':
      case 'display':
      case 'inputs': {
        const sound = page === 'settings',
          display = page === 'display'
        const control = (k: 'volume' | 'music' | 'effects' | 'voice' | 'sens', label: string) =>
          row(
            label,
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
          )
        const toggles = sound
          ? { captions: 'Captions' }
          : display
            ? { reduce: 'Reduce motion', shake: 'Shake', flash: 'Flashes', contrast: 'Contrast' }
            : { mirror: 'Left hand', big: 'Big buttons', invert: 'Invert Y · Practice' }
        return (
          tabs(['settings', 'display', 'inputs'], page) +
          (sound
            ? center(ico('set:mute', 'Sound', pf.mute ? 'VolumeX' : 'Volume2')) +
              control('volume', 'Volume') +
              control('music', 'Music') +
              control('effects', 'Effects') +
              control('voice', 'Voice')
            : display
              ? row(
                  icon('Eye'),
                  ['Auto', 'High', 'Low']
                    .map((q) => btn('quality:' + q, q, pf.quality === q ? 'active' : ''))
                    .join(''),
                ) +
                row(
                  icon('Maximize2'),
                  [100, 125, 150]
                    .map((q) => btn('scale:' + q, q + '%', pf.scale === q ? 'active' : ''))
                    .join(''),
                )
              : control('sens', 'Sensitivity') + btn('bind', icon('Hand') + 'Bindings', 'wide')) +
          '<div class="switchGrid">' +
          Object.entries(toggles)
            .map(([k, label]) =>
              btn(
                'set:' + k,
                icon(pf[k as keyof typeof pf] ? 'Check' : 'X', 16) + label,
                pf[k as keyof typeof pf] ? 'active' : '',
              ),
            )
            .join('') +
          '</div><div class="actions">' +
          ico('help', 'Help', 'CircleHelp') +
          ico('reset', 'Restore defaults', 'RotateCw') +
          btn('close', 'Done', 'lime') +
          '</div>'
        )
      }
      case 'bind':
        return (
          '<div class="bindingGrid"><header><b>Action</b><b>Keyboard</b><b>Controller</b></header>' +
          settingsLabels
            .map((label, i) => {
              if (Math.floor(i / 6) !== bindPage) return ''
              const symbol: Icon = (
                [
                  'ArrowUp',
                  'ArrowUp',
                  'ArrowLeft',
                  'ArrowRight',
                  'ChevronsUp',
                  'Hand',
                  'LockKeyhole',
                  'Coins',
                  'Compass',
                  'Bot',
                  'House',
                  'Orbit',
                  'BookOpen',
                  'Trophy',
                  'TrendingUp',
                  'Menu',
                ] as Icon[]
              )[i]
              return (
                '<div title="' +
                label +
                '">' +
                '<span>' +
                icon(symbol, 18) +
                ' ' +
                (i === 9 ? 'Auto' : label) +
                '</span>' +
                btn('bindkey:' + i, listen === i ? '…' : alias(i)) +
                (i >= 4
                  ? btn('bindpad:' + i, listen === i + 20 ? '…' : String(pf.buttons[i - 4]))
                  : '<span>—</span>') +
                '</div>'
              )
            })
            .join('') +
          '</div><div class="actions">' +
          ico('bindPage:' + ((bindPage + 2) % 3), 'Previous', 'ChevronLeft') +
          btn('inputs', 'Back · ' + (bindPage + 1) + '/3') +
          ico('bindPage:' + ((bindPage + 1) % 3), 'Next', 'ChevronRight') +
          '</div>'
        )
      case 'home':
      case 'upgrade':
        return (
          upgrades(p.up, caps, (i) => price(p, i), balance, at, 'upgradeBuy') +
          (page === 'upgrade'
            ? row(
                icon('Target') + ' Magnet ' + p.up[4] + '/4',
                priceButton('upgradeBuy:4', price(p, 4), !at || balance < price(p, 4), p.up[4] >= 4),
              )
            : '') +
          '<div class="actions">' +
          btn('cycle', icon('Orbit') + 'Cycle ' + (p.r + 1), 'blue') +
          btn('gift', icon('Gift') + 'Welcome draw', 'yellow') +
          '</div>' +
          btn('pawn', icon('Store') + 'Pawn Shop', 'wide lime')
        )
      case 'inventory':
        return cards(p.items) + navHome
      case 'skins':
        return grid(
          skins
            .map((name, i) =>
              btn(
                'skin:' + i,
                '<i style="background:' +
                  ['#ff6244', '#8640ef', '#ffbe28', '#58c352', '#ff74ab', '#9896ae'][i] +
                  '">' +
                  icon('House', 34) +
                  '</i>' +
                  name +
                  '<b>' +
                  icon(p.skin === i ? 'Check' : thresholds[i] > p.total ? 'LockKeyhole' : 'Trophy', 16) +
                  thresholds[i] +
                  '</b>',
                'loot',
                p.total < thresholds[i],
              ),
            )
            .join(''),
        )
      case 'lockInfo':
        return center(
          icon('LockKeyhole', 80) +
            '<h3>' +
            time(
              locked(s, p)
                ? Math.max(p.manual, p.robbed) - s.t
                : p.ready > s.t
                  ? p.ready - s.t
                  : rules.lockSecs(p.up[2], p.up[3]) * 60,
            ) +
            '</h3>' +
            priceButton('lockNow', 500, !at || locked(s, p) || p.ready > s.t || balance < 500) +
            navHome,
        )
      case 'item':
      case 'cover':
      case 'send': {
        if (!a) return center(icon('PackageOpen', 60) + back)
        const head = bag(a.k) + stats(a.k, rate(s, p, a)),
          q = s.feed[cast[a.k].coin],
          last = q?.at(-1),
          o = p.order
        const blocked = !at || contested(s, a),
          send = blocked || !!last?.closed || !(q?.length >= 61) || !!o || p.sendReady > s.t
        const premium = printed(a) * 8
        if (page === 'cover')
          return center(
            head +
              '<div class="numbers">' +
              icon('Clock3') +
              '5:00 ' +
              icon('ShieldCheck') +
              short(sale(a)) +
              '</div>' +
              priceButton(
                'insure:' + id,
                premium,
                blocked || balance < premium || isOwned(a) || a.policy > s.t,
              ) +
              btn('item:' + id, 'Back'),
          )
        const reason = !at
          ? 'Return home'
          : contested(s, a)
            ? 'Contested'
            : o
              ? 'Order active'
              : p.sendReady > s.t
                ? 'Cooldown ' + time(p.sendReady - s.t)
                : last?.closed
                  ? 'Market closed'
                  : !last
                    ? 'No quote'
                    : send
                      ? 'Warming up'
                      : ''
        if (page === 'send')
          return center(
            review({
              k: a.k,
              slot: a.slot,
              rate: rate(s, p, a),
              lev: level,
              boosted: rate(s, p, a) * level,
              entry: last?.price || 0,
              stop: (last?.price || 0) * (1 - 0.01 / level),
              blocked: reason,
              confirm: 'sendNow:' + id,
              cancel: 'item:' + id,
            }),
          )
        if (a.slot < 0)
          return center(
            head +
              navHome +
              btn(
                'move:0',
                icon(free(s, p) < 0 || !at ? 'LockKeyhole' : 'ArrowUp') + 'Place',
                'lime',
                free(s, p) < 0 || !at,
              ) +
              grid(
                p.items
                  .filter((v) => v.slot >= 0)
                  .map((v) =>
                    btn(
                      'move:' + v.uid,
                      face(v.k) + '⇄ ' + (v.slot + 1),
                      'loot',
                      !at || active(p, v) || contested(s, v),
                    ),
                  )
                  .join(''),
              ),
          )
        const protect = blocked || isOwned(a) || a.policy > s.t,
          cold = blocked || active(p, a) || p.items.filter((v) => v.slot === -2).length >= 2
        return center(
          head +
            navHome +
            (o && active(p, a)
              ? '<h3>' +
                icon('Rocket') +
                o.lev +
                '× · ' +
                o.left +
                's</h3>' +
                icon('TrendingDown') +
                '$' +
                precisePrice(o.entry.price * (1 - 0.01 / o.lev))
              : '<h3>' +
                icon('Rocket') +
                ' Send It</h3>' +
                (at && reason ? '<b>' + reason + '</b>' : '') +
                '<div class="actions">' +
                [2, 5, 10]
                  .map((l) =>
                    btn(
                      'leverage:' + l,
                      (send ? icon('LockKeyhole', 16) : '') + l + '×',
                      'yellow',
                      send,
                    ),
                  )
                  .join('') +
                '</div>') +
            '<div class="actions">' +
            btn(
              'cover:' + id,
              icon(protect ? 'LockKeyhole' : 'ShieldCheck') + 'Protect',
              'blue',
              protect,
            ) +
            btn('store:' + id, icon(cold ? 'LockKeyhole' : 'Wallet') + 'Cold Wallet', '', cold) +
            '</div>',
        )
      }
      case 'cycle':
        return center(
          icon('Orbit', 60) +
            (p.r >= 10
              ? icon('Check')
              : '<h3>' +
                icon('Coins') +
                short(cardCost[p.r]) +
                '</h3>' +
                grid(
                  [...new Set(needed(p))]
                    .map((k) =>
                      btn(
                        'pin:' + k,
                        face(k) +
                          icon('MapPin', 16) +
                          p.items.filter((v) => v.k === k && !v.edition).length +
                          '/' +
                          needed(p).filter((v) => v === k).length,
                        'loot',
                      ),
                    )
                    .join(''),
                ) +
                '<b>Reset · Bank · Upgrades · Creatures</b>' +
                btn(
                  'cycleHold',
                  icon(canCycle(s, p) ? 'Hand' : 'LockKeyhole') + 'Hold 1s',
                  'wide holdbtn',
                  !canCycle(s, p),
                )),
        )
      case 'gift':
        return center(
          face(p.lastGift, 'heroFace') +
            '<h3>' +
            icon('Clock3') +
            ' ' +
            time(s.nextDrop - s.t) +
            '</h3>' +
            btn('close', 'Done', 'lime wide'),
        )
      case 'book':
        return collection(p.seen, filter)
      case 'detail': {
        const seen = p.seen.includes(id)
        return center(
          (seen
            ? '<div id="turntable" data-id="' +
              id +
              '">' +
              face(id, 'heroFace') +
              '</div><h3>' +
              nameOf(id) +
              '</h3>' +
              stats(id) +
              ico('chant:' + id, 'Listen', 'Volume2')
            : '<span class="silhouette">' + face(id, 'heroFace') + '</span>') +
            badge(id) +
            '<div class="actions">' +
            ico('detail:' + (id === 1 ? 64 : id - 1), 'Previous', 'ChevronLeft') +
            btn('bookBack', 'Back') +
            (cast[id].tier >= 6 ? '' : btn('pin:' + id, 'Pin ' + zones[cast[id].tier], 'lime')) +
            ico('detail:' + ((id % 64) + 1), 'Next', 'ChevronRight') +
            '</div>',
        )
      }
      case 'pawn':
      case 'swap':
      case 'confirm': {
        const items = p.items.filter((v) => v.slot !== -2).sort((a, b) => sale(b) - sale(a)),
          chosen = items.filter((v) => sel.includes(v.uid))
        const cost = fee(chosen),
          blocked =
            !shopOpen ||
            chosen.length !== (trade ? 3 : 1) ||
            (trade && cost > p.bank) ||
            chosen.some((v) => active(p, v) || contested(s, v))
        const label =
          (trade ? 'Moonswap ' : 'Sell ') +
          icon('Coins', 18) +
          (trade ? short(amt(cost)) : chosen.length ? short(sale(chosen[0])) : 0)
        const warn = !!affected(p, chosen)
        if (page === 'confirm' && !trade && chosen.length === 1) {
          const v = chosen[0]
          return center(
            review({
              k: v.k,
              slot: v.slot,
              rate: v.slot < 0 ? 0 : rate(s, p, v),
              sale: sale(v),
              blocked: blocked ? (shopOpen ? 'Contested' : 'Visit shop') : '',
              warning: warn ? '<b>★ Cycle ingredient</b>' : '',
              confirm: 'commit',
              cancel: 'backTrade',
            }),
          )
        }
        if (page === 'confirm')
          return center(
            '<div class="tradeArt">' +
              chosen.map((v) => face(v.k)).join('') +
              '</div><h3>' +
              label +
              '</h3>' +
              (warn ? '<b>★ Cycle ingredient</b>' : '') +
              btn('commit', warn && !yes ? 'Use pinned copies' : 'Confirm', 'wide lime', blocked) +
              btn('backTrade', 'Back'),
          )
        return (
          (!shopOpen
            ? btn(
                'goShop',
                icon('Navigation') + 'Go to shop · ' + Math.ceil(dist(p, shop)) + ' m',
                'wide blue',
              )
            : '') +
          cards(items, true) +
          '<div class="sticky">' +
          btn(
            'review',
            (blocked ? icon('LockKeyhole', 18) : '') +
              label +
              (trade ? ' · ' + chosen.length + '/3' : ''),
            'wide lime',
            blocked,
          ) +
          '</div>'
        )
      }
      case 'reveal':
        return moonReveal(swapInputs, id, 'pawn', pf.reduce)
      case 'rules':
        return scoreInfo() + btn('scores', 'Back', 'wide')
      case 'scores':
      case 'season':
        return (
          page === 'scores' ? ranking(s) : [...s.ps].sort((a, b) => seasonPoints(b) - seasonPoints(a))
        )
          .map(
            (b, i) =>
              rankRow(
                i,
                b.i,
                names[b.i],
                short(page === 'scores' ? b.score : seasonPoints(b)),
                !b.i,
                'expand:' + (b.i + 1),
              ) +
              (id === b.i + 1
                ? row(icon('Coins') + short(value(b)), btn('base:' + b.i, icon('Eye') + 'Base'))
                : ''),
          )
          .join('')
      case 'base': {
        const b = s.ps[id]
        return center(
          '<h3>' +
            names[id].split(' ').slice(-2).join(' ') +
            '</h3>' +
            grid(
              b.items
                .filter((v) => v.slot >= 0)
                .map((v) => '<div class="loot">' + face(v.k) + short(rate(s, b, v)) + '/s</div>')
                .join(''),
            ) +
            btn('goBase:' + id, icon('Navigation') + Math.ceil(dist(p, home(id))) + ' m', 'wide lime'),
        )
      }
      case 'local':
        return (
          store.history
            .map(
              (v, i) =>
                rankRow(i, 0, '', short(v.score), false, 'expand:' + (i + 1)) +
                (id === i + 1
                  ? row(
                      new Date(v.date).toISOString().slice(0, 10),
                      icon('Clock3') + time(v.duration) + icon('Hand') + v.steals,
                    )
                  : ''),
            )
            .join('') || center(icon('Trophy', 70) + '—')
        )
      case 'wars':
        return (
          Object.entries(s.wars)
            .sort((a, b) => amt(b[1].sum - a[1].sum))
            .map(
              ([sym, w], i) =>
                btn('expand:' + (i + 1), '#' + (i + 1) + logo(sym) + short(amt(w.sum)), 'rank26') +
                (id === i + 1
                  ? row(icon('UserRound') + short(amt(w.mine)), icon('Users') + w.seats)
                  : ''),
            )
            .join('') || center(icon('Coins', 70) + '—')
        )
      case 'market':
        return marketPage(
          p.items
            .filter((v) => v.slot >= 0)
            .map((v) => {
              const coin = cast[v.k].coin,
                amount = rate(s, p, v)
              return { coin, rate: amount, neutral: amount / mood(s.feed[coin]) }
            }),
          p.bag.map((v) => cast[v.k].coin),
          (c) => practicePrice(c, s.feed[c]),
          id,
        )
      case 'receipt':
        return (
          s.receipts
            .map((r, i) =>
              row(
                face(r.k) + ' −' + short(cast[r.k].base * 40 - r.pay),
                ico('evidence:' + i, 'Share', 'Share2'),
              ),
            )
            .join('') || center(icon('Download', 65) + '—')
        )
      case 'share':
        return out
          ? '<img class="sharePic" alt="CRASHO" src="' +
              out.url +
              '"><div class="actions">' +
              ico('shareNow', 'Share', 'Share2') +
              ico('download', 'Save', 'Download') +
              ico('copy', 'Copy text', 'Copy') +
              (id >= 0 ? btn('goBase:' + s.receipts[id].i, 'Revenge', 'lime') : '') +
              '</div>'
          : center(icon('Clock3', 60))
    }
    return ''
  }
  function render(reset = false) {
    if (!page) return
    if (!reset && page === 'detail') return
    const cashBar = ['home', 'upgrade', 'inventory', 'cycle', 'pawn', 'swap'].includes(page)
    const top = homePages.includes(page)
      ? tabs(homePages, page)
      : boards.includes(page)
        ? tabs(boards, page)
        : ['pawn', 'swap'].includes(page)
          ? tabs(['pawn', 'swap'], page)
          : ''
    const markup =
      '<article class="sheet ' +
      ([
        'help',
        'settings',
        'display',
        'inputs',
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
      (boards.includes(page) ? ico('rules', 'Rules', 'Info') : '') +
      (page === 'pause' || page === 'restore' ? '' : ico('close', 'Close', 'X')) +
      '</header>' +
      top +
      (cashBar ? bankBar(short(Math.floor(amt(p.bank))), short(Math.floor(amt(p.pile))), !p.pile) : '') +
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
    if (cmd === 'prices') return open('market', n)
    if (cmd === 'lockNow') {
      if (action(s, p, 'lock')) close()
      return
    }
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
    else if (cmd === 'bindPage') {
      bindPage = n
      listen = -1
    } else if (cmd === 'expand') {
      id = id === n ? 0 : n
    } else if (cmd === 'bookBack') return open('book', 0, true)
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
      if (trade) swapInputs = sel.map((uid) => p.items.find((a) => a.uid === uid)?.k ?? 0)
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
      if (cmd === 'store' || cmd === 'move') return open('inventory')
    } else if (['goShop', 'goBase', 'pin'].includes(cmd)) {
      Object.assign(nav, {
        pin: cmd === 'pin' ? n : 0,
        listing: cmd === 'pin' ? s.stock.find((o) => o.item.k === n && !o.landing)?.item.uid : undefined,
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
      !['settings', 'display', 'inputs'].includes(page) &&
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
