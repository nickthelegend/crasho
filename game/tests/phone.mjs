import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch(),
  page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  })
try {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const touch = await page.context().newCDPSession(page)
  await page.goto((process.env.GAME_URL || 'http://127.0.0.1:5173/') + '?replay')
  await page.waitForFunction(() => !!window.lab)
  await page.screenshot({ path: '../qa/round2/actions/phone-title.png' })
  await page.tap('[data-go=play]')
  const advance = (n) => page.evaluate((n) => lab.advance(n), n)
  const press = (type, pts) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: pts.map(([x, y], id) => ({ id, x, y })),
    })
  const middle = async (id) => {
    const a = await page.locator(id).boundingBox()
    return [a.x + a.width / 2, a.y + a.height / 2]
  }
  const [x, y] = await middle('#stick'),
    jump = await middle('#jump')
  await press('touchStart', [[x, y]])
  await press('touchMove', [[x, y - 52]])
  await advance(55)
  await press('touchStart', [[x, y - 52], jump])
  await advance(10)
  assert(await page.evaluate(() => lab.s.ps[0].y > 0.5 && lab.s.ps[0].x > -11))
  await press('touchEnd', [])
  await advance(55)
  await page.evaluate(() => {
    const { s } = lab
    Object.assign(s.ps[0], { x: s.stock[0].x, d: s.stock[0].d })
    lab.yaw(0)
    lab.advance(1)
  })
  await page.tap('#interact')
  await advance(1)
  assert.equal(await page.evaluate(() => lab.s.ps[0].bag.length), 1)
  await page.screenshot({ path: '../qa/round2/actions/phone-grab.png' })
  await page.tap('[data-go=auto]')
  await advance(60)
  assert(await page.evaluate(() => lab.s.auto))
  await page.tap('[data-go=settings]')
  assert(!(await page.evaluate(() => lab.s.auto)))
  await page.screenshot({ path: '../qa/round2/actions/phone-settings.png' })
  await page.tap('[data-go=close]')
  assert.deepEqual(errors, [])
  console.log('Phone play, stick + simultaneous jump, grab, Auto override and settings passed.')
} finally {
  await browser.close()
}
