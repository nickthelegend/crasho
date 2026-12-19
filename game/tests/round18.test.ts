import { discoveries } from '../src/online/rules'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { practicePrice, quote } from '../src/ui/marketHud'
import { precisePrice } from '../src/ui/format'
import { moment } from '../src/ui/cues'
import type { Quote } from '../src/market/oracle'

test('phone and desktop render the same quote, with the move only when available', () => {
  for (const phone of [true, false]) {
    const show = (move: number | null) => quote('SOL', { value: 62.44, samples: 9, move }, phone)
    assert.match(show(null), /\$62.44/)
    assert.doesNotMatch(show(null), /Warming|<em/)
    assert.match(show(1.25), /rise">\+1.25%/)
    assert.match(show(-0.5), /fall">-0.50%/)
    assert.doesNotMatch(show(null), /…|closed/)
  }
})
test('invalid crypto never claims market closure', () => {
  const old: Quote = { time: 1, closed: true, raw: '10000', conf: '0', price: 1, exp: 4 }
  assert.match(quote('SOL', practicePrice('SOL', [old])), /—/)
  assert.match(quote('XAU', practicePrice('XAU', [old])), /Market closed/)
  assert.match(quote('AAPL', practicePrice('AAPL', [old])), /Market closed/)
})
test('10x stop remains visibly different across prices', () => {
  for (const value of [0.000002411, 1.01, 2.4012, 60.33, 90000])
    assert.notEqual(precisePrice(value), precisePrice(value * 0.999))
})
test('a draw request never reveals a prize', () => {
  const cue = (msg: string, kind = 'gift') => moment({ i: 0, k: 0, msg, kind })?.[0]
  assert.equal(cue('Moonswap · VRF rolling', 'swap'), undefined)
  assert.equal(cue('Airdrop · Waiting for MagicBlock VRF', 'airdrop'), undefined)
  assert.equal(cue('Moonswap landed!'), 'MOONSWAP!')
  assert.equal(cue('Airdrop landed!'), 'AIRDROP!')
})

test('lossless discovery mask keeps Common and Genesis even at bit 63', () => {
  const mask = (1n << 63n) | 1n | (1n << 14n)
  assert.deepEqual(
    discoveries({ discoveredBits: mask.toString(), discovered: Number(mask) }),
    [1, 15, 64],
  )
  assert.deepEqual(discoveries({ discovered: 0 }), [])
})
