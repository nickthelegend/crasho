export default async function ({ p, sleep, click, snap, record, origin }) {
  const desktop = async (w) => {
    await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 })
    await sleep(680)
  }
  const pair = async (name) => {
    await desktop(1440)
    await snap(name)
    await desktop(390)
    await snap(name)
    await desktop(1440)
  }
  p.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      try {
        const d = JSON.parse(payload)
        if (['match', 'over', 'error'].includes(d.type))
          record(d.type, d.roomId, d.room, d.points, d.settledBy, d.message?.slice(0, 125))
      } catch {}
    }),
  )
  await p.goto(origin + '?online=bots')
  await click('[data-go=guest]')
  const t = Date.now()
  while (!(await p.locator('#net-play').count())) {
    const text = await p
      .locator('#net-lobby')
      .innerText()
      .catch(() => '')
    record('lobby', text.slice(0, 210))
    if ((text.includes('Retry') && text.includes('another wallet')) || Date.now() - t > 125000) {
      await pair('connection')
      throw Error('no match')
    }
    await sleep(3200)
  }
  await sleep(3700)
  await pair('online-guide')
  await click('#skipLesson')
  await p
    .waitForFunction(() => document.querySelector('#net-ticker')?.textContent.includes('$'), null, {
      timeout: 24000,
    })
    .catch(() => record('prices not ready'))
  await pair('online')
  const keys = new Set()
  const stop = async () => {
    for (const k of keys) await p.keyboard.up(k)
    keys.clear()
  }
  const start = Date.now()
  let last = '',
    placed = false
  while (Date.now() - start < 65000) {
    const state = await p.evaluate(() => {
      const el = (id) => document.getElementById(id),
        str = (id) => el(id)?.textContent || ''
      return {
        tip: str('net-tip'),
        action: str('net-action'),
        disabled: el('net-action')?.disabled,
        price: document.querySelector('.marketCoin.onPad')?.innerText,
        alarm: str('net-alarm'),
        pos: str('coords'),
        toast: str('toast'),
        a: parseFloat(el('net-tip')?.querySelector('i')?.style.transform?.slice(7) || '0'),
      }
    })
    if (state.price) {
      record('own pad', state)
      placed = true
      break
    }
    if (last !== state.toast) {
      record('play', state)
      last = state.toast
    }
    const next = new Set()
    if (!state.disabled && /Grab|Place/.test(state.action)) next.add('e')
    else if (!/Sign|Hold/.test(state.action) && / m/.test(state.tip)) {
      const x = Math.sin(state.a),
        z = Math.cos(state.a)
      if (Math.abs(x) > 0.42) next.add(x > 0 ? 'd' : 'a')
      if (Math.abs(z) > 0.42) next.add(z > 0 ? 'w' : 's')
    }
    for (const k of keys)
      if (!next.has(k)) {
        await p.keyboard.up(k)
        keys.delete(k)
      }
    for (const k of next)
      if (!keys.has(k)) {
        await p.keyboard.down(k)
        keys.add(k)
      }
    await sleep(270)
  }
  await stop()
  if (placed) await pair('online-pad')
  for (const sel of [
    '#net-ticker',
    '.marketRank',
    '.marketGift',
    '.marketTools [data-go=book]',
    '.marketTools [data-go=market]',
  ]) {
    await click(sel)
    record('opens', sel, await p.locator('.net-pop header').innerText())
    await p.keyboard.press('Escape')
    await sleep(350)
  }
  await desktop(390)
  await click('.marketPill')
  await snap('online-prices')
  await p.keyboard.press('Escape')
  await desktop(1440)
  await p
    .waitForFunction(() => document.querySelector('#net-ticker em.rise,#net-ticker em.fall'), null, {
      timeout: 85000,
    })
    .catch(() => record('no minute delta'))
  await pair('online-minute')
}
