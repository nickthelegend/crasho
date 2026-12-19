import { launch } from './browser.mjs'
import { createServer } from 'node:http'
import { createReadStream, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
const out = '../qa/round16a/',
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
const host = 'https://crasho.201-18-198-162.sslip.io'
let b,
  over = false,
  accountNotifications = 0,
  logNotifications = 0
const evidence = []
function record(type, details, at = Date.now()) {
  const row = { at: new Date(at).toISOString(), type, details }
  evidence.push(row)
  writeFileSync(out + 'room.json', JSON.stringify(evidence, null, 2) + '\n')
  console.log(row.at, type, JSON.stringify(details).slice(0, 180))
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function ready() {
  for (;;) {
    const h = await fetch(host + '/health', { signal: AbortSignal.timeout(12000) }).then((r) => r.json())
    record('health', { live: h.live, queue: h.queue })
    if (h.live === 0 && h.queue === 0 && h.ok) return
    await sleep(12000)
  }
}
try {
  await ready()
  b = await launch()
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } })
  p.setDefaultTimeout(9000)
  const shots = new Set()
  let shooting = Promise.resolve()
  const snap = (id) => {
    if (shots.has(id)) return
    shots.add(id)
    shooting = shooting
      .then(() => p.screenshot({ path: out + id + '.jpg', quality: 92, timeout: 15000 }))
      .catch((e) => record('screenshot error', e.message.slice(0, 100)))
  }
  p.on('pageerror', (e) => record('page error', e.message.slice(0, 135)))
  p.on('console', (m) => {
    if (m.type() === 'error') record('console error', m.text().split('?')[0].slice(0, 110))
  })
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      try {
        const d = JSON.parse(payload)
        if (d.method === 'accountNotification') accountNotifications++
        if (d.method === 'logsNotification') logNotifications++
        if (d.type === 'match') record('match', { roomId: d.roomId, room: d.room, seat: d.seat })
        if (d.type === 'over') {
          over = true
          record('over', {
            roomId: d.roomId,
            points: d.points,
            winner: d.winner,
            settledBy: d.settledBy,
          })
        }
        if (d.type === 'error') record('lobby error', d.message?.slice(0, 120))
      } catch {}
    }),
  )
  await p.exposeFunction('noteToast', (text, at) => {
    record('toast', text, at)
    const labels = [
      ['listed', /^Listed/],
      ['raid', /Raid!|Yoink|RUGGED|Catch |Tagged!/],
      ['placed', /^Placed/],
      ['armed', /^Send It/],
      ['airdrop', /^Airdrop(?! · Waiting)/],
      ['bell', /^GAME OVER/],
      ['wave', /^MARGIN/],
    ]
    for (const [id, pattern] of labels) if (pattern.test(text)) snap(id)
  })
  await p.addInitScript(() => {
    new MutationObserver((records) => {
      for (const r of records)
        if (r.target.id === 'toast')
          for (const node of r.addedNodes) {
            const msg = node.textContent?.trim()
            if (msg) void window.noteToast(msg, Date.now())
          }
    }).observe(document, { childList: true, subtree: true })
  })
  await p.goto(origin + '?online=bots')
  const click = async (sel) => {
    await p
      .locator(sel + ':visible')
      .first()
      .click()
    await sleep(450)
  }
  await p.waitForSelector('[data-go=guest]', { timeout: 45000 })
  await ready()
  await click('[data-go=guest]')
  await p.waitForSelector('#net-play', { timeout: 145000 })
  const start = Date.now()
  record('live', { accountNotifications, logNotifications })
  await sleep(3900)
  if (await p.locator('#skipLesson').isVisible()) await click('#skipLesson')
  const keys = new Set()
  async function steer(next) {
    for (const k of keys)
      if (!next.has(k)) {
        await p.keyboard.up(k)
        keys.delete(k)
      }
    for (const k of next)
      if (!keys.has(k)) {
        await p.keyboard.down(k)
        keys.add(k)
      }
  }
  let placed = false,
    prev = '',
    due = 0,
    boost = false,
    gift = false
  const hud = () =>
    p.evaluate(() => {
      const text = (id) => document.getElementById(id)?.textContent || ''
      const arrow = document.querySelector('#net-tip i')
      return {
        clock: text('net-clock'),
        bank: text('net-bank'),
        tip: text('net-tip'),
        action: text('net-action'),
        disabled: document.querySelector('#net-action')?.disabled,
        angle: arrow ? parseFloat(arrow.style.transform.slice(7)) : null,
        gift: document.querySelector('.marketGift')?.textContent,
        shield: text('net-shield'),
      }
    })
  while (Date.now() - start < 92000 && !(await p.locator('#net-results').count())) {
    const h = await hud()
    if (h.action !== prev) {
      record('play', h)
      prev = h.action
    }
    if (/\+[1-9]/.test(h.bank)) {
      placed = true
      break
    }
    const next = new Set()
    if (!h.disabled && /Grab|Place/.test(h.action)) next.add('e')
    else if (!/Sign|Hold/.test(h.action) && h.angle !== null) {
      const x = Math.sin(h.angle),
        z = Math.cos(h.angle)
      if (Math.abs(x) > 0.42) next.add(x > 0 ? 'd' : 'a')
      if (Math.abs(z) > 0.42) next.add(z > 0 ? 'w' : 's')
    }
    await steer(next)
    await sleep(240)
  }
  await steer(new Set())
  record('at home', { placed, ...(await hud()) })
  await sleep(3400)
  while (!over && Date.now() - start < 410000) {
    if (await p.locator('#net-results').count()) {
      await sleep(1700)
      continue
    }
    const h = await hud()
    if (Date.now() >= due) {
      record('home watch', { ...h, accountNotifications, logNotifications })
      due = Date.now() + 20500
      if (
        placed &&
        ((!gift && h.gift?.includes('Ready')) || !boost) &&
        !/Crash (in [0-5]s|LIVE)/.test(h.clock)
      ) {
        try {
          await click('.marketGift')
          for (const sel of [
            '[data-go=airdrop]:enabled',
            '[data-go^="send:"][data-go*=":2:"]:enabled',
          ]) {
            if ((sel.includes('send') ? boost : gift) || !(await p.locator(sel).count())) continue
            await click(sel)
            if (sel.includes('send')) boost = true
            else gift = true
            record('pressed', sel)
            break
          }
        } catch (e) {
          record('panel', e.message.slice(0, 85))
        }
        await p.keyboard.press('Escape')
      }
      const sigs = await p
        .locator('#proof a[title]')
        .evaluateAll((links) => links.map((l) => l.title).filter((v) => v.length > 75))
      if (sigs.length) record('proof signatures', sigs)
    }
    await sleep(1450)
  }
  await sleep(3400)
  snap('results')
  await shooting
  record('finish', {
    accountNotifications,
    logNotifications,
    over,
    settlement: await p
      .locator('#settlement')
      .textContent()
      .catch(() => ''),
  })
} finally {
  try {
    await b?.close()
  } finally {
    server.closeAllConnections()
    server.close()
  }
}
