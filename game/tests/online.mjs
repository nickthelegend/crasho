import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { CrashoClient, rules } from '../../backend/sdk/src/index.ts'
import { Keypair, PublicKey } from '@solana/web3.js'
import assert from 'node:assert/strict'
const base = process.env.GAME_URL || 'http://127.0.0.1:4183/'
const dir = process.env.QA_OUT || '../qa/round3/'
mkdirSync(dir, { recursive: true })
const mode = process.argv[2] || 'bots'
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
  const mobile = !!i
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
async function playSolo(p) {
  const who = results.people[0],
    room = new PublicKey(who.room)
  await shot(p, 'solo-start')
  await arrive(p, 'w', 'Grab', 7400)
  await p.keyboard.press('e')
  await p.waitForFunction(
    () => document.querySelector('#net-tip')?.textContent.includes('carried'),
    null,
    { timeout: 5000 },
  )
  await shot(p, 'solo-grab')
  const av = await c.avatar(room, 0)
  results.carry = { id: av.carry[0], x: av.x, z: av.z }
  await arrive(p, 's', 'Place', 6000)
  await p.keyboard.press('e')
  await p.waitForFunction(
    () => document.querySelector('#net-bank')?.textContent.match(/\+[1-9]/),
    null,
    { timeout: 6500 },
  )
  await shot(p, 'solo-place')
  const r = await c.room(room)
  const pad = r.bases[0].pads.find((p) => p.creature === av.carry[0])
  assert(av.carrying > 0 && pad)
  results.placed = {
    pad,
    ticks: r.ticks,
    cash: r.bases[0].cash,
    earned: r.bases[0].earned,
    name: rules.creature(pad.creature).name,
    started: r.started,
    endsAt: r.endsAt,
  }
  console.log('INDEPENDENT ROOM READ', results.placed)
  save()
  await p.click('#proof summary')
  await shot(p, 'solo-proof')
  await p.click('#proof summary')
  await p.click('[data-go=base]')
  await wait(400)
  await shot(p, 'solo-shop')
  const send = p.locator('button[data-go^="send:0:2:"]:enabled')
  await send
    .first()
    .waitFor({ timeout: 5100 })
    .catch(() => {})
  if (await send.count()) {
    await send.first().click()
    await wait(1250)
    await shot(p, 'solo-leverage')
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await wait(440)
  await shot(p, 'solo-shop-phone')
  await p.click('[data-go=dismiss]')
  await wait(500)
  await shot(p, 'solo-phone')
  await p.setViewportSize({ width: 1440, height: 900 })
  await wait(500)
  await p.keyboard.press('l')
  await wait(1000)
  await down(p, 'w')
  while (Date.now() / 1000 < r.crashAt - 5) {
    const a = await c.avatar(room, 0)
    if (a.z < -265) break
    await wait(750)
  }
  await up(p, 'w')
  await shot(p, 'solo-street')
  await wait(Math.max(0, (r.crashAt + 1.4) * 1000 - Date.now()))
  await shot(p, 'solo-siren')
  await wait(Math.max(0, (r.crashAt + 6.55) * 1000 - Date.now()))
  await shot(p, 'solo-wave')
  await wait(3400)
  const end = await c.room(room),
    a = await c.avatar(room, 0)
  results.crash = {
    ticks: end.ticks,
    crashes: end.crashes,
    respawns: a.respawns,
    steps: a.steps,
    earned: end.bases[0].earned,
    worth: rules.netWorth(end.bases[0]),
  }
  console.log(results.crash)
  save()
  await shot(p, 'solo-after-crash')
  if (Date.now() / 1000 < r.endsAt - 2) {
    await p.click('[data-go=base]')
    const speed = p.locator('button[data-go="upgrade:0"]:enabled')
    if (await speed.count()) {
      await speed.click()
      await wait(900)
      await shot(p, 'solo-upgrade')
    }
  }
}
async function pvp() {
  const [a, b] = pages
  const { room } = results.people[0]
  assert.equal(results.people[1].room, room)
  const key = new PublicKey(room)
  const snapshot = async () =>
    (await c.avatars(key)).slice(0, 2).map(({ seat, x, z, steps }) => ({ seat, x, z, steps }))
  results.before = await snapshot()
  const together = (fn) => Promise.all(pages.map((p, i) => fn(p, results.people[i].seat, i)))
  await together((p, s) => down(p, s ? 'a' : 'd'))
  await wait(1470)
  await together((p, s) => up(p, s ? 'a' : 'd'))
  await wait(1000)
  results.middle = await snapshot()
  await together(async (p, s, i) => {
    const us = results.middle[s],
      them = results.middle[1 - s]
    let drag = -Math.atan2(them.x - us.x, us.z - them.z) / 0.006
    const w = p.viewportSize().width
    while (Math.abs(drag) > 1) {
      const dx = Math.max(64 - w, Math.min(w - 64, drag)),
        x = dx < 0 ? w - 32 : 32
      await p.mouse.move(x, 400)
      await p.mouse.down()
      await p.mouse.move(x + dx, 400, { steps: 5 })
      await p.mouse.up()
      drag -= dx
    }
  })
  const see = async (k) =>
    together(async (p, s, i) => {
      await shot(p, 'pvp-' + i + k)
      return p
        .locator('.net-label.human')
        .evaluateAll((a) =>
          a
            .filter((e) => !e.hidden && e.style.display !== 'none')
            .map((e) => [e.textContent, e.dataset.pos, e.dataset.seat]),
        )
    })
  await wait(700)
  results.seenBefore = await see('-before')
  await together((p) => down(p, 'w'))
  await wait(430)
  await together((p) => up(p, 'w'))
  await wait(1000)
  results.after = await snapshot()
  results.visible = await see('')
  console.log(results.before, results.middle, results.after, results.seenBefore, results.visible)
  save()
  for (const [i, who] of results.people.entries()) {
    const other = 1 - who.seat
    assert.equal(results.visible[i][0]?.[2], String(other))
    assert.equal(results.seenBefore[i][0]?.[2], String(other))
    assert.notEqual(results.seenBefore[i][0][1], results.visible[i][0][1])
    assert(results.after[other].steps > results.middle[other].steps)
  }
}
try {
  await Promise.all((mode === 'pvp' ? [0, 1] : [0]).map(setup))
  await Promise.all(pages.map((p) => p.click('[data-go=guest]')))
  await wait(3000)
  console.log((await pages[0].locator('body').innerText()).slice(0, 200))
  await Promise.all(
    pages.map(async (p, i) => {
      await p.waitForSelector('#net-status,.net-error', { timeout: 80000 })
      await shot(p, mode + '-queue-' + i)
      await p.waitForSelector('#net-seats:not(:empty),.net-error', { timeout: 50000 })
      await wait(450)
      await shot(p, mode + '-matched-' + i)
      await p.waitForSelector('#net-play,.net-error', { timeout: 110000 })
      if (await p.locator('.net-error').count()) throw Error(await p.locator('.net-error').innerText())
    }),
  )
  try {
    if (mode === 'bots') await playSolo(pages[0])
    else await pvp()
  } catch (e) {
    console.log('play error', sanitize(e.message))
    results.issue = sanitize(e.message)
    await shot(pages[0], mode + '-issue')
  }
  for (const [i, p] of pages.entries()) {
    await p.waitForSelector('#net-results', { timeout: 105000 })
    await wait(1300)
    await shot(p, mode + '-scoreboard-' + i)
    if (mode === 'bots') {
      const room = new PublicKey(results.people[i].room)
      const [r, av] = await Promise.all([c.room(room), c.avatars(room)]).catch(() => [])
      if (r)
        results.bell = {
          status: r.status,
          ticks: r.ticks,
          reseeds: r.reseeds,
          steps: av.map((a) => a.steps),
          worth: r.bases.map((b) => rules.netWorth(b)),
          upgrades: r.bases[0].upgrades,
          cash: r.bases[0].cash,
          earned: r.bases[0].earned,
          pads: r.bases[0].pads,
        }
      save()
      await p.setViewportSize({ width: 390, height: 844 })
      await wait(330)
      await shot(p, 'solo-scoreboard-phone')
      await p.setViewportSize({ width: 1440, height: 900 })
    }
    if (!i)
      await p
        .waitForFunction(
          () =>
            /Settled|timed out|offline|failed|interrupted/i.test(
              document.querySelector('#settlement')?.textContent,
            ),
          null,
          { timeout: 140000 },
        )
        .catch(() => {})

    await wait(1650)
    await shot(p, mode + '-results-' + i)
    results.people[i].final = await p.locator('#net-results').innerText()
    if (mode === 'bots') {
      await p.setViewportSize({ width: 390, height: 844 })
      await wait(300)
      await shot(p, 'solo-results-phone')
    }
  }
  save()
  assert.deepEqual(results.errors, [])
  assert(!results.issue)
} catch (e) {
  console.log('FAIL', sanitize(e.message))
  for (const [i, p] of pages.entries()) {
    console.log(sanitize((await p.locator('body').innerText()).slice(0, 240)))
    await shot(p, mode + '-failure-' + i)
  }
  process.exitCode = 1
} finally {
  save()
  await Promise.all(browsers.map((b) => b.close()))
}
