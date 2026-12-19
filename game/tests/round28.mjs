import sharp from 'sharp'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
export async function capture(p, base, dir, prefix, before) {
  mkdirSync(dir, { recursive: true })
  const show = (name) => p.evaluate((n) => window.show(n), name)
  const extra = (name) => p.evaluate((n) => window.demo28(n), name)
  const shot = async (name) => {
    await p.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (i) => i.decode().catch(() => {})))
    })
    await p.waitForTimeout(100)
    const bytes = await p.screenshot({ timeout: 30000 })
    await sharp(bytes)
      .webp({ quality: prefix === 'd' ? 34 : 48, effort: 5 })
      .toFile(dir + '/' + prefix + '-' + name + '.webp')
    console.log(prefix, name, (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 125))
  }
  if (process.env.ROUND28_EXTRA) {
    if (!process.env.ROUND28_CLAIM) {
      await show('street')
      await extra('spawn')
      await extra('guide')
      if (!before) assert.match(await p.locator('#guide').innerText(), /Guide me/)
      await shot('guide')
      await p.goto(base + '/?capture')
      await p.waitForFunction(() => !!window.show)
      if (!before) {
        await show('room-play')
        await extra('atShop')
        await show('room-pawn')
        await p.locator('[data-go^="sell:"]:enabled').first().click()
        await extra('redraw')
        await shot('room-sale')
        assert.equal(await p.locator('[data-go=confirmTrade]:enabled').count(), 1)
        await extra('changeCopy')
        assert.equal(await p.locator('[data-go=confirmTrade]').count(), 0)
        await extra('atHome')
        await show('room-item')
        await p.locator('[data-go^="send:"]:enabled').first().click({ timeout: 4000 })
        await extra('redraw')
        await shot('room-send')
        assert.equal(await p.locator('[data-go=confirmTrade]:enabled').count(), 1)
        await p.goto(base + '/?capture')
        await p.waitForFunction(() => !!window.show)
      }
    }
    await extra('claim')
    await show('title')
    await p
      .locator('[data-go=base]')
      .first()
      .evaluate((el) => el.click())
    await p.locator('#dialog .stage26>details>summary').first().click()
    const claim = p.locator('[data-claim]').first()
    if (!before) {
      await claim.evaluate((el) => {
        el.closest('details').open = true
      })
      assert.match(await p.locator('#dialog').innerText(), /Guest · this browser only/)
    }
    await claim.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await shot('claim')
    return
  }
  if (!process.env.ROUND28_ROOMS) {
    await show('street')
    for (const name of ['spawn', 'credit', 'loss', 'hold']) {
      await extra(name)
      if (!before && name === 'credit')
        assert.deepEqual(await p.locator('#scoreLines>div').allTextContents(), [
          'Drop 10s',
          'Collected +476',
        ])
      if (!before && name === 'loss')
        assert.equal(await p.locator('#scoreLines>div').first().textContent(), 'Stolen −6/s')
      await shot(name)
    }
    await extra('spawn')
    for (const name of ['street', 'gate', 'crash', 'busy']) {
      await show(name)
      await shot(name)
    }
    await show('base-play')
    for (const name of ['loaded', 'revealPad', 'door-left', 'door-right']) {
      await extra(name)
      await shot(name)
    }
    for (const name of ['help', 'send', 'confirm', 'market']) {
      await show(name)
      await shot(name)
      if (name === 'help')
        for (let i = 2; i <= 4; i++) {
          await extra('nextHelp')
          await shot('help-' + i)
        }
    }
    // Release the Practice WebGL context before constructing the online arena.
    await p.goto(base + '/?capture')
    await p.waitForFunction(() => !!window.show)
  }
  for (const name of [
    'play',
    'exit',
    'base',
    'item',
    'pawn',
    'gift',
    'market',
    'scores',
    'proof',
    'results',
  ]) {
    if (name === 'proof') await extra(name)
    else await show('room-' + name)
    await shot('room-' + name)
    if (name === 'exit' && !before) {
      await extra('controls')
      await p.locator('[data-go=leave]').click()
      await extra('redraw')
      await shot('leave')
      assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Resume')
      await p.locator('#net-overlay header button').click()
      await extra('redraw')
      assert.equal(await p.locator('.net-pop').count(), 0)
      await show('room-exit')
      await p.keyboard.press('Escape')
      await extra('redraw')
      assert.equal(await p.locator('.net-pop').count(), 0)
      await show('room-exit')
      await p.evaluate(
        () =>
          new Promise((resolve) => {
            window.addEventListener('popstate', () => resolve(true), { once: true })
            history.back()
          }),
      )
      await extra('redraw')
      assert.equal(await p.locator('.net-pop').count(), 0)
      await extra('stopControls')
    }
    if (name === 'gift') {
      await extra('lateGift')
      await shot('lateGift')
    }
    if (name === 'proof' && !before) {
      const saved = p.locator('#built-magic > a[aria-label*="Prize"]')
      assert.match(await saved.getAttribute('aria-label'), /Link$/)
      assert.match(
        await p.locator('#built-magic > a[aria-label*="settlement"]').getAttribute('aria-label'),
        /Decoded$/,
      )
      assert.ok((await saved.boundingBox()).height >= 44)
      await p.locator('#tee-check summary').click()
      await shot('tee')
    }
    if (name === 'results') {
      await p.locator('.recap>details>summary').click()
      await shot('details')
      await extra('ended')
      await shot('earned')
    }
  }
  await p.goto(base + '/?capture')
  await p.waitForFunction(() => !!window.show)
  await show('title')
  await shot('title')
  const click = (go) =>
    p
      .locator('[data-go="' + go + '"]')
      .first()
      .evaluate((el) => el.click())
  if (!before) {
    await click('previousMode')
    assert.equal(await p.locator('#launch26 .choice').getAttribute('data-go'), 'practice')
    await click('nextMode')
    await click('chooseMode')
    await shot('modes')
    await click('selectMode:1')
    assert.equal(await p.locator('#launch26 .choice').getAttribute('data-go'), 'pvp')
  }
  for (const [key, name] of [
    ['base', 'my-base'],
    ['leaders', 'leaderboard'],
    ['weekly', 'week'],
  ]) {
    await click(key)
    await p.waitForTimeout(80)
    await shot(name)
  }
  if (!before && (await p.locator('#dialog .hostHeist').count())) {
    await p.locator('#dialog .hostHeist').click()
    await p.locator('#dialog [data-go=dismissNight]').waitFor({ timeout: 5000 })
    await shot('booking')
    await p.locator('#dialog [data-go=dismissNight]').click()
  }
  await p.goto(base + '/?test')
  await p.waitForFunction(() => !!window.show)
  await show('lobby')
  await shot('lobby')
  await p.goto(base + '/?test')
  await p.waitForFunction(() => !!window.show)
  await p.evaluate(() => history.replaceState(null, '', '/replay/26'))
  await show('replay')
  if (!before) await p.addStyleTag({ content: readFileSync('src/ui/proof.css', 'utf8') })
  await shot('replay')
  await p.locator('#replay-sheet').evaluate((el) => {
    el.parentElement.open = true
    el.parentElement.scrollIntoView()
  })
  await shot('archive')
  await p
    .locator('#replay-sheet details')
    .last()
    .evaluate((el) => {
      el.open = true
      el.scrollIntoView()
    })
  await shot('oracle')
  if (!before) {
    const logos = await p
      .locator('#replay-sheet img')
      .evaluateAll(
        (images) =>
          images.filter((i) => i.naturalWidth && new URL(i.src).pathname.startsWith('/art/logos/'))
            .length,
      )
    assert.equal(logos, 33)
  }
}
