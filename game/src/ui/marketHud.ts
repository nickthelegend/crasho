import { coins, traditional } from '../market/accounts'
import { change, formatPrice, type Quote } from '../market/oracle'
import { logo, pct } from './format'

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
export function quote(symbol: string, q: Price, mobile = false, owned = false) {
  const { move, value, closed } = q
  const delta = move && Math.abs(move) < 0.005 ? (move > 0 ? '↑' : '↓') + '&lt;0.01%' : pct(move)
  const tone = !move ? '' : move > 0 ? 'rise' : 'fall'
  const price = closed
    ? '<span aria-label="Market closed">◷</span>'
    : value
      ? '$' + formatPrice(value)
      : '—'
  const chip = value && !closed && move !== null ? '<em class="' + tone + '">' + delta + '</em>' : ''
  return (
    '<div title="' +
    symbol +
    '" class="priceCard ' +
    (closed ? 'closed' : '') +
    '">' +
    logo(symbol) +
    price +
    chip +
    '</div>'
  )
}
