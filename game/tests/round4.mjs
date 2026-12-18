import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { CrashoClient, rules, P, MAP, CATALOG } from '../../backend/sdk/src/index.ts'
import { Keypair, PublicKey } from '@solana/web3.js'
import assert from 'node:assert/strict'
const base = process.env.GAME_URL || 'http://127.0.0.1:4183/'
const dir = process.env.QA_OUT || '../qa/round4/'
mkdirSync(dir, { recursive: true })
const mode = 'bots'
const browsers = []
const sanitize = (s) => s.replace(/token=[^\s&]+/g, 'token=…').slice(0, 300)
const results = { mode, errors: [], people: [] },
  save = () =>
    writeFileSync(
      dir + mode + '-evidence.json',
      JSON.stringify(results, (_, v) => (typeof v === 'bigint' ? String(v) : v), 2) + '\n',
    )
const shot = async (p, k) => {
  await p.screenshot({ path: dir + k + '.png' })
  console.log(k)
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const server = process.env.VITE_CRASHO_SERVER || 'http://localhost:8787'
const { erUrl, baseUrl } = await (await fetch(server + '/health')).json()
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: Keypair.generate() })
const pages = []
async function setup(i) {
  const mobile = process.argv[2] === 'roof'
  const b = await launch()
  browsers.push(b)
  const p = await b.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  pages[i] = p
  const record = (results.people[i] = { steps: [], actions: [], toasts: [] })
  const err = (m) => {
    results.errors.push(sanitize(m))
    console.log('ERROR', sanitize(m))
  }
  p.on('response', (res) => {
    if (res.status() >= 400) console.log('HTTP', res.status(), new URL(res.url()).pathname)
  })
  p.on('pageerror', (e) => err(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') err(m.text())
  })
  p.on('websocket', (ws) => {
    if (!ws.url().endsWith('/mm')) return
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'match') {
        record.room = m.room
        record.id = m.roomId
        record.seat = m.seat
        record.owner = m.players[m.seat]
      }
      if (m.type === 'over') record.over = m
      if (m.type === 'error') record.serverError = sanitize(m.message)
      console.log(i, m.type, m.roomId ?? '', m.seat ?? '', m.settledBy ?? '')
      save()
    })
  })
  await p.goto(base)
  await p.waitForSelector('[data-go=' + mode + ']')
  await p.evaluate(() => document.fonts.ready)
  await shot(p, mobile ? 'title-phone' : 'title')
  await p.click('[data-go=' + mode + ']')
  await p.waitForSelector('[data-go=guest]')
  await p.evaluate(() => document.fonts.ready)
  await shot(p, mobile ? 'wallet-phone' : 'wallet-' + mode)
  await p.exposeFunction('proofUpdated', (a, t, owner) => {
    if (t && record.toasts.at(-1) !== t) {
      console.log(i, t)
      record.toasts.push(t)
    }
    if (owner) record.sponsor = owner
    for (const [name, sig] of a) {
      const arr = name === 'Step' ? record.steps : record.actions
      if (!arr.some((x) => x.sig === sig)) {
        arr.push({ name, sig })
        if (name !== 'Step') console.log(i, name, sig)
      }
    }
    save()
  })
  await p.evaluate(() => {
    let old = ''
    setInterval(() => {
      const k =
        (document.getElementById('net-txs')?.textContent || '') +
        document.querySelector('#toast')?.textContent
      if (k === old) return
      old = k
      window.proofUpdated(
        [...document.querySelectorAll('#net-txs a')].map((a) => [
          a.parentElement.firstChild.textContent.trim(),
          a.title,
        ]),
        document.querySelector('#toast')?.textContent,
        document.querySelector('#proof a[href*="/tx/"]')?.title,
      )
    }, 90)
  })
  return p
}
const until = async (p, text, ms = 6000) =>
  p.waitForFunction(
    (s) => {
      const a = document.querySelector('#net-action')
      return a && !a.disabled && a.textContent.includes(s)
    },
    text,
    { timeout: ms },
  )
async function down(p, k) {
  await p.keyboard.down(k)
}
async function up(p, k) {
  await p.keyboard.up(k)
}
async function arrive(p, k, text, timeout) {
  await down(p, k)
  try {
    await until(p, text, timeout)
  } finally {
    await up(p, k)
  }
}
import { decode } from '../src/market/oracle.ts'
let page, key, r
const snap = (n) => shot(page, n)
const avatar = () => c.avatar(key, 0),
  read = () => c.room(key)
const at = async (t) => wait(Math.max(0, t * 1000 - Date.now()))
async function walk(axis, dest) {
  const a = await avatar(),
    sign = Math.sign(dest - a[axis])
  if (Math.abs(dest - a[axis]) < 12) return
  const button = axis === 'x' ? (sign > 0 ? 'd' : 'a') : sign > 0 ? 's' : 'w'
  const end = Date.now() + 20000
  await down(page, button)
  try {
    while (Date.now() < end) {
      const me = await avatar()
      if ((dest - me[axis]) * sign <= 16) break
      await wait(65)
    }
  } finally {
    await up(page, button)
  }
  await wait(365)
  const me = await avatar()
  console.log('arrived', axis, dest, me.x, me.z, me.high)
  return me
}
async function choose(j) {
  await until(page, 'Place', 3200)
  await snap('choose-' + j)
  await page.click('[data-go="spot:' + j + '"]', { timeout: 2200 })
  await wait(760)
  const rr = await read(),
    pad = rr.bases[0].pads[j]
  console.log('independent placed', j, pad.creature, rr.ticks, rr.bases[0].cash)
  results.placements ??= []
  results.placements.push({
    j,
    pad,
    ticks: rr.ticks,
    cash: rr.bases[0].cash,
    upgrades: rr.bases[0].upgrades,
  })
  save()
  assert(pad.creature)
}
async function buy(l) {
  const untilTime = r.endsAt - 4
  while (Date.now() / 1000 < untilTime) {
    const b = (await read()).bases[0]
    if (b.cash >= BigInt(rules.upgradeCost(2, l))) break
    await wait(380)
  }
  await page.click('[data-go="base"]', { timeout: 2000 })
  await wait(290)
  await snap('purchase-' + (2 + l))
  await page.click('[data-go="upgrade:2"]', { timeout: 2400 })
  await wait(1350)
  const b = (await read()).bases[0]
  results.builds ??= []
  results.builds.push({ upgrades: b.upgrades, cash: b.cash, earned: b.earned })
  save()
  console.log('floor', b.upgrades, b.cash)
  await snap('floor-' + (2 + l))
  assert.equal(b.upgrades[2], l + 1)
}
async function grab() {
  await until(page, 'Grab', 1800)
  await page.keyboard.press('e')
  await wait(630)
  const a = await avatar()
  console.log('carry', a.carry)
  assert(a.carrying)
}
async function play() {
  const p = page
  await snap('start')
  await p.keyboard.press('h')
  await wait(320)
  await snap('scaffold')
  await p.keyboard.press('h')
  if (process.argv[2] === 'roof') {
    await walk('z', 56)
    await wait(1050)
    let a = await avatar()
    for (let i = 0; i < 6 && Math.abs(a.z - 40) > 8; i++) {
      const key = a.z > 40 ? 'w' : 's'
      await page.keyboard.down(key)
      await wait(Math.round(Math.abs(a.z - 40) * 15.6))
      await page.keyboard.up(key)
      await wait(1200)
      a = await avatar()
    }
    results.roof = { x: a.x, z: a.z, high: a.high }
    await snap('green-candle')
  } else {
    await walk('z', -136)
    await grab()
    await snap('epic')
    await walk('z', 596)
    await choose(r.bases[0].pads.length === 12 ? 3 : 0)
    await p.keyboard.press('l')
    if (r.bases[0].pads.length !== 12) {
      await at(r.started + 37)
      await p.click('[data-go="base"]')
      await wait(500)
      await snap('build-unavailable')
      await p.click('[data-go="dismiss"]')
      await p.keyboard.press('h')
      await wait(450)
      await snap('home')
      await p.keyboard.press('h')
      return
    }
    await buy(0)
    await buy(1)
    const rr = await read()
    const j = [1, 4, 0, 2, 3, 5].find((j) => rr.street[j].creature)
    const [x, z] = MAP.slots[j]
    if (x) await walk('x', x)
    await walk('z', z)
    await grab()
    if (x) await walk('x', 0)
    await walk('z', 606)
    await choose(10)
    await p.keyboard.press('h')
    await wait(380)
    await snap('top-placed')
  }
}
try {
  page = await setup(0)
  await page.click('[data-go=guest]')
  await page.waitForSelector('#net-play,.net-error', { timeout: 140000 })
  if (await page.locator('.net-error').count()) throw Error(await page.locator('.net-error').innerText())
  await page.evaluate(() => {
    window.frames4 = []
    requestAnimationFrame(function frame(t) {
      if (document.querySelector('#net-play')) {
        window.frames4.push(t)
        requestAnimationFrame(frame)
      }
    })
  })
  key = new PublicKey(results.people[0].room)
  r = await read()
  results.started = r.started
  results.endsAt = r.endsAt
  const accounts = await c.er.getMultipleAccountsInfo(P.avatars(key))
  results.sizes = accounts.map((a) => a.data.length)
  results.rawAvatar = {
    room: Number(r.id),
    seat: 0,
    address: String(P.avatar(key, 0)),
    data: accounts[0].data.toString('base64'),
  }
  const sol = async () =>
    decode((await c.er.getAccountInfo(new PublicKey(CATALOG.coins[0].feed))).data.toString('base64'))
  results.sol = { first: await sol(), roomRaw: (await read()).coinPrice[0], second: await sol() }
  console.log(results.sizes, results.sol, r.started, Date.now() / 1000)
  save()
  try {
    await play()
  } catch (e) {
    results.issue = sanitize(e.message)
    console.log('play', results.issue)
    await snap('issue')
    await page.keyboard.press('q')
  }
  await at(r.crashAt + 1.5)
  await snap('warning')
  for (const [i, t] of [5.9, 7.2, 8.5, 9.7].entries()) {
    await at(r.crashAt + t)
    await snap('wave-' + i)
  }
  await at(r.endsAt - 1.6)
  const [av, room] = await Promise.all([c.avatars(key), read()])
  results.end = {
    steps: av.map((a) => a.steps),
    high: av[0].high,
    respawns: av[0].respawns,
    base: room.bases[0],
    ticks: room.ticks,
    crashes: room.crashes,
  }
  await snap('after')
  await page.waitForSelector('#net-results', { timeout: 14000 })
  results.fps = await page.evaluate(() => {
    const f = window.frames4
    return {
      frames: f.length,
      seconds: (f.at(-1) - f[0]) / 1000,
      avg: ((f.length - 1) * 1000) / (f.at(-1) - f[0]),
    }
  })
  save()
  await snap('bell')
  await page.waitForFunction(
    () =>
      /Settled|timed out|failed|offline/i.test(document.querySelector('#settlement')?.innerText || ''),
    null,
    { timeout: 215000 },
  )
  await wait(1600)
  await snap('results')
  results.final = await page.locator('#net-results').innerText()
  console.log(results.fps, results.final.slice(0, 142))
  assert.ok(results.people[0].over, 'No over message received from matchmaker')
  assert.deepEqual(results.errors, [])
} catch (e) {
  console.log('fail', sanitize(e.message))
  results.failure = sanitize(e.message)
  process.exitCode = 1
} finally {
  save()
  await Promise.all(browsers.map((b) => b.close()))
}
