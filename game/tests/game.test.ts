import { gunzipSync } from 'node:zlib'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { accept, decode, mood, ratio, rv, type Quote } from '../src/market/oracle'
import {
  create,
  empty,
  own,
  make,
  cast,
  point,
  refresh,
  rate,
  home,
  pad,
  wen,
  locked,
  atHome,
  free,
  amt,
} from '../src/game/state'
import { action, deliver, observe, accrue, collect, lock } from '../src/game/economy'
import { tick } from '../src/game/tick'
import { gateOpen, groundedHeight, speed } from '../src/game/physics'
const init = () => create(2, Date.UTC(2026, 11, 18, 6))
const run = (s: ReturnType<typeof init>, n: number) => {
  for (let j = 0; j < n; j++) tick(s)
}
const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
test('MagicBlock devnet slot 1081755042 · real SOL and BONK accounts', () => {
  const { value } = read('accounts.json').result
  const a = decode(value[0].data[0]),
    b = decode(value[1].data[0])
  assert.deepEqual(a, { raw: '5568279730', exp: 8, price: 55.6827973, time: 1797575612, conf: '0' })
  assert.equal(b.price, 0.0000019125)
  assert.equal(b.exp, 10)
  const partial = Buffer.from(value[0].data[0], 'base64')
  partial.copyWithin(42, 41, 143)
  partial[40] = 0
  partial[41] = 4
  assert.deepEqual(decode(partial.toString('base64')), a)
  partial[40] = 9
  assert.throws(() => decode(partial.toString('base64')))
  assert.deepEqual(accept({}, value, 1797575660000), {})
  assert.throws(() => decode(''))
})
test('real live account sequence crosses fixed 10x liquidation line, never during outage', () => {
  const q = JSON.parse(
    gunzipSync(readFileSync(new URL('quotes.json.gz', import.meta.url))).toString(),
  ).map((r: [number, number, string]) => decode(r[2])) as Quote[]
  const s = init(),
    p = s.ps[0],
    a = make(s, 6)
  own(s, p, a)
  s.utc = q[60].time * 1000
  observe(s, { SOL: q.slice(0, 61) })
  assert(action(s, p, 'send', a.uid, 10))
  assert.equal(rate(s, p, a), 5 * mood(s.feed.SOL))
  observe(s, { SOL: q.slice(0, 61) })
  assert.equal(p.order?.armedAt, q[60].time)
  observe(s, {})
  assert.equal(rate(s, p, a), 5)
  assert.equal(p.order?.left, 120)
  for (let n = 61; n < q.length; n++) {
    assert(p.order)
    observe(s, { SOL: q.slice(0, n + 1) })
    if (n === 61) {
      assert.equal(p.order.entry.time, q[61].time)
      assert.equal(rate(s, p, a), 50 * mood(s.feed.SOL))
    }
    if (!p.order) break
  }
  assert.equal(s.loose[0].item.uid, a.uid)
  assert(!p.items.includes(a))
  assert(!p.order)
  assert(rv(q) > 0)
  s.ps.slice(1).forEach((b) => (b.stun = 500))
  run(s, 275)
  assert(s.loose[0].d > 0)
})
test('2,000 normal draws keep special rules and all tier quotas when eligible', async () => {
  const { megaListing } = await import('../src/game/state')
  const s = init()
  s.bags = [[], [], []]
  s.bigDay = true
  const counts = Array(8).fill(0)
  for (let j = 0; j < 50; j++) {
    s.stock = []
    s.t += 3600
    refresh(s)
    s.wave.active = s.wave.mega = true
    megaListing(s)
    assert.equal(s.stock.length, 40)
    for (const o of s.stock) {
      const z = cast[o.item.k].tier
      counts[z]++
      if (z !== 6) assert.equal(Math.floor(o.d / 60), Math.min(z, 4))
      else assert.equal(Math.abs(o.x), 12)
    }
  }
  assert.deepEqual(counts, [1000, 500, 260, 140, 70, 24, 5, 1])
})
test('precise fee, upgrade, insurance, cold storage, sale and cycle reset', () => {
  const s = init(),
    p = s.ps[0]
  p.bank = wen(1000000)
  p.items = []
  for (const k of [1, 1, 2]) own(s, p, make(s, k))
  assert(action(s, p, 'upgrade', 0))
  assert.equal(p.bank, wen(999600))
  Object.assign(p, point(0, -18))
  const ids = p.items.map((a) => a.uid)
  assert(!action(s, p, 'swap', 0, 0, [ids[0], ids[0], ids[0]]))
  assert(action(s, p, 'swap', 0, 0, ids))
  assert.equal(p.bank, wen(999600) - wen(160 / 3))
  assert.equal(cast[p.items[0].k].tier, 1)
  assert(action(s, p, 'sell', p.items[0].uid))
  Object.assign(p, home(0))
  const a = make(s, 17)
  own(s, p, a)
  own(s, p, make(s, 27))
  assert(action(s, p, 'insure', a.uid))
  assert(action(s, p, 'store', a.uid))
  assert.equal(rate(s, p, a), 15)
  assert(action(s, p, 'cycle'))
  assert.equal(p.r, 1)
  assert(!p.items.length)
  assert.equal(p.bank, 0n)
  assert(p.seen.includes(27))
})
test('hold, lock beats lift, 90 ticks, tag, auto lock, bounty and insurance', () => {
  const s = init(),
    p = s.ps[0],
    v = s.ps[1],
    a = v.items[0]
  a.safe = 0
  v.stun = 8000
  v.bank = wen(2000)
  v.items.forEach((b) => (b.policy = 18000))
  Object.assign(p, pad(1, 0))
  const hold = (n: number) => {
    for (let j = 0; j < n; j++) tick(s, { ...empty(), press: j === 0, e: true })
  }
  hold(89)
  assert.equal(p.bag.length, 0)
  assert(lock(s, v))
  assert(!p.hold)
  assert.equal(v.ready, s.t + 10800)
  v.manual = 0
  Object.assign(p, pad(1, 0))
  hold(90)
  assert.equal(p.bag[0].uid, a.uid)
  assert.equal(speed(p), 5.25)
  assert.notEqual(free(s, v), 0)
  Object.assign(v, pad(1, 0))
  tick(s)
  assert.equal(p.bag.length, 0)
  assert.equal(v.items[0].uid, a.uid)
  Object.assign(v, home(1))
  p.ban[1] = 0
  a.safe = 0
  hold(90)
  assert(p.bag.length)
  a.crown = true
  const oldBank = v.bank,
    before = p.bank
  Object.assign(p, home(0))
  tick(s)
  assert.equal(v.bank, oldBank + wen(cast[a.k].base * 40))
  assert(locked(s, v))
  assert.equal(v.robbed, s.t + 1200)
  assert(p.bank >= before + wen(cast[a.k].base * 10))
  assert.equal(v.revenge[0], s.t + 5400)
})
test('timed vault opening and first wave shelter', () => {
  const s = init(),
    p = s.ps[0]
  Object.assign(p, point(0, 234))
  run(s, 36)
  assert(!gateOpen(s))
  run(s, 18)
  assert(gateOpen(s))
  run(s, 480)
  assert(!gateOpen(s))
  Object.assign(p, point(-11, 10))
  p.y = groundedHeight(s, p)
  run(s, 4050)
  assert.equal(p.result, 'safe')
  assert.equal(p.y, 4.6)
})
test('600-second shield, deterministic ten-minute sim, unique custody', () => {
  const a = init(),
    b = init()
  a.auto = b.auto = true
  run(a, 36000)
  run(b, 36000)
  assert.deepEqual(a, b)
  assert(!a.ps[0].losses)
  assert(a.ps[0].deliveries > 0)
  const items = [...a.stock.map((o) => o.item), ...a.ps.flatMap((p) => [...p.items, ...p.bag])]
  assert.equal(new Set(items.map((a) => a.uid)).size, items.length)
})
// Pure arithmetic test vectors stay outside the runtime oracle and browser.
const quote = (raw: number, exp = 6, time = 123): Quote => ({
  raw: String(raw),
  price: raw / 10 ** exp,
  exp,
  time,
  conf: '0',
})
const seq = (close: number, length = 301) => [
  ...Array<Quote>(length - 1).fill(quote(1000000)),
  quote(close),
]
test('exact ±20 bp boundaries and incomplete histories', () => {
  for (const [n, m] of [
    [1002000, 1],
    [1002001, 1.5],
    [998000, 1],
    [997999, 0.7],
  ]) {
    assert.equal(mood(seq(n)), m)
    assert.equal(mood(seq(n, 60)), 1)
  }
  assert.equal(ratio(quote(9990, 4), quote(1, 0), -10), 0)
})
test('only a real-window crossing qualifies, Mega doubles height and has one bonus', () => {
  const s = init()
  s.t = 1500
  observe(s, { SOL: seq(990000) })
  assert(!s.pending)
  observe(s, { SOL: seq(989999) })
  assert(s.pending && s.bonus)
  tick(s)
  assert.equal(s.wave.h, 8.4)
  assert(s.wave.mega)
  run(s, 45)
  assert.equal(s.rise, 4.6)
  refresh(s)
  assert.equal(s.bonus, false)
  observe(s, { SOL: seq(985000) })
  assert(!s.pending)
})
test('rain has exactly 20 bursts, one per block, and freezes on outage', () => {
  const s = init()
  observe(s, { SOL: seq(1010000) })
  assert.equal(s.coins.length, 0)
  for (let j = 0; j < 20; j++) observe(s, { SOL: seq(1010001) })
  assert.equal(s.coins.length, 100)
  assert.equal(
    s.coins.reduce((n, c) => n + c.value, 0),
    31000,
  )
  observe(s, {})
  run(s, 5)
  assert.equal(s.coins[0].life, 180)
})
test('gate activation, cooldown and owner cannot enter before expiry', () => {
  const s = init(),
    p = s.ps[0]
  p.bank = wen(499)
  assert(!lock(s, p))
  p.bank += wen(1)
  assert(lock(s, p))
  assert.equal(p.bank, 0n)
  for (let j = 0; j < 48; j++) tick(s, { ...empty(), x: -1 })
  assert(p.x >= -15)
  run(s, 3552)
  assert(!locked(s, p))
  assert(!lock(s, p))
  run(s, 7200)
  assert(lock(s, p))
})
test('ordinary Crash destroys riders and preserves pads and balances', () => {
  const s = init(),
    p = s.ps[0]
  p.d = 53
  p.x = 0
  p.bag.push(make(s, 7))
  run(s, 4700)
  assert.equal(p.result, 'washed')
  assert.equal(p.bag.length, 0)
  assert.equal(p.items.length, 1)
  assert(p.bank > 0n)
  assert(atHome(p))
})
test('robbed gate, insurance, bounty and revenge settle once, only on delivery', () => {
  const s = init(),
    [v, p] = s.ps
  v.items = []
  p.items = []
  const lasagna = make(s, 39),
    knight = make(s, 38)
  lasagna.policy = 600
  lasagna.from = 0
  p.bag.push(lasagna)
  deliver(s, p)
  assert.equal(v.bank, wen(260 * 40))
  assert(v.revenge[1] === 5400)
  knight.from = 1
  knight.crown = true
  v.bag.push(knight)
  deliver(s, v)
  deliver(s, v)
  assert.equal(v.bank, wen(260 * 40 + 250 * 80 + 250 * 10))
  assert(!v.revenge[1])
  assert.equal(s.receipts.length, 1)
})
test('all ten cards, including duplicate requirements, retain score, history and exact fractional production', async () => {
  const { cards, cardCost } = await import('../src/game/state')
  const s = init(),
    p = s.ps[0]
  for (let i = 0; i < 10; i++) {
    p.bank = wen(cardCost[i])
    p.items = []
    for (const k of cards[i].slice(1)) own(s, p, make(s, k))
    assert(!action(s, p, 'cycle'))
    own(s, p, make(s, cards[i][0]))
    assert(action(s, p, 'cycle'))
  }
  const a = make(s, 6)
  own(s, p, a)
  action(s, p, 'store', a.uid)
  s.feed.SOL = seq(995000)
  for (let j = 0; j < 60; j++) accrue(s)
  assert.equal(p.pile, wen(5 * 0.5 * 0.7 * 1.5 ** 10))
  assert.equal(p.r, 10)
  assert(p.total >= 55000)
})
test('scheduled unique editions retire, acquired editions stay with player', async () => {
  const { eventOne, calendar } = await import('../src/game/state')
  const s = create(8, eventOne),
    p = s.ps[0],
    e = s.stock.find((o) => o.item.edition)!
  assert.equal(e.item.k, 16)
  own(s, p, e.item)
  refresh(s)
  assert(!s.stock.some((o) => o.item.edition))
  calendar(s, eventOne + 900000)
  refresh(s)
  assert(s.stock.some((o) => o.item.edition))
  calendar(s, eventOne + 3600000)
  assert(!s.stock.some((o) => o.item.edition))
  assert.equal(p.editions.length, 1)
})
test('all portraits, tiers, visible marks and 33 accounts are represented', async () => {
  const { groups } = await import('../src/game/state')
  const { coins } = await import('../src/market/accounts')
  assert.deepEqual(
    groups.map((g) => g.length),
    [14, 11, 11, 10, 7, 5, 4, 2],
  )
  assert.equal(coins.length, 33)
  assert.equal(new Set(cast.slice(1).map((c) => c.coin)).size, 33)
  for (const [k, c] of cast.entries()) {
    if (!k) continue
    assert.equal(coins[c.mark], c.coin)
    const [x, y, r] = c.medal
    assert(x > r && y > r && x + r < 1 && y + r < 1)
    for (const file of [
      'logos/' + c.coin + '.png',
      'creature-' + String(k).padStart(2, '0') + '-' + c.art + '.webp',
    ]) {
      assert(readFileSync(new URL('../public/art/' + file, import.meta.url)).length > 160)
    }
  }
})
test('ownership counts active pads, survives a tag and prevents stealing even during a hold', async () => {
  const { owned, ownTicks, seasonPoints } = await import('../src/game/state')
  const { eligible } = await import('../src/game/physics')
  const s = init(),
    [p, v] = s.ps
  assert.deepEqual(
    [1, 16, 27, 38, 47, 54, 59, 63].map((k) => ownTicks(make(s, k)) / 216000),
    [1, 3, 6, 12, 24, 24, 24, 24],
  )
  const a = v.items[0]
  a.safe = 0
  a.held = ownTicks(a) - 1
  a.slot = -2
  accrue(s)
  assert(!owned(a))
  a.slot = 0
  assert(eligible(s, p, v, a))
  p.hold = { victim: v.i, start: s.t, uid: a.uid, crown: false }
  accrue(s)
  assert(owned(a))
  assert(!p.hold)
  assert(!eligible(s, p, v, a))
  accrue(s)
  assert.equal(seasonPoints(v), 250)
  const stolen = make(s, 38)
  stolen.from = 1
  stolen.held = 1234
  p.bag.push(stolen)
  deliver(s, p)
  assert.equal(stolen.held, 0)
  assert.equal(seasonPoints(p), 100)
})
test('season resets on UTC fortnight, bounty is net worth and not production', async () => {
  const { calendar, seasonLength, seasonPoints } = await import('../src/game/state')
  const s = init(),
    p = s.ps[2]
  p.bank = wen(5e6)
  p.season = [1, 2, 3, 4]
  accrue(s)
  assert.equal(s.crown, 2)
  assert.equal(seasonPoints(p), 1070)
  calendar(s, s.utc + seasonLength)
  assert.equal(seasonPoints(p), 0)
  assert.equal(s.lastSeason[2], 1070)
})
test('traditional markets preserve stale verified prints and rebuild neutral history on reopen', async () => {
  const { coins, traditional } = await import('../src/market/accounts')
  const { symbols, rows: values, capturedAt } = read('feed-snapshot.json')
  assert.deepEqual(symbols, coins)
  const prints = accept({}, values, capturedAt)
  assert.equal(Object.keys(prints).length, 33)
  const old = accept(prints, values, capturedAt + 9000)
  assert.equal(Object.keys(old).length, 5)
  for (const c of traditional) {
    assert(old[c][0].closed)
    assert.equal(mood(old[c]), 1)
  }
  assert(!old.SOL)
  const fresh = accept(old, values, capturedAt)
  assert.equal(fresh.AAPL.length, 1)
  assert(!fresh.AAPL[0].closed)
})
test('only Mega Crash or three Mythics unlock Whale, Genesis honors UTC SOL move or Dev hour', async () => {
  const { megaListing, visibleTo } = await import('../src/game/state')
  const s = init(),
    p = s.ps[0]
  s.bags = [[1], [1], [1]]
  refresh(s)
  megaListing(s)
  assert(!s.stock.some((v) => [5, 7].includes(cast[v.item.k].tier)))
  const hidden = s.stock.find((o) => cast[o.item.k].tier === 6)!
  assert(!visibleTo(p, hidden))
  assert(visibleTo(hidden, hidden))
  s.wave.active = s.wave.mega = true
  megaListing(s)
  assert(s.stock.some((o) => cast[o.item.k].tier === 5))
  p.bank = wen(50000)
  p.items = []
  Object.assign(p, point(0, -18))
  for (const k of [47, 48, 49]) own(s, p, make(s, k))
  assert(
    action(
      s,
      p,
      'swap',
      0,
      0,
      p.items.map((a) => a.uid),
    ),
  )
  assert.equal(cast[p.items[0].k].tier, 5)
  const t = 86400
  observe(s, { SOL: [quote(100, 0, t + 1)] })
  observe(s, { SOL: [quote(105, 0, t + 300)] })
  assert(s.bigDay)
  refresh(s)
  assert(s.stock.some((o) => cast[o.item.k].tier === 7))
  observe(s, {})
  assert(!s.bigDay)
  assert(!s.stock.some((o) => cast[o.item.k].tier === 7))
  s.dev = true
  s.bags[2] = [1]
  refresh(s)
  assert(s.stock.some((o) => cast[o.item.k].tier === 7))
})
