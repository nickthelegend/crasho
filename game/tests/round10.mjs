// Real UI only. The SDK wallet here is an independent, read-only observer.
// Run from game/ with node --import tsx tests/round10.mjs and the UI preview on 4183.
// Interactive commands, one per line. queue opens a real PvP room.
// duel, snatch 0, tagback 1, bank both, cycle 1, bell, quit.
// Requirements vary with active protections, balances and listings.
// Set CRASHO_QA_OUT to a new directory when repeating the run.
import { run } from './round10-play.mjs'
import { launch } from './browser.mjs'
import { mkdirSync, appendFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import {
  CrashoClient,
  MAP,
  rules,
  P,
  decodeAvatar,
  decodeHome,
  decodeRoom,
} from '../../backend/sdk/src/index.ts'
import { Keypair, PublicKey } from '@solana/web3.js'
const out = (process.env.CRASHO_QA_OUT || '../qa/round10') + '/',
  url = 'http://127.0.0.1:4183/',
  server = 'http://127.0.0.1:8787'
mkdirSync(out + 'pvp', { recursive: true })
const json = (o) => JSON.stringify(o, (_, v) => (typeof v === 'bigint' ? String(v) : v))
const safe = (x) =>
  String(x)
    .replace(/token=[^\s&]*/g, 'token=…')
    .slice(0, 300)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const read = async (path) => (await fetch(server + path)).json()
const { baseUrl, erUrl } = await read('/health')
const c = await CrashoClient.connect({ baseUrl, erUrl, wallet: Keypair.generate() })
let round = 0
const log = (event, data = {}) => {
  const line = json({ time: new Date().toISOString(), round, event, ...data })
  appendFileSync(out + 'events.jsonl', line + '\n')
  console.log(line.slice(0, 340))
}
const browsers = []
const players = []
const both = (fn) => Promise.all(players.map(fn))
const setup = async (i) => {
  const browser = await launch()
  browsers.push(browser)
  const context = await browser.newContext({
    viewport: { width: 920, height: 680 },
    reducedMotion: 'reduce',
  })
  const p = await context.newPage()
  const u = { i, p, txs: [], name: 'AB'[i] }
  players[i] = u
  p.setDefaultTimeout(3200)
  p.on('pageerror', (e) => log('exception', { i, error: safe(e.message) }))
  p.on('console', (e) => {
    if (e.type() === 'error') log('console', { i, error: safe(e.text()) })
  })
  p.on('dialog', (d) => (d.message().includes('Next Cycle') ? d.accept() : d.dismiss()))
  p.on('websocket', (ws) => {
    if (!ws.url().endsWith('/mm')) return
    ws.on('framereceived', ({ payload }) => {
      const m = JSON.parse(payload)
      if (m.type === 'match') u.m = m
      if (m.type === 'over') u.over = m
      delete m.erUrl
      delete m.baseUrl
      if (m.message) m.message = safe(m.message)
      log(m.type, { i, ...m })
    })
  })
  await p.exposeFunction('seen', (rows, toast, status, session) => {
    if (status && status !== u.status) {
      u.status = status
      log('lobby', { i, status: safe(status) })
    }
    if (toast && toast !== u.toast) log('toast', { i, toast: safe(toast) })
    u.toast = toast
    if (session && u.sponsor !== session) {
      u.sponsor = session
      log('sponsor', { i, session })
    }
    for (const [cmd, sig] of rows.reverse()) {
      if (!u.txs.some((t) => t.sig === sig)) {
        u.txs.push({ cmd, sig })
        log('proof', { i, room: u.m?.roomId, cmd, sig })
      }
    }
  })
  await p.addInitScript(() => {
    let last = ''
    setInterval(() => {
      const txt = (id) => document.getElementById(id)?.innerText || ''
      const items = [...document.querySelectorAll('#net-txs a')]
        .map((a) => [a.parentElement.firstChild.textContent.trim(), a.title])
        .filter(([name]) => name !== 'Step')
      const arr = [
        items,
        txt('toast'),
        txt('net-attempt') + ' ' + txt('net-status'),
        document.querySelector('#proof a[href*="/tx/"]')?.title,
      ]
      const s = JSON.stringify(arr)
      if (s !== last) {
        last = s
        window.seen(...arr)
      }
    }, 80)
  })
}
const state = async (u) =>
  u.p.evaluate(() => {
    const txt = (s) => document.querySelector(s)?.textContent || ''
    return [
      txt('#coords'),
      txt('#net-action'),
      txt('#net-bank'),
      txt('#net-clock'),
      txt('#net-tip'),
      txt('#net-alarm'),
      txt('#toast'),
      txt('.net-error'),
      txt('#settlement'),
    ]
      .filter(Boolean)
      .join(' | ')
  })
const shot = async (u, n) => {
  const path = 'pvp/' + round + '-' + n + '-' + u.name + '.png'
  await u.p.screenshot({ path: out + path, timeout: 10000 })
  return path
}
const pair = (n) => both((u) => shot(u, n))
async function open() {
  round++
  await both(async (u) => {
    u.m = u.over = undefined
    await u.p.goto(url + '?online=pvp', { timeout: 25000 })
    await u.p.waitForSelector('[data-go=guest]', { timeout: 18000 })
  })
  await both((u) => u.p.click('[data-go=guest]'))
  await both((u) =>
    u.p.waitForSelector('#net-seats:not(:empty),.net-error,#net-play', { timeout: 90000 }),
  )
  await pair('queue')
  await both((u) => u.p.waitForSelector('#net-play,.net-error', { timeout: 260000 }))
  if (players.some((u) => !u.m) || players[0].m.room !== players[1].m.room)
    throw Error('No paired match')
  await both((u) => u.p.waitForSelector('#coords:has-text(",")', { state: 'attached', timeout: 15000 }))
  await pair('live')
  log('live', { room: players[0].m.roomId, state: await both(state) })
}
async function snap(u) {
  const m = u.m,
    key = new PublicKey(m.room),
    av = P.avatars(key).slice(0, 2),
    homes = m.players.map((p) => P.home(new PublicKey(p)))
  const { context, value } = await c.er.getMultipleAccountsInfoAndContext(
    [key, ...av, ...homes],
    'confirmed',
  )
  const r = decodeRoom(c.program, key, value[0].data)
  const a = av.map((v, i) => decodeAvatar(c.program, v, value[1 + i].data))
  const h = homes.map((v, i) => decodeHome(c.program, v, value[3 + i].data))
  if (!a[m.seat].authority.equals(h[m.seat].owner) || String(h[m.seat].key) !== m.home)
    throw Error('Identity mismatch')
  return { slot: context.slot, r, a, h, me: a[m.seat], home: h[m.seat] }
}
const compact = ({ slot, r, a, h }) => ({
  slot,
  room: r.id,
  tick: r.ticks,
  remain: r.endsAt - Math.floor(Date.now() / 1000),
  points: r.points.slice(0, 2),
  wave: [r.crashAt, r.crashEnd, r.crashKind],
  runaways: r.runaways.filter((x) => x.creature),
  seats: h.map((b, i) => ({
    owner: String(b.owner),
    pos: [a[i].x, a[i].z, a[i].level],
    steps: a[i].steps,
    respawns: a[i].respawns,
    carry: a[i].carry,
    from: a[i].carryFrom,
    yoink: a[i].yoinkSeat,
    cash: b.cash,
    pile: b.pile,
    earned: b.earned,
    up: b.upgrades,
    shield: b.shieldMs,
    lock: b.lockUntil,
    active: b.activeS,
    due: b.airdropNext,
    cycle: b.cycle,
    send: b.sendReady,
    pending: b.vrfKind,
    bench: b.bench,
    cold: b.cold,
    pads: b.pads.map((p, j) => (p.creature ? { j, ...p } : null)).filter(Boolean),
  })),
})
const capture = async (u, n) => {
  const d = compact(await snap(u))
  log('read', { i: u.i, label: n, d })
  return d
}
async function act(u, n, cmd, perform, options = {}) {
  const before = await capture(u, n + ' before'),
    base = u.txs.length
  const ref = { i: u.i, seat: u.m.seat, room: u.m.roomId, n, cmd }
  try {
    await perform()
    const end = Date.now() + (options.timeout ?? 4300)
    while (!u.txs.slice(base).some((x) => x.cmd === cmd) && Date.now() < end) await wait(90)
    const tx = u.txs.slice(base).find((x) => x.cmd === cmd)
    if (options.delay) await wait(options.delay)
    const after = await capture(u, n + ' after')
    const shotName = n + '-' + (tx?.sig.slice(0, 6) || Date.now())
    const pics = options.pair ? await pair(shotName) : [await shot(u, shotName)]
    const row = { ...ref, sig: tx?.sig, pics, state: await state(u), before, after }
    appendFileSync(out + 'actions.jsonl', json(row) + '\n')
    log('action', { ...ref, tx, pics })
    return !!tx
  } catch (e) {
    log('failed', { ...ref, msg: safe(e.message), state: await state(u) })
    return false
  }
}
async function panel(u, on = true) {
  if (!!(await u.p.locator('#net-overlay article').count()) !== on) {
    await u.p.keyboard.press(on ? 'u' : 'Escape')
    await u.p.waitForSelector('#net-overlay article', { state: on ? 'visible' : 'detached' })
  }
}
const button = async (u, sel) =>
  u.p.locator('#net-overlay [data-go="' + sel + '"]:enabled').click({ timeout: 3000 })
const menu = async (u, sel, n = sel.replaceAll(':', '-'), o = {}) => {
  await panel(u)
  const ok = await act(u, n, sel.split(':')[0], () => button(u, sel), o)
  await panel(u, false)
  return ok
}
const press = async (u, n, cmd, key, o) => act(u, n, cmd, () => u.p.keyboard.press(key), o)
const pos = (u) =>
  u.p.evaluate(() => document.querySelector('#coords')?.textContent.split(',').map(Number))
async function walk(u, x, z, tol = 6) {
  await panel(u, false)
  let keys = [],
    start = Date.now()
  try {
    while (Date.now() - start < 24000) {
      const at = await pos(u)
      if (!at) throw Error('No position')
      const dx = x - at[0],
        dz = z - at[1],
        dist = Math.hypot(dx, dz)
      const next = []
      if (Math.abs(dx) > tol) next.push(dx > 0 ? 'd' : 'a')
      if (Math.abs(dz) > tol) next.push(dz > 0 ? 's' : 'w')
      if (!next.length) {
        await Promise.all(keys.map((k) => u.p.keyboard.up(k)))
        keys = []
        await wait(360)
        const check = await pos(u)
        if (check && Math.hypot(x - check[0], z - check[1]) <= tol * 1.4) return true
        continue
      }
      for (const k of keys) if (!next.includes(k)) await u.p.keyboard.up(k)
      for (const k of next) if (!keys.includes(k)) await u.p.keyboard.down(k)
      keys = next
      if (dist < 25) {
        await wait(Math.max(60, Math.min(175, dist * 10)))
        for (const k of keys) await u.p.keyboard.up(k)
        keys = []
        await wait(320)
      } else await wait(Math.min(350, Math.max(45, (dist - 20) * 8)))
    }
    log('miss', { i: u.i, x, z, state: await state(u) })
    return false
  } finally {
    for (const k of keys) await u.p.keyboard.up(k)
  }
}
const home = (u) => walk(u, ...MAP.bases[u.m.seat], 26)
async function hunt(u, which = 'any') {
  for (let k = 0; k < 6; k++) {
    let { r, me, home: h } = await snap(u)
    if (me.carrying === rules.carryCap(h.upgrades[1])) return false
    const list = r.street
      .filter((o) => o.creature)
      .map((o) => ({ id: o.creature, at: rules.socketPos(o.socket) }))
      .filter(
        (o) =>
          o.at[1] > -700 &&
          (which === 'any' ||
            which === 'best' ||
            (Array.isArray(which) ? which.includes(o.id) : rules.tier(o.id) === which)),
      )
    list.sort((a, b) =>
      which === 'best'
        ? rules.rate(b.id) - rules.rate(a.id)
        : Math.hypot(a.at[0] - me.x, a.at[1] - me.z) - Math.hypot(b.at[0] - me.x, b.at[1] - me.z),
    )
    let item = list.find((o) => (u.m.seat ? o.at[0] > 0 : o.at[0] < 0)) || list[0]
    if (!item) return false
    log('target', { i: u.i, ...item })
    await walk(u, ...item.at, 6)
    if (await u.p.locator('#net-action:enabled').filter({ hasText: 'Grab' }).count()) {
      if (await press(u, 'grab-' + item.id, 'grab', 'e')) return true
    }
  }
  return false
}
async function deliver(u, spot) {
  await home(u)
  const d = await snap(u)
  if (!d.me.carrying) return false
  if (spot !== undefined)
    return act(u, 'place-spot-' + spot, 'place', () => u.p.click('[data-go="spot:' + spot + '"]'))
  return press(u, 'place', 'place', 'e')
}
async function first(u) {
  await menu(u, 'airdrop', 'airdrop', { delay: 1250 })
  if (await hunt(u)) await deliver(u, 2)
}
const ctx = {
  setup,
  players,
  wait,
  log,
  c,
  MAP,
  rules,
  read,
  open,
  both,
  shot,
  pair,
  state,
  snap,
  capture,
  compact,
  act,
  menu,
  press,
  walk,
  home,
  hunt,
  deliver,
  first,
  panel,
  button,
  pos,
}
try {
  await setup(0)
  await setup(1)
  console.log('READY')
  for await (const line of createInterface({ input: process.stdin })) {
    if (line === 'quit') break
    try {
      await run(ctx, line.trim())
      console.log('DONE')
    } catch (e) {
      console.log('FAIL', safe(e.stack))
    }
  }
} finally {
  await Promise.all(browsers.map((b) => b.close()))
  process.stdin.pause()
}
// Interactive observers may still have pending timers after the last room.
process.exit(process.exitCode ?? 0)
