import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PROGRAM_ID, P, DELEGATION_PROGRAM } from '@crasho/sdk'
import bs58 from 'bs58'
import idl from '../../backend/sdk/src/idl/crasho.json'
import { roomLinks } from '../src/replay/receipts'
import type { Tx } from '../src/replay/oracle'

test('only a successful delegation CPI settling this room is called a Magic Action', () => {
  const room = String(P.room(101)),
    other = String(P.room(102))
  const settle = {
    programIdIndex: 0,
    accounts: [3, 1, 2],
    data: bs58.encode(
      Uint8Array.from(idl.instructions.find((i) => i.name === 'settle_room')!.discriminator),
    ),
  }
  const t = {
    transaction: {
      signatures: ['receipt'],
      message: {
        accountKeys: [String(PROGRAM_ID), String(DELEGATION_PROGRAM), room, other],
        instructions: [{ programIdIndex: 1, accounts: [2], data: '' }],
      },
    },
    meta: { err: null, innerInstructions: [{ index: 0, instructions: [settle] }] },
  } as unknown as Tx
  assert.equal(roomLinks(t, room, 'tx')[0].label, 'Magic Action · settlement')
  assert.deepEqual(roomLinks(t, other, 'tx'), [])
  t.meta.err = 'failed'
  assert.deepEqual(roomLinks(t, room, 'tx'), [])
  t.meta.err = null
  t.meta.innerInstructions = []
  t.transaction.message.instructions = [settle]
  assert.equal(roomLinks(t, room, 'tx')[0].label, 'Host settlement')
})
