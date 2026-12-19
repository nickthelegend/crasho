// Run after a production build. "online" spends one sponsored guest entry.
import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname, resolve } from 'node:path'
const dist = resolve(process.env.PROOF_ROOT || 'dist')
const out = process.env.PROOF_OUTPUT || '../qa/round25/'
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
      seal: document.querySelector('.tee-state')?.innerText,
      bounds: all('.net-label,.tee-state').map((el) => [
        el.innerText,
        round(rect(el).left),
        round(rect(el).right),
        el.scrollWidth - el.clientWidth,
      ]),
      alarmText: alarm?.innerText,
      notice: document.querySelector('#toast')?.innerText,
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
      for (const [name, yes] of Object.entries({
        carry: /Bring it home/.test(tip),
        bank: /banked/.test(notice),
        pad: /Yoink/.test(hand),
        race: /Airdrop/.test(tip),
        rank: /passed/.test(points),
        defend: /coming for pad/.test(tip),
      }))
        if (yes && !data.screens['p-online-' + name]) await snap('online-' + name)
      const key = tip.slice(0, 14) + hand
      if (last !== key) {
        console.log('play', tip.replaceAll('\n', ' '), hand)
        last = key
      }
      if (enabled && /Grab|Place|Tag|Yoink|Steal/i.test(hand)) {
        const r = await p.locator('#net-action').boundingBox()
        await touch('touchStart', [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }])
        if (/Yoink|Steal/i.test(hand)) {
          await wait(1000)
          if (!data.screens['p-online-hold']) await snap('online-hold')
          await wait(2400)
        } else await wait(100)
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
  for (const [key, m] of Object.entries(data.screens)) {
    assert.ok(
      m.bounds.every(([, l, r]) => l >= 0 && r <= m.width),
      key,
    )
    assert.ok(!m.alarmText || !m.notice?.includes('MARGIN CALL!'), key)
    assert.ok(!m.seal || m.seal.length <= 14, key)
  }
  assert.deepEqual(data.errors, [])
}
try {
  if (mode === 'online') await online()
  else throw Error('Specify online to play one guest room')
} finally {
  await b?.close()
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
}
