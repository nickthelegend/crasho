import { create, amt, needed, income } from '../src/game/state'
import { tick } from '../src/game/tick'
import { canCycle } from '../src/game/economy'
for (const seed of [20261218, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
  const s = create(seed, Date.UTC(2026, 11, 18, 7)),
    p = s.ps[0]
  s.auto = true
  let when = 0
  for (let i = 1; i <= 900; i++) {
    for (let k = 0; k < 60; k++) tick(s)
    if (!when && canCycle(s, p)) when = i
    if (seed === 20261218 && !(i % 60))
      console.log(
        i,
        p.route,
        Math.round(p.d),
        p.deliveries,
        amt(p.bank),
        income(s, p),
        p.items.map((a) => a.k),
      )
    if (when) break
  }
  console.log(
    'seed',
    seed,
    when,
    p.deliveries,
    Math.round(amt(p.bank)),
    needed(p).filter((k) => !p.items.some((a) => a.k === k)),
    p.route,
    Math.round(p.d),
  )
}
