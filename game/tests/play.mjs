import { gunzipSync } from 'node:zlib'
import { launch } from './browser.mjs'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const root = resolve('../qa/round2/actions')
mkdirSync(root, { recursive: true })
const url = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const errors = []
const browser = await launch(),
  page = await browser.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const ev = (f, x) => page.evaluate(f, x)
const click = async (id) =>
  page
    .locator('button[data-go="' + id + '"]:visible')
    .last()
    .click({ timeout: 4500 })
const shot = async (name) => {
  await page.waitForTimeout(210)
  await page.screenshot({ path: root + '/' + name + '.png', timeout: 20000 })
  console.log(name)
}
const move = async (x, d) =>
  ev(
    ([x, d]) => {
      const { s, step, yaw } = window.lab,
        p = s.ps[0]
      const turn = () => yaw(Math.atan2(x - p.x, d - p.d))
      turn()
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
      let i = 0
      while (Math.hypot(p.x - x, p.d - d) > 0.65 && i++ < 380) {
        turn()
        step(s.utc + 1000 / 60)
      }
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      for (let j = 0; j < 14; j++) step(s.utc + 1000 / 60)
      if (i >= 380) throw Error('Stuck at ' + p.x + ',' + p.d + ' heading to ' + x + ',' + d)
    },
    [x, d],
  )
const advance = async (n = 1) => ev((n) => lab.advance(n), n)
const tap = async (code, ticks = 1) => {
  await page.keyboard.down(code)
  await advance(ticks)
  await page.keyboard.up(code)
}
const waitLab = async () => page.waitForFunction(() => !!window.lab, null, { timeout: 20000 })
const turn = (a) => ev((a) => lab.yaw(a), a)
const clearToast = () =>
  ev(() => {
    document.querySelector('#toast').innerHTML = ''
  })
const trace = JSON.parse(gunzipSync(readFileSync('tests/quotes.json.gz')))
try {
  await page.goto(url)
  await page.waitForSelector('#world canvas')
  await page.evaluate(() => document.fonts.ready)
  await shot('00-title')
  await click('play')
  await page.waitForTimeout(3200)
  await shot('01-start-live')
  console.log('Live ticker:', await page.locator('#ticker').innerText())
  await page.addInitScript(() => {
    if (location.search === '?replay' && !sessionStorage.getItem('qa-init')) {
      sessionStorage.setItem('qa-init', '1')
      localStorage.clear()
      const random = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) => {
        if (a instanceof Uint32Array && a.length === 1) {
          a[0] = 2
          return a
        }
        return random(a)
      }
    }
  })
  await page.goto(url + '?replay')
  await waitLab()
  await click('play')
  await ev(async (rows) => {
    const { coins } = await import('/src/market/accounts.ts')
    const original = 'SOL BTC ETH BONK WIF PENGU JUP DOGE PEPE HYPE FARTCOIN USELESS'.split(' ')
    const { accept } = await import('/src/market/oracle.ts')
    let feeds = {}
    window.trace = rows.map(
      ([now, slot, ...q]) =>
        (feeds = accept(
          feeds,
          coins.map((c) => ({ data: [q[original.indexOf(c)], 'base64'] })),
          now,
        )),
    )
    const s = lab.s
    const o = s.stock.find((o) => o.x < 0 && o.d === 2.5) ?? s.stock[0]
    Object.assign(o, { x: -2.5, d: 2.5 })
    o.item.k = 6
    lab.feed(trace[0])
    lab.advance(1)
    document.querySelector('#ticker').title = 'Recorded MagicBlock QA'
  }, trace)
  console.log(
    await ev(() => [lab.s.seed, lab.s.t, lab.s.stock.find((o) => o.d === 2.5 && o.x < 0)?.item.k]),
  )
  await move(-3.65, 1.95)
  await turn(0.24)
  await advance()
  await clearToast()
  await shot('02-green')
  await tap('e')
  assert.equal(await ev(() => lab.s.ps[0].bag[0]?.k), 6)
  await shot('03-grab')
  await move(-3.45, 10)
  await move(-11, 10)
  await turn(1.05)
  await advance(2450 - (await ev(() => lab.s.t)))
  await clearToast()
  await shot('04-warning')
  await advance(3832 - (await ev(() => lab.s.t)))
  await clearToast()
  await shot('05-high-ground')
  assert.equal(await ev(() => lab.s.ps[0].result), 'safe')
  await advance(220)
  await move(-3, 10)
  await move(-3, -1)
  await move(-14.5, -6)
  await turn(-1.57)
  await tap('e')
  await shot('06-place')
  assert.equal(await ev(() => lab.s.ps[0].items.length), 2)
  await advance(950)
  await clearToast()
  await shot('07-earn')
  await ev(() => {
    for (let i = 1; i <= 60; i++) {
      lab.feed(trace[i])
      lab.step(lab.s.utc + 1000 / 60)
    }
    lab.advance(1)
  })
  await click('home')
  const tomato = await ev(() => lab.s.ps[0].items.find((a) => a.k === 6).uid)
  await click('item:' + tomato)
  await click('leverage:10')
  await shot('08-send-it')
  await click('sendNow:' + tomato)
  await click('close')
  await turn(1.68)
  await ev(() => {
    for (let i = 61; i < trace.length; i++) {
      lab.feed(trace[i])
      for (let j = 0; j < (i === trace.length - 1 ? 81 : 60); j++) lab.step(lab.s.utc + 1000 / 60)
    }
    lab.advance(1)
  })
  assert(await ev(() => lab.s.loose.some((o) => o.owner === 0)))
  await shot('09-liquidated')
  await clearToast()
  await click('home')
  await click('upgrade')
  await click('upgradeBuy:0')
  await advance(1)
  assert.equal(await ev(() => lab.s.ps[0].up[0]), 1)
  await shot('10-upgrade')
  await click('close')
  // A repeatable local raid fixture. The attacker still walks in, commits a full hold and runs home.
  await ev(async () => {
    const { own, make } = await import('/src/game/state.ts')
    const s = lab.s,
      v = s.ps[2]
    v.manual = v.robbed = 0
    v.ready = s.t + 9000
    Object.assign(v, { x: 0, d: 60, stun: s.t + 1500 })
    v.items = []
    const a = make(s, 3)
    own(s, v, a)
    a.safe = 0
    s.ps.slice(1).forEach((o) => {
      o.stun = s.t + 1400
      o.hold = null
    })
    lab.feed(trace.at(-1))
  })
  await move(-13, -6)
  await move(-13, -18)
  await move(-16, -18)
  await move(-18.8, -20.5)
  await turn(-1.15)
  await page.keyboard.down('e')
  await advance(53)
  await clearToast()
  await shot('11-yoink-hold')
  await advance(37)
  await page.keyboard.up('e')
  assert.equal(await ev(() => lab.s.ps[0].bag[0]?.from), 2)
  await move(-16, -18)
  await turn(1.57)
  await advance()
  await shot('12-yoink-escape')
  await move(-13.5, -18)
  await move(-13.5, -6)
  await move(-14.65, -6)
  await turn(-1.6)
  await advance()
  assert(await ev(() => lab.s.ps[0].steals))
  await shot('13-yoink-banked')
  await move(-10, -9)
  await clearToast()
  // Advance shield age and stage a legal attack by Short Sally at the first exposed pad.
  await ev(async () => {
    const { make, own, pad } = await import('/src/game/state.ts')
    const s = lab.s,
      p = s.ps[0],
      v = s.ps[7]
    s.t = 36001
    s.wave = { active: false, launch: s.t + 2200, h: 2.1, mega: false, speed: 14 }
    s.ps.forEach((o) => {
      o.stun = 0
      o.hold = null
      o.raid = -1
      o.bag = []
      o.think = { x: 0, d: 0, press: false, e: false, lock: false, jump: false, collect: false }
    })
    p.manual = p.robbed = p.ready = 0
    p.items.forEach((a) => (a.safe = 0))
    const a = p.items[0]
    Object.assign(v, pad(0, a.slot), { raid: a.uid, raidAt: s.t + 5000, wasHome: false })
    v.ban[0] = 0
    lab.yaw(-1.57)
    lab.advance(101)
  })
  await shot('14-rugged')
  assert(await ev(() => lab.s.ps[7].bag.some((a) => a.from === 0)))
  await turn(-1.8)
  await advance(113)
  assert(await ev(() => lab.s.ps[7].bag.some((a) => a.from === 0)))
  await shot('15-chase')
  await ev(() => {
    const { s, step, yaw } = lab,
      p = s.ps[0],
      b = s.ps[7]
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    for (let i = 0; i < 400 && b.bag.some((a) => a.from === 0); i++) {
      yaw(Math.atan2(b.x - p.x, b.d - p.d))
      step(s.utc + 1000 / 60)
    }
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
    lab.advance(14)
  })
  assert(await ev(() => lab.s.ps[0].tags > 0))
  await shot('16-tag')
  await turn(-1.4)
  await tap('l')
  assert(await ev(() => lab.s.ps[0].manual > lab.s.t))
  await shot('17-lock')
  await ev(async () => {
    const { make, own } = await import('/src/game/state.ts')
    const s = lab.s,
      p = s.ps[0]
    while (p.items.length < 5) own(s, p, make(s, 2))
  })
  await move(0, -18)
  await advance()
  await clearToast()
  await tap('e')
  const sale = await ev(() => lab.s.ps[0].items.at(-1).uid)
  await click('select:' + sale)
  await click('review')
  await shot('18-pawn-shop')
  await click('commit')
  await advance()
  await shot('19-sold')
  await click('swap')
  const triple = await ev(() => lab.s.ps[0].items.slice(0, 3).map((a) => a.uid))
  for (const n of triple) await click('select:' + n)
  await click('review')
  await clearToast()
  await shot('20-moonswap')
  await click('commit')
  await advance()
  await shot('21-swap-reveal')
  assert.equal(await ev(() => lab.s.ps[0].items.length), 2)
  await click('close')
  await clearToast()
  await click('book')
  await shot('22-collection')
  await click('close')
  await click('scores')
  await click('wars')
  await shot('23-coin-wars')
  await click('scores')
  await click('shareBase')
  await shot('24-share-base')
  await click('close')
  await move(0, 3)
  await page.setViewportSize({ width: 390, height: 844 })
  await turn(0)
  await advance()
  await clearToast()
  await shot('25-phone')
  await click('home')
  await shot('26-phone-home')
  await click('close')
  await page.reload()
  await waitLab()
  await click('play')
  await advance()
  assert.equal(await ev(() => lab.s.ps[0].items.length), 2)
  console.log('save restored')
  await click('book')
  await click('detail:1')
  await shot('27-turntable')
  await click('close')
  await page.setViewportSize({ width: 1280, height: 800 })
  // Paid coverage and an unopposed, completed loss. Capture the immutable receipt and file.
  await ev(async () => {
    const { home, wen, pad } = await import('/src/game/state.ts')
    const { action } = await import('/src/game/economy.ts')
    const { s } = lab,
      p = s.ps[0],
      v = s.ps[7]
    Object.assign(p, home(0), { manual: 0, robbed: 0, bank: wen(12000) })
    const a = p.items.find((a) => a.slot >= 0)
    a.safe = 0
    if (!action(s, p, 'insure', a.uid)) throw Error('insurance')
    Object.assign(p, { d: 30, x: 2 })
    Object.assign(v, pad(0, a.slot), {
      raid: a.uid,
      raidAt: s.t + 4000,
      wasHome: false,
      stun: 0,
      bag: [],
      hold: null,
      ban: {},
      vx: 0,
      vd: 0,
    })
    lab.advance(820)
  })
  await clearToast()
  assert(await ev(() => lab.s.receipts[0]?.pay > 0))
  await click('home')
  await click('receipt')
  await click('evidence:0')
  await page.waitForSelector('.sharePic')
  await shot('28-share-rugged')
  const download = page.waitForEvent('download')
  await click('download')
  const file = await download
  await file.saveAs(root + '/29-loss-card.png')
  await click('close')
  await ev(async () => {
    const { home, wen, make, own } = await import('/src/game/state.ts')
    const { s } = lab,
      p = s.ps[0]
    Object.assign(p, home(0), { bank: wen(975000), bag: [], hold: null })
    for (const k of [17, 27]) own(s, p, make(s, k))
    lab.yaw(0.95)
    lab.advance(1)
  })
  await click('cycle')
  await shot('30-next-cycle')
  const hold = page.locator('[data-go=cycleHold]')
  await hold.hover()
  await page.mouse.down()
  await page.waitForTimeout(1150)
  await page.mouse.up()
  await advance(1)
  assert.equal(await ev(() => lab.s.ps[0].r), 1)
  await page.waitForTimeout(320)
  await ev(() => lab.draw())
  await shot('31-confetti')
  await clearToast()
  await ev(() => {
    Object.assign(lab.s.ps[0], { x: 0, d: 233 })
    lab.yaw(0)
    lab.advance(70)
  })
  assert(await ev(() => lab.s.gate > lab.s.t))
  await shot('32-rug-vault')
  await ev(() => {
    Object.assign(lab.s.ps[0], { x: 0, d: 88 })
    lab.s.wave = { launch: lab.s.t + 300, active: false, h: 2.1, mega: false, speed: 14 }
    lab.advance(1025)
  })
  await clearToast()
  await shot('33-the-crash')
  await advance(37)
  await shot('34-washed')
  await ev(() => {
    lab.feed({})
    lab.advance(121)
  })
  await clearToast()
  await shot('35-offline')
  assert.equal(await ev(() => lab.s.ps[0].result), 'washed')
  console.log('errors', errors)
  assert.deepEqual(errors, [])
} catch (err) {
  console.log('Errors', errors)
  console.log(
    await ev(() => {
      const p = window.lab?.s.ps[0]
      return (
        p && [
          p.x,
          p.d,
          p.y,
          p.bag,
          p.items,
          p.hold,
          document.querySelector('#modal')?.innerText.slice(0, 450),
        ]
      )
    }),
  )
  await shot('debug')
  throw err
} finally {
  await browser.close()
}
