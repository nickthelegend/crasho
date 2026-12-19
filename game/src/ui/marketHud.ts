import { coins, traditional } from '../market/accounts'
import { change, formatPrice, type Quote } from '../market/oracle'
import { logo, pct, short, time } from './format'
import { btn, ico, icon } from './icons'

type PadCoin = { coin: string; rate: number }
type Price = { samples?: number; value?: number; move: number | null; closed?: boolean }

// Highest individual producer first. Duplicate pads do not buy extra ticker space.
export function tickerCoins(pads: PadCoin[]) {
  const owned = [...new Set([...pads].sort((a, b) => b.rate - a.rate).map((p) => p.coin))]
  return { owned, other: coins.filter((c) => !owned.includes(c)) }
}

export function tickerPage(
  pads: PadCoin[],
  page: number,
  size: number,
  read?: (symbol: string) => Price,
) {
  const { owned, other: rest } = tickerCoins(pads)
  if (size === 1) {
    const top = owned[0],
      price = top && read?.(top)
    return [!top || (price && (price.closed || (price.value ?? 0) < 0.01)) ? 'SOL' : top]
  }
  const other = rest.filter((symbol) => !traditional.has(symbol) || !read?.(symbol).closed)
  if (owned.length >= size)
    return Array.from({ length: size }, (_, i) => owned[(page * size + i) % owned.length])
  const count = Math.min(other.length, size - owned.length)
  return owned.concat(Array.from({ length: count }, (_, i) => other[(page * count + i) % other.length]))
}

export function marketHud(online: boolean) {
  return `<div id="scoreLines" aria-live="polite"></div><section class="marketHud" hidden>
    <button id="${online ? 'net-ticker' : 'ticker'}" data-go="market" class="marketStrip glass" title="Live market · 1 minute change"></button>
    <button class="marketPill glass" data-go="market" title="Live market"></button>
    <button class="marketRank glass" data-go="scores" title="Standings">${icon('Trophy', 20)}<span></span><b>Steals +25 · Tags +80 · Rides +35 · Income</b></button>
    <button class="marketGift pink" data-go="${online ? 'base' : 'gift'}" title="Airdrop">${icon('Gift', 20)}<span></span></button>
    ${ico('mute', 'Sound', 'Volume2', 'marketSound glass')}
    <div class="marketTools">
      ${btn('book', icon('BookOpen', 19) + 'Collection', 'cream')}
      ${online ? btn('market', icon('ChartNoAxesCombined', 19) + 'Prices', 'cream') : btn('pawn', icon('Store', 19) + 'Pawn Shop', 'cream')}
      ${ico('recenter', 'Recenter camera', 'Compass', 'cream')}
    </div>
    ${online ? '' : btn('auto', icon('Bot') + '<span>Auto</span>', 'marketAuto glass')}
  </section>`
}

export function practicePrice(symbol: string, row: Quote[] = []): Price {
  const v = row.at(-1)
  return {
    samples: row.length,
    value: v?.closed ? undefined : v?.price,
    move: v?.closed ? null : change(row),
    closed: !!v?.closed && traditional.has(symbol),
  }
}
export function quote(symbol: string, q: Price, mobile = false, owned = false) {
  const { move, value, closed } = q
  const delta = move && Math.abs(move) < 0.005 ? (move > 0 ? '↑' : '↓') + '&lt;0.01%' : pct(move)
  const tone = !move ? '' : move > 0 ? 'rise' : 'fall'
  const price = closed ? 'Market closed' : value ? '$' + formatPrice(value) : '—'
  const chip = value && !closed && move !== null ? '<em class="' + tone + '">' + delta + '</em>' : ''
  if (mobile) return logo(symbol) + '<span>' + symbol + '<small>' + price + '</small>' + chip + '</span>'
  return (
    '<span class="marketCoin' +
    (owned ? ' onPad' : '') +
    '">' +
    logo(symbol) +
    '<b>' +
    symbol +
    '</b> ' +
    price +
    chip +
    '</span>'
  )
}
type Options = {
  pads: PadCoin[]
  quote: (symbol: string) => Price
  rank: number
  points: number
  gift: string
  mute: boolean
  auto?: boolean
}

export function updateMarket(root: HTMLElement, guided: boolean, read: () => Options) {
  const host = root.querySelector<HTMLElement>('.marketHud')!
  if (host.hidden !== guided) {
    host.hidden = guided
    root.classList.toggle('marketOn', !guided)
  }
  if (guided) return
  const now = performance.now(),
    width = innerWidth
  if (now < Number(host.dataset.next) && Number(host.dataset.width) === width) return
  host.dataset.width = String(width)
  host.dataset.next = String(now + 150)
  const data = read(),
    mobile = width < 900
  const key = data.pads.map((p) => p.coin).join(',')
  if (host.dataset.pads !== key) {
    host.dataset.pads = key
    host.dataset.start = String(now)
  }
  const page = Math.floor((now - Number(host.dataset.start)) / (mobile ? 4000 : 6000))
  const symbols = tickerPage(
    data.pads,
    page,
    mobile ? 1 : Math.max(3, Math.floor((width - 210) / 233)),
    data.quote,
  )
  const quotes = symbols.map((s) => data.quote(s))
  const live = quotes.some((q) => q.value && !q.closed && q.move !== null)
  const warming = Math.max(0, ...quotes.filter((q) => !q.closed).map((q) => q.samples ?? 0))
  const fill = (selector: string, html: string) => {
    const el = host.querySelector<HTMLElement>(selector)!
    if (el.dataset.render !== html) {
      el.innerHTML = html
      el.dataset.render = html
    }
  }
  const cells = symbols
    .map((s, i) =>
      quote(
        s,
        quotes[i],
        mobile,
        data.pads.some((p) => p.coin === s),
      ),
    )
    .join('')
  if (mobile) fill('.marketPill', cells)
  else
    fill(
      '.marketStrip',
      '<strong>' +
        icon('ChartNoAxesCombined', 19) +
        (live ? 'Live · 1m' : warming ? 'Warming ' + time(Math.max(1, 61 - warming) * 60) : 'Market') +
        '</strong>' +
        cells,
    )
  fill('.marketRank span', '#' + data.rank + '/8 <small>' + short(data.points) + ' pts</small>')
  fill('.marketGift span', (mobile ? (data.gift.includes(':') ? 'Drop ' : '') : 'Airdrop ') + data.gift)
  fill('.marketSound', icon(data.mute ? 'VolumeX' : 'Volume2', 23))
  const sound = host.querySelector('button.marketSound')!
  const label = data.mute ? 'Unmute' : 'Mute'
  if (sound.getAttribute('aria-label') !== label) {
    sound.setAttribute('aria-label', label)
    sound.setAttribute('title', label)
  }
  if (data.auto !== undefined) {
    fill('.marketAuto span', data.auto ? 'Auto on' : 'Auto')
    host.querySelector('.marketAuto')!.classList.toggle('lime', data.auto)
  }
}
