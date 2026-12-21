import { readFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const { proof, info, transactions } = JSON.parse(
  gunzipSync(readFileSync('tests/round30-room115.json.gz')),
)
export async function capture(page, base, dir, prefix, before) {
  mkdirSync(dir, { recursive: true })
  page.setDefaultTimeout(9000)
  const run = (fn, arg) => page.evaluate(fn, arg)
  const show = (n) => run((n) => window.show(n), n)
  const click = (sel) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => el.click())
  const reload = async () => {
    await page.goto(base + '/?capture')
    await page.waitForFunction(() => !!window.qa30)
  }
  await page.route('**/*', async (route) => {
    const req = route.request()
    if (req.url().endsWith('/proof/115')) return route.fulfill({ json: proof })
    if (req.method() === 'POST') {
      const q = req.postDataJSON()
      if (q.method === 'getTransaction' && transactions[q.params[0]])
        return route.fulfill({ json: { ...transactions[q.params[0]], id: q.id } })
    }
    return route.fallback()
  })
  async function shot(name) {
    await run(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})))
    })
    await page.waitForTimeout(105)
    const image = await page.screenshot({ timeout: 25000 })
    await sharp(image)
      .webp({ quality: prefix === 'd' ? 43 : 53, effort: 4 })
      .toFile(dir + '/' + prefix + '-' + name + '.webp')
    console.log(
      prefix,
      name,
      (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 220),
    )
  }
  async function hands(net) {
    for (const mirror of [false, true])
      for (const big of [false, true]) {
        const rects = await run(
          ({ net, mirror, big }) => {
            const { store, s, p, updateHud, refresh } = qa30
            Object.assign(store.prefs, { mirror, big })
            if (net) refresh()
            else updateHud(s, p.yaw)
            const combat = document.querySelector('.combat')
            combat.classList.add('coarse')
            const buttons = [...combat.querySelectorAll('.actions26 button,.joystick')]
            return buttons.map((el) => {
              const r = el.getBoundingClientRect()
              const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
              return [
                el.id || el.className,
                r.left >= 0 &&
                  r.right <= innerWidth &&
                  r.top >= 0 &&
                  r.bottom <= innerHeight &&
                  el.contains(hit),
                Math.round(r.left),
                Math.round(r.right),
              ]
            })
          },
          { net, mirror, big },
        )
        if (!before)
          assert.ok(
            rects.every((r) => r[1]),
            JSON.stringify(rects),
          )
      }
    await shot(net ? 'left-room' : 'left-practice')
    await run(() => {
      Object.assign(qa30.store.prefs, { mirror: false, big: false })
      if (innerWidth >= 768) document.querySelector('.combat').classList.remove('coarse')
    })
  }
  await show('street')
  await hands(false)
  await show('busy')
  await shot('busy')
  await show('crash')
  await run(() => {
    const { p, s, draw } = qa30
    Object.assign(p, { x: 11, d: 10, y: 4.6 + s.rise, ground: true })
    s.wave.launch = s.t - Math.round((((s.waveStart ?? 264) - 10) / s.wave.speed) * 60 - 90)
    s.wave.active = true
    draw()
  })
  await shot('stay')
  if (!before) assert.match(await page.locator('#pClock').innerText(), /Stay 4s/)
  await run(() => {
    const { p, s, draw } = qa30
    s.wave.launch -= 250
    draw()
  })
  await shot('clear')
  if (!before) assert.equal(await page.locator('#pClock').innerText(), 'Clear')
  await run(() => {
    const { p, s, draw } = qa30
    p.x = 2
    p.y = 0
    draw()
  })
  if (!before) assert.equal(await page.locator('#pClock').innerText(), 'Clear')
  await run(() => {
    const { s, draw } = qa30
    s.wave.launch += 172
    draw()
  })
  await shot('climb')
  if (!before) assert.match(await page.locator('#pClock').innerText(), /Impact/)
  await show('base-play')
  await run(() => {
    const { p, s, make, draw } = qa30
    p.items = p.items.filter((a) => a.slot === 0)
    p.bag = [make(s, 18)]
    p.up[2] = 0
    p.x = -16
    p.d = -6
    p.y = 0
    draw()
  })
  await shot('pads')
  await run(async () => {
    qa30.p.yaw = 0
    await demo28('door-right')
  })
  await shot('door-right')
  await run(async () => {
    qa30.p.yaw = -Math.PI / 2
    await demo28('door-left')
  })
  await shot('door-left')
  await run(async () => {
    qa30.p.bag = []
    await demo28('revealPad')
  })
  await shot('reveal')
  await run(() => {
    qa30.events.clearLane()
    qa30.placed(0, 12, true)
    qa30.draw(true)
  })
  await shot('steady')
  await run(() => demo28('hold'))
  await shot('hold')
  await show('bind')
  await shot('bindings')
  await reload()
  await show('room-play')
  await hands(true)
  if (!before) {
    await run(() => {
      const { g, store, refresh, lesson } = qa30
      g.controls()
      store.prefs.keys[5] = 'KeyG'
      Object.defineProperty(g, 'intent', {
        configurable: true,
        get: () => ({ cmd: 'yoink', id: 1, pad: 0, label: 'Hold' }),
      })
      g.act = async (cmd) => {
        qa30.pressed = cmd
      }
      refresh()
      if (
        innerWidth >= 768 &&
        (!lesson(2).includes('Hold G') || document.querySelector('#net-action kbd')?.textContent !== 'G')
      )
        throw Error('remap prompt')
    })
    await page.keyboard.press('e')
    assert.equal(await run(() => !!qa30.pressed), false)
    await page.keyboard.down('g')
    assert.equal(await run(() => qa30.g.held > 0 && qa30.pressed === 'yoink'), true)
    await page.keyboard.up('g')
    assert.equal(await run(() => qa30.g.held), 0)
    if (prefix === 'p') {
      const cdp = await page.context().newCDPSession(page)
      for (const mirror of [false, true])
        for (const big of [false, true]) {
          const [stick, hand] = await run(
            ({ mirror, big }) => {
              Object.assign(qa30.store.prefs, { mirror, big })
              qa30.refresh()
              return ['#net-stick', '#net-action'].map((s, id) => {
                const r = document.querySelector(s).getBoundingClientRect()
                return { id, x: r.x + r.width / 2, y: r.y + r.height / 2 }
              })
            },
            { mirror, big },
          )
          const touch = (type, ...touchPoints) =>
            cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
          await touch('touchStart', stick)
          stick.y -= 24
          await touch('touchMove', stick)
          await touch('touchStart', stick, hand)
          assert.ok(
            await run(() => qa30.g.held > 0 && qa30.g.stick[1] > 0.2),
            'independent hand and stick',
          )
          await touch('touchEnd')
          assert.ok(await run(() => !qa30.g.held && !qa30.g.stick[1]))
        }
      await cdp.detach()
    }
    await run(() => {
      const { g, store, refresh } = qa30
      Object.assign(store.prefs, { mirror: false, big: false })
      store.prefs.keys[5] = 'KeyE'
      delete g.intent
      delete g.act
      const frame = window.requestAnimationFrame
      const xy = g.xy
      try {
        window.requestAnimationFrame = () => 0
        g.live = true
        g.draw = () => {}
        g.sendStep = () => {}
        let target = { label: 'Bring it home', at: [100, 30] }
        Object.defineProperty(g, 'destination', { configurable: true, get: () => target })
        g.auto = true
        if (!g.auto) throw Error('leg did not start')
        target = { label: 'Raid', at: [-10, 60] }
        g.frame(performance.now())
        if (g.auto || xy.x !== g.xy.x || xy.z !== g.xy.z) throw Error('moved onto next objective')
        g.auto = true
        g.keys.add(0)
        g.frame(performance.now())
        if (g.auto) throw Error('manual movement must cancel')
        g.keys.clear()
        g.auto = true
        Object.defineProperty(g, 'intent', { configurable: true, get: () => ({ cmd: 'place' }) })
        g.frame(performance.now())
        if (g.auto) throw Error('Place in range')
      } finally {
        window.requestAnimationFrame = frame
        delete g.intent
        delete g.destination
        delete g.sendStep
        g.xy = xy
        g.cleanup()
        refresh()
      }
    })
  }
  await run(() => {
    const { g, refresh } = qa30
    g.live = true
    g.auto = true
    refresh()
  })
  await shot('guide')
  if (!before)
    await run(() => {
      const { g, sdk, refresh } = qa30
      const a = g.me,
        r = g.r,
        old = [a.x, a.z, a.level, r.crashAt, r.crashEnd]
      const [x, z] = sdk.rules.refugePoint(4, 1)
      const arrival = sdk.rules.arrivalMs(z, r.crashKind) / 1000
      for (const [impact, level, phase] of [
        [6, 4, 'Stay'],
        [0.1, 0, 'Impact'],
        [0.1, 4, 'Stay'],
        [-2.6, 4, 'Clear'],
        [-2.6, 0, 'Clear'],
      ]) {
        Object.assign(a, { x, z, level })
        r.crashAt = 1100 + impact - sdk.MAP.crash.warn - arrival
        r.crashEnd = 1100 + 10
        refresh()
        if (!document.querySelector('#net-clock').innerText.startsWith(phase))
          throw Error('room clock ' + phase)
      }
      ;[a.x, a.z, a.level, r.crashAt, r.crashEnd] = old
      refresh()
    })
  await run(() => {
    const { g, events, refresh } = qa30
    g.auto = false
    refresh()
    events.clearLane()
    if (g.dropWon) {
      g.drop = { item: 21, slot: 6, listedAt: 1090 }
      g.dropWon(2)
    } else g.toast(g.names[2] + ' grabbed the Airdrop!', 'gift', 21)
    g.event('tagged', { owner: 1, thief: 0, creature: 6 })
  })
  await shot('drop')
  if (!before) {
    assert.equal(await page.locator('#moment').count(), 0)
    assert.match(await page.locator('#scoreLines').innerText(), /Tagged · bag lost.*#3 took drop/s)
    await run(() => {
      const { g, events } = qa30
      events.clearLane()
      g.event('tagged', { owner: 0, thief: 1, creature: 6 })
      g.drop = { item: 21, slot: 6, listedAt: 1091 }
      g.dropWon(0)
    })
    assert.match(await page.locator('#scoreLines').innerText(), /Tag · bag recovered.*You took drop/s)
    assert.equal(await page.locator('#moment').count(), 1)
    await run(() => {
      qa30.events.clearLane()
      qa30.g.raidOutcome = ''
    })
  }
  await run(() => {
    const { g, av } = qa30
    av[1].yoinkSeat = 1
    av[1].yoinkPad = 0
    g.base.pads[0].lifted = 2
  })
  await show('room-pawn')
  await shot('defend')
  await run(() => {
    const { g, av } = qa30
    g.base.pads.forEach((p) => {
      p.creature = 0
      p.lifted = 0
    })
    g.base.bench.fill(0)
    g.base.cold.fill(0)
    av[1].yoinkSeat = 0
    g.event('rugged', { victim: 0, thief: 1, creature: 1 })
  })
  await show('room-inventory')
  await shot('loss')
  await reload()
  await show('room-exit')
  await run(() => {
    const { g } = qa30
    history.replaceState(null, '', '/?online=pvp&night=' + 'ab'.repeat(16))
    g.panel = ''
    g.r.mode = 'pvp'
    g.credits?.set('delivery', 25)
    g.credits?.set('collection', 100)
    g.r.points = [584, 1766, 1424, 1276, 932, 661, 622, 582]
    g.r.humans = 2
    g.r.bots = 252
    g.r.deliveries[0] = 1
  })
  await show('room-results')
  await shot('rematch')
  await click('.recap summary')
  await shot('standings')
  if (!before)
    assert.ok(
      await run(() => {
        const el = document.querySelector('#net-ranks .mine').getBoundingClientRect(),
          list = document.querySelector('#net-ranks').getBoundingClientRect()
        return el.top >= list.top && el.bottom <= list.bottom
      }),
    )
  if (!before) await click('[data-go="tab:breakdown"]')
  await shot('points')
  if (!before) {
    assert.match(await page.locator('#breakdown').innerText(), /Unattributed.*459/s)
    await Promise.all([page.waitForURL(/crew=/), click('[data-go=rematch]')])
    assert.ok(!page.url().includes('night=') && page.url().includes('crew=' + 'ab'.repeat(16)))
    await page.waitForFunction(() => !!window.qa30)
  } else await reload()
  await run(() => qa30.rematch())
  await shot('crew')
  await reload()
  await show('room-exit')
  await run((x) => qa30.evidence(x), { proof, info })
  await shot('awards')
  if (!before)
    assert.ok(((await page.locator('#net-results').innerText()).match(/\p{L}+/gu) || []).length <= 25)
  if (!before)
    assert.match(await page.locator('#prize').innerText(), /584 weekly points ✓.*5 Devnet WEN ✓/)
  await click('[data-go=proof]')
  if (!before) await page.getByText('Indexed receipts', { exact: true }).waitFor()
  await shot('index')
  if (!before) {
    const summary = await page.locator('#proof').innerText()
    // Every row says what it is, its value and its state.
    assert.ok((summary.match(/\p{L}+/gu) || []).length <= 50, summary)
    await click('#built-magic .drops > summary')
    assert.match(
      await page.locator('#built-magic .drops').innerText(),
      /#21[\s\S]*Drop #21 · seat 2 grabbed it/,
    )
  }
  await reload()
  await show('room-exit')
  await run(async () => {
    const { g } = qa30
    await demo28('proof')
    g.attestation.evidence = {
      quote: 'fixture',
      nonce: 'fixture',
      roomAddress: 'fixture',
      token: 'omit-me',
      accounts: [{ address: 'public', session: 'omit-me' }],
    }
    const makeSig = (i) => String(i).repeat(88)
    for (const [j, a] of [
      'grab',
      'place',
      'finish',
      'Step',
      'Step',
      'Step',
      'Step',
      'Step',
      'Step',
    ].entries())
      g.transaction(a, makeSig(j + 1))
    g.transaction('Step', makeSig(9))
    qa30.refresh()
  })
  await click('#net-txs summary')
  await shot('actions')
  if (!before)
    assert.deepEqual(await page.locator('#net-txs .moves > .proofBody > a > span').allTextContents(), [
      'Steal',
      'Place',
      'Grab',
      'Grab',
    ])
  await click('#net-txs summary')
  await click('#tee-check summary')
  await shot('export')
  if (!before) {
    const pending = page.waitForEvent('download')
    await click('#exportQuote')
    const text = readFileSync(await (await pending).path(), 'utf8')
    assert.equal(JSON.parse(text).quote, 'fixture')
    assert.doesNotMatch(text, /token|session|rpcEndpoint/i)
  }
  await reload()
  await page.clock.setFixedTime(new Date('2026-12-20T15:45:00Z'))
  await show('title')
  await click('[data-go=chooseMode]')
  await shot('modes')
  await click('#dialog [data-go=close]')
  await click('[data-go=leaders]')
  await page.locator('#dialog .hostHeist').waitFor()
  await click('#dialog [data-go=weekly]')
  await shot('boards')
  await click('#dialog .hostHeist')
  await page.locator('#dialog [type=datetime-local]').waitFor()
  await shot('host')
  await show('lobby')
  await run(async () => {
    await window.find26()
    if (window.roster26) roster26(1, 7)
    else {
      progress26('Opening room on Solana')
      document.querySelector('#net-seats').textContent = '1 · 7'
    }
  })
  await shot('opening')
  await reload()
  await run(() => qa30.replay())
  await page.addStyleTag({
    content: readFileSync((before ? process.env.ROUND26_BEFORE : 'src') + '/ui/proof.css', 'utf8'),
  })
  await shot('draws')
  if (!before) {
    assert.equal(await page.locator('.siren').count(), 4)
    assert.ok(
      await page
        .locator('main article > details > summary')
        .evaluateAll((nodes) => nodes.every((n) => n.getBoundingClientRect().height >= 44)),
    )
    await click('.siren summary')
    assert.match(await page.locator('.siren[open]').innerText(), /roll .*close .* @ /s)
  }
  assert.match(await page.locator('#status').innerText(), /0 differences/)
}
