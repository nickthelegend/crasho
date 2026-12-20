// Real Practice controls, local dev build with the simulation clock stepped by the test.
import { createServer } from 'vite'
import { launch } from './browser.mjs'
import assert from 'node:assert/strict'

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  const base = server.resolvedUrls.local[0]
  browser = await launch()
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', (route) =>
    route.request().url().startsWith(base) ? route.continue() : route.abort(),
  )
  const cdp = await page.context().newCDPSession(page)
  await page.goto(base + '?practice&replay')
  await page.waitForFunction(() => !!window.lab)
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  for (const mirror of [false, true])
    for (const big of [false, true]) {
      const [stick, jump] = await page.evaluate(
        async ({ mirror, big }) => {
          const { store } = await import('/src/save.ts')
          Object.assign(store.prefs, { mirror, big })
          const p = lab.s.ps[0]
          Object.assign(p, { x: 0, d: -9 })
          lab.yaw(0)
          lab.advance(10)
          return ['#stick', '#jump'].map((name, id) => {
            const el = document.querySelector(name)
            const rect = el.getBoundingClientRect()
            const x = rect.left + rect.width / 2,
              y = rect.top + rect.height / 2
            if (
              !el.contains(document.elementFromPoint(x, y)) ||
              (name === '#stick' && x > innerWidth / 2 !== mirror)
            )
              throw Error('Control missed ' + name)
            return { id, x, y }
          })
        },
        { mirror, big },
      )
      await touch('touchStart', stick)
      stick.y -= 52
      await touch('touchMove', stick)
      await touch('touchStart', stick, jump)
      const [height, depth] = await page.evaluate(() => {
        lab.advance(12)
        const p = lab.s.ps[0]
        return [p.y, p.d]
      })
      assert.ok(height > 0.5 && depth > -9, JSON.stringify({ height, depth, mirror, big }))
      await touch('touchEnd')
      await page.evaluate(() => lab.advance(60))
      console.log('Practice drag + jump passed', { mirror, big })
    }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
