import { cast, tiers } from '../game/state'
import { btn, icon } from './icons'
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
    cast[output].name +
    '</h3>' +
    badge(output) +
    '<p>Three went in. One came out with a better job.</p>' +
    btn(done, 'Done', 'lime') +
    '</div></div>'
  )
}

export function bankBar(balance: string, pile: string, empty: boolean, viewOnly = false) {
  return (
    '<div class="headcash"><div class="money">' +
    balance +
    '</div>' +
    (viewOnly ? 'Pile ' + pile : btn('collect', 'Collect ' + pile, 'yellow', empty)) +
    '</div>'
  )
}
export function collection(seen: number[], filter = -1, interactive = true, online = false) {
  return (
    '<h3>' +
    seen.length +
    '/64 discovered</h3>' +
    (interactive
      ? '<div class="tabs bookTabs">' +
        ['All', ...tiers]
          .map((v, i) => btn('filter:' + (i - 1), v, filter === i - 1 ? 'active' : ''))
          .join('') +
        '</div>'
      : '') +
    '<div class="grid collection">' +
    cast
      .map((c, k) => {
        if (!k || (filter >= 0 && filter !== c.tier)) return ''
        const found = seen.includes(k),
          secret = !found && c.tier === 6
        const tile =
          (secret ? face(k).replace(c.name, '???') : face(k)) +
          '<b>' +
          (secret ? '???' : c.name) +
          '</b>' +
          badge(k)
        const cls = 'tile ' + (found ? 'found' : online ? 'silhouette' : secret ? 'unknown' : 'preview')
        return interactive
          ? btn('detail:' + k, tile, cls)
          : '<div class="' + cls + '">' + tile + '</div>'
      })
      .join('') +
    '</div>'
  )
}
