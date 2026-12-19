import test from 'node:test'
import assert from 'node:assert/strict'
import { tickerCoins, tickerPage } from '../src/ui/marketHud'
import { coins } from '../src/market/accounts'

const pads = [
  { coin: 'ETH', rate: 22 },
  { coin: 'BONK', rate: 124 },
  { coin: 'ETH', rate: 48 },
  { coin: 'XAG', rate: 28 },
]
test("ticker puts the player's pad coins first, by best producer, without duplicates", () => {
  const { owned, other } = tickerCoins(pads)
  assert.deepEqual(owned, ['BONK', 'ETH', 'XAG'])
  assert.deepEqual(tickerPage(pads, 0, 6), ['BONK', 'ETH', 'XAG', 'SOL', 'BTC', 'AAPL'])
  assert.deepEqual(tickerPage(pads, 1, 6).slice(0, 3), owned)
  assert.equal(new Set([...owned, ...other]).size, coins.length)
  assert.equal(owned.length + other.length, coins.length)
})
test('phone rotates only through pad coins and uses SOL with no occupied pads', () => {
  assert.deepEqual(
    [0, 1, 2, 3].flatMap((i) => tickerPage(pads, i, 1)),
    ['BONK', 'ETH', 'XAG', 'BONK'],
  )
  assert.deepEqual(tickerPage([], 1, 1), ['SOL'])
})
