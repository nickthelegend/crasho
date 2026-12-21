import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAP, rules, streetLane } from '@crasho/sdk'

type P = [number, number]
const decks = MAP.refugeZ.flatMap((_, i) => [rules.refugePoint(i, -1), rules.refugePoint(i, 1)])
const listings = Array.from({ length: MAP.sockets }, (_, j) => rules.socketPos(j))
/** Runs the guide at a runner's frame step and returns every point passed. */
function run(from: P, to: P, step = 1.4) {
  const path: P[] = [from]
  let p = from
  for (let i = 0; i < 6000; i++) {
    const left = Math.hypot(to[0] - p[0], to[1] - p[1])
    if (left <= step * 1.5) return path
    const at = streetLane(p, to)
    const d = Math.hypot(at[0] - p[0], at[1] - p[1])
    assert(d > 0, `stuck at ${p} on the way to ${to}`)
    const k = Math.min(1, step / d)
    p = [p[0] + (at[0] - p[0]) * k, p[1] + (at[1] - p[1]) * k]
    path.push(p)
  }
  assert.fail(`never reached ${to} from ${from}`)
}
/** On the green stairs or deck, as drawn: 4 to 14 m out, 6 m long. */
const onGreen = (p: P) =>
  Math.abs(p[0]) > 41 &&
  Math.abs(p[0]) < 140 &&
  MAP.refugeZ.some((z) => Math.abs(p[1] - z) < MAP.refugeHalf)

test('every listing is reached down the middle without touching the green stairs, and so is the way home', () => {
  for (const to of listings)
    for (const base of [MAP.bases[0], MAP.bases[1], MAP.bases[7]]) {
      const out = run([...base], to)
      const back = run(to, [...base])
      for (const p of [...out, ...back]) assert(!onGreen(p), `${p} is on the stairs, going to ${to}`)
      // Most of a long run is in the 8 m centre lane, not along a wall.
      if (to[1] < 0) {
        const street = [...out, ...back].filter((p) => p[1] < 480)
        const middle = street.filter((p) => Math.abs(p[0]) <= 40)
        assert(middle.length / street.length > 0.6, `${to}: ${middle.length}/${street.length}`)
      }
    }
})
test('a deck is climbed from the middle, straight up its own stairs', () => {
  for (const to of decks)
    for (const from of [[0, 200], [30, to[1] + 90], [-30, to[1] - 90], ...listings.slice(0, 12)] as P[]) {
      const green = run(from, to).filter(onGreen)
      for (const p of green) {
        assert(Math.abs(p[1] - to[1]) <= 13, `${p} is on another deck, climbing ${to}`)
        assert(p[0] * to[0] > 0)
      }
      assert(Math.abs(green[0][0]) < 45, `${from} entered ${to} from the side at ${green[0]}`)
    }
})
test('coming down goes by the stairs; no time or a chase goes straight', () => {
  const deck = decks[7]
  const down = run(deck, [70, 520])
  assert(down.filter(onGreen).every((p) => Math.abs(p[1] - deck[1]) < 1))
  assert.deepEqual(streetLane([70, 320], [105, 280], 40), [105, 280])
  assert.deepEqual(streetLane([0, -300], [200, 320], 0), [200, 320])
  assert.deepEqual(streetLane([184, 716], [0, 900]), [0, 900])
})
test('a bot covering 5.5 m a beat still arrives everywhere', () => {
  for (const to of [...listings, ...decks]) {
    run([0, 640], to, 55)
    run(to, [260, 900], 55)
  }
})
