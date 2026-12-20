import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { PublicKey } from '@solana/web3.js'
import { MAP, P, rules, type RoomState, type AvatarState, type HomeState } from '@crasho/sdk'
import { context, decodeAward, placementHint, roomOnly } from '../src/online/rules'
import { compareBoards, awardComplete, boardWeek, ownerWeek, soloLimits } from '../src/ui/weekly'
import { finishRows } from '../src/ui/finish'
import { heistDelta, scoreLines } from '../src/ui/points'
import { carryYield, thresholdWatcher } from '../src/ui/marketHud'

const archive = (id: number) =>
  JSON.parse(
    gunzipSync(readFileSync(new URL('./round32-room' + id + '.json.gz', import.meta.url))).toString(),
  )
const account = (a: { owner: string; data: string[] }) => ({
  owner: new PublicKey(a.owner),
  data: Buffer.from(a.data[0], 'base64'),
})
const decode = (id: number, q = archive(id), a = account(q.info.value)) =>
  decodeAward(a, id, P.room(id), q.proof.week, 0, new PublicKey(q.proof.results[0].owner))

test('119 match score, Solo award, counter, board and published rules agree independently', () => {
  const q = archive(119),
    w = q.weekBoard
  assert.equal(q.proof.index.result.points[0], 773)
  const award = decode(119, q)!
  assert.equal(award.delta, 500)
  assert.equal(award.sequence, 1)
  assert.equal(award.units, 0)
  assert.deepEqual(ownerWeek(account(q.counters.value[1])), { total: 500n, settled: 1, submitted: 0 })
  assert.equal(ownerWeek(null), undefined)
  assert.equal(String(P.week(boardWeek(w.n, true))), w.solo.key)
  assert.equal(String(P.week(boardWeek(w.n, false))), w.key)
  assert.deepEqual(soloLimits(q.rewardRules.solo), { games: 3, cap: 500 })
  for (const x of [null, 'pending', 'Previous policy']) assert.equal(soloLimits(x), undefined)
})

test('a partial receipt in either order still needs verification', () => {
  const row = { solo: false, units: 5, paid: '', ranked: '' }
  assert.equal(awardComplete(row), false)
  assert.equal(awardComplete({ ...row, paid: 'paid' }), false)
  assert.equal(awardComplete({ ...row, ranked: 'score' }), false)
  assert.equal(awardComplete({ ...row, paid: 'paid', ranked: 'score' }), true)
  assert.equal(awardComplete({ ...row, units: 0, ranked: 'score' }), true)
  assert.equal(awardComplete({ ...row, units: 0, solo: true }), true)
})

test('reserve remains absent on legacy awards and reads the extension only for a settled PvP receipt', () => {
  const q = archive(117),
    a = account(q.info.value)
  assert.equal(decode(117, q, { ...a, data: a.data.subarray(0, 481) })?.unlockAt, undefined)
  assert.equal(decode(117, q, a)?.unlockAt, 1797762491)
  a.data = Buffer.concat([a.data.subarray(0, 481), Buffer.alloc(8)])
  a.data[102] = 1
  a.data.writeBigInt64LE(1800000000n, 481)
  assert.equal(decode(117, q, a)?.unlockAt, 1800000000)
  assert.equal(decode(117, q, a)?.wen, false)
  a.data = Buffer.concat([a.data, Buffer.from([7, 6, 5, 4, 3, 2, 1, 0])])
  assert.equal(decode(117, q, a)?.units, 5)
  a.data[489] = 6
  assert.throws(() => decode(117, q, a))
})

test('floor capacity, storage and daily bot cap have distinct destinations', () => {
  const [x, z] = MAP.bases[0]
  const a = { x, z, carrying: 1, carryFrom: [8], level: 1 } as AvatarState
  const r = { humans: 1 } as RoomState
  const base = {
    pads: Array.from({ length: rules.padCap(1) }, () => ({ creature: 1 })),
    upgrades: [0, 0, 1],
    bench: [0],
    botDay: 1,
    botCount: 2,
  } as HomeState
  const check = () => placementHint(context(r, [a], 0, 86405, [base]), roomOnly(r, base, 8, 86405), true)
  assert.equal(check()?.action, 'Bench')
  base.pads.at(-1)!.creature = 0
  assert.equal(check()?.action, 'Use stairs')
  a.level = 2
  assert.equal(check()?.action, 'Place')
  base.pads.at(-1)!.creature = 1
  base.bench[0] = 4
  assert.deepEqual(check(), {
    action: 'Sell',
    destination: 'shop',
    blocker: 'Base full',
    persistent: true,
  })
  base.botCount = 3
  assert.deepEqual(check(), { action: 'Bank', destination: 'here', persistent: false })
  assert.equal(roomOnly(r, base, 1, 86405), false)
  assert.equal(roomOnly(r, base, 8, 172800), false)
})

test('heist groups only one whole bank journal, with no unrelated score', () => {
  const lines = scoreLines(382, [
    { source: 4, points: 25 },
    { source: 3, points: 257 },
    { source: 10, points: 100 },
  ])
  assert.equal(heistDelta(lines, 1), 382)
  for (const other of ['+1 · collected Wen', '+80 · tag', '+7 · match points'])
    assert.equal(heistDelta([...lines, other], 1), undefined)
  assert.equal(heistDelta(lines, 2), undefined)
  assert.equal(heistDelta(lines.slice(1), 1), undefined)
})
test('the chip changes only for the same producer crossing a live threshold', () => {
  const watch = thresholdWatcher(),
    row = { slot: 2, id: 1, rate: 10, basis: '0/1', mood: 1, live: true }
  const hot = { ...row, mood: 1.5, rate: 15 }
  assert.equal(watch([row], 0), '')
  assert.equal(watch([hot], 300), '#3 · 10→15/s')
  assert.equal(watch([hot], 3200), '')
  assert.equal(watch([{ ...row, live: false }], 3500), '')
  assert.equal(watch([{ ...hot, id: 2 }], 3800), '')
  assert.equal(watch([{ ...row, id: 2, basis: '0/2' }], 4000), '')
  assert.equal(carryYield(15, 10), '15/s +5')
  assert.equal(carryYield(7, 10), '7/s -3')
  assert.equal(carryYield(10, 10, 'Closed'), '10/s Closed')
})
test('legacy Bell and VRF tie order both explain ties and leave missing awards unresolved', () => {
  const bell = { points: [110, 125, 125], deliveries: [2, 1, 1] }
  const old = finishRows(bell)
  assert.match(old, /lower seat number/)
  assert.ok(old.indexOf('#2 ') < old.indexOf('#3 '))
  const draw = finishRows({ ...bell, ranks: [0, 2, 1] }, [], ['a', 'b'])
  assert.match(draw, /VRF draw/)
  assert.ok(draw.indexOf('#3 ') < draw.indexOf('#2 '))
  assert.match(draw, /Award unresolved/)
  assert.match(draw, /Bot · No award/)
  assert.doesNotMatch(draw, /✓/)
})

test('board comparison covers both lists without claiming missing scores or full coverage', () => {
  const top = [
    { owner: 'a', points: 5 },
    { owner: 'b', points: 8 },
    { owner: 'd', points: 10 },
  ]
  const soar = [
    { owner: 'b', points: 8 },
    { owner: 'c', points: 9 },
  ]
  const checks = [
    { owner: 'b', submitted: 1, settled: 1 },
    { owner: 'd', submitted: 1, settled: 2 },
  ]
  const rows = compareBoards(top, soar, checks, true)
  assert.deepEqual(
    rows.map((r) => r.status),
    ['partial', 'matched', 'pending', 'partial'],
  )
  assert.equal(rows.at(-1)?.week, undefined)
  assert.equal(rows[0].score, undefined)
  assert.equal(compareBoards(top, soar, [], false)[1].status, 'unknown')
})
