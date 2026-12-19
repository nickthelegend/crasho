import { buildText } from '../game/home'
import { rules } from '@crasho/sdk'
import { icon } from './icons'
export function picker(level: number, occupied: (j: number) => boolean, best: number | undefined) {
  let rows = ''
  for (let f = level; f >= 0; f--) {
    if (
      Array.from({ length: rules.padsPerFloor }, (_, i) => occupied(f * rules.padsPerFloor + i)).every(
        Boolean,
      )
    )
      continue
    rows += '<div><b>' + icon('Layers', 14) + (f + 1) + '</b>'
    for (let i = 0; i < rules.padsPerFloor; i++) {
      const j = f * rules.padsPerFloor + i,
        locked = occupied(j)
      rows +=
        '<button data-go="spot:' +
        j +
        '" class="' +
        (best === j ? 'lime' : '') +
        '" ' +
        (locked ? 'disabled aria-label="Spot ' + (j + 1) + ' unavailable"' : '') +
        '>' +
        (locked ? icon('LockKeyhole', 14) : '') +
        (j + 1) +
        '</button>'
    }
    rows += '</div>'
  }
  return rows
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
