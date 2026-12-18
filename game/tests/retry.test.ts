import test from 'node:test'
import assert from 'node:assert/strict'
import {
  attempts,
  delays,
  transient,
  deadline,
  receipt,
  failedOpening,
  type RoomRecord,
} from '../src/online/retry'

test('matchmaking retries transient failures with a finite, increasing delay', () => {
  assert.equal(attempts, 4)
  assert.deepEqual(delays, [2000, 5000, 10000])
  for (const text of [
    'Room failed: The operation was aborted due to timeout',
    'Room failed: rollup rejected the transaction: Simulation failed.',
    'Error processing Instruction 0: Account is immutable.',
    'Blockhash not found',
    'Block height exceeded',
    'WebSocket disconnected',
    'Room delegation is not ready',
    'Home is already in a room.',
    'Failed to fetch',
    'session sponsor refused: HTTP 503',
  ])
    assert.equal(transient(Error(text)), true, text)
  for (const text of [
    'Wallet signature cancelled.',
    'Room, seat or Home address mismatch.',
    'Game server program does not match CRASHO.',
    'Server changed networks during the match.',
    'Invalid session sponsor.',
    'session sponsor refused: one sponsored session per wallet per 10 minutes',
    'Setup required: the Market is not delegated',
  ])
    assert.equal(transient(Error(text)), false, text)
})

test('a stalled operation has a deadline and a completed operation retains its value', async () => {
  assert.equal(await deadline(Promise.resolve(17), 50, 'Join'), 17)
  await assert.rejects(deadline(new Promise(() => {}), 10, 'Join'), /Join timed out/)
})

test('a missed settlement requires the same closed room, seat, owner and an explicit receipt', () => {
  const row: RoomRecord = {
    id: 41,
    room: 'room',
    mode: 'bots',
    players: ['owner'],
    status: 'closed',
    settledBy: 'magic action',
  }
  const check = (changes: Partial<RoomRecord>) =>
    receipt([{ ...row, ...changes }], 41, 'room', 0, 'owner')
  for (const changes of [
    { id: 40 },
    { room: 'other' },
    { players: ['other', 'owner'] },
    { error: 'timeout' },
    { status: 'live' },
    { settledBy: undefined },
    { settledBy: 'pending' },
  ])
    assert.equal(check(changes), undefined)
  assert.equal(check({})?.settledBy, 'magic action')
  assert.equal(check({ settledBy: 'by hand' })?.settledBy, 'by hand')
})

// The host history for the failed launch in qa/round10/room45.json.
test('a failed opening is only attributed to the bound Home and its player', () => {
  const row: RoomRecord = {
    id: 45,
    room: '8imiQ1eMrfrwwBSJHJF1uddLbU6P9XxJdMjFgFYyQ9gq',
    mode: 'pvp',
    players: [
      'cVRGJEqQXcTqgq6QDt3xzU5XTK7zJqL7DRnq4wHKzqQ',
      'EDshByMQXpoLdbvhTbPXnvkNZ6bB2kWpjTsCwD9LVi68',
    ],
    status: 'delegated',
    error: 'rollup rejected the transaction: Simulation failed.',
  }
  for (const owner of row.players) assert.equal(failedOpening([row], row.room, owner)?.id, 45)
  assert.equal(failedOpening([row], row.room, 'other'), undefined)
  assert.equal(failedOpening([row], 'other', row.players[0]), undefined)
  assert.equal(failedOpening([{ ...row, error: undefined }], row.room, row.players[0]), undefined)
  assert.equal(failedOpening([{ ...row, status: 'closed' }], row.room, row.players[0]), undefined)
})
