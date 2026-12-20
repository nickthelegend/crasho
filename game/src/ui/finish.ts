import type { verifyAwards } from '../replay/awards'

type Award = Awaited<ReturnType<typeof verifyAwards>>[number]
type Bell = Parameters<typeof verifyAwards>[1]
export function finishRows(bell: Bell, awards: Award[] = [], owners?: string[]) {
  const { points, deliveries, ranks } = bell
  const order = points
    .map((_, seat) => seat)
    .sort(
      (a, b) =>
        points[b] - points[a] ||
        (deliveries?.[b] ?? 0) - (deliveries?.[a] ?? 0) ||
        (ranks?.[a] ?? a) - (ranks?.[b] ?? b),
    )
  const tie = order.some((seat, i) => i && points[seat] === points[order[i - 1]])
  const tx = (sig: string, label: string) =>
    '<a rel="noopener" target="_blank" href="https://explorer.solana.com/tx/' +
    encodeURIComponent(sig) +
    '?cluster=devnet">' +
    label +
    ' ✓ ↗</a>'
  return (
    '<div class="finishRows">' +
    (tie
      ? '<p>' +
        (deliveries
          ? 'Ties use deliveries, then ' + (ranks ? 'the VRF draw' : 'lower seat number') + '.'
          : 'Legacy tie order unavailable.') +
        '</p>'
      : '') +
    '<div><b>Runner</b><b>Points</b><b>Deliveries</b></div>' +
    order
      .map((seat) => {
        const a = awards.find((x) => x.seat === seat)
        const award = a
          ? (a.solo
              ? 'Solo +' + a.delta
              : a.ranked
                ? tx(a.ranked, 'SOAR +' + a.delta)
                : 'SOAR pending') +
            ' · ' +
            (!a.units ? 'No WEN' : a.paid ? tx(a.paid, '+' + a.units + ' devnet WEN') : 'WEN pending')
          : owners && seat >= owners.length
            ? 'Bot · No award'
            : 'Award unresolved'
        return (
          '<div><b>#' +
          (seat + 1) +
          ' <small>seat ' +
          seat +
          '</small></b><b>' +
          points[seat] +
          '</b><b>' +
          (deliveries?.[seat] ?? '—') +
          '</b><span>' +
          award +
          '</span></div>'
        )
      })
      .join('') +
    '</div>'
  )
}

// Preserve the verifier's original text as evidence, including legacy rooms
// that do not have an index. Never parse a payout or a success state from prose.
export function arrangeFinish(result: Element, awards: Element) {
  const raw = document.createElement('details')
  raw.innerHTML = '<summary>Raw Bell and awards</summary>'
  const table = document.createElement('section')
  table.id = 'runnerFinish'
  const text = result.textContent || ''
  const points = text
    .match(/won · ([\d /]+) points/)?.[1]
    .split(' / ')
    .map(Number)
  const deliveries = text
    .match(/deliveries ([\d /]+)/)?.[1]
    .split(' / ')
    .map(Number)
  const order = text
    .match(/VRF tie order ([\d →]+)/)?.[1]
    .trim()
    .split(' → ')
    .map(Number)
  if (points?.length === 8)
    table.innerHTML = finishRows({
      points,
      deliveries,
      ranks: order && points.map((_, i) => order.indexOf(i)),
    })
  result.before(table, raw)
  raw.append(result, awards)
}
