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
