import { coins, traditional } from '../market/accounts'
import { change, formatPrice, type Quote } from '../market/oracle'
import { logo, pct, short } from './format'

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

export function practicePrice(symbol: string, row: Quote[] = []): Price {
  const v = row.at(-1)
  return {
    samples: row.length,
    value: v?.closed ? undefined : v?.price,
    move: v?.closed ? null : change(row),
    closed: !!v?.closed && traditional.has(symbol),
  }
}
export function quote(symbol: string, q: Price, _mobile = false, impact = '') {
  const { move, value, closed } = q
  const delta = move && Math.abs(move) < 0.005 ? (move > 0 ? '↑' : '↓') + '&lt;0.01%' : pct(move)
  const tone = !move ? '' : move > 0 ? 'rise' : 'fall'
  const price = closed
    ? '<span aria-label="Market closed">Closed</span>'
    : value
      ? '$' + formatPrice(value)
      : '— Missing'
  const chip = value && !closed && move !== null ? '<em class="' + tone + '">' + delta + '</em>' : ''
  return (
    '<div title="' +
    symbol +
    '" class="priceCard ' +
    (closed ? 'closed' : '') +
    '">' +
    '<b>' +
    logo(symbol) +
    symbol +
    '</b>' +
    price +
    (chip ||
      (value && !closed ? '<small>Preparing ' + Math.min(60, q.samples || 0) + '/60</small>' : '')) +
    impact +
    '</div>'
  )
}

export type Producer = PadCoin & { neutral: number }
export function marketPage(
  producers: Producer[],
  carried: string[],
  read: (coin: string) => Price,
  page: number,
) {
  const { owned, other } = tickerCoins(producers)
  const order = [...new Set([...carried, ...owned, ...other])]
  const size = 6,
    pages = Math.ceil(order.length / size)
  const cards = order.slice(page * size, (page + 1) * size).map((symbol) => {
    const list = producers.filter((p) => p.coin === symbol)
    const total = list.reduce((n, p) => n + p.rate, 0)
    const diff = total - list.reduce((n, p) => n + p.neutral, 0)
    const detail = list.length
      ? '<small class="impact">' +
        short(total) +
        '/s (' +
        (diff > 0 ? '+' : '') +
        short(diff) +
        ')</small>'
      : ''
    return quote(symbol, read(symbol), false, detail)
  })
  return (
    '<div class="marketKey">60s · ±0.20% neutral · ↑1.5× ↓0.7×</div><div class="prices26">' +
    cards.join('') +
    '</div><nav class="marketPages"><button aria-label="Previous prices" data-go="prices:' +
    ((page + pages - 1) % pages) +
    '">‹</button>' +
    (page + 1) +
    ' / ' +
    pages +
    '<button aria-label="Next prices" data-go="prices:' +
    ((page + 1) % pages) +
    '">›</button></nav>'
  )
}

export type Yield = {
  slot: number
  id: number
  rate: number
  mood: number
  live: boolean
  basis: string
}
export function thresholdWatcher() {
  let previous = new Map<number, Yield>()
  let caption = '',
    until = 0
  return (rows: Yield[], now: number) => {
    for (const row of rows) {
      const old = previous.get(row.slot)
      if (
        old?.live &&
        row.live &&
        old.id === row.id &&
        old.basis === row.basis &&
        old.mood !== row.mood &&
        old.rate !== row.rate
      ) {
        caption = '#' + (row.slot + 1) + ' · ' + short(old.rate) + '→' + short(row.rate) + '/s'
        until = now + 2800
        break
      }
    }
    previous = new Map(rows.map((row) => [row.slot, row]))
    return now < until ? caption : ''
  }
}
export function carryYield(rate: number, base: number, state = '') {
  const delta = rate - base
  return short(rate) + '/s ' + (state || (delta > 0 ? '+' : '') + short(delta))
}
