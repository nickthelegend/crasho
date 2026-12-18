import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '../qa/round9/',
  url = process.env.GAME_URL || 'http://127.0.0.1:4185/'
const quick = process.argv.includes('quick'),
  brand = process.argv.includes('brand'),
  reports = []
mkdirSync(dir, { recursive: true })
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
    if (!quick && width !== 375) {
      await p.waitForFunction(() => document.querySelector('#loading img')?.naturalWidth)
      await shot('loading')
    }
    await p.waitForSelector('#opening.ready', { timeout: 20000 })
    await p.waitForFunction(() => {
      const art = document.querySelectorAll('.lockup img')
      return (
        art.length > 0 &&
        [...art].every((i) => i.complete && i.naturalWidth === 1536) &&
        document.querySelector('.master')?.src.endsWith('/brand/logo.webp') &&
        document.querySelectorAll('.glyph img[src$="wordmark.webp"]').length === 6
      )
    })
    // Scrub only the logo for repeatable stills, independent of WebGL startup speed.
    if (width !== 375) {
      // Sample the uninterrupted entrance before seeking it for screenshots.
      report.entranceFps = await p.evaluate(
        () =>
          new Promise((resolve) => {
            requestAnimationFrame((start) => {
              let frames = 0
              function tick(now) {
                frames++
                if (now - start >= 1200) resolve((1000 * frames) / (now - start))
                else requestAnimationFrame(tick)
              }
              requestAnimationFrame(tick)
            })
          }),
      )
      for (const [name, time] of [
        ['slam-in', 776],
        ['splash', 955],
        ['peek', 1200],
        ['blink', 1880],
        ['buzz', 2265],
        ['idle', 3100],
      ]) {
        await p.locator('.lockup').evaluate((el, ms) => {
          const animations = el.getAnimations({ subtree: true })
          if (!animations.length) throw Error('Missing logo choreography')
          for (const a of animations) {
            a.pause()
            a.currentTime = ms
          }
        }, time)
        await shot(name)
      }
      await p
        .locator('.lockup')
        .evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.play()))
    } else {
      await shot('reduced')
    }
    await p.waitForTimeout(1200)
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
    await p.waitForTimeout(1900)
    if ((await p.locator('#identity').textContent()) !== 'Guest') throw Error('Guest chip failed')
    report.extents = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      ...['.landing', '.shortcuts', '#live'].map((x) => {
        const b = document.querySelector(x).getBoundingClientRect()
        return [b.x, b.right, b.top, b.bottom].map(Math.round)
      }),
    ])
    if (
      report.extents
        .slice(1)
        .some(
          ([x, right, y, bottom]) => x < 0 || right > width || y < 0 || bottom > p.viewportSize().height,
        )
    )
      throw Error('Title clipped')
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
    if (width !== 375) report.sceneFps = await p.evaluate(() => window.fps())
    if (report.extents[0] !== width) throw Error('Title overflows the viewport')
    if (
      width === 375 &&
      (await p.locator('.lockup').evaluate((el) => el.getAnimations({ subtree: true }).length))
    )
      throw Error('Reduced motion should keep the logo still')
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
      dir + (brand ? 'brand' : quick ? 'title-quick' : 'title') + '.json',
      JSON.stringify(reports, null, 2),
    )
  }
}
if (reports.some((r) => r.errors.length)) process.exitCode = 1
