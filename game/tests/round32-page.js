// Offline fixture adapter, supplied only to the capture entry by round26.mjs.
window.finish32 = async ({ proof, info, counters, rewardRules, weekBoard }) => {
  const { P } = sdk30
  window.rewardRules = rewardRules
  window.weekBoard = weekBoard
  window.proofFixture = proof
  r.id = proof.id
  g.key = r.key = P.room(r.id)
  r.endsAt = proof.week * 604800 + 4 * 86400 + 500
  g.me.authority = new PublicKey(proof.results[0].owner)
  const account = (a) => a && { owner: new PublicKey(a.owner), data: Buffer.from(a.data[0], 'base64') }
  g.access.client.base = {
    getAccountInfo: async (addr, level) => {
      if (!addr.equals(P.awards(g.key)) || level !== 'finalized') throw Error('Unexpected account')
      return account(info.value)
    },
    getMultipleAccountsInfo: async () => counters?.value.map(account) ?? [],
  }
  const bell = proof.index.result
  r.humans = proof.results.length
  r.mode = r.humans === 1 ? 'bots' : 'pvp'
  r.bots = 256 - 2 ** r.humans
  r.deliveries = bell.deliveries
  r.points = bell.points
  g.ended = true
  g.over = { ...bell, settledBy: 'host' }
  results(g)
}
window.replay32 = async (id) => {
  document.querySelectorAll('link[rel="stylesheet"],style').forEach((n) => n.remove())
  for (const mod of [
    await import('@fontsource/lilita-one/latin-400.css?inline'),
    await import('@fontsource/nunito/latin-900.css?inline'),
  ])
    document.head.appendChild(document.createElement('style')).textContent = mod.default
  const { replay } = await import('../src/replay')
  await replay(id)
}
window.firstVisit32 = async () => {
  sessionStorage.removeItem('crasho.owner')
  await (await import('../src/opening')).openTitle()
}

// Isolated control preview. No game outcome, wallet interaction or RPC writes.
window.reserve32 = async (q, variant) => {
  const { P } = sdk30
  const { showReserve } = await import('../src/ui/reserve')
  const { proof, info } = q
  const award = proof.results[0],
    unlockAt = Number(Buffer.from(info.value.data[0], 'base64').readBigInt64LE(481))
  g.me.authority = new PublicKey(award.owner)
  g.key = P.room(proof.id)
  g.r.id = proof.id
  window.reserveFixture =
    variant === 'missing'
      ? undefined
      : {
          id: proof.id,
          owner: variant === 'mismatch' ? 'wrong' : award.owner,
          seat: 0,
          receipt: String(P.awards(g.key)),
          pending: award.prize,
          unlockAt,
          now: unlockAt - (variant === 'locked' ? 1 : 0),
        }
  await showReserve(g, unlockAt, award.prize)
}
