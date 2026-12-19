import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rules, type RoomState } from '@crasho/sdk'
import { feedText } from '../src/ui/lane'
import { nextListing, collectedCredit } from '../src/online/rules'
import { pad, dist } from '../src/game/state'
import { spotXZ, storey } from '../src/game/home'
import { marketPage } from '../src/ui/marketHud'
import { logo } from '../src/ui/format'

test('credit, timed drop and theft retain their values and direction', () => {
  assert.equal(feedText({ kind: 'collected', amount: 476 }), 'Collected +476')
  assert.equal(feedText({ kind: 'drop', seconds: 9.3 }), 'Drop 10s')
  assert.equal(feedText({ kind: 'stolen', rate: 6 }), 'Stolen −6/s')
  const old = { cash: 12, collectRem: 4900 }
  assert.equal(collectedCredit(old, old), 0)
  assert.equal(collectedCredit(old, { cash: 50, collectRem: 4900 }), 0)
  assert.equal(collectedCredit(old, { cash: 488, collectRem: 376 }), 476)
})
test('no drop at or after the bell, delayed listings use the actual deadline', () => {
  const room = { started: 1000, endsAt: 1300, street: [] } as unknown as RoomState
  assert.equal(nextListing(room, 1080), 1100)
  assert.equal(nextListing(room, 1101), undefined)
  room.street = [{ airdrop: true, creature: 4, listedAt: 1104 } as RoomState['street'][number]]
  assert.equal(nextListing(room, 1101), 1104)
  room.street[0].listedAt = 1300
  assert.equal(nextListing(room, 1101), undefined)
})
test('all floor, pad and base transforms keep centres at least 3.5 m apart', () => {
  for (let i = 0; i < 8; i++)
    for (let a = 0; a < 12; a++)
      for (let b = a + 1; b < 12; b++) {
        const rise = storey * (rules.floorOf(b) - rules.floorOf(a))
        const [x, z] = spotXZ(a),
          [u, v] = spotXZ(b)
        assert.ok(Math.hypot(rise, x - u, z - v) >= 3.5)
        assert.ok(Math.hypot(rise, dist(pad(i, a), pad(i, b))) >= 3.5)
      }
})
test('symbols are text, carried coins precede pad income and the archive uses root logos', () => {
  const page = marketPage([{ coin: 'SOL', rate: 9, neutral: 6 }], ['ETH'], () => ({ move: null }), 0)
  assert.ok(page.indexOf('ETH</b>') < page.indexOf('SOL</b>'))
  assert.match(page, /9\/s \(\+3\)/)
  assert.match(logo('SOL'), /src="\/art\/logos\/SOL.png"/)
})
