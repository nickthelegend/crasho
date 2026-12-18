import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { CrashoClient, rules, P, MAP, CATALOG } from '../../backend/sdk/src/index.ts'
import { Keypair, PublicKey } from '@solana/web3.js'
import assert from 'node:assert/strict'
const base = process.env.GAME_URL || 'http://127.0.0.1:4183/'
const dir = process.env.QA_OUT || '../qa/round5/'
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
  const mobile = i === 1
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
        record.home = m.home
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
  await p.goto(base + '?online=' + mode)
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
const pos = (p) =>
  p.evaluate(() => document.querySelector('#coords')?.textContent.split(',').map(Number))
async function walk(p, axis, target, tolerance = 5) {
  const end = Date.now() + 13500
  while (Date.now() < end) {
    const a = await pos(p)
    if (!a) return
    const diff = target - a[axis]
    if (Math.abs(diff) <= tolerance) return
    const key = axis ? (diff > 0 ? 's' : 'w') : diff > 0 ? 'd' : 'a'
    await down(p, key)
    await wait(Math.max(125, Math.min(750, Math.abs(diff) * 15 - 22)))
    await up(p, key)
    await wait(380)
  }
  console.log('off target', target, await pos(p))
}
async function go(p, x, z, tol) {
  await walk(p, 0, x, tol)
  await walk(p, 1, z, tol)
  console.log('at', await pos(p))
}
async function pair(p, name) {
  await shot(p, name)
  await p.setViewportSize({ width: 390, height: 844 })
  await wait(420)
  await shot(p, name + '-phone')
  await p.setViewportSize({ width: 1440, height: 900 })
  await wait(360)
}
async function solo(p) {
  const rec = results.people[0],
    key = new PublicKey(rec.room),
    home = () => c.home(new PublicKey(rec.home), 'er'),
    read = () => c.room(key)
  const r = await read()
  console.log('room', r.id, r.endsAt - r.started, 's', await pos(p))
  await wait(2500)
  await pair(p, 'home')
  await p.keyboard.press('u')
  await wait(300)
  await shot(p, 'shop')
  await p
    .locator('[data-go=airdrop]:enabled')
    .click({ timeout: 1200 })
    .catch(() => {})
  await wait(1200)
  await p.keyboard.press('Escape')
  for (let attempt = 0; attempt < 4; attempt++) {
    const here = await pos(p)
    const targets = (await read()).street
      .filter((o) => o.creature)
      .map((o) => rules.socketPos(o.socket))
      .sort(
        (a, b) =>
          Math.hypot(here[0] - a[0], here[1] - a[1]) - Math.hypot(here[0] - b[0], here[1] - b[1]),
      )
    await go(p, ...targets[0], 6)
    if (
      !(await until(p, 'Grab', 800).then(
        () => true,
        () => false,
      ))
    )
      continue
    await shot(p, 'grab')
    await p.keyboard.press('e')
    await wait(1000)
    if ((await c.avatar(key, 0)).carrying) break
  }
  await walk(p, 1, 600, 13)
  if (
    await until(p, 'Place', 2000).then(
      () => true,
      () => false,
    )
  ) {
    await pair(p, 'choose')
    const chosen = await p.locator('#net-place button:enabled').last().getAttribute('data-go')
    await p.click('[data-go="' + chosen + '"]')
    await wait(1400)
    const j = Number(chosen.split(':')[1]),
      b = await home()
    rec.placement = { j, pad: b.pads[j], home: rec.home }
    save()
    console.log('independent read', j, b.pads[j].creature)
    await pair(p, 'placed')
  }
  await p.keyboard.press('f')
  await wait(1200)
  await go(p, 184, 704, 16)
  for (let k = 0; k < 8 && Date.now() / 1000 < r.endsAt - 40; k++) {
    const rr = await read(),
      bs = await c.homes(rr.homes)
    const spots = bs
      .map((b, i) => ({
        i,
        wait:
          Math.max(
            b.lockUntil,
            b.robbedAt + 20,
            Math.min(
              ...b.pads
                .filter((q) => q.creature && !q.lifted && !q.owned && !q.claim)
                .map((q) => q.placedAt + 30),
            ),
          ) -
          Date.now() / 1000,
        d: Math.hypot(...MAP.bases[i].map((v, j) => v - [184, 704][j])),
      }))
      .filter((x) => x.i && x.wait < 45)
      .sort((a, b) => Math.max(0, a.wait) + a.d / 50 - Math.max(0, b.wait) - b.d / 50)
    console.log('raid', spots.slice(0, 2))
    if (!spots.length) {
      await wait(4200)
      continue
    }
    const pt = MAP.bases[spots[0].i]
    await go(p, ...pt, 30)
    if (
      await until(p, 'Yoink', Math.min(36000, Math.max(3500, spots[0].wait * 1000 + 2600))).then(
        () => true,
        () => false,
      )
    ) {
      await down(p, 'e')
      await wait(970)
      await shot(p, 'hold')
      await wait(2500)
      await up(p, 'e')
      const a = await c.avatar(key, 0)
      if (a.carryFrom.some(Boolean)) {
        rec.loot = { from: a.carryFrom, carry: a.carry }
        await pair(p, 'loot')
        break
      }
    }
  }
  await go(p, 0, 635, 16)
  if (
    await until(p, 'Place', 1200).then(
      () => true,
      () => false,
    )
  ) {
    await p.keyboard.press('e')
    await wait(1400)
  }
  for (let i = 0; i < 10; i++) {
    await p.keyboard.press('f')
    await wait(1300)
    if ((await home()).cash >= 500) {
      await p.keyboard.press('l')
      await wait(1500)
      const b = await home()
      rec.lock = { until: b.lockUntil, ready: b.lockReady, upgrades: b.upgrades }
      save()
      await pair(p, 'lock')
      break
    }
    await wait(4800)
  }
  await walk(p, 1, MAP.refugeZ[1], 6)
  await walk(p, 0, 60, 6)
  await pair(p, 'green')
}
async function main() {
  await Promise.all(Array.from({ length: mode === 'pvp' ? 2 : 1 }, (_, i) => setup(i)))
  await Promise.all(pages.map((p) => p.click('[data-go=guest]')))
  await wait(mode === 'pvp' ? 14000 : 5200)
  await shot(pages[0], 'queue-' + mode)
  await Promise.all(pages.map((p) => p.waitForSelector('#net-play, .net-error', { timeout: 110000 })))
  for (const p of pages)
    if (await p.locator('.net-error').count()) throw Error(await p.locator('.net-error').textContent())
  await Promise.all(
    pages.map(async (p, i) => {
      await p.evaluate(() => {
        let frames = 0,
          at = performance.now()
        function frame() {
          frames++
          requestAnimationFrame(frame)
        }
        frame()
        window.fps = () => (frames * 1000) / (performance.now() - at)
      })
      await shot(p, 'live-' + mode + i)
    }),
  )
  const a = pages[0],
    b = pages[1]
  if (b) {
    assert.equal(results.people[0].room, results.people[1].room)
    await wait(3100)
    const front = pages[results.people.findIndex((x) => x.seat === 0)],
      back = pages.find((p) => p !== front)
    await Promise.all([go(front, 0, 585, 7), go(back, 0, 673, 10)])
    for (let j = 0; j < 2; j++) {
      await front.mouse.move(310, 410)
      await front.mouse.down()
      await front.mouse.move(48, 410, { steps: 6 })
      await front.mouse.up()
    }
    await wait(1000)
    for (const n of [0, 1, 2]) {
      if (n)
        await Promise.all(
          pages.map(async (p) => {
            const k = n === 1 ? 'd' : 'a'
            await down(p, k)
            await wait(270)
            await up(p, k)
          }),
        )
      await wait(700)
      for (const [i, p] of pages.entries()) {
        const peer = await p.evaluate(() =>
          Array.from(document.querySelectorAll('[data-seat]'))
            .filter((e) => e.offsetWidth)
            .map((e) => [e.dataset.seat, e.dataset.pos]),
        )
        console.log('peer', i, peer)
        ;(results.people[i].peer ??= []).push(peer)
        await shot(p, 'pvp-' + i + '-' + n)
      }
    }
  } else {
    let wave = false
    const timer = setInterval(async () => {
      if (wave) return
      try {
        const s = await a.locator('#net-alarm').textContent({ timeout: 500 })
        if (s.includes('BEAR WAVE')) {
          wave = true
          results.siren = s
          await shot(a, 'siren')
        }
      } catch {}
    }, 700)
    try {
      await solo(a)
    } catch (e) {
      console.log('solo issue', e.message)
      results.issue = e.message
      await shot(a, 'issue')
    }
    clearInterval(timer)
  }
  for (const [i, p] of pages.entries()) results.people[i].fps = await p.evaluate(() => window.fps())
  save()
  if (!b) {
    if (!results.siren) {
      await a.waitForFunction(
        () => document.querySelector('#net-alarm')?.innerText.includes('BEAR WAVE'),
        null,
        { timeout: 59000 },
      )
      await pair(a, 'siren')
    }
    if (
      await a
        .waitForFunction(
          () => document.querySelector('#net-alarm')?.innerText.includes('BEAR WAVE'),
          null,
          { timeout: 54000 },
        )
        .then(
          () => true,
          () => false,
        )
    )
      await pair(a, 'wave')
    await a.waitForSelector('#net-results', { timeout: 340000 })
    await a
      .waitForFunction(
        () => document.querySelector('#settlement')?.textContent.includes('Settled on Solana'),
        null,
        { timeout: 85000 },
      )
      .catch(() => {})
    await wait(2000)
    await pair(a, 'results')
    await a.click('[data-go=home]')
    await a.waitForSelector('#opening')
    await a.click('[data-go=base]')
    await a.waitForTimeout(2200)
    await shot(a, 'persistent-home')
  }
}
try {
  await main()
} catch (e) {
  console.log('test stopped', e.message)
  results.failure = e.message
  for (const p of pages) await shot(p, 'failure-' + mode).catch(() => {})
} finally {
  save()
  await Promise.all(browsers.map((b) => b.close()))
}
