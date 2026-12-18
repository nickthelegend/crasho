import { launch } from './browser.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto((process.env.GAME_URL || 'http://127.0.0.1:5173/') + '?replay')
  await p.waitForFunction(() => !!window.lab)
  const click = (id) =>
    p
      .locator('button[data-go="' + id + '"]:visible')
      .last()
      .click()
  const shot = async (id) => {
    await p.waitForTimeout(280)
    await p.screenshot({ path: '../qa/round2/' + id + '.png' })
  }
  await click('play')
  await p.evaluate(async () => {
    const { own, make, ownTicks } = await import('/src/game/state.ts')
    const { s } = lab,
      me = s.ps[0]
    me.items = []
    for (const k of [6, 20, 29, 48]) own(s, me, make(s, k))
    me.items[0].held = ownTicks(me.items[0]) - 61
    lab.advance(1)
  })
  await click('home')
  await shot('holding')
  assert((await p.locator('#modal').innerText()).includes('0:00:01'))
  await click('close')
  await p.evaluate(() => lab.advance(61))
  await click('home')
  await shot('owned')
  assert((await p.locator('#modal').innerText()).includes('✓ Owned'))
  await click('close')
  await click('scores')
  await click('season')
  await shot('season-earned')
  await click('close')
  await p.evaluate(
    async ({ rows, capturedAt }) => {
      const { accept } = await import('/src/market/oracle.ts')
      // Replay actual prints. Exercise the closed-market branch for the five traditional feeds.
      const fresh = accept({}, rows, capturedAt),
        closed = accept(fresh, rows, capturedAt + 9000)
      lab.feed({ ...fresh, ...closed })
      lab.advance(1)
    },
    JSON.parse(readFileSync(new URL('feed-snapshot.json', import.meta.url), 'utf8')),
  )
  await click('market')
  assert.equal(await p.locator('#modal .line').count(), 33)
  assert.equal(await p.locator('#modal .line .markCoin').count(), 33)
  assert.equal(await p.locator('#modal .line').filter({ hasText: 'market closed' }).count(), 5)
  await shot('market-closed')
  await click('close')
  await click('book')
  assert(await p.locator('.bookTabs').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await shot('book-desktop')
  for (const [i, n] of [14, 12, 11, 9, 7, 5, 4, 2].entries()) {
    await click('filter:' + i)
    const tiles = p.locator('#modal .tile')
    assert.equal(await tiles.count(), n)
    if (i === 6) assert((await tiles.allTextContents()).every((x) => x.includes('???')))
  }
  await shot('genesis')
  await click('close')
  await p.keyboard.press('Escape')
  await click('leave')
  await p.reload()
  await p.waitForFunction(() => !!window.lab)
  assert.equal(await p.evaluate(() => lab.s.ps[0].season[2]), 1)
  await click('play')
  await click('home')
  assert((await p.locator('#modal').innerText()).includes('✓ Owned'))
  assert.deepEqual(errors, [])
  console.log(
    'Hold to Owned, season, save/load, 33 real feed prints, 5 closed tags, 8 tier tabs and Insider masking passed.',
  )
} finally {
  await b.close()
}
