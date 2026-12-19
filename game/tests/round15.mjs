import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
import { createServer } from 'node:http'
import { createReadStream, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
const set = process.argv[2],
  run = process.argv[3] || 'screens',
  out = '../qa/round15/' + set + '/',
  root = resolve('dist')
mkdirSync(out, { recursive: true })
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost'),
    path = join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname))
  if (!path.startsWith(root + '/') || !statSync(path, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    {
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.html': 'text/html',
      '.webp': 'image/webp',
      '.png': 'image/png',
      '.woff2': 'font/woff2',
      '.json': 'application/json',
    }[extname(path)] || 'application/octet-stream',
  )
  createReadStream(path).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = 'http://127.0.0.1:' + server.address().port + '/'
let b
try {
  const widths = process.env.WIDTH
    ? [Number(process.env.WIDTH)]
    : run !== 'screens'
      ? [1440]
      : [1440, 390]
  for (const width of widths) {
    b = await launch()
    const p = await b.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
    })
    const log = [],
      start = Date.now(),
      record = (...args) => {
        const r = [(Date.now() - start) / 1000, ...args]
        log.push(r)
        writeFileSync(out + run + '-' + width + '.json', JSON.stringify(log, null, 1))
        console.log(JSON.stringify(r).slice(0, 330))
      }
    p.setDefaultTimeout(19000)
    p.on('pageerror', (e) => record('pageerror', e.message.slice(0, 140)))
    p.on('console', (m) => {
      if (m.type() === 'error') record('console', m.text().slice(0, 120))
    })
    const sleep = (ms) => p.waitForTimeout(ms),
      click = async (selector) => {
        await p
          .locator(selector + ':visible')
          .first()
          .click()
        await sleep(400)
      }
    const snap = async (name) => {
      const w = p.viewportSize().width
      await p.screenshot({ path: out + w + '-' + name + '.jpg', quality: 92, timeout: 22000 })
      record(
        name,
        w,
        await p.evaluate(() => {
          const visible = (sel) => [...document.querySelectorAll(sel)].filter((x) => x.offsetWidth)
          const boxes = visible(
            '#guide,#pBank,#pClock,#net-clock,#net-bank,#net-tip,#skipLesson,.pMenu,#proof summary,.marketRank,.marketGift,.marketPill',
          ).map((e) => {
            const r = e.getBoundingClientRect()
            return [e.id || e.className || e.tagName, r.left, r.top, r.right, r.bottom]
          })
          const bottom = Math.max(0, ...boxes.map((b) => b[4]))
          return {
            bottom,
            percent: (100 * bottom) / innerHeight,
            boxes,
            market: visible('.marketStrip,.marketPill').map((e) => e.innerText),
            text: document.body.innerText.slice(0, 440),
          }
        }),
      )
    }
    if (run === 'tour') {
      await p.goto(origin + '?practice')
      await p.waitForSelector('#skipLesson')
      await p.setViewportSize({ width: 390, height: 844 })
      await sleep(600)
      await p.keyboard.press('t')
      await p.waitForSelector('.marketPill', { timeout: 80000 })
      await sleep(1700)
      await snap('finished-guide')
      await p.keyboard.press('t')
      for (const w of [900, 899, 390]) {
        await p.setViewportSize({ width: w, height: w === 390 ? 844 : 700 })
        await sleep(750)
        await snap('responsive')
      }
      let prev = ''
      const until = Date.now() + 13200
      while (Date.now() < until) {
        const sym = await p
          .locator('.marketPill')
          .innerText()
          .then((x) => x.split('\n')[0])
        if (sym !== prev) {
          record('pill', sym)
          prev = sym
        }
        await sleep(120)
      }
      await sleep(8000)
      await p.setViewportSize({ width: 1440, height: 900 })
      await p
        .waitForSelector('#ticker em.rise,#ticker em.fall', { timeout: 42500 })
        .catch(() => record('incomplete window'))
      await snap('practice-minute')
    } else if (run === 'online') {
      await (await import('./round15-online.mjs')).default({ p, origin, click, snap, sleep, record })
    } else {
      await p.goto(origin + '?practice')
      await p.waitForSelector('#skipLesson')
      await sleep(1800)
      await snap('guided')
      await click('#skipLesson')
      await p.mouse.move(10, 450)
      await sleep(1800)
      await snap('skip')
      await p.reload()
      await p.waitForSelector('#guide')
      await sleep(2300)
      await snap('returning')
      if (set === 'after') {
        for (const sel of [
          '.marketPill,.marketStrip',
          '.marketRank',
          '.marketGift',
          ...(width === 1440 ? ['[data-go=book]', '[data-go=pawn]'] : []),
        ]) {
          await click(':is(' + sel + ')')
          await p.waitForSelector('#modal button')
          record(
            'opened',
            sel,
            await p
              .locator('#modal')
              .innerText()
              .then((x) => x.slice(0, 70)),
          )
          await p.keyboard.press('Escape')
          await sleep(350)
        }
        if (width === 1440) {
          await click('.marketAuto')
          assert.equal(await p.locator('.marketAuto').innerText(), 'Auto on')
          await p.keyboard.press('t')
          await sleep(450)
          assert.equal(await p.locator('.marketAuto').innerText(), 'Auto')
          record('Auto button on, T off')
          await click('.marketSound')
          assert.equal(await p.locator('.marketSound').getAttribute('aria-label'), 'Unmute')
          await click('.marketSound')
          assert.equal(await p.locator('.marketSound').getAttribute('aria-label'), 'Mute')
          record('Mute and unmute')
        } else {
          await click('.pMenu')
          await snap('menu')
          await click('#modal [data-go=recenter]')
          assert.equal(await p.locator('#modal button').count(), 0)
          record('Recentered from menu')
        }
      }
    }
    await b.close()
    b = null
  }
} finally {
  await b?.close()
  server.closeAllConnections()
  server.close()
}
