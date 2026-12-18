import { launch } from './browser.mjs'
const b = await launch()
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
  await p.goto((process.env.GAME_URL || 'http://127.0.0.1:5173/') + '?replay')
  await p.waitForFunction(() => !!window.lab)
  await p.locator('[data-go=play]').click()
  console.log(
    await p.evaluate(async () => {
      const { s, view } = lab,
        { own, make } = await import('/src/game/state.ts')
      const profile = []
      for (const pl of s.ps) {
        pl.up[2] = 8
        for (let i = 0; i < 11; i++) own(s, pl, make(s, i + 3))
      }
      for (const w of [0, 1]) {
        if (w) document.querySelector('[data-go=settings]').click()
        if (w) {
          document.querySelector('[data-go="quality:Low"]').click()
          document.querySelector('[data-go=close]').click()
        }
        for (const d of [-6, 35, 187, 252]) {
          Object.assign(s.ps[0], { d, x: d < 0 ? -14 : 0 })
          lab.yaw(d < 0 ? 0.93 : 0)
          lab.draw()
          const { calls, triangles } = view.renderer.info.render
          profile.push({ low: w, d, calls, triangles })
        }
      }
      return profile
    }),
  )
} finally {
  await b.close()
}
