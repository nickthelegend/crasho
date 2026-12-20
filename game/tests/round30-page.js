// Test-only state adapter. No wallet or server connection.
const sdk30 = await import('@crasho/sdk')
window.qa30 = {
  sdk: sdk30,
  placed: placed28,
  rematch: async () => {
    document.querySelector('#loading')?.remove()
    document.body.className = ''
    world.replaceChildren()
    ;(await import('../src/online/index')).start('pvp')
  },
  lesson: (await import('../src/ui/lesson')).lessonCard,
  g,
  r,
  p,
  s,
  store,
  sheet,
  av,
  homes,
  events,
  updateHud,
  make,
  home,
  results,
  refresh: () => room(),
  draw: (reduce = true) => {
    updateHud(s, p.yaw)
    view.draw(s, (tick28 += 0.1), p.yaw, 0.29, { low: false, reduce, shake: false }, false)
  },
  evidence: ({ proof, info }) => {
    const { P } = sdk30
    window.proofFixture = proof
    r.id = 115
    g.key = r.key = P.room(115)
    r.endsAt = proof.week * 604800 + 4 * 86400 + 500
    g.me.authority = new PublicKey(proof.results[0].owner)
    g.access.client.base = {
      getAccountInfo: async (addr, c) => {
        if (!addr.equals(P.awards(r.key)) || c !== 'finalized') throw Error('Wrong award lookup')
        return {
          owner: new PublicKey(info.value.owner),
          data: Buffer.from(info.value.data[0], 'base64'),
        }
      },
    }
    r.points = [584, 1424, 582, 932, 1766, 661, 622, 1276]
    r.humans = 1
    r.bots = 254
    r.mode = 'bots'
    r.deliveries[0] = 1
    g.over = { points: r.points, winner: 4, settledBy: 'host' }
    g.ended = true
    results(g)
  },
  replay: async () => {
    document.querySelectorAll('link[rel="stylesheet"],style').forEach((n) => n.remove())
    for (const mod of [
      await import('@fontsource/lilita-one/latin-400.css?inline'),
      await import('@fontsource/nunito/latin-900.css?inline'),
    ])
      document.head.appendChild(document.createElement('style')).textContent = mod.default
    const { replay } = await import('../src/replay')
    await replay(115)
  },
}
