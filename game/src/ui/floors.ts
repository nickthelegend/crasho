import { rules } from '@crasho/sdk'
import { buildText } from '../game/home'
export function picker(
  level: number,
  occupied: (j: number) => boolean,
  best: number | undefined,
  previous = false,
) {
  let rows = ''
  for (let f = level; f >= 0; f--) {
    rows += '<div><b>F' + (f + 1) + '</b>'
    for (let i = 0; i < rules.padsPerFloor; i++) {
      const j = f * 4 + i
      rows +=
        '<button data-go="spot:' +
        j +
        '" class="' +
        (best === j ? 'lime' : '') +
        '" ' +
        (occupied(j) ? 'disabled' : '') +
        '>' +
        (occupied(j) ? '×' : j + 1) +
        '</button>'
    }
    rows += '</div>'
  }
  return (
    '<strong>Tap to place</strong>' +
    rows +
    '<small>' +
    (previous ? 'Earlier room · First free only' : 'Top floor = 3.0 s to steal') +
    '</small>'
  )
}
export const floorTitle = (n: number) => (n < rules.upgradeMax[2] ? buildText(n) : 'Three floors built')
export function crashChart() {
  return (
    '<div class="crash-chart">' +
    Array.from(
      { length: 26 },
      (_, i) =>
        '<i style="--drop:' + Math.round(1.7 * i + 7 * Math.sin(i * 0.9)) + 'px;--n:' + i + '"></i>',
    ).join('') +
    '</div>'
  )
}
