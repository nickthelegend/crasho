import {
  amt,
  cast,
  income,
  names,
  sale,
  skins,
  tiers,
  value,
  type Receipt,
  type State,
} from '../game/state'
import { art, short } from './format'
import { coats } from '../render/runner'
export async function card(s: State, r?: Receipt) {
  const p = s.ps[0],
    best = [...p.items].sort((a, b) => sale(b) - sale(a) || a.k - b.k)[0],
    k = r ? r.k : best?.k
  const canvas = document.createElement('canvas'),
    w = (canvas.width = r ? 1080 : 1200),
    h = (canvas.height = r ? 1350 : 630)
  const ctx = canvas.getContext('2d')!,
    c = cast[k]
  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, r ? '#b50742' : '#422594')
  grad.addColorStop(1, '#1c1239')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  function text(t: string, x: number, y: number, n: number, color = '#fff4d1', limit = w - 144) {
    ctx.fillStyle = color
    ctx.font = n + 'px "Lilita One"'
    ctx.fillText(t, x, y, limit)
  }
  const edge = r ? 72 : 48
  text('CRASHO', edge, edge + 49, 65, '#ffe341')
  let caption = ''
  if (r) {
    const gross = c.base * 40
    text('YOU GOT RUGGED!', 72, 262, 122)
    ctx.fillStyle = '#' + coats[r.i].toString(16).padStart(6, '0')
    ctx.beginPath()
    ctx.arc(107, 792, 34, 0, Math.PI * 2)
    ctx.fill()
    text(names[r.i][0], 92, 807, 40)
    text(names[r.i] + ' took my ' + c.name, 158, 813, 55, '#fff6d9', 844)
    text(
      '     ' + c.coin + '   ·   ' + tiers[c.tier] + '   ·   −' + short(r.rate) + ' Wen/s',
      72,
      897,
      43,
      '#ffb4ee',
    )
    text('Gross  ' + short(gross) + ' Wen     Covered  ' + short(r.pay) + ' Wen', 72, 984, 44)
    text('Lost ' + short(gross - r.pay) + ' Wen', 72, 1108, 98, '#ffe341')
    caption =
      names[r.i] + ' yoinked my ' + c.name + '. ' + short(gross - r.pay) + ' Wen lost. Pride uninsured.'
  } else {
    text('MY BASE IS WORTH', 48, 204, 47)
    text(short(value(p)) + ' Wen', 48, 314, 102, '#b5ff41', 708)
    text(short(income(s, p)) + ' Wen/s  ·  Cycle ' + (p.r + 1) + '  ·  ' + skins[p.skin], 48, 390, 39)
    text(p.seen.length + '/64 found  ·  ' + p.losses + ' times rugged', 48, 453, 36)
    text(
      c ? tiers[c.tier] + ' · ' + c.name : 'Pre-revenue. Post-confidence.',
      746,
      489,
      33,
      '#ffe341',
      404,
    )
    caption = 'My CRASHO base is worth ' + short(value(p)) + ' Wen. My net worth is mostly a rug.'
  }
  text('Practice mode: no real money · Local bot match', edge, h - edge - 5, 31, '#dfd1ff')
  const img = new Image()
  img.src = art(k || 0)
  try {
    await img.decode()
    ctx.drawImage(img, r ? 312 : 751, r ? 294 : 54, r ? 456 : 392, r ? 456 : 392)
  } catch {}
  if (c) {
    const badge = new Image()
    badge.src = './art/logos/' + c.coin + '.png'
    await badge.decode()
    if (r) ctx.drawImage(badge, 72, 854, 48, 48)
    else ctx.drawImage(badge, 693, 458, 42, 42)
  }
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!)))
  const file = new File([blob], r ? 'crasho-rugged.png' : 'crasho-base.png', { type: 'image/png' })
  return { url: URL.createObjectURL(blob), file, caption }
}
