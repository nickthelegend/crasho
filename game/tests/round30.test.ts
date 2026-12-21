import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { PublicKey } from '@solana/web3.js'
import { P, PROGRAM_ID } from '@crasho/sdk'
import { crashClock } from '../src/game/crashClock'
import { decodeAward, retainActions, rematchUrl } from '../src/online/rules'
import { keyId } from '../src/ui/guide'
import { feedText } from '../src/ui/lane'

const { proof, info } = JSON.parse(
  gunzipSync(readFileSync(new URL('./round30-room115.json.gz', import.meta.url))).toString(),
)
const data = Buffer.from(info.value.data[0], 'base64')
const room = P.room(115),
  owner = new PublicKey(proof.results[0].owner)
const decode = (
  bytes = data,
  program = PROGRAM_ID,
  id = 115,
  week = proof.week,
  seat = 0,
  wallet = owner,
) => decodeAward({ data: bytes, owner: program }, id, room, week, seat, wallet)
function change(offset: number, n: number) {
  const b = Buffer.from(data)
  b[offset] = n
  return b
}

test('room 115 · the finalized receipt confirms two independent redemptions', () => {
  assert.equal(String(P.awards(room)), 'E2rFLU7bkMwD8pCCsRadDmWPa6YSDC4nzzrQDhL4hx6y')
  assert.equal(String(PROGRAM_ID), info.value.owner)
  assert.equal(decode()?.delta, 584)
  assert.equal(decode()?.units, 5)
  assert.ok(decode()?.weekly && decode()?.wen)
  for (let bits = 0; bits < 4; bits++) {
    const row = decode(change(49 + 53, bits))
    assert.equal(row?.wen, !!(bits & 2))
    assert.equal(row?.weekly, !!(bits & 1))
  }
  for (const pending of [0, 2]) assert.equal(decode(change(48, pending)), null)
})

test('award identity, layout and redemption state fail closed', () => {
  for (const bytes of [
    data.subarray(0, 480),
    change(0, 255 - data[0]),
    change(8, 255 - data[8]),
    change(48, 9),
    change(81, 1),
    change(102, 4),
    change(100, 2),
    change(99, 0),
  ])
    assert.throws(() => decode(bytes))
  assert.throws(() => decode(data, PublicKey.default))
  assert.throws(() => decode(data, PROGRAM_ID, 116))
  assert.throws(() => decode(data, PROGRAM_ID, 115, proof.week + 1))
  assert.throws(() => decode(data, PROGRAM_ID, 115, proof.week, 1))
  assert.throws(() => decode(data, PROGRAM_ID, 115, proof.week, 0, P.room(1)))
})
test('receipt history keeps decisive actions once and bounds movement', () => {
  let list: ReturnType<typeof retainActions> = []
  for (const action of ['grab', 'place', 'finish']) list = retainActions(list, action, action)
  for (let i = 0; i < 20; i++) list = retainActions(list, 'Step', String(i))
  list = retainActions(list, 'grab', 'grab')
  assert.deepEqual(
    list.map((a) => a.name),
    [...Array(5).fill('Step'), 'Steal', 'Place', 'Grab'],
  )
})
test('clock covers warning, early and last-second climbs, descent and exact tail', () => {
  assert.deepEqual(crashClock(null, true, 18), { phase: 'Next', seconds: 18 })
  assert.deepEqual(crashClock(6, false), { phase: 'Impact', seconds: 6 })
  assert.deepEqual(crashClock(6, true), { phase: 'Stay', seconds: 8.5 })
  assert.equal(crashClock(0.01, true).phase, 'Stay')
  assert.equal(crashClock(-2.499, true).phase, 'Stay')
  assert.equal(crashClock(-2.499, false).phase, 'Impact')
  for (const high of [true, false]) assert.equal(crashClock(-2.5, high).phase, 'Clear')
})
test('both sides of a bag loss and pickup have distinct labels', () => {
  const ev = { actor: 2, victim: 0, item: 21, local: 0 }
  assert.equal(feedText({ kind: 'tag', ...ev }), 'Bonked · bag lost')
  assert.equal(feedText({ kind: 'tag', ...ev, local: 2 }), 'Bonk · bag recovered')
  assert.equal(feedText({ kind: 'pickup', ...ev }), '#3 took drop')
  assert.equal(feedText({ kind: 'pickup', ...ev, local: 2 }), 'You took drop')
})
test('the saved hand binding supersedes E and movement aliases', () => {
  const keys = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyG']
  assert.equal(keyId(keys, 'KeyG'), 5)
  assert.equal(keyId(keys, 'KeyE'), -1)
  assert.equal(keyId(keys, 'ArrowUp'), 0)
  keys[5] = 'ArrowUp'
  assert.equal(keyId(keys, 'ArrowUp'), 5)
})

test('booked and ordinary PvP share a stable public rematch link without re-registering', () => {
  const night = 'ac'.repeat(16)
  const from = new URL('https://example.com/?night=' + night + '&invite=dogs&token=private#extra')
  const next = rematchUrl(from, 115)
  assert.equal(next.href, 'https://example.com/?online=pvp&crew=' + night + '&invite=dogs')
  assert.equal(rematchUrl(next, 116).href, next.href)
  const solo = rematchUrl(new URL('https://example.com/?online=pvp'), 115)
  assert.equal(rematchUrl(solo, 116).search, '?online=pvp&crew=115')
})
