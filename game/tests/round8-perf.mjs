import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.GAME_URL || 'http://127.0.0.1:4185/'
const out = '../qa/round8/'
mkdirSync(out, { recursive: true })
const tag = process.argv[2] || 'after'
const samples = []
for (const mobile of [false, true]) {
  const browser = await launch()
  try {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }
    const p = await browser.newPage({
      viewport,
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: 1,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript(() => {
      const rng = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1 ? ((a[0] = 20261218), a) : rng(a)
    })
    await p.goto(base + '?practice')
    await p.waitForSelector('#ticker')
    await p.waitForTimeout(1800)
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
      const gl = document.querySelector('#world canvas').getContext('webgl2')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        count: frames.length,
        ms: prev - start,
        fps: (1000 * frames.length) / (prev - start),
        p95: frames[Math.floor(frames.length * 0.95)],
        renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        samples: gl.getParameter(gl.SAMPLES),
        ticker: document.querySelector('#ticker').innerText,
      }
    })
    await p.screenshot({ path: out + tag + (mobile ? '-phone' : '-desktop') + '.png' })
    // Count GL work separately so instrumentation and capture don't affect timing.
    const work = await p.evaluate(async () => {
      const gl = document.querySelector('#world canvas').getContext('webgl2')
      const groups = {}
      for (const name of [
        'drawElements',
        'drawArrays',
        'drawElementsInstanced',
        'drawArraysInstanced',
      ]) {
        const draw = gl[name].bind(gl)
        gl[name] = (...args) => {
          const indexed = name.startsWith('drawElements')
          const instances = name.endsWith('Instanced') ? args.at(-1) : 1
          const count = args[indexed ? 1 : 2]
          const row = (groups[
            (gl.getParameter(gl.FRAMEBUFFER_BINDING) ? 'shadow' : 'main') +
              (instances > 1 ? 'Instanced' : '')
          ] ??= { calls: 0, triangles: 0 })
          row.calls++
          if (args[0] === gl.TRIANGLES) row.triangles += (count * instances) / 3
          return draw(...args)
        }
      }
      await new Promise(requestAnimationFrame)
      for (const key in groups) delete groups[key]
      for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame)
      for (const row of Object.values(groups)) {
        row.calls /= 10
        row.triangles /= 10
      }
      return groups
    })
    const row = { viewport, ...stats, work, errors }
    console.log(row)
    samples.push(row)
    writeFileSync(out + tag + '.json', JSON.stringify(samples, null, 2) + '\n')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
