import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Keypair } from '@solana/web3.js'
import { DELEGATION_PROGRAM, PROGRAM_ID } from '@crasho/sdk'
import idl from '../../backend/sdk/src/idl/crasho.json'
import { requireValidator } from '../src/online/attest'
import { requireSeeds } from '../src/replay/oracle'

test('both delegation records must be live, owned by the delegation program and match Config and the attested RPC', () => {
  const id = Keypair.generate().publicKey,
    other = Keypair.generate().publicKey
  const config = { owner: PROGRAM_ID, data: Buffer.alloc(224), lamports: 1 }
  config.data.set(idl.accounts.find((a) => a.name === 'Config')!.discriminator)
  config.data.set(id.toBytes(), 72)
  const record = { owner: DELEGATION_PROGRAM, data: Buffer.alloc(96), lamports: 1 }
  record.data[0] = 100
  record.data.set(id.toBytes(), 8)
  record.data.set(PROGRAM_ID.toBytes(), 40)
  const wrong = { ...record, data: Buffer.from(record.data) }
  wrong.data.set(other.toBytes(), 8)
  requireValidator(id, config, record, record)
  assert.throws(() => requireValidator(other, config, record, record))
  for (const bad of [null, wrong, { ...record, lamports: 0 }, { ...record, owner: PROGRAM_ID }]) {
    assert.throws(() => requireValidator(id, config, bad, record))
    assert.throws(() => requireValidator(id, config, record, bad))
  }
})

test('oracle verification rejects missing, duplicate, reordered and extra receipts', () => {
  const a = { signature: 'a', output: Buffer.alloc(32, 1) },
    b = { signature: 'b', output: Buffer.alloc(32, 2) }
  const trace = [a, b].map(({ output }) => ({ kind: 'seed' as const, output }))
  requireSeeds(trace, [a, b])
  for (const bad of [[b, a], [a], [a, a], [a, b, a], [a, { ...b, signature: 'a' }]])
    assert.throws(() => requireSeeds(trace, bad))
})
