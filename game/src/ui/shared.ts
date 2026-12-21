import { cast, tiers, groups } from '../game/state'
import { btn, icon, type Icon } from './icons'
import { face } from './hud'

export function row(a: string, b = '', small = '') {
  return (
    '<div class="line"><div class="grow">' +
    a +
    (small ? '<small>' + small + '</small>' : '') +
    '</div>' +
    b +
    '</div>'
  )
}
export const badge = (k: number) =>
  '<span class="rarity r' +
  cast[k].tier +
  '" style="--tier:var(--t' +
  cast[k].tier +
  ')">' +
  icon('Star', 12) +
  ' ' +
  tiers[cast[k].tier] +
  '</span>'

export function moonReveal(inputs: number[], output: number, done: string, reduced: boolean) {
  return (
    '<div class="center moonShow' +
    (reduced ? ' settled' : '') +
    '" style="--result:var(--t' +
    cast[output].tier +
    ')">' +
    '<div class="moonStage"><div class="moonPot"></div>' +
    inputs
      .map(
        (k, j) =>
          '<div class="moonFly" style="--dx:' +
          (j - 1) * 94 +
          'px;--wait:' +
          j * 90 +
          'ms">' +
          face(k) +
          '</div>',
      )
      .join('') +
    '<div class="moonSpin"></div><div class="moonSlam">' +
    face(output, 'heroFace') +
    '</div></div>' +
    '<div class="moonResult"><h3>' +
    nameOf(output) +
    '</h3>' +
    badge(output) +
    btn(done, 'Done', 'lime') +
    '</div></div>'
  )
}

import { portrait } from '../render/runner'
import { short } from './format'
export const nameOf = (k: number) => cast[k].name.split(' ').slice(0, 2).join(' ')
export function priceButton(cmd: string, cost: number, off: boolean, max = false) {
  return btn(
    cmd,
    max ? icon('Check') : (off ? icon('LockKeyhole', 16) : '') + icon('Coins', 18) + short(cost),
    'lime',
    off || max,
  )
}
export function upgrades(
  levels: number[],
  caps: readonly number[],
  price: (i: number) => number,
  balance: number,
  at: boolean,
  cmd: string,
) {
  const glyphs: Icon[] = ['Footprints', 'ShoppingBag', 'Layers', 'LockKeyhole']
  return (
    '<div class="upgrades26">' +
    ['Run speed', 'Carry', 'Build floor', 'Lock time']
      .map((name, i) => {
        const max = levels[i] >= caps[i],
          cost = max ? 0 : price(i)
        return (
          '<div><i>' +
          icon(glyphs[i], 34) +
          '</i><b>' +
          name +
          '</b><div class="pips">' +
          Array.from(
            { length: caps[i] },
            (_, j) => '<i class="' + (j < levels[i] ? 'filled' : '') + '"></i>',
          ).join('') +
          '</div>' +
          priceButton(cmd + ':' + i, cost, !at || balance < cost, max) +
          (at && !max && cost > balance ? '<small>Need ' + short(cost - balance) + '</small>' : '') +
          '</div>'
        )
      })
      .join('') +
    '</div>'
  )
}
export const bankBar = (balance: string, pile: string, empty: boolean) =>
  '<div class="headcash"><div class="money">' +
  icon('Coins') +
  '<small>Game Wen</small>' +
  balance +
  '</div>' +
  btn('collect', icon(empty ? 'LockKeyhole' : 'ShoppingBag', 19) + 'Collect ' + pile, 'yellow', empty) +
  '</div>'
export function collection(seen: number[], filter = -1, interactive = true, _online = false) {
  return groups
    .map((items, i) => {
      if (filter >= 0 && filter !== i) return ''
      return (
        '<section class="album26 tier' +
        i +
        '"><h3>' +
        tiers[i] +
        ' <span>' +
        items.filter((k) => seen.includes(k)).length +
        '/' +
        items.length +
        '</span></h3><div class="lootGrid">' +
        items
          .map((k) => {
            const cls = 'loot ' + (seen.includes(k) ? '' : 'silhouette')
            return interactive
              ? btn('detail:' + k, face(k), cls)
              : '<div class="' + cls + '">' + face(k) + '</div>'
          })
          .join('') +
        '</div></section>'
      )
    })
    .join('')
}
export const rankRow = (
  rank: number,
  seat: number,
  name: string,
  points: string,
  mine: boolean,
  cmd: string,
) =>
  btn(
    cmd,
    '<b>#' +
      (rank + 1) +
      '</b>' +
      portrait(seat % 8) +
      '<span>' +
      name.split(' ').slice(-2).join(' ') +
      '</span><strong>' +
      points +
      '</strong>',
    'rank26 ' + (mine ? 'mine' : ''),
  )
export const scoreInfo = () =>
  row(icon('Hand') + 'Grab', '+5') +
  row(icon('ArrowDownToLine') + 'Delivery', '+20–150') +
  row(icon('Coins') + 'Collected Wen', '+1 / 5,000') +
  row(icon('ShoppingBag') + 'Heist', '+220–400 + rate/10 ≤300') +
  row(icon('Trophy') + 'Top raid', '+100') +
  row(icon('BookOpen') + 'Collection', '+100') +
  row(icon('Target') + 'Bonk a thief', '+80') +
  row(icon('Waves') + 'Ride', '+35 +15/rider +50 Mega') +
  row(icon('House') + 'Bank', '+25')
