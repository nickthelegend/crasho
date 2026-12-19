// Run after a production build. "online" spends one sponsored guest entry.
import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname, resolve } from 'node:path'
const dist = resolve(process.env.PROOF_ROOT || 'dist')
const out = process.env.PROOF_OUTPUT || '../qa/round22/'
mkdirSync(out, { recursive: true })
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const file = resolve(dist, '.' + (path === '/' ? '/index.html' : path))
  try {
    if (!file.startsWith(dist + '/')) throw Error()
    const data = readFileSync(file)
    res.setHeader(
      'Content-Type',
      {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.webp': 'image/webp',
        '.png': 'image/png',
        '.woff2': 'font/woff2',
        '.json': 'application/json',
      }[extname(file)] || 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port + '/'
const hosted = 'https://crasho.201-18-198-162.sslip.io'
const mode = process.argv[2] || 'local'
let p, b, prefix
const wait = (ms) => p.waitForTimeout(ms)
const data = { screens: {}, events: [], errors: [] }
const save = () => writeFileSync(out + prefix + '-' + mode + '.json', JSON.stringify(data, null, 2))
const record = (name, detail) => {
  console.log(new Date().toISOString(), name, detail)
  data.events.push({ time: new Date().toISOString(), name, detail })
  save()
}
async function open(width) {
  prefix = width === 390 ? 'p' : width === 375 ? 's' : 'd'
  const phone = width < 900
  b = await launch()
  p = await b.newPage({
    viewport: { width, height: width === 390 ? 844 : width === 375 ? 667 : 900 },
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: width === 375 ? 'reduce' : 'no-preference',
  })
  p.setDefaultTimeout(60000)
  p.on('pageerror', (e) => {
    data.errors.push(e.message.slice(0, 150))
    save()
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 100))
  })
}
async function snap(name) {
  const file = prefix + '-' + name
  // Sample the settled sheet, even when a WebGL frame delays the start of its transition.
  await p.evaluate(async () => {
    await Promise.allSettled(
      [...document.querySelectorAll('[role=dialog]')].flatMap((el) =>
        el.getAnimations().map((a) => a.finished),
      ),
    )
  })
  const metric = await p.evaluate(() => {
    const rect = (e) => e.getBoundingClientRect(),
      round = (n) => Math.round(n * 10) / 10
    const shown = (e) =>
      rect(e).width > 0 &&
      rect(e).height > 0 &&
      rect(e).bottom > 0 &&
      rect(e).top < innerHeight &&
      getComputedStyle(e).visibility !== 'hidden'
    const all = (q, root = document) => [...root.querySelectorAll(q)].filter(shown)
    const root = all('[role=dialog],#net-results,#net-lobby').at(-1) || document.body
    const tap = all(
      'button,summary,a[href],input,.float[data-go],.net-label[data-crown],.net-label[data-seat]',
      root,
    ).filter((e) => !e.classList.contains('dimLabel'))
    const hud = all(
      '#pBank,#pClock,#guide,#skipLesson,.pMenu,#pAlert,.marketRank,.marketGift,.marketPill,#net-clock,#net-tip,#net-bank,#net-alarm,#proof summary',
    )
    const height = root === document.body ? Math.max(0, ...hud.map((e) => rect(e).bottom)) : 0
    const chart = all('.crash-chart')[0],
      alarm = all('#pAlert,#net-alarm')[0]
    const overflow = [
      document.documentElement,
      root,
      ...all(
        '.scroll,.net-scroll,.recap,.marketStrip,.marketPill,.marketGift,#guide,#net-tip,#podium',
        root,
      ),
    ]
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => [e.id || e.className || e.tagName, e.scrollWidth - e.clientWidth])
    const covers = all('#toast,#pAlert,#net-alarm,#skipLesson').map(rect)
    const labels = all('.float,.net-label')
    const worldTargets = tap
      .filter((e) => e.closest('#labels'))
      .map((e) => [
        e.dataset.go || e.dataset.seat || 'crown',
        round(rect(e).width),
        round(rect(e).height),
      ])
    return {
      width: innerWidth,
      height: innerHeight,
      overflow,
      worldTargets,
      targets: tap.length,
      minTarget: tap.length
        ? round(Math.min(...tap.map((e) => Math.min(rect(e).width, rect(e).height))))
        : null,
      small: tap
        .filter((e) => Math.min(rect(e).width, rect(e).height) < 43.99)
        .map((e) => [
          e.id || e.dataset.go || e.innerText.slice(0, 20),
          round(rect(e).width),
          round(rect(e).height),
        ]),
      hudBottom: round(height),
      hudPercent: round((height / innerHeight) * 100),
      chart: chart
        ? [
            round(rect(chart).height),
            getComputedStyle(chart).opacity,
            round(rect(chart).bottom),
            alarm && round(rect(alarm).top),
          ]
        : undefined,
      labels: labels.length,
      dimmed: labels.filter((e) => e.classList.contains('dimLabel')).length,
      unfaded: labels
        .filter((e) => !e.classList.contains('dimLabel'))
        .map(rect)
        .filter((r) =>
          covers.some(
            (c) => r.top < c.bottom && r.bottom > c.top && r.left < c.right && r.right > c.left,
          ),
        ).length,
    }
  })
  data.screens[file] = metric
  save()
  console.log(file, metric.overflow, metric.small, metric.hudBottom)
  await p.screenshot({ path: out + file + '.jpg', quality: 85, timeout: 30000 })
}
const tap = async (q) => {
  const el = p.locator(q).first()
  if (prefix === 'd') await el.click({ timeout: 10000 })
  else await el.tap({ timeout: 10000 })
  await wait(380)
}
const visible = (q) => p.locator(q).first().isVisible()
const text = (q) =>
  p
    .locator(q)
    .allInnerTexts()
    .then((x) => x.join(' '))
async function online() {
  await open(390)
  const check = async (path) =>
    (await fetch(hosted + path, { signal: AbortSignal.timeout(15000) })).json()
  record('quota', await check('/quota'))
  const { live, queue, ok } = await check('/health')
  record('health', { ok, live, queue })
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      try {
        const { type, roomId, seat, winner, points, settledBy, message } = JSON.parse(payload)
        if (['match', 'over', 'error'].includes(type))
          record(type, { roomId, seat, winner, points, settledBy, message })
      } catch {}
    }),
  )
  await p.goto(url)
  await p.waitForSelector('#opening.ready')
  await p.waitForFunction(
    () =>
      document.querySelector('.mode-bots:enabled') ||
      document.querySelector('.mode-bots small')?.textContent,
  )
  await wait(950)
  await snap('online-title')
  if (!(await visible('.mode-bots:enabled'))) return record('quota-blocked', await text('#live'))
  await tap('.mode-bots')
  await p.waitForSelector('#net-lobby [data-go=guest]')
  await snap('online-wallet')
  await tap('[data-go=guest]')
  await snap('online-lobby')
  await p.waitForSelector('#net-play,#net-lobby .net-error', { timeout: 300000 })
  if (!(await visible('#net-play'))) {
    await snap('online-failure')
    return record('join-failed', await text('#net-lobby'))
  }
  await wait(3400)
  const dismiss = async () => {
    if (await visible('.net-pop [data-go=dismiss]')) await tap('.net-pop [data-go=dismiss]')
  }
  const attempt = async (name, fn) => {
    try {
      await fn()
    } catch (e) {
      record(name + ' missed', e.message.slice(0, 125))
      await dismiss().catch(() => {})
    }
  }
  await snap('online-guide')
  const cdp = await p.context().newCDPSession(p)
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  const deadline = Date.now() + 470000
  let last = '',
    alarm = false,
    wave = false,
    toast = false,
    played = false
  const seen = new Set()
  async function play(ms) {
    const end = Date.now() + ms
    const box = await p.locator('#net-stick').boundingBox()
    while (Date.now() < end && (await visible('#net-play'))) {
      const { angle, tip, hand, enabled, alarmText, notice, surge, moving, points } = await p.evaluate(
        () => {
          const s = (q) => document.querySelector(q),
            t = (q) => s(q)?.innerText || ''
          return {
            angle: s('#net-tip i')?.style.transform,
            tip: t('#net-tip'),
            hand: t('#net-action'),
            enabled: !s('#net-action')?.disabled,
            alarmText: t('#net-alarm'),
            notice: t('#toast'),
            surge: !!s('#net-play.surge'),
            moving: !!s('#net-play.wave-moving'),
            points: t('#scoreLines'),
          }
        },
      )
      if (notice && !seen.has(notice)) {
        seen.add(notice)
        record('toast', notice)
        if (!toast || seen.size < 4) {
          await snap('online-toast-' + seen.size)
          toast = true
        }
      }
      if (surge && !moving && !alarm) {
        record('alarm', alarmText)
        await snap('online-alarm')
        alarm = true
      }
      if (surge && moving && !wave) {
        await snap('online-wave')
        wave = true
      }
      if (!played && points) {
        record('points', points)
        await snap('online-points')
        played = true
      }
      const key = tip.slice(0, 14) + hand
      if (last !== key) {
        console.log('play', tip.replaceAll('\n', ' '), hand)
        last = key
      }
      if (enabled && /Grab|Place|Tag|Yoink|Steal/i.test(hand)) {
        const r = await p.locator('#net-action').boundingBox()
        await touch('touchStart', [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }])
        await wait(/Yoink|Steal/i.test(hand) ? 3500 : 100)
        await touch('touchEnd', [])
        await wait(650)
      } else if (angle && !surge && !/Signing|Wait/.test(hand)) {
        const a = parseFloat(angle.slice(7))
        await touch('touchStart', [
          { x: box.x + box.width / 2 + 41 * Math.sin(a), y: box.y + box.height / 2 - 41 * Math.cos(a) },
        ])
        await wait(440)
        await touch('touchEnd', [])
      } else await wait(320)
    }
  }
  await attempt('initial play', () => play(18000))
  if (await visible('#skipLesson')) await tap('#skipLesson')
  await snap('online-hud')
  const panel = async (name, q) => {
    if (!q.includes('menuGrid')) await dismiss()
    await tap(q)
    await p.waitForSelector('.net-pop article', { timeout: 5000 })
    await wait(450)
    await snap('online-' + name)
    await dismiss()
  }
  await attempt('base', () => panel('base', '.net-dock [data-go=base]'))
  await attempt('collection', async () => {
    await tap('.net-dock [data-go=exit]')
    await panel('collection', '.menuGrid [data-go=book]')
  })
  if (await visible('.marketPill')) await attempt('market', () => panel('market', '.marketPill'))
  while (Date.now() < deadline && !(await visible('#net-results'))) {
    if (await visible('#net-play')) await attempt('play', () => play(15000))
    else await wait(1000)
    if (
      (await visible('#net-play')) &&
      !(await visible('#net-play.surge')) &&
      alarm &&
      !data.screens['p-online-live']
    ) {
      await snap('online-live')
      await attempt('live quotes', () => panel('live-market', '.marketPill'))
    }
  }
  await p.waitForSelector('#net-results', { timeout: 30000 })
  await snap('online-podium')
  await p
    .waitForFunction(() => document.querySelector('#settlement')?.innerText.includes('Settled'), null, {
      timeout: 110000,
    })
    .catch(() => {})
  await snap('online-results')
  record('results', await text('#winner,#personal,#podium,#settlement'))
}
try {
  if (mode === 'online') await online()
  else if (mode === 'quota') await quota()
  else if (mode === 'settled') await settled()
  else await local()
} finally {
  await b?.close()
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
}

async function local() {
  for (const w of process.argv.length > 3 ? process.argv.slice(3).map(Number) : [375, 390, 1440]) {
    Object.assign(data, { screens: {}, events: [], errors: [] })
    await open(w)
    try {
      await p.goto(url)
      await p.waitForSelector('#opening.ready')
      await wait(1150)
      await snap('title')
      await tap('#opening [data-go=settings]')
      const sheet = '#modal .sheet.narrow[role=dialog]'
      await p.waitForSelector(sheet)
      assert.doesNotMatch(await text(sheet), /Practice|comes later/)
      await snap('title-settings')
      await tap('#modal [data-go="set:mute"]')
      const close = '#modal header [data-go=close]'
      await p.focus(close)
      const tabs = []
      for (let i = 0; i < 30; i++) {
        await p.keyboard.press('Tab')
        const at = await p.evaluate(() =>
          document.activeElement.closest('#modal [role=dialog]')
            ? document.activeElement.dataset.go || document.activeElement.dataset.setting
            : null,
        )
        assert.ok(at, 'Escaped Settings at Tab ' + (i + 1))
        tabs.push(at)
      }
      record('30 Tabs from Close', tabs)
      await p.focus(close)
      await p.keyboard.press('Shift+Tab')
      assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'reset')
      await wait(250)
      await snap('settings-bottom')
      if (w === 375)
        for (const k of ['shake', 'flash']) assert.equal(await text('[data-go="set:' + k + '"]'), 'Off')
      await p.keyboard.press('Escape')
      await wait(250)
      assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'settings')
      // Hold the Practice module request briefly to sample the real entry loader.
      await p.route(
        '**/assets/main-*.js',
        async (r) => {
          await wait(1700)
          await r.continue()
        },
        { times: 1 },
      )
      await p.locator('#opening [data-go=practice]').click()
      await p.waitForURL('**/?practice', { waitUntil: 'commit' })
      await p.waitForSelector('#loading')
      await snap('loader')
      await p.waitForSelector('#guide', { timeout: 110000 })
      await p.waitForSelector('#loading', { state: 'detached' })
      await wait(350)
      await snap('guide')
      const guided = async (label, timeout = 85000) =>
        p.waitForFunction((x) => document.querySelector('#guide')?.innerText.includes(x), label, {
          timeout,
        })
      const press = async () => (w === 1440 ? p.keyboard.press('e') : tap('#interact'))
      const stuck = async (name) => {
        await guided('Stuck?')
        await snap(name)
        record('assistance', await text('#guide'))
        await tap('#guide')
        await p.waitForSelector('#guide:not(.stuck)')
      }
      // A bot can win a contested pickup. Follow the new waypoint in that case.
      for (let i = 0; i < 3; i++) {
        await stuck(i ? 'retarget-' + i : 'stuck')
        await p.waitForFunction(
          () =>
            document.querySelector('#hand')?.textContent === 'Grab' ||
            document.querySelector('#guide.stuck'),
        )
        if (!(await visible('#guide.stuck'))) await press()
        await p.waitForFunction(
          () =>
            document.querySelector('#guide')?.innerText.includes('Return to the blue stripe') ||
            document.querySelector('#guide.stuck'),
        )
        if ((await text('#guide')).includes('Return to the blue stripe')) break
      }
      await guided('Return to the blue stripe')
      await snap('grab')
      await stuck('carry-help')
      await p.waitForSelector('.spot-picker button:enabled')
      await snap('picker')
      const picker = await p.evaluate(() => {
        const box = (q) => document.querySelector(q)?.getBoundingClientRect().toJSON()
        const e = document.querySelector('.spot-picker button:disabled')
        return {
          picker: box('.spot-picker'),
          hand: box('#interact'),
          fg: e && getComputedStyle(e).color,
          bg: e && getComputedStyle(e).backgroundColor,
        }
      })
      record('picker', picker)
      await tap('.spot-picker button.lime')
      await guided('Raid')
      await snap('raid')
      if (w === 390) {
        await stuck('raid-stuck')
        await guided('Hold to steal')
        await snap('hold')
        await stuck('hold-help')
        await guided('Loot')
        await snap('lift')
      }
      await tap('#skipLesson')
      await wait(650)
      await snap('hud')
      const menu = async (name) => {
        await tap('#hud .pMenu')
        await tap('#modal .menuGrid [data-go=' + name + ']')
        await snap(name)
      }
      for (const name of ['home', 'scores', 'cycle', 'gift', 'settings']) {
        await menu(name)
        if (name === 'home') {
          await tap('#modal [data-go=upgrade]')
          await snap('upgrade')
        }
        if (name === 'settings') {
          await tap('#modal [data-go=bind]')
          await snap('controls')
        }
        await tap(close)
      }
      await p.waitForSelector('#hud.surge', { timeout: 180000 })
      await wait(1200)
      await snap('alarm')
      await p.waitForSelector('#hud:not(.surge)')
      await snap('wave')
    } catch (e) {
      record('local failure', String(e).slice(0, 200))
      console.log(await text('#guide,#hand,#pAlert,#toast,#modal header'))
      await snap('diagnostic')
      process.exitCode = 1
    } finally {
      await b.close()
    }
  }
}

// Offline component coverage only. Both refusals are produced by the real
// budget implementation using empty temporary journals. No session can leave.
async function quota() {
  const { Budget } = await import('../../backend/server/src/trust.ts')
  const { tmpdir } = await import('node:os')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const dir = mkdtempSync(tmpdir() + '/round22-budget-')
  const { roomLamports } = await fetch(hosted + '/quota').then((r) => r.json())
  assert.ok(roomLamports > 0)
  await open(390)
  let budget = new Budget(dir, 0)
  let attempts = 0
  try {
    await p.route('**/*', (route) => {
      const req = route.request()
      if (req.url().startsWith(url)) return route.continue()
      if (req.method() === 'GET' && req.url() === hosted + '/quota') {
        attempts++
        return route.fulfill({
          json: budget.quota('127.0.0.1', roomLamports),
          headers: { 'Access-Control-Allow-Origin': '*' },
        })
      }
      if (req.method() === 'GET' && req.url().startsWith(hosted + '/')) return route.continue()
      return route.abort()
    })
    await p.goto(url)
    await p.waitForSelector('.mode-bots small:not(:empty)')
    assert.equal(await p.locator('nav button:disabled').count(), 2)
    await wait(1300)
    await snap('quota-title')
    await tap('#opening [data-go=settings]')
    await snap('title-settings')
    await p.goto(url + '?online=bots')
    await p.waitForSelector('[data-go=guest]')
    attempts = 0
    await tap('[data-go=guest]')
    await p.waitForSelector('#net-lobby .net-error')
    assert.match(await text('.net-error'), /on this network/)
    assert.equal(await p.locator('#net-lobby button.lime').getAttribute('data-go'), 'practice')
    await wait(2700)
    assert.equal(attempts, 2) // authorization check and scope lookup
    record('isolated per-network budget', await text('.net-error'))
    await snap('quota-network')
    await tap('#net-lobby summary')
    await snap('quota-details')
    budget = new Budget(dir, undefined, 0)
    await tap('[data-go=retry]')
    await p.waitForSelector('.net-error')
    assert.match(await text('.net-error'), /for everyone/)
    record('isolated daily budget', await text('.net-error'))
    await snap('quota-day')
    await tap('[data-go=practice]')
    await p.waitForURL('**/?practice')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// Recheck the desktop sheet after its entry animation and the clickable world labels.
async function settled() {
  await open(Number(process.argv[3] || 1440))
  await p.goto(url + '?practice')
  await p.waitForSelector('#guide', { timeout: 110000 })
  await p.waitForSelector('#loading', { state: 'detached' })
  await tap('#skipLesson')
  await p.waitForSelector('.marketHud:not([hidden])')
  await wait(3500)
  await snap('market')
  await p.evaluate(() => {
    window.sheetSamples = []
    document.addEventListener('animationstart', (e) => {
      const sheet = e.target
      if (!sheet.matches('.sheet')) return
      const sample = () => {
        if (!sheet.isConnected) return
        const controls = Array.from(sheet.querySelectorAll('button,input'), (el) =>
          el.getBoundingClientRect(),
        ).filter((r) => r.width && r.height)
        if (controls.length)
          window.sheetSamples.push([
            sheet.getAttribute('aria-label'),
            Math.min(...controls.map((r) => Math.min(r.width, r.height))),
          ])
        if (sheet.getAnimations().some((a) => a.playState === 'running')) requestAnimationFrame(sample)
      }
      sample()
    })
  })
  await tap('#hud .pMenu')
  await tap('#modal .menuGrid [data-go=settings]')
  await snap('settings-settled')
  await tap('#modal [data-go=bind]')
  await snap('controls-settled')
  const samples = await p.evaluate(() => window.sheetSamples)
  record('Minimum dimensions during sheet entry', samples)
  assert.ok(samples.every(([, size]) => size >= 43.99))
  if (prefix === 'd') {
    await tap('#modal header [data-go=close]')
    await tap('.marketAuto')
    await p.waitForSelector('.float[data-go^="pin:"]:not(.dimLabel)', { timeout: 45000 })
    await snap('pins')
  }
  for (const entry of Object.values(data.screens)) {
    assert.deepEqual(entry.small, [])
    assert.deepEqual(entry.overflow, [])
  }
}
