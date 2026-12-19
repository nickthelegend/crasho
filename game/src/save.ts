import { MAP, rules } from '@crasho/sdk'
import { disconnect, legacy, create, empty, type State } from './game/state'
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
export const defaults = {
  volume: 80,
  music: 55,
  effects: 75,
  voice: 85,
  mute: false,
  reduce,
  shake: !reduce,
  flash: !reduce,
  contrast: false,
  captions: true,
  scale: 100,
  mirror: false,
  big: false,
  invert: false,
  sens: 1,
  quality: innerWidth < 768 ? 'Low' : 'Auto',
  keys: [
    'KeyW',
    'KeyS',
    'KeyA',
    'KeyD',
    'Space',
    'KeyE',
    'KeyL',
    'KeyF',
    'KeyQ',
    'KeyT',
    'KeyU',
    'KeyR',
    'KeyC',
    'Tab',
    'KeyM',
    'Escape',
  ],
  buttons: [0, 2, 4, 5, 11, 10, 12, 15, 14, 13, 8, 9],
}
export type Prefs = typeof defaults
export type Result = {
  score: number
  deliveries: number
  steals: number
  tags: number
  cycle: number
  duration: number
  auto: boolean
  date: number
}
export const pack = (v: unknown) =>
  JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? String(x) + 'n' : x))
export const unpack = (t: string) =>
  JSON.parse(t, (_, x) => (typeof x === 'string' && /^-?\d+n$/.test(x) ? BigInt(x.slice(0, -1)) : x))
export function hash(t: string) {
  let h = 2166136261
  for (let j = 0; j < t.length; j++) h = Math.imul(h ^ t.charCodeAt(j), 16777619)
  return h >>> 0
}
export const store = {
  error: false,
  bad: false,
  other: false,
  history: [] as Result[],
  prefs: { ...defaults },
}
export function restore(): State {
  let exists = false
  for (const key of ['crasho.v1', 'crasho.prev']) {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      exists = true
      const { body, checksum } = JSON.parse(raw)
      if (hash(body) !== checksum) continue
      const { s, history, prefs } = unpack(body)
      if (![1, 2, 3].includes(s?.version) || s.ps?.length !== 8) continue
      if (s.version === 1) {
        for (const pl of s.ps as State['ps']) {
          pl.seen = pl.seen.map((k) => legacy[k])
          pl.lastGift = legacy[pl.lastGift]
          pl.season = [0, 0, 0, 0]
          pl.yoinks = Object.fromEntries(Object.entries(pl.yoinks).map(([k, v]) => [legacy[+k], v]))
          for (const a of [...pl.items, ...pl.bag, ...pl.washed]) {
            a.k = legacy[a.k]
            a.held = 0
          }
        }
        for (const o of [...s.stock, ...s.loose]) {
          o.item.k = legacy[o.item.k]
          o.item.held = 0
        }
        for (const a of s.receipts) a.k = legacy[a.k]
        for (const wars of [s.wars, s.previous])
          for (const sym in wars)
            wars[sym].by = Object.fromEntries(
              Object.entries(wars[sym].by).map(([k, v]) => [legacy[+k], v]),
            )
        Object.assign(s, {
          version: 2,
          seasonId: -1,
          lastSeason: [],
          solOpen: null,
          solLast: null,
          bigDay: false,
          bags: [[], [], []],
        })
      }
      if (s.version < 3) {
        for (const pl of s.ps) {
          pl.up[2] = Math.min(2, Math.ceil(pl.up[2] / 4))
          pl.floor = 0
        }
        s.version = 3
      }
      // Do not resume a suspended player under a moving wave.
      if (s.lesson || s.wave.active) {
        s.wave.active = false
        s.wave.launch = s.t + 2700
        s.wave.mega = false
        s.rise = 0
      }
      s.waveStart = 264
      s.lesson = 0
      s.wave.kind ??= s.wave.mega ? 2 : 1
      s.wave.speed = rules.waveSpeed(s.wave.kind) / 1000
      // Migrate old paired discs without rerolling the player's listings.
      for (const o of s.stock) {
        if (Math.abs(o.x) !== 2.5 || o.owner >= 0 || o.landing) continue
        const block = Math.floor(o.d / MAP.blockLength)
        const row = block === 4 ? 0 : Math.floor((o.d % MAP.blockLength) / 5)
        const [x, z] = rules.socketPos(MAP.blockStart[block] + row * 2 + Number(o.x > 0))
        o.x = x / 10
        o.d = (MAP.streetTop - z) / 10
      }
      disconnect(s)
      store.history = history
      store.prefs = { ...defaults, ...prefs, reduce: defaults.reduce || prefs.reduce }
      s.defence ??= null
      s.defended ??= false
      s.promotion ??= null
      s.ps.forEach((p: State['ps'][number]) => {
        p.juked ??= false
        p.jukeUntil ??= 0
        p.pursueAt ??= 0
        p.think = empty()
        p.hold = null
      })
      return s
    } catch {
      store.error = true
    }
  }
  store.bad = exists
  return create(crypto.getRandomValues(new Uint32Array(1))[0] || 1, Date.now())
}
export function save(s: State) {
  if (store.other || store.bad) return
  try {
    s.dirty = false
    const body = pack({
      s: { ...s, feed: {}, notices: [], auto: false },
      prefs: store.prefs,
      history: store.history,
    })
    const last = localStorage.getItem('crasho.v1')
    if (last) {
      try {
        const o = JSON.parse(last)
        if (hash(o.body) === o.checksum) localStorage.setItem('crasho.prev', last)
      } catch {}
    }
    localStorage.setItem('crasho.v1', JSON.stringify({ body, checksum: hash(body) }))
    store.error = false
  } catch {
    store.error = true
  }
}
export function endSession(s: State) {
  const p = s.ps[0]
  if (s.started && s.t > s.session) {
    store.history.push({
      score: p.score,
      deliveries: p.deliveries,
      steals: p.steals,
      tags: p.tags,
      cycle: p.r,
      duration: s.t - s.session,
      auto: s.usedAuto,
      date: s.utc,
    })
    store.history.sort((a, b) => b.score - a.score || b.deliveries - a.deliveries || a.date - b.date)
    store.history.length = Math.min(50, store.history.length)
    s.started = s.auto = s.usedAuto = false
    s.session = s.t
    for (const p of s.ps) p.score = p.steals = p.deliveries = p.tags = 0
  }
  save(s)
}
