import { mkdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const archive = (id) => JSON.parse(gunzipSync(readFileSync('tests/round32-room' + id + '.json.gz')))
export async function capture(page, base, dir, prefix, before) {
  mkdirSync(dir, { recursive: true })
  page.setDefaultTimeout(14000)
  const run = (fn, arg) => page.evaluate(fn, arg),
    show = (n) => run((n) => window.show(n), n)
  const click = (s) =>
    page
      .locator(s)
      .first()
      .evaluate((el) => el.click())
  let room = archive(119),
    deferPayment = false
  const reload = async () => {
    await page.goto(base + '/?capture')
    await page.waitForFunction(() => !!window.qa30)
  }
  await page.route('**/*', async (route) => {
    const req = route.request()
    if (req.url().endsWith('/proof/' + room.proof.id)) return route.fulfill({ json: room.proof })
    if (req.method() === 'POST') {
      const { method, params, id } = req.postDataJSON()
      let result
      if (method === 'getTransaction') result = room.transactions[params[0]]?.result
      if (method === 'getMultipleAccounts') result = room.multiple?.[params[0].join()]
      if (method === 'getAccountInfo' && req.url().includes('router')) result = room.board
      if (method === 'getSignaturesForAddress' && ram.has(params[0]))
        result = deferPayment
          ? room.signatures.filter(
              (s) =>
                s.signature !==
                room.proof.links.find(
                  (l) => l.label.startsWith('WEN · seat 0') && l.label.endsWith('withdrawal'),
                ).value,
            )
          : room.signatures
      if (result) return route.fulfill({ json: { id, jsonrpc: '2.0', result } })
    }
    if (req.method() === 'POST' && req.url().includes('magicblock'))
      console.log('Unmapped', req.postDataJSON().method)
    return route.fallback()
  })
  const ram = new Set()
  const select = async (id) => {
    room = archive(id)
    ram.clear()
    ram.add(await run((id) => String(qa30.sdk.P.awards(qa30.sdk.P.room(id))), id))
  }
  const shot = async (name) => {
    if (process.env.ONLY32 && !process.env.ONLY32.split(',').includes(name)) return
    await run(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
    })
    await page.waitForTimeout(115)
    const bytes = await page.screenshot({ timeout: 30000 })
    await sharp(bytes)
      .jpeg({ quality: prefix === 'p' ? 51 : 36, mozjpeg: true })
      .toFile(dir + '/' + prefix + '-' + name + '.jpg')
    console.log(
      prefix,
      name,
      (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 230),
    )
  }
  if (process.env.RESERVE32) {
    await show('room-exit')
    await run(() => {
      document.getElementById('ui').innerHTML =
        '<div class="net-screen final"><section class="net-card" id="net-results"><h2>Reserve control test</h2><p>Offline preview · No transaction</p><div id="prize">5 devnet WEN pending</div><div id="reserve"></div></section></div>'
    })
    if (!before) {
      for (const variant of ['missing', 'mismatch', 'locked']) {
        await run(([q, v]) => window.reserve32(q, v), [archive(117), variant])
        if (variant !== 'locked') assert.equal(await page.locator('#reserve button').count(), 0)
      }
      assert.ok(await page.locator('#reserve button').isDisabled())
      assert.match(await page.locator('#reserve').innerText(), /Unlocks/)
    }
    await shot('reserve')
    if (!before) {
      await run((q) => window.reserve32(q, 'open'), archive(117))
      assert.ok(await page.locator('#reserve button').isEnabled())
    }
    return
  }
  if (!process.env.RECEIPTS32) {
    if (!process.env.TITLE32) {
      if (!process.env.HEIST32) {
        await show('street')
        await run(() => {
          const { p, s, draw } = qa30,
            o = s.stock.find((o) => o.d > 3 && o.d < 47)
          Object.assign(p, { x: o.x, d: o.d - 1.65, yaw: 0, ground: true, y: 0 })
          draw()
        })
        await shot('05-grab')
        await run(() => {
          const { p, s, make, draw } = qa30
          p.bag = [make(s, 1)]
          p.d = 18
          draw()
        })
        await shot('03-yield')
        await run(() => {
          const { s, draw } = qa30
          for (const row of Object.values(s.feed)) {
            row.at(-1).raw = row.at(-61).raw
            row.at(-1).price = row.at(-61).price
          }
          draw()
        })
        await shot('03-threshold')
        await reload()
        await show('street')
        await show('market')
        await shot('03-market')
        await show('send')
        await shot('03-order')
        await show('base-play')
        await run(() => {
          const { s, draw } = qa30
          s.wave.active = true
          s.wave.launch = s.t - 990
          draw()
        })
        await shot('06-safe')
        await run(() => {
          const { s, p, make, draw } = qa30
          p.stun = s.t + 56
          p.washed = [make(s, 1)]
          p.result = 'washed'
          draw()
        })
        await shot('06-stun')
        await reload()
        await show('street')
        await run(() => {
          const { s, p, draw } = qa30
          p.stun = 0
          p.d = 120
          draw()
        })
        await shot('09-crossing')
        await run(() => {
          const { p, draw } = qa30
          p.d = 231
          draw()
        })
        await shot('09-vault')
      }
      await reload()
      await run(() => {
        const { g } = qa30
        g.attestation = undefined
      })
      await show('room-play')
      await shot('tee')
      await run(() => {
        const { g, r, refresh } = qa30
        g.coaching = true
        r.crashEnd = 0
        r.crashAt = 1180
        r.street.forEach((o) => (o.airdrop = false))
        r.deliveries[0] = 1
        g.me.carrying = 0
        g.attestation = false
        refresh()
      })
      await shot('04-collect')
      await run(() => {
        const { g, refresh } = qa30
        g.me.carrying = 1
        g.me.carry[0] = 1
        g.me.carryFrom[0] = 8
        g.base.botDay = 0
        g.base.botCount = 3
        g.me.level = 1
        refresh()
      })
      await shot('04-bank')
      await run(() => {
        const { g, r, refresh, placed } = qa30
        g.live = true
        g.coaching = false
        g.me.carrying = 0
        g.shownPoints = 125
        r.points[0] = 125
        const updated = {
          ...r,
          points: [507, ...r.points.slice(1)],
          yoinks: [r.yoinks[0] + 1, ...r.yoinks.slice(1)],
          credits: [
            [
              { source: 4, points: 25 },
              { source: 3, points: 257 },
              { source: 10, points: 100 },
            ],
          ],
        }
        g.update(updated)
        g.toast('Yoink banked!', 'win', 1)
        placed(0, 25, true)
        refresh()
      })
      await shot('05-heist')
      if (!before) {
        assert.match(await page.locator('#scoreLines').innerText(), /Heist \+382 pts/)
        const hud = await page.locator('#net-play,#moment').evaluateAll((nodes) =>
          nodes
            .filter((n) => n.checkVisibility())
            .map((n) => n.innerText)
            .join(' '),
        )
        assert.ok(hud.match(/\p{L}+/gu).length <= 12, hud)
        if (prefix === 'p') assert.ok(await page.locator('#moment.banked').isHidden())
      }

      await run(() => {
        qa30.g.raidOutcome = 'Stolen by #6 −25/s'
      })
      await show('room-inventory')
      const checkRaid = async () => {
        const ratios = await page.locator('[data-go=ackRaid]').evaluate((el) => {
          const lum = (color) => {
            const [r, g, b] = color
              .match(/\d+/g)
              .map(Number)
              .map((v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4))
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
          }
          const bg = getComputedStyle(el).backgroundImage.match(/rgb\([^)]+\)/g)
          return [el, el.querySelector('svg')].map((e) =>
            Math.min(...bg.map((c) => (lum(c) + 0.05) / (lum(getComputedStyle(e).color) + 0.05))),
          )
        })
        console.log('raid contrast', ratios)
        assert.ok(ratios[0] >= 4.5 && ratios[1] >= 3)
      }
      if (!before) await checkRaid()
      await shot('02-loss')
      await run(() => {
        qa30.g.raidOutcome = 'Bag recovered'
        qa30.refresh()
      })
      await shot('02-recovered')
      if (!before) {
        await checkRaid()
        await click('[data-go=ackRaid]')
        assert.equal(await run(() => qa30.g.raidOutcome), '')
      }
      await run(() => {
        qa30.g.raidOutcome = ''
      })
      await show('room-detail')
      await run(() => {
        qa30.g.bookDetail = 18
        qa30.refresh()
      })
      await shot('09-route')
      if (process.env.PLAY32) return
      await reload()
    }
    await run(async () => window.firstVisit32())
    await click('[data-go=base]')
    await page.locator('#dialog [data-go=bots]').waitFor()
    await shot('10-first')
    await reload()
    await run((w) => (window.weekBoard = w), room.weekBoard)
    await show('title')
    await click('[data-go=base]')
    await page.locator('#dialog .heroFace').waitFor()
    await shot('10-home')
    await click('#dialog [data-go=close]')
    await click('[data-go=leaders]')
    await click('[data-go=weekly]')
    await shot('boards')
    await page.clock.setFixedTime(new Date('2026-12-20T08:00:00Z'))
    await click('#dialog .hostHeist')
    await page.locator('input[type=datetime-local]').waitFor()
    await shot('10-host')
    await click('[data-go=findNight]')
    await shot('10-lookup')
    if (!before) {
      await page.locator('#night-payment').fill('bad signature')
      assert.ok(await page.locator('[data-go=lookupNight]').isDisabled())
      await page.locator('#night-payment').fill(room.proof.index.bell)
      assert.ok(await page.locator('[data-go=lookupNight]').isEnabled())
    }
    await reload()
    await page.clock.setFixedTime(new Date(1100000))
    await show('lobby')
    await shot('01-consent')
    if (process.env.TITLE32) return
    await reload()
    await show('room-exit')
  } else await show('room-exit')
  await select(119)
  await run(() => {
    for (const [k, v] of Object.entries({
      grab: 10,
      delivery: 65,
      collection: 300,
      'steal banked': 25,
      heist: 257,
      'rode the Crash': 35,
      tag: 80,
      'collected Wen': 1,
    }))
      qa30.g.credits.set(k, v)
  })
  await run((q) => window.finish32(q), room)
  await shot('01-solo')
  await click('.recap > details > summary')
  await shot('08-standings')
  await click('[data-go="tab:breakdown"]')
  await shot('08-points')
  if (!before) {
    const metrics = await run(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect()
      return [
        box('#net-results').bottom <= innerHeight,
        box('#breakdown > .line').bottom <= box('.net-actions').top,
      ]
    })
    assert.deepEqual(metrics, [true, true])
    await click('.sourceRule:nth-child(5) summary')
    assert.match(await page.locator('#breakdown').innerText(), /by tier/)
    await click('.sourceRule:nth-child(5) summary')
  }
  await click('[data-go="tab:season"]')
  await shot('01-week')
  if (!before) {
    await page
      .locator('#week summary')
      .filter({ hasText: 'Compare' })
      .evaluate((el) => el.click())
    const visibleRows = page.locator('#week .boardComparison:visible')
    assert.equal(await visibleRows.count(), 4)
    await shot('compare')
    await page.locator('#week .weekGroup[open] .weekPages label').last().click()
    assert.ok((await visibleRows.count()) > 1)
    await page
      .locator('#week summary')
      .filter({ hasText: 'Compare' })
      .evaluate((el) => el.click())
  } else await shot('compare')
  await click('.recap > details > summary')
  await run(() => {
    window.savedProof = window.proofFixture
    window.proofFixture = { id: 119, links: [], indexStatus: 'pending' }
  })
  await click('[data-go=proof]')
  await shot('indexing')
  await run(() => {
    window.proofFixture = window.savedProof
  })
  await page.getByText('Indexed receipts', { exact: true }).waitFor()
  await shot('bell')
  if (!before) {
    // The sheet reads as rows, opens one at a time and closes from its own button.
    assert.ok(((await page.locator('#proof').innerText()).match(/\p{L}+/gu) || []).length <= 50)
    await click('#built-magic .drops > summary')
    assert.match(
      await page.locator('#built-magic .drops').innerText(),
      /#24\s+Drop #24 · seat 1 grabbed it/,
    )
    assert.equal(await page.locator('.accounts').isVisible(), false)
    await click('#built-magic .drops > summary')
    await click('#proofClose')
    assert.ok(await run(() => !document.querySelector('#proof').open))
    await click('[data-go=proof]')
    assert.equal(await run(() => document.activeElement.id), 'proofClose')
    assert.ok(await page.locator('#built-magic a[href*="' + room.proof.index.bell + '"]').count())
    assert.ok(
      await page.locator('#built-magic a[href*="' + room.proof.index.callbacks[0] + '"]').count(),
    )
    await page
      .locator('#built-magic > details > summary')
      .filter({ hasText: 'Receipts' })
      .evaluate((el) => el.click())
    await page.locator('#built-magic .weekProof a').first().waitFor()
    await shot('source')
    const picker = page.locator('#built-magic .receiptList select')
    const label = await picker
      .locator('option')
      .filter({ hasText: 'Wave 1 · Crash VRF source' })
      .first()
      .textContent()
    await picker.selectOption({ label })
    assert.ok(
      await page
        .locator('.receiptList details:not([hidden]) a[href*="' + room.proof.index.callbacks[0] + '"]')
        .count(),
    )
    assert.match(
      await page.locator('#built-magic .weekProof').innerText(),
      /Solo Week 2971[\s\S]*Router.*slot/,
    )
  } else {
    await click('#built-magic > details > summary')
    await shot('source')
  }
  await reload()
  await select(117)
  await show('room-exit')
  if (!before) {
    deferPayment = true
    await run(() => {
      const schedule = window.setTimeout
      window.waited = 0
      window.setTimeout = (fn, delay, ...args) => {
        if (/showPrize/.test(String(fn))) {
          window.waited += delay
          window.nextAward = fn
          return 0
        }
        return schedule(fn, delay, ...args)
      }
    })
  }
  await run((q) => window.finish32(q), room)
  if (!before) {
    await page.waitForFunction(
      () => window.nextAward && document.querySelector('#prize').textContent.includes('SOAR ✓'),
    )
    assert.match(await page.locator('#prize').innerText(), /WEN pending/)
    await shot('partial')
    if (prefix === 'd' && !process.env.QUICK32)
      for (let i = 0; i < 36; i++) {
        await run(() => {
          const next = window.nextAward
          window.nextAward = null
          next()
        })
        await page.waitForFunction(() => !!window.nextAward, null, { polling: 20 })
      }
    if (prefix === 'd' && !process.env.QUICK32) assert.ok(await run(() => window.waited > 180000))
    deferPayment = false
    await run(() => window.nextAward())
  } else {
    await page.waitForFunction(() => document.querySelector('#prize')?.textContent?.includes('WEN ✓'))
    await shot('payment')
    await reload()
    await show('room-exit')
    deferPayment = true
    await run((q) => window.finish32(q), room)
    await page.waitForFunction(() => document.querySelector('#prize')?.textContent?.includes('points ✓'))
    await shot('partial')
    deferPayment = false
  }
  if (!before) {
    await page.waitForFunction(
      () => document.querySelector('#prize')?.textContent?.includes('WEN ✓'),
      null,
      { timeout: 14000 },
    )
    await shot('payment')
  }
  await click('[data-go=proof]')
  await page.getByText('Indexed receipts', { exact: true }).waitFor()
  await page.locator('#built-magic > details > summary').filter({ hasText: 'Receipts' }).click()
  if (!before) {
    await page.locator('#built-magic .weekProof a').first().waitFor()
    assert.match(
      await page.locator('#built-magic .weekProof').innerText(),
      /Competitive Week 2971[\s\S]*Router.*slot/,
    )
  }
  await shot('competitive')
  await reload()
  await run((q) => {
    window.proofFixture = q.proof
    return window.replay32(117)
  }, room)
  await page.addStyleTag({
    content: readFileSync((before ? process.env.ROUND26_BEFORE : 'src') + '/ui/proof.css', 'utf8'),
  })
  // The scores start open on wide screens and closed on phones.
  await page
    .getByText('Final scores and rewards', { exact: true })
    .evaluate((el) => (el.closest('details').open = true))
  if (!before) await page.locator('#runnerFinish a').first().waitFor()
  await shot('07-replay')
  if (!before) assert.equal(await page.locator('#runnerFinish a').count(), 7)
}
