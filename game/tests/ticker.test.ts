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
test('phone prefers the top earner, falling back to SOL on micro prices and closures', () => {
  const read =
    (value: number, closed = false) =>
    () => ({ value, move: null, closed })
  assert.deepEqual(tickerPage(pads, 2, 1, read(2)), ['BONK'])
  assert.deepEqual(tickerPage(pads, 0, 1, read(0.000004)), ['SOL'])
  assert.deepEqual(tickerPage(pads, 0, 1, read(2, true)), ['SOL'])
  assert.deepEqual(tickerPage([], 1, 1), ['SOL'])
})
test('closed markets stay off the strip unless on a pad', () => {
  const page = tickerPage(pads, 0, 100, (symbol) => ({
    closed: ['AAPL', 'XAU', 'XAG'].includes(symbol),
    move: null,
  }))
  assert.ok(page.includes('XAG'))
  assert.ok(!page.includes('AAPL') && !page.includes('XAU'))
  assert.equal(new Set(page).size, page.length)
})
