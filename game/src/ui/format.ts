import { formatPrice } from '../market/oracle'
import { owned, ownTicks, type Item, cast, locked, type State, type Player } from '../game/state'
export const short = (n: number) =>
  n >= 1e9
    ? +(n / 1e9).toFixed(2) + 'B'
    : n >= 1e6
      ? +(n / 1e6).toFixed(2) + 'M'
      : n >= 10000
        ? +(n / 1000).toFixed(1) + 'k'
        : n.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const time = (ticks: number) => {
  const t = Math.max(0, Math.ceil(ticks / 60))
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
}
export const art = (k: number) =>
  k ? './art/creature-' + ('0' + k).slice(-2) + '-' + cast[k].art + '.webp' : './brand/icon.png'
export const clock = (s: State, p: Player) =>
  locked(s, p)
    ? 'Locked ' + time(Math.max(p.manual, p.robbed) - s.t)
    : p.ready > s.t
      ? 'Open · ' + time(p.ready - s.t)
      : 'Open · ready'
export const usd = (n?: number) => (n ? 'USD ' + formatPrice(n) : 'Market closed')
export const pct = (n: number | null) => (n === null ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + '%')

export const logo = (coin: string) => '<img class="markCoin" alt="" src="./art/logos/' + coin + '.png">'
export const coinOf = (k: number) => logo(cast[k].coin)
export function progress(a: Item) {
  if (owned(a)) return '<span class="ownDone">✓ Owned</span>'
  const t = Math.ceil((ownTicks(a) - a.held) / 60)
  return (
    '<span class="ownClock">' +
    (a.slot < 0 ? 'Ⅱ ' : '') +
    Math.floor(t / 3600) +
    ':' +
    String(Math.floor(t / 60) % 60).padStart(2, '0') +
    ':' +
    String(t % 60).padStart(2, '0') +
    '</span>'
  )
}

// The tightest Send It stop is 0.1% away. Keep five significant digits even on micro-priced assets.
export const precisePrice = (price: number) =>
  price.toLocaleString('en-US', { minimumSignificantDigits: 5, maximumSignificantDigits: 8 })
