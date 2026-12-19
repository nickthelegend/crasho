// Injected only by the offline capture build.
let tick28 = 7
const lane28 = await import('../src/ui/lane')
const { pad: pad28 } = await import('../src/game/state')
const { placed: placed28 } = await import('../src/render/payoff')
window.demo28 = async (name) => {
  if (name === 'claim') {
    const h = window.fixtureHome
    h.inRoom = key
    h.claimSeq = 0
    h.pads.find((a) => a.creature).owned = true
    sessionStorage.removeItem('crasho.wallet')
    return
  }
  if (name === 'atShop' || name === 'atHome') {
    const { MAP, rules } = await import('@crasho/sdk')
    const [x, z] = name === 'atShop' ? MAP.pawnShop : MAP.bases[0]
    Object.assign(g.me, { x, z, level: 0 })
    const c = rules.creature(g.base.pads.find((p) => p.creature).creature).coin
    g.market.px[c] = 123456
    g.market.ts[c] = 1100
    g.market.bucket[c] = Array(13).fill(123456)
    g.market.bucketNo[c] = Array.from({ length: 13 }, (_, i) => 208 + i)
    g.decimals.set(c, 10)
    g.base.sendReady = 0
    return
  }
  if (name === 'changeCopy') {
    const x = g.base.pads[g.review.slot]
    x.placedAt++
    room()
    return
  }
  if (name === 'controls') {
    g.controls()
    return
  }
  if (name === 'stopControls') {
    g.cleanup()
    return
  }
  if (name === 'nextHelp') return sheet.run('nextHelp')
  if (name === 'redraw') {
    room()
    return
  }
  if (name === 'ended') {
    document.querySelector('.recap>details').open = false
    g.over = { points: r.points, winner: 0, settledBy: 'host' }
    r.deliveries[0] = 3
    window.proofFixture = {
      id: r.id,
      results: [
        {
          seat: 0,
          owner: String(g.me.authority),
          points: r.points[0],
          qualified: true,
          prize: 5,
          paid: true,
          ranked: true,
        },
      ],
    }
    results(g)
    return
  }
  if (name === 'lateGift') {
    const end = r.endsAt,
      start = r.started
    const street = r.street
    r.street = street.filter((o) => !o.airdrop)
    r.endsAt = 1180
    r.started = 880
    await window.show('room-gift')
    r.endsAt = end
    r.started = start
    r.street = street
    return
  }
  if (name === 'proof') {
    g.attestation = {
      validator: '1'.repeat(44),
      room: '2'.repeat(44),
      secret: '3'.repeat(44),
      measurement: 'abcd'.repeat(24),
      time: '2026-12-19T14:23:00Z',
    }
    g.grabReceipt = '5'.repeat(88)
    g.sigs = [{ name: 'Grab', sig: g.grabReceipt }]
    await window.show('room-proof')
    return
  }
  if (name === 'leave') {
    g.panel = 'leave'
    room()
    return
  }
  if (name === 'loaded') {
    p.bag = []
    Object.assign(p, home(0), { yaw: -Math.PI / 2 })
    s.wave.active = false
    s.lesson = 0
  } else if (name === 'hold') {
    lane28.clearLane()
    const v = s.ps[1]
    const a = make(s, 6)
    v.items = [a]
    a.slot = 0
    Object.assign(p, pad28(1, 0), { yaw: Math.PI / 2, hold: { victim: 1, uid: a.uid, start: s.t - 50 } })
    s.lesson = 4
  } else if (name === 'spawn') {
    s.lesson = 1
    s.wave.active = false
    s.wave.launch = s.t + 301
    Object.assign(p, { x: 0, d: -11, yaw: 0, hold: null })
  } else if (name === 'guide') {
    const time = performance.now()
    performance.now = () => time + 13500
    updateHud(s, p.yaw)
    delete performance.now
    return
  } else if (name === 'credit' || name === 'loss') {
    if (lane28.notifyFeed) {
      if (name === 'credit') {
        lane28.notifyFeed({ kind: 'collected', amount: 476 })
        lane28.notifyFeed({ kind: 'drop', seconds: 10 })
      } else lane28.notifyFeed({ kind: 'stolen', rate: 6 })
    } else if (name === 'credit') {
      lane28.announce('Pile collected · Check your bank')
      lane28.announce('Airdrop in 10s · Race to the beam!')
    } else lane28.announce('YOU GOT RUGGED! Short Sally got away.')
    return
  } else if (name === 'revealPad') {
    placed28(0, 12, false)
    await new Promise((r) => setTimeout(r, 400))
  } else if (name.startsWith('door')) {
    Object.assign(p, { x: name === 'door-left' ? -14.65 : 14.65, d: -7.65, yaw: 0 })
  }
  const reduce = name !== 'revealPad'
  updateHud(s, p.yaw)
  view.draw(s, (tick28 += 0.1), p.yaw, 0.29, { low: false, reduce, shake: false }, false)
  updateHud(s, p.yaw)
}
