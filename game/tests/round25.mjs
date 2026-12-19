// From game: npm run build && node --import tsx tests/round25.mjs
// Serve the unmodified production bundle. Late-session cases use normal v3 saves.
import { launch } from './browser.mjs'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'

import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { decode } from '../src/market/oracle.ts'
import { action, observe } from '../src/game/economy.ts'
import { context } from '../src/game/physics.ts'
import { atHome, empty } from '../src/game/state.ts'
import { lessonTarget } from '../src/game/guide.ts'
import { create, point, pad, home, shop, cast } from '../src/game/state.ts'
import { tick } from '../src/game/tick.ts'
const path = '../qa/round25/',
  root = resolve(process.env.PROOF_ROOT || 'dist')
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
  const shotIf = async (name, re) => {
    await snap(name)
    assert.match(await p.locator('body').innerText(), re)
  }
  const waitText = (sel, text) =>
    p.waitForFunction(
      ([sel, text]) => document.querySelector(sel)?.innerText.includes(text),
      [sel, text],
      { timeout: 35000 },
    )
  const group = async (name, fn) => {
    if (mode !== 'all' && !mode.split(',').includes(name)) return
    try {
      await fn()
    } catch (e) {
      console.error('FAILED', name, e.message.slice(0, 400))
      errors.push(name)
      await p.keyboard.up('e').catch(() => {})
    }
  }
  await group('ladder', async () => {
    const s = run(start(), 10500)
    await saved(s, home(0), Math.PI / 2)
    await shotIf('01-ladder', /Raid .*Wen\/s/)
    const a = s.ps[1].items.find((a) => cast[a.k].tier === 4)
    run(s, Math.max(a.safe, s.t, s.ps[1].manual, s.ps[1].robbed))
    const q = pad(1, a.slot)
    await saved(s, point(q.x - 0.8, q.d), Math.PI / 2)
    console.log('Larry', a.k, context(s, s.ps[0]))
    await shotIf('01-speed', /Need Speed 3/)
  })
  await group('air', async () => {
    await saved(run(start(), 19020), point(0, 8))
    await shotIf('03-race', /Airdrop/)
    await saved(run(start(), 19530), point(-5, 9), 0.55)
    await waitText('#guide', 'Steal it back')
    await waitText('#toast', 'grabbed the Airdrop!')
    await snap('03-courier')
  })
  await group('hold', async () => {
    const s = run(start(), 1900),
      target = lessonTarget(s)
    console.log('hold', target.v.i, target.at)
    await saved(s, target.at)
    await p.keyboard.down('e')
    await p.waitForTimeout(320)
    await p.screenshot({ path: path + '08-hold.jpg', quality: 85 })
    await p.keyboard.up('e')
    const input = { ...empty(), e: true, press: true }
    for (let i = 0; i < 210 && !s.ps[0].bag.length; i++) {
      tick(s, input)
      input.press = false
    }
    assert.ok(s.ps[0].bag.length)
    s.notices.length = 0
    await saved(s, point(-12, -6), -Math.PI / 2)
    await p.keyboard.down('w')
    await waitText('#scoreLines', 'steal banked')
    await p.keyboard.up('w')
    await Promise.all([
      p.screenshot({ path: path + '04-bank.jpg', quality: 85 }),
      p
        .locator('#scoreLines')
        .innerText()
        .then((lines) => {
          console.log('04-bank', lines)
          assert.match(lines, /heist/)
          assert.match(lines, /You passed/)
        }),
    ])
  })
  await group('defend', async () => {
    await saved(run(start(), 39590), home(0), -Math.PI / 2)
    await waitText('#pAlert', 'coming')
    await snap('07-warning')
    await waitText('#scoreLines', 'tag')
    await p.keyboard.press('Tab')
    await p.waitForSelector('.scores')
    await shotIf('07-standings', /Raids defended 1\/1/)
  })
  await group('rich', async () => {
    const s = start(1),
      h = s.ps[0]
    s.auto = true
    s.lesson = 1
    s.ps[2].items[0].safe = 0
    const auto = (n) => {
      while (s.t < n) {
        if (atHome(h) && h.up[0] < 4 && s.t % 30 === 0) action(s, h, 'upgrade', 0)
        tick(s)
        s.notices.length = 0
      }
    }
    auto(22000)
    const copy = structuredClone(s)
    await saved(copy, home(0), -Math.PI / 2)
    await waitText('#scoreLines', 'collected Wen')
    await snap('05-batch')
    assert.equal(await p.locator('#scoreLines div').filter({ hasText: 'collected Wen' }).count(), 1)
    auto(54020)
    console.log('raids', s.defence, s.flank)
    await saved(s, home(0), 1)
    await shotIf('07-dual', /Two raiders/)
    assert.ok(s.flank)
  })
  await group('away', async () => {
    await saved(run(start(), 1850), point(0, 8), Math.PI)
    await p.keyboard.press('u')
    await click('[data-go^="item:"]')
    await shotIf('09-away', /At home only/)
  })
  await group('ride', async () => {
    await saved(run(start(), 2110), home(0), 0.95)
    await shotIf('10-ride', /Ride the Crash/)
    await saved(run(start(), 2220), pad(7, 0), -1)
    await shotIf('10-dry', /unguarded|Stay dry/)
    assert.doesNotMatch(await p.locator('#guide').innerText(), /Ride the Crash/)
  })
  await group('market', async () => {
    // Both starters use SOL. Fill Larry's order from the repo's actual
    // PriceUpdateV2 trace. A restored save clears quotes, so Send It for
    // the viewer must still wait for a fresh live minute in Chromium.
    const trace = JSON.parse(gunzipSync(readFileSync(new URL('quotes.json.gz', import.meta.url)))).map(
      (row) => decode(row[2]),
    )
    const town = create(13, trace[60].time * 1000),
      larry = town.ps[1]
    observe(town, { SOL: trace.slice(0, 61) })
    assert.ok(action(town, larry, 'send', larry.items[0].uid, 10))
    observe(town, { SOL: trace.slice(0, 62) })
    assert.equal(larry.order.lev, 10)
    town.notices.length = 0
    await saved(town, point(21, -6.4), Math.PI / 2)
    await shotIf('06-quote', /10× Send It/)
    await p.waitForSelector('#send-ready:visible', { timeout: 135000 })
    assert.equal(await p.locator('#send-ready').getAttribute('data-go'), 'goBase:0')
    await shotIf('09-send', /Send It · at home · \d+ m/)
    const label = p.locator('#labels .cash').filter({ hasText: '10× Send It' })
    assert.match(await label.first().innerText(), /Wen\/s/)
    await snap('06-boost')
    await click('#send-ready')
    await waitText('#guide', 'Your base')
    await snap('09-return')
  })
  await group('phone', async () => {
    await p.setViewportSize({ width: 390, height: 844 })
    await saved(run(start(), 1840), home(0), 0.97)
    await shotIf('08-phone', /Raid .*\n\+\d+\/s/)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390)
  })
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
}
