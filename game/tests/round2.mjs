import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const prefix = '../qa/round2/' + (process.argv[2] || 'after')
mkdirSync(prefix, { recursive: true })
for (const mobile of [false, true]) {
  const b = await launch()
  const platform = mobile ? 'phone' : 'desktop'
  const path = prefix + '/' + platform + '-'
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const p = await b.newPage({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 })
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.log(m.text())
      errors.push(m.text())
    }
  })
  const shot = async (name) => {
    await p.waitForTimeout(245)
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))
    await p.screenshot({ path: path + name + '.png' })
  }
  const act = async (id) => {
    const target = p.locator('button[data-go="' + id + '"]:visible').last()
    if (mobile) await target.tap({ timeout: 6500 })
    else await target.click({ timeout: 6500 })
  }
  try {
    await p.addInitScript(() => {
      const rng = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1 ? ((a[0] = 20261218), a) : rng(a)
    })
    await p.goto(base)
    await p.waitForSelector('#world canvas')
    await act('play')
    await p.waitForSelector('#ticker')
    await p.waitForTimeout(1800)
    // Measure real browser presentation independently of the accelerated clock.
    const stats = await p.evaluate(async () => {
      const frames = [],
        start = performance.now()
      let prev = start
      do {
        await new Promise(requestAnimationFrame)
        const now = performance.now()
        frames.push(now - prev)
        prev = now
      } while (prev - start < 6000)
      frames.sort((a, b) => a - b)
      const gl = document.querySelector('canvas').getContext('webgl2'),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        count: frames.length,
        ms: prev - start,
        fps: (1000 * frames.length) / (prev - start),
        p95: frames[Math.floor(frames.length * 0.95)],
        renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        ticker: document.getElementById('ticker').innerText,
      }
    })
    console.log(platform, stats)
    await shot('live')
    await act('market')
    await shot('market')
    await p.goto('about:blank')
    await p.addInitScript(() => localStorage.clear())
    await p.goto(base + '?replay')
    await p.waitForFunction(() => !!window.lab)
    await shot('title')
    await act('play')
    await act('auto')
    const checkpoints = []
    for (const t of [2, 8, 22, 42, 46, 51, 58, 65, 90, 120, 180, 240, 300, 360, 420, 480, 540, 600]) {
      const mark = await p.evaluate(async (t) => {
        const { s, step, draw, flush } = lab,
          p = s.ps[0]
        const { income, amt, needed } = await import('/src/game/state.ts')
        const { canCycle } = await import('/src/game/economy.ts')
        while (s.t < 60 * t) {
          step(s.utc + 1000 / 60)
          if (s.t % 60 === 0) {
            if (canCycle(s, p) && !window.firstReady) window.firstReady = s.t / 60
            if (s.t % 300 === 0) flush()
          }
        }
        flush()
        lab.yaw(p.yaw)
        draw()
        return {
          t: s.t / 60,
          route: p.route,
          x: +p.x.toFixed(2),
          d: +p.d.toFixed(2),
          bag: p.bag.map((a) => a.k),
          placements: p.deliveries,
          discovered: p.seen.length,
          wen: Math.floor(amt(p.bank + p.pile)),
          income: income(s, p),
          needed: needed(p).filter((k) => !p.items.some((a) => a.k === k)),
          ready: window.firstReady || null,
          survived: p.season[3],
          calls: lab.view.renderer.info.render.calls,
          triangles: lab.view.renderer.info.render.triangles,
          auto: s.auto,
        }
      }, t)
      assert(mark.auto)
      checkpoints.push(mark)
      if ([2, 8, 22, 42, 46, 51, 58, 65, 300, 600].includes(t))
        await shot(String(t).padStart(3, '0') + 's')
    }
    console.log(platform, checkpoints.at(-1))
    await act('home')
    await shot('pads')
    await act('close')
    await act('book')
    await shot('book')
    await act('filter:6')
    await shot('insiders')
    await act('close')
    await act('scores')
    await act('season')
    await shot('season')
    await act('close')
    await act('cycle')
    await shot('cycle')
    if (checkpoints.at(-1).ready) {
      const hold = p.locator('[data-go=cycleHold]')
      await hold.scrollIntoViewIfNeeded()
      assert(await hold.isEnabled())
      if (mobile) {
        const touch = await p.context().newCDPSession(p)
        const { x, y, width, height } = await hold.boundingBox()
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: x + width / 2, y: y + height / 2, id: 0 }],
        })
        await p.waitForTimeout(1250)
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        await hold.hover()
        await p.mouse.down()
        await p.waitForTimeout(1250)
        await p.mouse.up()
      }
      await p.evaluate(() => lab.advance(1))
      assert.equal(await p.evaluate(() => lab.s.ps[0].r), 1)
      await shot('next-cycle')
    }
    const data = { platform, viewport, stats, checkpoints, errors }
    writeFileSync(path + 'metrics.json', JSON.stringify(data, null, 2))
    assert.deepEqual(errors, [])
  } catch (e) {
    await shot('debug')
    throw e
  } finally {
    await b.close()
  }
}
