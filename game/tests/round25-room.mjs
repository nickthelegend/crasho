// From backend, CRASHO_QA_FRAME=1 cargo test round25 -- --nocapture >/tmp/g25-qa.log
// Then from game, node tests/round25-room.mjs /tmp/g25-qa.log
import { build } from 'vite'
import { launch } from './browser.mjs'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, extname } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
const source = readFileSync(process.argv[2], 'utf8')
assert.match(source, /3 passed; 0 failed/)
const frame = { room: [], home: [], avatar: [] }
for (const [, key, hex] of source.matchAll(/FRAME (room|avatar|home) ([a-f0-9]+)/g)) frame[key].push(hex)
assert.deepEqual(
  Object.values(frame).map((a) => a.length),
  [1, 8, 8],
)
const root = mkdtempSync(tmpdir() + '/g25-frame-')
const server = createServer((req, res) => {
  const file = resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url))
  try {
    if (!file.startsWith(root + '/')) throw Error()
    const data = readFileSync(file)
    res.setHeader(
      'content-type',
      {
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.woff2': 'font/woff2',
        '.png': 'image/png',
        '.webp': 'image/webp',
      }[extname(file)] || 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})
let browser
try {
  await build({
    logLevel: 'error',
    build: { outDir: root },
    plugins: [
      {
        name: 'account-frame',
        transformIndexHtml: {
          order: 'pre',
          handler: (html) => html.replace('/src/entry.ts', '/tests/round25-frame.js'),
        },
      },
    ],
  })
  writeFileSync(root + '/frame.json', JSON.stringify(frame))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  browser = await launch()
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const errs = []
  p.on('pageerror', (e) => {
    console.error(e)
    errs.push(e.message)
  })
  await p.clock.setFixedTime(new Date(1100000))
  await p.goto('http://127.0.0.1:' + server.address().port + '/')
  await p.waitForFunction(() => !!window.renderFrame)
  await p.waitForTimeout(3400)
  const shot = async (name, panel = '', yaw = 0) => {
    await p.evaluate(([panel, yaw]) => window.renderFrame(panel, yaw), [panel, yaw])
    await p.waitForTimeout(250)
    console.log(name, (await p.locator('body').innerText()).slice(0, 600))
    await p.screenshot({ path: '../qa/round25/' + name + '.jpg', quality: 88 })
  }
  await shot('p-local-alarm')
  assert.equal(await p.locator('.siren-face').count(), 1)
  assert.equal(await p.locator('#toast').innerText(), '')
  assert.match(await p.locator('#net-alarm').innerText(), /Safe/)
  assert.match(await p.locator('.tee-state').innerText(), /Unverified/)
  await shot('02-room', 'base')
  assert.match(await p.locator('#net-overlay').innerText(), /3 \/ 3 .*room only/)
  await shot('04-room', 'scores')
  await shot('08-edge', '', 2.35)
  await shot('08-signs', '', 1.2)
  const bounds = await p.locator('#labels>div,.tee-state').evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect()
      return [e.textContent, r.left, r.right]
    }),
  )
  console.log(bounds)
  assert.ok(bounds.every(([, l, r]) => l >= 0 && r <= 390))
  const fit = await p.evaluate(() => window.sealSpecimens())
  console.log('seal widths', fit)
  assert.deepEqual(
    fit.map((a) => a[0]),
    ['Checking TEE…', '⚠ Unverified', 'TEE sealed ✓'],
  )
  assert.ok(fit.every((a) => a[3]))
  await p.screenshot({
    path: '../qa/round25/08-clock.jpg',
    quality: 90,
    clip: { x: 0, y: 0, width: 390, height: 332 },
  })
  const edge = await p.evaluate(() => window.floorSpecimen())
  console.log('projected floor before and after', edge)
  assert.ok(edge[0] < 0 && edge[1] >= 6 && edge[2] <= 384)
  await p.screenshot({
    path: '../qa/round25/08-floor.jpg',
    quality: 90,
    clip: { x: 0, y: 288, width: 390, height: 420 },
  })
  assert.deepEqual(errs, [])
} finally {
  await browser?.close()
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
  rmSync(root, { recursive: true, force: true })
}
