import { face } from './hud'
import { btn, icon } from './icons'
import { precisePrice, short } from './format'
import { nameOf } from './shared'

type Review = {
  k: number
  slot: number
  rate: number
  confirm: string
  cancel: string
  blocked?: string
  warning?: string
} & ({ sale: number } | { lev: number; boosted: number; entry: number; stop: number })
export function review(r: Review) {
  const sale = 'sale' in r
  const detail = sale
    ? 'Lose ' + short(r.rate) + '/s · Receive +' + r.sale.toLocaleString('en-US') + ' Game Wen'
    : 'Entry ~$' +
      precisePrice(r.entry) +
      '<br>Liquidation ~$' +
      precisePrice(r.stop) +
      '<br>Risk this copy' +
      (r.blocked ? '' : ' · ' + short(r.rate) + '/s → ' + short(r.boosted) + '/s · 120s')
  return (
    face(r.k, 'heroFace') +
    '<h3>' +
    nameOf(r.k) +
    '</h3><b>' +
    (r.slot >= 0 && r.slot < 12 ? 'Pad ' + (r.slot + 1) : 'Bench') +
    '</b><div class="reviewNumbers">' +
    detail +
    '</div>' +
    (r.warning || '') +
    (r.blocked ? '<b>' + r.blocked + '</b>' : '') +
    btn(
      r.confirm,
      icon(r.blocked ? 'LockKeyhole' : sale ? 'Coins' : 'Rocket') +
        (sale ? 'Confirm sale' : 'Confirm ' + r.lev + '×'),
      'red wide',
      !!r.blocked,
    ) +
    btn(r.cancel, 'Cancel')
  )
}
