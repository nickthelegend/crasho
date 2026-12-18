import { launch } from './browser.mjs'
import { writeFileSync } from 'node:fs'
const dir = '../qa/round5/',
  url = process.env.GAME_URL || 'http://127.0.0.1:4183/'
const quick = process.argv.includes('quick'),
  brand = process.argv.includes('brand'),
  reports = []
for (const width of [1440, 390, 375]) {
  const b = await launch()
  try {
    const p = await b.newPage({
      viewport: { width, height: width === 1440 ? 900 : 844 },
      isMobile: width < 700,
      hasTouch: width < 700,
      reducedMotion: width === 375 ? 'reduce' : 'no-preference',
    })
    const report = { width, errors: [] }
    reports.push(report)
    p.on('pageerror', (e) => {
      console.log(e.message)
      report.errors.push(e.message)
    })
    p.on('console', (e) => {
      if (e.type() === 'error') {
        console.log(e.text())
        report.errors.push(e.text())
      }
    })
    const shot = async (n) => {
      await p.screenshot({ path: dir + n + '-' + width + '.png' })
      console.log(n, width)
    }
    await p.goto(url, { waitUntil: 'commit' })
    if (!quick) {
      await p.waitForFunction(() => document.querySelector('#loading img')?.naturalWidth)
      if (width !== 375) await p.waitForTimeout(160)
      await shot('loading')
    }
    await p.waitForSelector('#opening', { timeout: 12000 })
    if (!quick) {
      await p.waitForTimeout(370)
      await shot('landing')
    }
    await p.evaluate(() => {
      let start = performance.now(),
        frames = 0
      function count() {
        frames++
        requestAnimationFrame(count)
      }
      count()
      window.fps = () => (1000 * frames) / (performance.now() - start)
    })
    await p.waitForTimeout(2550)
    await p.waitForFunction(() =>
      [...document.querySelectorAll('.mark img')].every((i) => i.naturalWidth > 0),
    )
    await shot('title')
    if ((await p.locator('#identity').textContent()) !== 'Guest') throw Error('Guest chip failed')
    report.extents = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      ...['.landing', '.shortcuts', '#live'].map((x) => {
        const b = document.querySelector(x).getBoundingClientRect()
        return [b.x, b.right, b.top, b.bottom].map(Math.round)
      }),
    ])
    if (!quick && width !== 375) {
      await p.mouse.click(12, 106)
      await p.waitForSelector('.shout', { timeout: 15000 })
      await p.waitForTimeout(850)
      await shot('warning')
      await p.waitForTimeout(1370)
      await shot('attract')
      await p.waitForSelector('.shout', { state: 'detached' })
      await p.waitForTimeout(450)
      await shot('drain')
    }
    report.fps = await p.evaluate(() => window.fps())
    if (report.extents[0] !== width) throw Error('Title overflows the viewport')
    if (width === 375 && (await p.locator('.rider').evaluate((el) => el.getAnimations().length)))
      throw Error('Reduced motion should keep the rider still')
    if (!quick && !brand) {
      for (const menu of ['settings', 'leaders', 'wallet']) {
        await p.click('[data-go=' + menu + ']')
        await p.waitForTimeout(700)
        await shot(menu)
        await p.click('[data-go=close]')
      }
      await p.click('[data-go=practice]')
      await p.waitForSelector('#hud', { timeout: 20000 })
      await p.waitForTimeout(850)
      await shot('practice')
    }
  } finally {
    await b.close()
    writeFileSync(
      dir + (brand ? 'bear' : quick ? 'title-quick' : 'title') + '.json',
      JSON.stringify(reports, null, 2),
    )
  }
}
if (reports.some((r) => r.errors.length)) process.exitCode = 1
