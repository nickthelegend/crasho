import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
import { createServer } from 'node:http'
import { createReadStream, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
const set = process.argv[2],
  run = process.argv[3] || 'screens',
  out = '../qa/round18/' + set + '/',
  root = resolve(process.env.PROOF_ROOT || 'dist')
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
const sizes = [1440, 390, 375],
  size = (width) => ({ width, height: width === 390 ? 844 : width === 375 ? 667 : 900 })
const results = {}
let b, p
const sleep = (ms) => p.waitForTimeout(ms),
  click = async (selector) => {
    await p
      .locator(selector + ':visible')
      .first()
      .click()
    await sleep(320)
  }
async function snap(name) {
  const file = p.viewportSize().width + '-' + name
  await sleep(320)
  results[file] = await p.evaluate(() => {
    const rect = (e) => e.getBoundingClientRect(),
      shown = (e) =>
        rect(e).width &&
        rect(e).bottom > 0 &&
        rect(e).top < innerHeight &&
        getComputedStyle(e).visibility !== 'hidden'
    const el =
      [
        ...document.querySelectorAll(
          '[role=dialog],#modal article,#dialog article,.net-pop,#net-results',
        ),
      ]
        .filter(shown)
        .at(-1) || document.body
    return {
      w: document.documentElement.scrollWidth,
      h: document.documentElement.scrollHeight,
      overflow: [el, ...el.querySelectorAll('.scroll,.net-scroll')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1)
        .map((e) => [e.className, e.scrollWidth - e.clientWidth]),
      small: [
        ...new Set(
          [...el.querySelectorAll('button,summary,a[href],input')]
            .filter(shown)
            .filter((e) => Math.min(rect(e).height, rect(e).width) < 43.9)
            .map((e) =>
              [
                e.dataset.go || e.id || e.textContent.slice(0, 12),
                Math.round(rect(e).width),
                Math.round(rect(e).height),
              ].join(' '),
            ),
        ),
      ],
      focus: document.activeElement.outerHTML.slice(0, 65),
    }
  })
  writeFileSync(out + run + '.json', JSON.stringify(results, null, 1))
  await p.screenshot({ path: out + file + '.jpg', quality: 85 })
  console.log(file)
}
try {
  for (const width of ['online', 'send', 'tour'].includes(run)
    ? [1440]
    : run === 'review'
      ? [375]
      : sizes) {
    b = await launch()
    p = await b.newPage({ viewport: size(width), hasTouch: width < 900 })
    p.setDefaultTimeout(60000)
    p.on('pageerror', (e) => console.error('pageerror', e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 130))
    })
    if (run === 'online') {
      await online()
      break
    }
    if (run === 'tour') {
      await p.goto(origin + '?practice')
      await p.waitForSelector('#skipLesson')
      await click('#skipLesson')
      await sleep(1600)
      await snap('hud')
      await p.setViewportSize(size(390))
      await p.keyboard.press('t')
      await p.waitForSelector('#toast strong', { timeout: 75000 })
      await snap('delivery')
      break
    }
    if (run === 'send') {
      await p.goto(origin + '?practice')
      await p.waitForSelector('#skipLesson')
      await click('#skipLesson')
      await click('.pMenu')
      await click('#modal [data-go=home]')
      await click('#modal [data-go^="item:"]')
      const triplet = async (name) => {
        for (const w of [1440, 375, 390]) {
          await p.setViewportSize(size(w))
          await sleep(550)
          await snap(name)
        }
      }
      await triplet('item')
      for (let remaining = 36; remaining > 0; remaining--) {
        const ready = await p.locator('[data-go="leverage:10"]').isEnabled()
        if (ready) break
        console.log(
          await p
            .locator('#modal')
            .innerText()
            .then((t) => t.split('Send It').at(-1).slice(0, 56)),
        )
        await sleep(5000)
      }
      await click('[data-go="leverage:10"]')
      await triplet('send')
      await click('[data-go^="sendNow:"]')
      await p.waitForFunction(() =>
        document.getElementById('modal')?.innerText.includes('Liquidation USD'),
      )
      await triplet('active')
      break
    }
    await p.goto(origin)
    await p.waitForSelector('#hero')
    await sleep(2700)
    await snap('title')
    if (run === 'review') {
      await click('[data-go=leaders]')
      await sleep(2200)
      await snap('leaders')
      await p.keyboard.press('Shift+Tab')
      assert(await p.evaluate(() => !!document.activeElement.closest('[role=dialog]')))
      await p.keyboard.press('Tab')
      assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'close')
      await p.keyboard.press('Escape')
      await p.goto(origin + '?practice')
      await p.waitForSelector('#skipLesson')
      await click('#skipLesson')
      for (const w of [375, 390]) {
        await p.setViewportSize(size(w))
        await sleep(1250)
        await snap('hud')
      }
      break
    }
    await click('[data-go=leaders]')
    await sleep(2600)
    await snap('leaders')
    await p.goto(origin + '?practice')
    await p.waitForSelector('#skipLesson')
    await click('#skipLesson')
    await sleep(1200)
    await snap('hud')
    for (const tab of ['home', 'upgrade', 'pawn', 'book', 'market', 'scores']) {
      await click('.pMenu')
      await click('#modal [data-go=' + tab + ']')
      await snap(tab)
      await click('#modal [data-go=close]')
    }
    await b.close()
    b = null
  }
} finally {
  await b?.close()
  server.closeAllConnections()
  server.close()
}

async function online() {
  const log = [],
    record = (event, data) => {
      log.push({ at: new Date().toISOString(), event, data })
      console.log(event, JSON.stringify(data)?.slice(0, 160))
      writeFileSync(out + 'room.json', JSON.stringify(log, null, 2))
    }
  const ready = async () => {
    for (;;) {
      const h = await fetch('https://crasho.201-18-198-162.sslip.io/health', {
        signal: AbortSignal.timeout(12000),
      }).then((r) => r.json())
      record('health', { live: h.live, queue: h.queue, ok: h.ok })
      if (h.ok && h.queue === 0 && h.live === 0) return
      await sleep(12000)
    }
  }
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      try {
        const d = JSON.parse(payload)
        if (['match', 'over', 'error'].includes(d.type))
          record(d.type, {
            roomId: d.roomId,
            room: d.room,
            seat: d.seat,
            points: d.points,
            winner: d.winner,
            settledBy: d.settledBy,
            message: d.message?.slice(0, 110),
          })
      } catch {}
    }),
  )
  p.on('pageerror', (e) => record('error', e.message.slice(0, 170)))
  const resize = async (w) => {
    await p.setViewportSize(size(w))
    await sleep(520)
  }
  const across = async (key, widths = sizes) => {
    for (const w of widths) {
      await resize(w)
      await snap('online-' + key)
      record(key, { w, text: (await p.locator('body').innerText()).slice(0, 400) })
    }
  }
  await ready()
  await p.goto(origin + '?online=bots')
  await p.waitForSelector('[data-go=guest]')
  await ready()
  await click('[data-go=guest]')
  try {
    await p.waitForSelector('#net-play', { timeout: 150000 })
  } catch (e) {
    await snap('connection')
    throw e
  }
  await sleep(3600)
  if (await p.locator('#skipLesson').isVisible()) await click('#skipLesson')
  await resize(390)
  const start = Date.now()
  const alarm = async () => {
    await p.waitForSelector('#net-play.surge #net-alarm', { timeout: 104000 })
    for (const w of [390, 375, 1440]) {
      if (p.viewportSize().width !== w) await resize(w)
      if (!(await p.locator('#net-play.surge').count())) break
      await snap('online-alarm')
      record('alarm', { w, text: await p.locator('#net-alarm').innerText() })
    }
  }
  const panel = async (name, sel) => {
    await resize(1440)
    await click(sel)
    await p.waitForSelector('.net-pop article')
    await p.keyboard.press('Tab')
    record('tab', await p.evaluate(() => document.activeElement.closest('.net-pop') !== null))
    await p.keyboard.press('Shift+Tab')
    await across(name)
    await click('.net-pop [data-go=dismiss]')
  }
  try {
    await across('hud', [390, 375, 1440])
    await resize(390)
    await alarm()
    await panel('collection', '.marketTools [data-go=book]')
    await panel('base', '.net-dock [data-go=base]')
    await panel('prices', '.marketTools [data-go=market]')
    await panel('scores', '.marketRank')
    if (!sizes.every((w) => results[w + '-online-alarm']) && Date.now() - start < 205000) {
      await resize(390)
      await alarm()
    }
  } catch (e) {
    record('screens error', e.message.slice(0, 160))
    await snap('diagnosis')
  }
  await p.waitForSelector('#net-results', { timeout: 385000 })
  await p
    .waitForFunction(
      () => document.querySelector('#settlement')?.textContent.includes('Settled'),
      null,
      { timeout: 95000 },
    )
    .catch(() => record('settlement', 'not confirmed'))
  await across('results')
}
