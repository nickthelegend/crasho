export async function extra(g, op, u, arg) {
  const {
    players,
    walk,
    shot,
    pair,
    panel,
    button,
    snap,
    capture,
    act,
    press,
    MAP,
    rules,
    log,
    wait,
    state,
    menu,
    c,
    both,
    home,
    hunt,
    deliver,
  } = g
  const v = players[1 - u.i]
  if (op === 'wave') {
    const { r, me } = await snap(u)
    if (!r.crashEnd) return
    const hit =
      (r.crashAt + MAP.crash.warn + Math.ceil(rules.arrivalMs(me.z, r.crashKind) / 1000)) * 1000
    for (const [ms, name] of [
      [-3500, 'incoming'],
      [-1100, 'impact'],
      [500, 'sweep'],
      [1450, 'respawn'],
    ]) {
      if (hit + ms < Date.now() - 1500) continue
      await wait(Math.max(0, hit + ms - Date.now()))
      await Promise.all([pair('wave-' + r.crashes + '-' + name), capture(u, 'wave-' + name)])
    }
  }
  if (op === 'ending') {
    const id = u.m.roomId,
      end = Date.now() + 390000
    while (Date.now() < end) {
      const row = (await g.read('/rooms')).recent.find((q) => q.id === id)
      if (row) {
        log('closed', { row })
        break
      }
      await wait(900)
    }
    await wait(3700)
    await pair('results')
  }
  if (op === 'cycle') {
    await home(u)
    await panel(u)
    const choice = u.p.locator('[data-go="cycle"]')
    await choice.scrollIntoViewIfNeeded()
    await shot(u, 'requirements')
    if (await choice.isEnabled())
      await act(u, 'next-cycle', 'cycle', () => choice.click(), { pair: true })
    else await capture(u, 'cycle-blocked')
    await panel(u, false)
  }
  if (op === 'resume') {
    const live = (await g.read('/rooms')).live.find((r) => r.id === u.m.roomId && r.status === 'live')
    if (!live || live.endsAt - Date.now() / 1000 < 35) throw Error('No active room')
    const old = u.m.room
    await u.p.reload({ timeout: 25000 })
    await u.p.click('[data-go=guest]', { timeout: 15000 })
    await u.p.waitForSelector('#net-play', { timeout: 18000 })
    if (u.m.room !== old) throw Error('Wrong room')
    await capture(u, 'resumed')
    await shot(u, 'resumed')
  }
  if (op === 'wanted') await hunt(u, arg.map(Number))
  if (op === 'duel') {
    const [a, b] = players
    await pair('players')
    const homeB = (await snap(b)).home
    if (homeB.pads.slice(0, 4).every((x) => x.creature))
      await menu(b, 'cold:2', 'open-pad', { pair: true })
    await both(async (w) => {
      await menu(w, 'upgrade:0', 'speed')
    })
    await pair('upgrades')
    await both(async (w) => {
      if (await hunt(w, 0)) await shot(w, 'carrying')
    })
    await pair('grabbed')
    await both(async (w) => {
      await home(w)
      const { home: h, me } = await snap(w)
      const j = h.pads.slice(0, 4).findIndex((p) => !p.creature)
      if (me.carrying && j >= 0)
        await act(w, 'place-spot-' + j, 'place', () => w.p.click('[data-go="spot:' + j + '"]'))
      else if (me.carrying) await press(w, 'place', 'place', 'e')
    })
    await pair('placed')
  }
  if (op === 'twice') {
    const before = await capture(u, 'double collect before')
    await u.p.keyboard.press('f')
    await wait(1020)
    await u.p.keyboard.press('f')
    await wait(870)
    await shot(u, 'double-collect')
    const after = await capture(u, 'double collect after')
    log('rapid', {
      i: u.i,
      state: await state(u),
      before: before.seats[u.m.seat].cash,
      after: after.seats[u.m.seat].cash,
    })
  }
  if (op === 'spot')
    await act(u, 'place-spot-' + arg[0], 'place', () => u.p.click('[data-go="spot:' + arg[0] + '"]'), {
      pair: true,
    })
  if (op === 'monitor') {
    const key = (await snap(u)).r.key
    const end = Date.now() + Number(arg[0] || 120) * 1000
    let prior,
      closed = false
    async function check() {
      if (Date.now() > end || closed) return
      try {
        const r = await c.room(key)
        if (!r || r.status !== 'live') return
        const change = JSON.stringify([r.liquidated, r.runaways.map((p) => p.creature), r.crashes])
        if (change !== prior) {
          const d = await capture(u, 'crank')
          if (d.runaways.length) {
            await pair('runaway-' + d.tick)
            log('loose', { loose: d.runaways })
          }
          if (prior && r.crashEnd) await pair('siren-' + r.crashes)
          prior = change
        }
      } catch (e) {
        if (u.p.isClosed()) return
      }
      setTimeout(check, 950).unref()
    }
    void check()
  }
  if (op === 'hunt-loose') {
    await extra(g, 'monitor', u, ['299'])
    await both(async (w) => {
      const { home: h } = await snap(w)
      if (h.activeS >= h.airdropNext) await menu(w, 'airdrop', 'airdrop', { delay: 1550 })
      const { r } = await snap(w)
      const ids = r.street
        .filter((o) => o.creature && rules.socketPos(o.socket)[1] > -400)
        .map((o) => o.creature)
      const desired = (w.i === 0 ? [30, 25, 24, 11, 12, 13, 3] : [11, 13, 12, 3, 25, 24, 30]).find((j) =>
        ids.includes(j),
      )
      if (desired && (await hunt(w, [desired]))) await deliver(w)
      await extra(g, 'push', w, ['10'])
      await walk(w, 0, 548, 7)
    })
    await pair('watching')
  }
  if (op === 'watch-catch') {
    const guard = u.m.room
    void extra(g, 'intercept', u, arg).catch((e) =>
      log('miss', { guard, error: e.message.slice(0, 90) }),
    )
  }
  if (op === 'intercept') {
    const until = Date.now() + Number(arg[0] || 90) * 1000
    const key = (await snap(u)).r.key
    while (Date.now() < until) {
      const r = await c.room(key)
      if (!r || r.status !== 'live') return
      const loose = r.runaways.find((o) => o.creature && Date.now() / 1000 - o.start < 18)
      if (!loose) {
        await wait(700)
        continue
      }
      const len = Math.floor(Math.hypot(loose.x, loose.z - MAP.streetTop))
      const dt = Math.max(Math.floor(len / 29) + 2, Math.floor(Date.now() / 1000) - loose.start + 5)
      const z = MAP.streetTop - (dt * 29 - len)
      log('intercept', { z, dt, loose })
      await walk(u, 0, z, 7)
      if ((loose.start + dt) * 1000 - Date.now() < -300) return
      await wait(Math.max(0, (loose.start + dt) * 1000 - Date.now() - 800))
      await act(
        u,
        'grab-runaway',
        'runaway',
        async () => {
          await u.p.waitForFunction(
            () => document.querySelector('#net-action:enabled')?.textContent.includes('Catch'),
            null,
            { polling: 12, timeout: 2000 },
          )
          await u.p.keyboard.press('e')
        },
        { pair: true, timeout: 2200 },
      )
      return
    }
  }
  if (op === 'exchange') {
    const src = +arg[0],
      dst = +arg[1]
    await panel(u)
    const b = u.p.locator('[data-go="unstore:' + src + ':' + dst + '"]')
    await b.scrollIntoViewIfNeeded()
    await shot(u, 'full-house-' + src)
    await act(
      u,
      'exchange-' + src + '-' + dst,
      'unstore',
      () => button(u, 'unstore:' + src + ':' + dst),
      { delay: 350 },
    )
    await panel(u, false)
  }
  if (op === 'push') {
    await panel(u)
    try {
      const lev = +arg[0]
      const { home: h } = await snap(u)
      const order = h.pads
        .map((p, j) => ({ j, id: p.creature }))
        .filter((p) => p.id)
        .sort((a, b) => rules.rate(b.id) - rules.rate(a.id))
      for (let tries = 0; tries < 12; tries++) {
        for (const { j, id } of order) {
          const sel = 'send:' + j + ':' + lev + ':' + id
          if (await u.p.locator('[data-go="' + sel + '"]:enabled').count()) {
            if (await act(u, 'send-' + lev, 'send', () => button(u, sel), { delay: 350 })) return
          }
        }
        await wait(450)
      }
    } finally {
      await panel(u, false)
    }
  }
  if (op === 'snatch') {
    const [x, z] = MAP.bases[v.m.seat]
    await Promise.all([walk(u, x - 32, z, 9), walk(v, x + 30, z, 9)])
    await pair('raid-start')
    log('raid', { positions: await both(state) })
    if (!(await u.p.locator('#net-action:enabled').filter({ hasText: 'Yoink' }).count())) return
    try {
      const held = await act(u, 'yoink-start', 'yoink', () => u.p.keyboard.down('e'), {
        pair: true,
        delay: 140,
      })
      if (!held) return
      await act(u, 'lift', 'finish', async () => {}, { pair: true, timeout: 5000 })
    } finally {
      await u.p.keyboard.up('e')
    }
  }
  if (op === 'tagback') {
    const { me, a } = await snap(u)
    const dir = me.x > a[v.m.seat].x ? 'a' : 'd'
    await act(
      u,
      'tag-back',
      'tag',
      async () => {
        await u.p.keyboard.down(dir)
        try {
          await u.p
            .waitForFunction(
              () => /Tag/i.test(document.querySelector('#net-action:enabled')?.textContent || ''),
              null,
              { polling: 15, timeout: 1800 },
            )
            .then(
              () => u.p.keyboard.press('e'),
              () => {},
            )
        } finally {
          await u.p.keyboard.up(dir)
        }
      },
      { pair: true, timeout: 1250 },
    )
  }
  if (op === 'street') {
    await both(async (w) => {
      if (await hunt(w, 0)) {
        await shot(w, 'carrying')
        await deliver(w)
        await shot(w, 'delivered')
      }
    })
    await pair('deliveries')
  }
}
