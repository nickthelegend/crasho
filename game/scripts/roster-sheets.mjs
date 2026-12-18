import sharp from 'sharp'
import { cast } from '../src/game/cast.ts'
const tiers = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Whale', 'Insider', 'Genesis']
const pair = process.argv.includes('pairs')
const prefix = process.argv[3] || (pair ? 'r8-3d-sheet' : 'v8-sheet')
const w = pair ? 524 : 318,
  h = pair ? 305 : 365
const label = (s, x, y, size, c, weight = 700) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-family="Arial, sans-serif" font-weight="' +
  weight +
  '" font-size="' +
  size +
  '" fill="' +
  c +
  '">' +
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
  '</text>'
const colors = ['#BFF567', '#73D4FF', '#C4A0FF', '#FFCE62', '#FF93AC', '#3EE4D1', '#A8FFCA', '#FFF1B5']
for (let k = 0; k < 4; k++) {
  const layers = []
  let svg = ''
  for (let j = 0; j < 16; j++) {
    const id = k * 16 + j + 1
    const { name, tier, art, coin } = cast[id]
    const nn = String(id).padStart(2, '0')
    const x = (j % 4) * w,
      y = Math.floor(j / 4) * h
    const file = 'public/art/creature-' + nn + '-' + art + '.webp'
    const accent = colors[tier]
    svg +=
      '<rect x="' +
      (x + 4) +
      '" y="' +
      (y + 4) +
      '" rx="16" width="' +
      (w - 8) +
      '" height="' +
      (h - 8) +
      '" fill="#28243f"/>'
    svg += label(nn + '   ' + name, x + 16, y + h - 39, 18, '#fff')
    svg += label(coin + '    /    ' + tiers[tier], x + 16, y + h - 15, 15, accent)
    if (pair) svg += label('PORTRAIT    /    3D', x + w - 155, y + h - 16, 13, '#a69fca')
    const items = pair ? [file, '../judge/turntables/' + nn + '.png'] : [file]
    for (const [idx, src] of items.entries()) {
      const d = pair ? 252 : 296
      const png = await sharp(src)
        .resize(d, d, { fit: 'contain', background: '#00000000' })
        .png()
        .toBuffer()
      layers.push({ input: png, left: x + (pair ? 8 + idx * 256 : 11), top: y + 5 })
    }
  }
  const width = w * 4,
    height = h * 4
  const background = Buffer.from(
    '<svg width="' +
      width +
      '" height="' +
      height +
      '" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#130f24"/>' +
      svg +
      '</svg>',
  )
  await sharp(background)
    .composite(layers)
    .jpeg({ quality: 94, chromaSubsampling: '4:4:4' })
    .toFile('../judge/' + prefix + '-' + (k + 1) + '.jpg')
}
