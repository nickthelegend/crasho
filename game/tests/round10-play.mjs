import { extra } from './round10-extra.mjs'
export async function run(g, line) {
  const {
    both,
    open,
    first,
    state,
    players,
    capture,
    snap,
    home,
    walk,
    press,
    menu,
    wait,
    pair,
    shot,
    act,
    panel,
    button,
    hunt,
    deliver,
    rules,
    MAP,
    read,
  } = g
  const [op, who, ...arg] = line.split(' ')
  const u = players[+who] || players[0]
  const use = (fn) => (who === 'both' ? both(fn) : fn(u))
  await extra(g, op, u, arg)
  const collect = (v) => press(v, 'collect', 'collect', 'f')
  if (op === 'new') {
    if (!u.p.isClosed()) throw Error('Page still open')
    await g.setup(u.i)
  }
  if (op === 'shot') await shot(u, arg[0])
  if (op === 'open') {
    await open()
    await both(first)
  }
  if (op === 'queue') await open()
  if (op === 'status' || op === 'list') {
    console.log(await both(state))
    const { r } = await snap(u)
    if (op === 'status') {
      const d = await capture(u, 'inspect')
      for (const a of d.seats) console.log(json(a))
    }
    console.log(
      'remaining',
      r.endsAt - Math.floor(Date.now() / 1000),
      'wave',
      r.crashAt - Math.floor(Date.now() / 1000),
      'loose',
      r.runaways.filter((x) => x.creature),
      'street',
      r.street
        .filter((x) => x.creature)
        .map((x) => [x.creature, rules.socketPos(x.socket)].join('@'))
        .join(' '),
    )
  }
  if (op === 'show') console.log(await both(state))
  if (op === 'pair') await pair(who)
  if (op === 'bank') await use(collect)
  if (op === 'lock') await use((v) => press(v, 'lock', 'lock', 'l'))
  if (op === 'move') await use((v) => walk(v, ...arg.map(Number)))

  if (op === 'shop')
    await use(async (v) => {
      await walk(v, ...MAP.pawnShop, 16)
      await panel(v)
      await shot(v, 'shop')
    })
  if (op === 'base')
    await use(async (v) => {
      await panel(v)
      console.log(await v.p.locator('#net-overlay').innerText())
      await shot(v, 'base')
    })
  if (op === 'menu')
    await use(async (v) => {
      for (const key of arg) await menu(v, key, undefined, { delay: 300 })
    })
  if (op === 'home') await use(home)
  if (op === 'place') await use((v) => deliver(v, arg.length ? +arg[0] : undefined))
  if (op === 'run')
    await use(async (v) => {
      for (let i = 0; i < (+arg[1] || 1); i++) {
        if (await hunt(v, arg[0] !== undefined && Number.isInteger(+arg[0]) ? +arg[0] : arg[0]))
          await deliver(v)
      }
    })
  if (op === 'exact')
    await use(async (v) => {
      if (await hunt(v, arg.map(Number))) await home(v)
    })
  if (op === 'grab') await use((v) => hunt(v, arg.length ? +arg[0] : 'any'))
  if (op === 'close') await use((v) => panel(v, false))
  if (op === 'upgrade')
    await use(async (v) => {
      await collect(v)
      await menu(v, 'upgrade:' + arg[0])
    })
  if (op === 'swap')
    await use(async (v) => {
      await walk(v, ...MAP.pawnShop, 18)
      await panel(v)
      try {
        for (const j of arg) await button(v, 'pick:' + j)
        await shot(v, 'swap-selected')
        await act(v, 'moonswap', 'swap', () => button(v, 'swap'), { delay: 1950 })
      } finally {
        await panel(v, false)
      }
    })
  if (op === 'bell') {
    const until = Date.now() + 365000
    while (!players.every((v) => v.over) && Date.now() < until) {
      if (players.some((v) => v.p.isClosed())) break
      await wait(500)
    }
    await wait(2300)
    await pair('results')
    console.log(players.map((v) => v.over))
  }
  if (op === 'result') {
    await pair('results')
    console.log(await read('/rooms'))
  }
}
const json = (o) => JSON.stringify(o)
