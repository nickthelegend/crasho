// From game: npm run build && node --import tsx tests/round21.mjs
// Serve the unmodified production bundle. Late-session cases use normal v3 saves.
import { launch } from './browser.mjs'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { Budget } from '../../backend/server/src/trust.ts'
import { create, point, pad, home, shop, cast } from '../src/game/state.ts'
import { tick } from '../src/game/tick.ts'
const path = '../qa/round21/',
  root = resolve('dist'),
  dir = mkdtempSync(tmpdir() + '/crasho-r21-')
const budget = new Budget(dir, 0, 0)
const server = createServer((req, res) => {
  const file = resolve(
    root,
    '.' + (req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]),
  )
  try {
    if (!file.startsWith(root + '/')) throw Error()
    const data = readFileSync(file)
    res.writeHead(200, {
      'Content-Type':
        {
          '.js': 'text/javascript',
          '.html': 'text/html',
          '.css': 'text/css',
          '.webp': 'image/webp',
          '.png': 'image/png',
          '.woff2': 'font/woff2',
        }[extname(file)] || 'application/octet-stream',
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port + '/'
let browser, p
const errors = []
const snap = async (name) => {
  console.log(name, await p.locator('#guide,#pClock,#live,#scoreLines,#toast').allInnerTexts())
  await p.screenshot({ path: path + name + '.jpg', quality: 84, timeout: 30000 })
}
const run = (s, n) => {
  while (s.t < n) {
    tick(s)
    s.notices.length = 0
  }
  return s
}
const start = (seed = 73) => create(seed, Date.now())
const saved = async (s, at, yaw = 0) => {
  if (at) Object.assign(s.ps[0], at, { yaw, vx: 0, vd: 0, y: 0, floor: 0, ground: true })
  s.started = true
  s.auto = false
  const body = JSON.stringify({ s, history: [], prefs: { mute: true, quality: 'Low' } }, (_, v) =>
    typeof v === 'bigint' ? String(v) + 'n' : v,
  )
  let h = 2166136261
  for (let i = 0; i < body.length; i++) h = Math.imul(h ^ body.charCodeAt(i), 16777619)
  const state = JSON.stringify({ body, checksum: h >>> 0 })
  await p.goto('about:blank')
  await p.addInitScript(
    ({ state, id }) => {
      if (location.hash === '#' + id) localStorage.setItem('crasho.v1', state)
    },
    { state, id: sid },
  )
  await p.goto(url + '?practice#' + sid++)
  await p.waitForSelector('#pClock')
  await p.waitForTimeout(650)
  assert.equal(await p.evaluate(() => !!window.lab), false)
}
let sid = 1
const click = async (sel) => p.locator(sel).first().click({ timeout: 12000 })
const mode = process.argv[2] || 'all'
try {
  browser = await launch()
  p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  p.setDefaultTimeout(70000)
  p.on('pageerror', (e) => {
    console.log('page error', e.message)
    errors.push(e.message)
  })
  await p.route('**/quota', (route) =>
    route.fulfill({ json: budget.quota('local', 1), headers: { 'Access-Control-Allow-Origin': '*' } }),
  )
  await p.route('**/*', (route) => {
    const req = route.request()
    if (req.url().startsWith(url) || req.url().endsWith('/quota')) return route.fallback()
    if (req.method() === 'POST' && req.postDataJSON()?.method === 'getMultipleAccounts')
      return route.continue()
    return route.abort()
  })
  if (['all', 'early'].includes(mode)) {
    await p.goto(url)
    await p.waitForFunction(() => document.querySelector('#live')?.innerText.includes('Free online rooms used up'))
    assert.equal(await p.locator('nav button:disabled').count(), 2)
    await p.waitForTimeout(1450)
    await snap('01-rest')
    await click('[data-go=practice]')
    await p.waitForSelector('#pClock')
    await p.keyboard.press('t')
    await p.waitForFunction(() => document.querySelector('#guide')?.innerText.includes('earning'))
    await snap('09-collect')
    await p.waitForFunction(() => document.querySelector('#guide')?.innerText.includes('Loot'))
    await snap('06-lift')
    await p.waitForFunction(() =>
      document.querySelector('#scoreLines')?.innerText.includes('steal banked'),
    )
    await snap('06-banked')
  }
  if (['all', 'late'].includes(mode)) {
    const s = run(start(), 39590)
    await saved(s, home(0), -Math.PI / 2)
    await p.waitForFunction(() => document.querySelector('#pAlert')?.innerText.includes('coming'))
    await snap('02-incoming')
    await p.waitForFunction(() => document.querySelector('#pAlert')?.innerText.includes('Tag'))
    await snap('02-defend')
    await p.waitForFunction(() => document.querySelector('#scoreLines')?.innerText.includes('tag'))
    await snap('04-tag')
    await saved(run(start(), 17410), point(0, 9))
    await snap('03-race')
    assert.match(await p.locator('#guide').innerText(), /Airdrop/)
    await saved(run(start(), 17800), point(0, 16.5))
    await snap('03-approach')
    await p.waitForFunction(() =>
      document.querySelector('#guide')?.innerText.includes('Grab the Airdrop'),
    )
    await p.keyboard.press('e')
    await p.waitForFunction(
      () => document.querySelector('#guide')?.innerText.includes('Bank the Airdrop'),
      null,
      { timeout: 6000 },
    )
    await snap('03-carry')
  }
  if (['all', 'ride'].includes(mode)) {
    const ride = start()
    ride.lesson = 1
    ride.auto = true
    ride.ps[2].items[0].safe = 0
    await saved(run(ride, 6104), point(-11, 10), 0.4)
    await p.waitForFunction(
      () => document.querySelector('#scoreLines')?.innerText.includes('Crash income'),
      null,
      { timeout: 180000 },
    )
    // Capture the short-lived awards before a slow GPU presents the next frame.
    await Promise.all([
      p.screenshot({ path: path + '04-income.jpg', quality: 84 }),
      p
        .locator('#scoreLines')
        .innerText()
        .then((lines) => {
          console.log('04-income', lines)
          assert.match(lines, /rode the Crash/)
        }),
    ])
  }
  if (['all', 'guide'].includes(mode)) {
    await saved(run(start(), 1840), home(0), 0.97)
    assert.match(await p.locator('#guide').innerText(), /Raid .*Wen\/s[\s\S]*Home ~/)
    await snap('05-raid')
    await p.keyboard.press('Tab')
    await p.waitForSelector('.scores')
    const clock = await p.locator('#pClock').innerText()
    await snap('09-pause-start')
    await p.waitForTimeout(3250)
    assert.equal(await p.locator('#pClock').innerText(), clock)
    await snap('09-pause-end')
    await click('.scores [data-go="goBase:6"]')
    await p.waitForTimeout(420)
    assert.match(await p.locator('#guide').innerText(), /Andy/)
    await snap('05-pinned')
    await saved(run(start(), 2110), home(0), 0.95)
    assert.match(await p.locator('#guide').innerText(), /Ride the Crash/)
    await snap('07-ride')
    await p.waitForFunction(() => document.querySelector('#guide')?.innerText.includes('unguarded'))
    await snap('07-window')
    await p.setViewportSize({ width: 390, height: 844 })
    await saved(run(start(), 1840), home(0), 0.97)
    assert.match(await p.locator('#guide').innerText(), /Raid .*Wen\/s/)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
    await snap('05-phone')
    await p.setViewportSize({ width: 1280, height: 800 })
  }
  if (['all', 'camera'].includes(mode)) {
    const town = run(start(), 1900)
    for (const [i, name, yaw] of [
      [2, 'sid', 0],
      [1, 'larry', Math.PI],
      [6, 'andy', 0],
      [0, 'home', Math.PI],
    ]) {
      const q = pad(i, 0)
      await saved(town, point(q.x - Math.sign(q.x) * 1.18, q.d + (yaw === 0 ? -0.6 : 0.6)), yaw)
      await snap('08-' + name)
    }
    await saved(town, point(0, -5), Math.PI)
    await snap('05-crown')
  }
  if (['all', 'swap'].includes(mode)) {
    const swap = start(1)
    swap.lesson = 1
    swap.auto = true
    swap.ps[2].items[0].safe = 0
    run(swap, 2880)
    await saved(swap, shop)
    await p.keyboard.press('e')
    await click('[data-go=swap]')
    for (const a of swap.ps[0].items.filter((a) => !cast[a.k].tier).slice(0, 3))
      await click('[data-go="select:' + a.uid + '"]')
    await click('[data-go=review]')
    await click('[data-go=commit]')
    if (await p.locator('[data-go=commit]').count()) await click('[data-go=commit]')
    await p.waitForSelector('.moonStage')
    assert(
      await p.locator('.moonShow').evaluate((el) => el.getAnimations({ subtree: true }).length >= 5),
    )
    for (const [name, t] of [
      ['fly', 420],
      ['spin', 1270],
      ['slam', 2040],
      ['reveal', 2480],
    ]) {
      await p.evaluate((t) => {
        for (const a of document.querySelector('.moonShow').getAnimations({ subtree: true })) {
          a.pause()
          a.currentTime = t
        }
      }, t)
      await snap('10-' + name)
    }
  }
  if (['all', 'market'].includes(mode)) {
    await saved(start(4), home(0), 0.95)
    await p.waitForSelector('#send-ready:visible', { timeout: 115000 })
    await snap('10-before-gap')
    await p.evaluate(() => {
      const t = performance.now()
      while (performance.now() - t < 6100) {}
    })
    await p.waitForTimeout(1700)
    await snap('10-after-gap')
    assert(await p.locator('#send-ready').isVisible())
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
  rmSync(dir, { recursive: true, force: true })
}
