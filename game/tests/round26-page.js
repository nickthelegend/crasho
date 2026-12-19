import { Buffer } from 'buffer'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import '../src/style.css'
import '../src/online/online.css'
import '../src/opening.css'
import '../src/ui/round14.css'
import '../src/ui/marketHud.css'
import '../src/ui/dialogs'
import raw from './round26-frame.json'
Object.assign(globalThis, { Buffer })
const { decodeRoom, decodeAvatar, decodeHome } = await import('@crasho/sdk')
const { Program } = await import('@coral-xyz/anchor')
const { PublicKey } = await import('@solana/web3.js')
const { default: idl } = await import('../../backend/sdk/src/idl/crasho.json')
const { Game } = await import('../src/online/match')
const { hud: roomHud, results } = await import('../src/online/ui')
const { Sound } = await import('../src/audio')
const { panels } = await import('../src/ui/panels')
const { hud, updateHud } = await import('../src/ui/hud')
const { store } = await import('../src/save')
const events = await import('../src/ui/lane')
window.feedEvent = (event) => events.notifyFeed(event)
const { pointToast } = await import('../src/ui/points')
const { celebrate } = await import('../src/ui/moments')
const { create, make, own, wen, shop, home } = await import('../src/game/state')
const { coins } = await import('../src/market/accounts')
const { prepareLOD } = await import('../src/render/lod')
const { createView } = await import('../src/render/view')
const { turntable } = await import('../src/render/collection')
const program = new Program(idl, {}),
  key = PublicKey.default
const read = (kind, decode) => raw[kind].map((buf) => decode(program, key, Buffer.from(buf, 'hex')))
const [r] = read('room', decodeRoom),
  homes = read('home', decodeHome),
  av = read('avatar', decodeAvatar)
const g = new Game(
  {
    client: { er: { rpcEndpoint: location.origin }, profile: async () => null },
    session: { token: key },
    signature: '',
  },
  { seat: 0, room: key, erUrl: location.origin, players: [key] },
  () => {},
  new Sound(),
)
Object.assign(g, {
  r,
  av,
  homes,
  lastUpdate: Date.now(),
  xy: av[0],
  swapResult: 6,
  swapInputs: [1, 2, 3],
})
window.fixtureHome = homes[0]
const s = create(73, Date.UTC(2026, 11, 19, 9)),
  p = s.ps[0]
Object.assign(p, { bank: wen(6750), pile: wen(259), up: [3, 1, 2, 1, 1], score: 1458 })
for (const k of [1, 3, 5, 8, 10, 12, 14, 21, 29, 34, 40, 47, 51]) own(s, p, make(s, k))
p.seen = Array.from({ length: 38 }, (_, i) => i + 1)
s.ps.forEach((b, i) => {
  if (i) b.score = 1840 - i * 154
})
s.t = 38000
s.started = true
s.wave.launch = s.t + 1860
s.nextDrop = s.t + 6500
for (const [i, c] of coins.entries()) {
  s.feed[c] = Array.from({ length: 65 }, (_, j) => ({
    time: j,
    raw: String(1000000 + i * 3000 + j * 100),
    conf: '0',
    exp: 4,
    price: (1000000 + i * 3000 + j * 100) / 10000,
    closed: c === 'AAPL',
  }))
  s.wars[c] = { mine: wen(i), sum: wen(300 + i * 121), seats: 3, by: {} }
}
s.receipts = [{ i: 2, k: 4, rate: 10, pay: 250, tick: s.t - 450 }]
store.history = Array.from({ length: 8 }, (_, i) => ({
  score: 500 - i * 40,
  date: s.utc,
  cycle: 1,
  duration: 36000,
  deliveries: 6,
  steals: 2,
  tags: 4,
}))
const noop = () => {}
const sheet = panels(s, {
  reset: noop,
  play: noop,
  leave: noop,
  close: noop,
  toast: noop,
  audio: noop,
  gaming: () => true,
})
const ui = document.querySelector('#ui'),
  world = document.querySelector('#world')
const qa = new URLSearchParams(location.search).has('capture')
await document.fonts.ready
if (qa) await prepareLOD
let view, rotate, room
window.show = async (name) => {
  document.getElementById('moment')?.remove()
  if (name === 'replay') {
    // The standalone replay entry has its own stylesheet in production.
    document.querySelectorAll('link[rel="stylesheet"],style').forEach((node) => node.remove())
    await import('@fontsource/lilita-one/latin-400.css?inline').then(({ default: css }) => {
      document.head.appendChild(document.createElement('style')).textContent = css
    })
    await import('@fontsource/nunito/latin-900.css?inline').then(({ default: css }) => {
      document.head.appendChild(document.createElement('style')).textContent = css
    })
    const { replay } = await import('../src/replay')
    await replay(26)
    return
  }
  if (name === 'title') {
    sessionStorage.setItem('crasho.owner', String(key))
    await (await import('../src/opening')).openTitle()
    return
  }
  document.querySelector('#loading')?.remove()
  if (name === 'lobby') {
    document.body.className = ''
    world.replaceChildren()
    ;(await import('../src/online/index')).start('bots')
    return
  }
  if (name.startsWith('room-')) {
    if (!room) {
      ui.onclick = null
      room = roomHud(g)
      document.querySelector('.heist')?.remove()
    }
    g.panel = name.slice(5)
    if (g.panel === 'results') {
      g.ended = true
      results(g)
      return
    }
    if (g.panel === 'play' || g.panel === 'proof') g.panel = ''
    if (g.panel === 'item') g.itemSlot = homes[0].pads.findIndex((a) => a.creature)
    if (g.panel === 'detail') {
      g.panel = 'book'
      g.bookDetail = 1
    }
    room()
    if (qa && name === 'room-play') {
      world.replaceChildren()
      document.querySelector('#labels').replaceChildren()
      const draw = await (await import('../src/online/arena')).arena()
      draw(
        r,
        homes,
        g.market,
        av,
        0,
        g.xy,
        g.names,
        performance.now() / 1000,
        0,
        0,
        g.goal?.at,
        0,
        false,
      )
    }
    document.querySelector('#proof').open = name === 'room-proof'
    return
  }
  if (['street', 'lane', 'crash', 'base-play', 'busy', 'gate'].includes(name)) {
    sheet.close()
    ui.innerHTML = hud(s)
    const base = name === 'base-play' || name === 'busy',
      crash = name === 'crash' || name === 'busy'
    Object.assign(
      p,
      base ? home(0) : { x: 0, d: name === 'gate' ? 48 : crash ? 17 : name === 'lane' ? 8 : -11 },
      {
        yaw: base ? -Math.PI / 2 : 0,
      },
    )
    s.wave.active = crash
    s.wave.launch = s.t + (crash ? -990 : 1860)
    p.bag = name === 'busy' ? [make(s, 18)] : []
    if (!base) {
      p.items = p.items.map((a, i) => ({ ...a, slot: i < 12 ? i : -1 }))
    }
    if (qa) {
      view ??= createView()
      view.draw(
        s,
        7,
        p.yaw,
        ((base || crash || name === 'lane' ? (innerWidth < 768 ? 24 : 18) : innerWidth < 768 ? 2 : 1) *
          Math.PI) /
          180,
        { low: false, reduce: true, shake: false },
        false,
      )
    }
    updateHud(s, p.yaw)
    if (name === 'busy') {
      pointToast('+42 · collected Wen')
      pointToast('You passed Forever Bag Benny → #1')
      pointToast('+259 · heist')
      celebrate({ kind: 'win', msg: 'Yoink banked!', i: 0, k: 1 })
    }
    return
  }
  p.bag = []
  s.wave.active = false
  Object.assign(p, ['pawn', 'swap', 'confirm'].includes(name) ? shop : home(0))
  const uid = p.items.find((a) => a.slot >= 0).uid
  if (name === 'away') {
    Object.assign(p, { x: 0, d: 15 })
    sheet.open('item', uid)
    return
  }
  if (name === 'confirm') {
    sheet.open('pawn')
    await sheet.run('select:' + uid)
    await sheet.run('review')
  } else if (name === 'send') {
    sheet.open('item', uid)
    await sheet.run('leverage:5')
  } else if (name === 'share') await sheet.run('shareBase')
  else
    sheet.open(
      name,
      ['cover', 'item'].includes(name)
        ? uid
        : name === 'reveal'
          ? 6
          : name === 'base'
            ? 2
            : name === 'detail'
              ? 1
              : 0,
    )
  if (qa && name === 'detail') {
    rotate ??= turntable()
    rotate(performance.now(), true)
  }
}
