import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const url = process.env.GAME_URL || 'http://127.0.0.1:4183/'
const server = process.env.VITE_CRASHO_SERVER || 'http://localhost:8787'
const out = process.env.QA_OUT || '../qa/round8/'
mkdirSync(out, { recursive: true })
const tag = process.argv[2]
assert(['solo', 'drop', 'offline'].includes(tag), 'Choose solo, drop or offline')
const outage = tag === 'drop'
const log = []
const clean = (s) =>
  String(s)
    .replace(/token=[^&\s]+/g, 'token=…')
    .slice(0, 240)
const record = (event, data = {}) => {
  console.log(event, data)
  log.push({ at: new Date().toISOString(), event, ...data })
  writeFileSync(out + tag + '.json', JSON.stringify(log, null, 2) + '\n')
}
const browser = await launch()
async function play() {
  const viewport = tag === 'offline' ? { width: 390, height: 844 } : { width: 1000, height: 720 }
  const p = await browser.newPage({ viewport })
  const shot = async (name) => p.screenshot({ path: out + tag + '-' + name + '.png' })
  let match,
    queues = 0,
    subs = 0,
    notices = 0,
    failed = 0
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(clean(e.message))
    record('pageerror', { message: clean(e.message) })
  })
  p.on('requestfailed', () => failed++)
  p.on('websocket', (ws) => {
    if (!ws.url().endsWith('/mm')) {
      ws.on('framesent', ({ payload }) => {
        if (payload.includes('"accountSubscribe"')) subs++
      })
      ws.on('framereceived', ({ payload }) => {
        if (payload.includes('"accountNotification"')) notices++
      })
      return
    }
    ws.on('framesent', ({ payload }) => {
      if (JSON.parse(payload).type === 'queue') queues++
    })
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'match') {
        match = {
          id: m.roomId,
          room: m.room,
          seat: m.seat,
          owner: m.players[m.seat],
          home: m.home,
          avatar: m.avatar,
        }
        record('match', match)
      } else if (m.type === 'error') record('server error', { message: clean(m.message) })
      else if (m.type === 'over') record('over', { roomId: m.roomId, settledBy: m.settledBy })
      else record(m.type)
    })
  })
  if (outage)
    await p.addInitScript(() => {
      // Record actual browser sockets only to force a transport close. Chromium
      // offline mode alone can leave an already-connected WebSocket running.
      const sockets = new Set()
      window.WebSocket = class extends WebSocket {
        constructor(...args) {
          super(...args)
          sockets.add(this)
          this.addEventListener('close', () => sockets.delete(this))
        }
      }
      window.cutSockets = () => {
        const n = sockets.size
        for (const ws of sockets) ws.close()
        return n
      }
    })
  await p.goto(url + '?online=bots')
  await p.waitForSelector('[data-go=guest]')
  await p.exposeFunction('logStep', (attempt, status) =>
    record('step', { attempt, status: clean(status) }),
  )
  await p.evaluate(() => {
    let last = ''
    setInterval(() => {
      const status = document.querySelector('#net-status')?.innerText
      const attempt = document.querySelector('#net-attempt')?.textContent
      if (status && last !== attempt + status) {
        last = attempt + status
        window.logStep(attempt, status)
      }
    }, 180)
  })
  if (tag !== 'solo') await p.context().setOffline(true)
  await p.click('[data-go=guest]')
  if (tag !== 'solo') {
    await p.waitForSelector('[data-go=retry]', { timeout: 40000 })
    const card = await p.locator('#net-lobby').innerText()
    assert.match(card, /Attempt 4 of 4/)
    assert.match(card, /offline/i)
    assert.equal(queues, 0)
    record('final error', { card })
    await shot('error')
    if (tag === 'offline') {
      assert(
        await p
          .locator('#net-lobby img')
          .evaluateAll((images) => images.every((img) => img.naturalWidth > 0)),
      )
      assert.deepEqual(errors, [])
      return
    }
    await p.context().setOffline(false)
    await p.click('[data-go=retry]')
    record('manual retry')
  }
  await p.waitForSelector('#net-seats:not(:empty),.net-error,#net-play', { timeout: 160000 })
  await shot('queue')
  await p.waitForSelector('#net-play,.net-error', { timeout: 480000 })
  if (await p.locator('.net-error').count()) throw Error(await p.locator('.net-error').innerText())
  const state = async () =>
    p.evaluate(() => {
      const value = (id) => document.getElementById(id)?.textContent
      return {
        ticks: Number(value('net-ticks')),
        coords: value('coords'),
        resyncs: Number(value('net-syncs')),
        alarm: value('net-alarm'),
        signature: document.querySelector('#net-txs a')?.title,
        owner: document
          .querySelector('#proof a[title][href*="address/"]:nth-of-type(1)')
          ?.parentElement?.parentElement?.querySelectorAll('a')[4]?.title,
      }
    })
  const move = async (key) => {
    await p.keyboard.down(key)
    await p.waitForTimeout(950)
    await p.keyboard.up(key)
    await p.waitForTimeout(1300)
  }
  const chain = async () => {
    const r = await (await fetch(server + '/rooms/' + match.id)).json()
    const a = r.avatars[match.seat]
    assert.equal(a.authority, match.owner)
    assert.equal(r.info.room, match.room)
    return {
      room: r.info.id,
      seat: a.seat,
      authority: a.authority,
      steps: a.steps,
      position: [a.x, a.z],
      ticks: r.room.ticks,
    }
  }
  await p.waitForFunction(() => Number(document.getElementById('net-ticks').textContent) > 3)
  await move('w')
  await shot('live')
  const before = await chain()
  record('moved', { ...(await state()), chain: before, subs, notices, queues })
  assert(before.steps > 0)
  const count = queues
  if (outage) {
    await p.waitForFunction(() => Number(document.getElementById('net-ticks').textContent) >= 35)
    const prior = await state(),
      oldSubs = subs,
      oldNotices = notices
    const start = Date.now()
    await p.context().setOffline(true)
    const closed = await p.evaluate(() => window.cutSockets())
    await p.waitForFunction(() =>
      document.querySelector('#net-alarm').textContent.includes('Reconnecting'),
    )
    await shot('offline')
    record('offline', { closed, ...(await state()) })
    await p.waitForTimeout(Math.max(0, 5000 - (Date.now() - start)))
    await p.context().setOffline(false)
    record('online', { durationMs: Date.now() - start })
    await p.waitForFunction(
      (t) =>
        Number(document.getElementById('net-syncs').textContent) > 0 &&
        Number(document.getElementById('net-ticks').textContent) > t,
      prior.ticks,
      { timeout: 45000 },
    )
    await shot('reconnected')
    await move('d')
    const after = await chain()
    record('resumed', {
      ...(await state()),
      chain: after,
      additionalSubscriptions: subs - oldSubs,
      additionalNotifications: notices - oldNotices,
      queues,
    })
    assert.equal(count, queues)
    assert(after.steps > before.steps && after.position[0] !== before.position[0])
    assert(subs - oldSubs >= 17 && notices > oldNotices)
    assert.equal(after.seat, match.seat)
    assert.equal((await state()).owner, match.owner)
    await shot('resumed')
  }
  await move('s')
  await p.waitForFunction(
    () => document.querySelector('#settlement')?.textContent.includes('Settled on Solana'),
    null,
    { timeout: 465000 },
  )
  await p.waitForTimeout(1800)
  await shot('results')
  const rooms = await (await fetch(server + '/rooms')).json()
  const final = rooms.recent.find((r) => r.id === match.id)
  assert.equal(final?.status, 'closed')
  assert.equal(final.room, match.room)
  assert.equal(final.players[match.seat], match.owner)
  assert(final.settledBy)
  const profile = await (await fetch(server + '/profile/' + match.owner)).json()
  assert(profile.games > 0)
  record('settled', {
    room: final.id,
    roomKey: final.room,
    started: final.startedAt,
    ended: final.endsAt,
    winner: final.winner,
    points: final.points,
    settledBy: final.settledBy,
    profileGames: profile.games,
    queues,
    failedRequests: failed,
    pageErrors: errors,
  })
  assert.deepEqual(errors, [])
}
try {
  await play()
} catch (e) {
  record('failed', { message: clean(e.message) })
  process.exitCode = 1
} finally {
  await browser.close()
}
