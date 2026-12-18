// Run from game/ with node scripts/brand.mjs after replacing the approved masters.
import { copyFile } from 'node:fs/promises'
import sharp from 'sharp'

const source = '../art/logo-final/'
const dest = 'public/brand/'
for (const name of ['logo', 'wordmark']) {
  await sharp(source + name + '.png')
    .webp({ quality: 94, alphaQuality: 100, effort: 6, smartSubsample: true })
    .toFile(dest + name + '.webp')
}
const icon = source + 'icon.png'
await copyFile(icon, dest + 'icon.png')
for (const size of [16, 32, 48, 64]) {
  // At tab sizes keep the entire silhouette but give the face more rows
  // of pixels. Take the extra height out of the lower part of the O.
  const width = size === 16 ? 14 : size === 32 ? 26 : Math.round(size * 0.73)
  const split = Math.round((width * 480) / 688)
  const slices = await Promise.all(
    [
      [38, 480, 0, split],
      [518, 468, split, size - split],
    ].map(async ([top, height, y, h]) => ({
      input: await sharp(icon)
        .extract({ left: 168, top, width: 688, height })
        .resize(width, h, { fit: 'fill' })
        .png()
        .toBuffer(),
      left: Math.floor((size - width) / 2),
      top: y,
    })),
  )
  await sharp({ create: { width: size, height: size, channels: 4, background: '#00000000' } })
    .composite(slices)
    .png()
    .toFile(dest + 'favicon-' + size + '.png')
}
// The platform masks the outer corners, so back the rounded tile with opaque ink.
const tile = Buffer.from(`<svg width="180" height="180" xmlns="http://www.w3.org/2000/svg">
  <rect width="180" height="180" fill="#090610"/>
  <rect width="180" height="180" rx="39" fill="#120B1E"/>
</svg>`)
await sharp(tile)
  .composite([{ input: await sharp(icon).resize(180).png().toBuffer() }])
  .removeAlpha()
  .png()
  .toFile(dest + 'apple.png')
