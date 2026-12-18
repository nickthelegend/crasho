import { launch } from './browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = '../qa/round4/practice/'
mkdirSync(dir, { recursive: true })
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const evidence = { errors: [], steps: [] }
const err = (m) => {
  console.log(m)
  evidence.errors.push(m)
}
page.on('pageerror', (e) => err(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') err(m.text())
})
const act = (a) =>
  page
    .locator('[data-go="' + a + '"]:visible')
    .first()
    .click({ timeout: 20000 })
const step = (n) => page.evaluate((n) => lab.advance(n), n)
const state = () =>
  page.evaluate(async () => {
    const { amt } = await import('/src/game/state.ts')
    const p = lab.s.ps[0]
    return {
      t: lab.s.t,
      x: p.x,
      d: p.d,
      y: p.y,
      floor: p.floor,
      bank: amt(p.bank),
      levels: p.up,
      bag: p.bag.map((a) => a.k),
      spots: p.items.map((a) => [a.slot, a.k]),
    }
  })
const shot = async (name) => {
  await step(0)
  await page.waitForTimeout(250)
  await page.screenshot({ path: dir + name + '.png' })
  const capture = { name, ...(await state()) }
  console.log(capture)
  evidence.steps.push(capture)
}
const drive = async (axis, to) => {
  const a = await state()
  const delta = to - a[axis]
  const key = axis === 'x' ? (delta > 0 ? 'd' : 'a') : delta > 0 ? 'w' : 's'
  const count = Math.round((Math.abs(delta) * 60) / (7 * (a.bag.length ? 0.92 : 1)))
  await page.keyboard.down(key)
  await step(count)
  await page.keyboard.up(key)
  await step(13)
}
try {
  await page.goto('http://127.0.0.1:5183/?replay')
  await page.waitForFunction(() => !!window.lab, null, { timeout: 18000 })
  await act('play')
  await page.evaluate(() => lab.yaw(0))
  await step(1)
  await act('houseView')
  await shot('scaffolding')
  await drive('x', -2.5)
  await drive('d', 2.5)
  await page.keyboard.press('e')
  await step(2)
  await shot('grab')
  await drive('d', -6)
  await drive('x', -14.65)
  const a = await state()
  assert(a.bag.length)
  for (let i = 0; i < 2; i++) {
    let loops = 0
    while ((await state()).bank < [800, 1280][i] && loops++ < 16) await step(1800)
    await act('home')
    await act('upgrade')
    await shot('cost-' + (i + 2))
    await act('upgradeBuy:2')
    await step(1)
    await step(26)
    await shot('pop-' + (i + 2))
    await step(39)
    await shot('floor-' + (i + 2))
    if (await page.locator('#modal [data-go="upgradeBuy:2"]:visible').count())
      await page.keyboard.press('Escape')
  }
  await page.waitForTimeout(2400)
  await shot('choose-top')
  await act('spot:10')
  await step(3)
  await page.waitForTimeout(2400)
  await shot('spot-11')
  assert((await state()).spots.some(([s, k]) => s === 10 && k === a.bag[0]))
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('top-phone')
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [axis, to] of [
    ['x', -19.6],
    ['d', -2.22],
    ['x', -26.2],
    ['d', -6],
    ['x', -19.8],
    ['d', -9.76],
    ['x', -26],
    ['d', -7.9],
  ])
    await drive(axis, to)
  await shot('upstairs')
  await drive('x', -21.8)
  await shot('top-pad')
  assert.equal((await state()).floor, 2)
  assert.deepEqual(evidence.errors, [])
} catch (e) {
  console.log(e.message, (await page.locator('body').innerText()).slice(-345))
  await page.screenshot({ path: dir + 'issue.png' })
  process.exitCode = 1
} finally {
  writeFileSync(dir + 'run.json', JSON.stringify(evidence, null, 2))
  await browser.close()
}
