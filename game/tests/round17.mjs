// Fresh Practice, existing replay clock, keyboard input only. No state or price injection.
// Replay mode normally disables the feed. Attach the actual browser oracle at wall speed.
import { createServer } from 'vite'
import { launch } from './browser.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const out = '../qa/round17/'
mkdirSync(out, { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 4187, strictPort: true, hmr: false, watch: null },
})
let b
try {
  await server.listen()
  b = await launch()
  const page = await b.newPage({ viewport: { width: 1152, height: 768 } })
  const log = []
  function record(r) {
    log.push(r)
    writeFileSync(out + 'practice.json', JSON.stringify(log, null, 2))
    console.log(JSON.stringify(r).slice(0, 200))
  }
  page.on('pageerror', (e) => record({ error: e.message }))
  page.on('console', (m) => {
    if (m.type() === 'error') record({ error: m.text().slice(0, 130) })
  })
  await page.goto('http://127.0.0.1:4187/?practice&replay')
  await page.waitForFunction(() => window.lab?.s?.lesson === 1, null, { timeout: 45000 })
  await page.evaluate(async () => {
    const { lab } = window,
      s = lab.s,
      p = s.ps[0]
    const { subscribe } = await import('/src/market/oracle.ts')
    const { focusGoal } = await import('/src/ui/hud.ts')
    const { waypoint } = await import('/src/game/guide.ts')
    const { cast, dist, home, incoming, point, visibleTo } = await import('/src/game/state.ts')
    const { context, loaded } = await import('/src/game/physics.ts')
    const pressed = new Set(),
      shots = new Set()
    let live = 0,
      moving = 0,
      started = Date.now(),
      attempts = 0,
      filled = false
    const key = (code, down) => {
      if (pressed.has(code) === down) return
      window.dispatchEvent(
        new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }),
      )
      if (down) pressed.add(code)
      else pressed.delete(code)
    }
    const oracle = subscribe(lab.feed)
    window.run17 = () => {
      lab.yaw(0)
      const notes = []
      let shot = ''
      const mark = (k) => {
        if (!shot && !shots.has(k)) {
          shots.add(k)
          shot = k
        }
      }
      const end = Math.min(43200, s.t + (s.t < 3600 ? 120 : 300))
      while (s.t < end && !shot) {
        const c = context(s, p),
          thief = incoming(s, p)
        let target = focusGoal(s)[0],
          grab = false
        if (s.lesson) {
          grab = !!(
            p.hold ||
            c.verb === 'Place all' ||
            (s.lesson === 4 && c.verb === 'Yoink') ||
            (c.verb === 'Grab' && c.id && (s.lesson === 1 || (s.lesson === 5 && p.d >= 14)))
          )
        } else if (thief || s.defence) {
          target = thief ?? s.ps[s.defence.thief]
        } else if (p.bag.length) {
          grab = c.verb === 'Place all'
        } else if (!filled && s.t < 21500 && (!s.wave.active || p.d >= 0)) {
          const low = Math.min(...p.items.filter((a) => a.slot >= 0).map((a) => cast[a.k].base))
          const good = (o) => p.items.length < 4 || cast[o.item.k].base > low
          const o = s.stock
            .filter((o) => visibleTo(p, o) && good(o) && o.d < 110)
            .sort((a, b) => dist(a, p) - dist(b, p))[0]
          if (o && !s.wave.active) target = o
          else if (!s.wave.active) target = home(0)
          grab = c.verb === 'Grab' && !!s.stock.find((a) => a.item.uid === c.id && good(a))
        } else target = home(0)
        const aim = waypoint(s, target)
        const dx = aim.x - p.x,
          dz = aim.d - p.d,
          len = Math.max(0.01, Math.hypot(dx, dz))
        const run = !grab && len > 0.2
        key('KeyW', run && dz / len > 0.38)
        key('KeyS', run && dz / len < -0.38)
        key('KeyA', run && dx / len < -0.38)
        key('KeyD', run && dx / len > 0.38)
        key('KeyE', grab)
        key('Space', loaded(p) && !p.juked && Math.abs(p.x) < 15.1)
        const score = p.score
        lab.step(Date.now())
        if (s.wave.active) {
          live++
          if (s.t >= s.wave.launch) moving++
        }
        const all = s.notices.filter((a) => !a.i)
        for (const a of all) {
          notes.push({ tick: s.t, kind: a.kind, msg: a.msg, delta: p.score - score })
          if (a.kind === 'lift') mark('lift')
          if (a.kind === 'juke') mark('juke')
          if (a.kind === 'win') mark('banked')
          if (a.kind === 'warning') mark('siren')
          if (a.kind === 'clear') mark('survived')
          if (a.kind === 'raid') mark('incoming')
          if (a.kind === 'rug') mark('defend')
          if (a.kind === 'return' && a.msg.includes('80')) mark('tagged')
        }
        if (p.hold && p.hold.start === s.t) {
          attempts++
          const o = s.ps[p.hold.victim]
          notes.push({ target: o.i, away: dist(o, home(o.i)) })
          mark('hold')
        }
        if (s.promotion) {
          filled = true
          mark('promotion')
        }
        if (!s.lesson && p.items.some((a) => a.slot >= 0 && s.feed[cast[a.k].coin]?.length >= 61))
          mark('ready')
        if (s.notices.length) lab.flush()
        if (s.t === 1) mark('start')
        if (s.t === 36000) mark('shield')
      }
      const samples = Object.fromEntries(
        p.items
          .filter((a) => a.slot >= 0)
          .map((a) => {
            const coin = cast[a.k].coin,
              q = s.feed[coin] ?? []
            return [coin, [q.length, q.at(-1)?.time, q.at(-1)?.price, q.at(-1)?.sampled - q[0]?.sampled]]
          }),
      )
      if (shot) {
        lab.draw()
      }
      const result = {
        shot,
        seed: s.seed,
        tick: s.t,
        wall: (Date.now() - started) / 1000,
        lesson: s.lesson,
        x: +p.x.toFixed(2),
        d: +p.d.toFixed(2),
        goal: focusGoal(s)[1],
        verb: context(s, p).verb,
        attempts,
        steals: p.steals,
        tags: p.tags,
        live,
        moving,
        notes,
        samples,
        score: p.score,
        pads: p.items.map((a) => [a.k, a.slot]),
        promote: s.promotion,
      }
      if (s.t >= 43200) {
        result.done = true
        oracle()
      }
      return result
    }
  })
  for (let i = 0; i < 250; i++) {
    const row = await page.evaluate(() => window.run17())
    if (row.shot || row.notes.length || row.done || i % 8 === 0) record(row)
    if (row.shot) {
      await page.screenshot({ path: out + row.shot + '.jpg', quality: 91 })
      if (['lift', 'ready', 'incoming', 'tagged', 'promotion'].includes(row.shot)) {
        await page.setViewportSize({ width: 390, height: 844 })
        await page.waitForTimeout(180)
        await page.evaluate(() => window.lab.draw())
        await page.screenshot({ path: out + row.shot + '-390.jpg', quality: 91 })
        await page.setViewportSize({ width: 1152, height: 768 })
        await page.waitForTimeout(180)
        await page.evaluate(() => window.lab.draw())
      }
    }
    if (row.shot === 'shield') await page.waitForTimeout(2650) // allow the real-time Airdrop overlay to expire
    if (row.done) break
    if (!log.some((a) => a.shot === 'ready') && row.wall < 140 && row.tick < 24000)
      await page.waitForTimeout(1400)
  }
  const last = log.at(-1)
  const missing = [
    'hold',
    'lift',
    'juke',
    'banked',
    'promotion',
    'ready',
    'incoming',
    'tagged',
    'survived',
  ].filter((k) => !log.some((a) => a.shot === k))
  if (
    missing.length ||
    log.some((a) => a.error) ||
    !last?.done ||
    last.attempts > 2 ||
    !last.steals ||
    !last.tags
  )
    throw new Error('Playtest incomplete. Check practice.json. Missing ' + missing.join(', '))
} finally {
  await b?.close()
  await server.close()
}
