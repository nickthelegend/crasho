import test from 'node:test'
import assert from 'node:assert/strict'
import { decodeAvatar, CrashoClient, P, MAP, rules, CATALOG } from '@crasho/sdk'
import { cast } from '../src/game/cast'
import { limited, length, line, levels, type XY } from '../src/online/rules'

test('the 64 online IDs use the same portraits, names and coin symbols as Practice', () => {
  assert.equal(CATALOG.creatures.length, 64)
  for (const [i, c] of CATALOG.creatures.entries()) {
    assert.equal(c.name, cast[i + 1].name)
    assert.equal(rules.sellValue(i + 1), 40 * c.rate)
    assert.equal(c.symbol, cast[i + 1].coin)
  }
})
test('predicted steps respect speed, loot slowdown, stalls and arena bounds', () => {
  const { minX, maxX, minZ, maxZ } = MAP.bounds
  for (let lvl = 0; lvl <= levels[0]; lvl++)
    for (const loot of [false, true]) {
      for (const dt of [100, 124, 125, 166, 250, 505, 2000, 7500]) {
        for (const from of [
          [0, 0],
          [minX, minZ],
          [maxX, maxZ],
        ] as XY[]) {
          for (const dest of [
            [-9999, -9999],
            [9999, 9999],
            [3, 4],
            [0, 0],
            [-600, 1250],
          ] as XY[]) {
            const to = limited(from, dest, dt, lvl, loot)
            assert(length(from, to) <= 0.8 * rules.maxStep(dt, lvl, loot))
            assert(to[0] >= minX && to[0] <= maxX && to[1] >= minZ && to[1] <= maxZ)
          }
        }
      }
    }
})
test('Send It uses integer oracle units and rounds down to the liquidatable price', () => {
  assert.deepEqual(
    [2, 5, 10].map((l) => line(100000n, l)),
    [99500n, 99800n, 99900n],
  )
  assert.equal(line(10001n, 10), 9990n)
})

import { Keypair } from '@solana/web3.js'
import legacy from './avatar-devnet.json' with { type: 'json' }

test('read the public 115-byte avatar captured in devnet room 8 with the current IDL', async () => {
  // Construct the SDK coder only. Decoding is entirely local.
  const url = 'https://rpc.magicblock.app/devnet'
  const client = await CrashoClient.connect({ baseUrl: url, erUrl: url, wallet: Keypair.generate() })
  const room = P.room(legacy.room),
    key = P.avatar(room, legacy.seat)
  assert.equal(String(key), legacy.address)
  const bytes = Buffer.from(legacy.data, 'base64')
  assert.equal(bytes.length, 115)
  const a = decodeAvatar(client.program, key, bytes)
  assert.equal(String(a.room), String(room))
  assert.equal(a.seat, 0)
  assert.equal(String(a.authority), 'AKeB1vgmrR2mPNrXNKDdZTwmCw1opFhz7Pv5mNR5qUH8')
  assert.equal(a.steps, 133)
  assert.throws(() => decodeAvatar(client.program, key, bytes.subarray(0, 110)))
})
