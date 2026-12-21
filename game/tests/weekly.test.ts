import assert from 'node:assert/strict'
import test from 'node:test'
import { ranked } from '../src/ui/weekly'

test('the week ranks by points, not by account slot', () => {
  const slots = [1377, 493, 607, 383].map((points, i) => ({ owner: 'ABCD'[i], points }))
  assert.deepEqual(
    ranked(slots).map((r) => r.owner),
    ['A', 'C', 'B', 'D'],
  )
  assert.equal(slots[1].points, 493, 'the account order is left alone')
})

test('equal points keep their account order', () => {
  assert.deepEqual(
    ranked([
      { owner: 'A', points: 5 },
      { owner: 'B', points: 5 },
    ]).map((r) => r.owner),
    ['A', 'B'],
  )
})
