import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { CATALOG } from '@crasho/sdk'
import { attest } from '../src/online/attest'
import { check, parseTrace } from '../src/replay/draw'

const fixture = Buffer.from(
  readFileSync(new URL('../../backend/sdk/bench/replay-v1.hex', import.meta.url), 'utf8').trim(),
  'hex',
)
test('the Rust generator and browser agree across reseeds, Mega whales and all three bags', () => {
  const records = parseTrace(fixture)
  const { checks, outputs, count } = check(records, fixture)
  assert.equal(count, 8)
  assert.equal(outputs.length, 8)
  assert(checks.some((c) => c.label.includes('Whale')))
  assert(checks.some((c) => c.label.includes('Insider') && c.expected !== 'Empty'))
  assert.deepEqual(
    checks.filter((c) => !c.ok),
    [],
  )
})
test('tampered street, vault, Insider and seed turn red and partial receipts fail closed', () => {
  assert.throws(() => parseTrace(fixture.subarray(0, -1)))
  const records = parseTrace(fixture)
  const row = records.find((r) => r.kind === 'listing')!
  row.ids[0] = 99
  row.vault![0] = 99
  row.insider![0] = 99
  const damaged = Buffer.from(fixture)
  damaged[40] ^= 1
  assert.deepEqual(
    check(records, damaged)
      .checks.filter((c) => !c.ok)
      .map((c) => c.label),
    ['Refresh 1 · Slot 1', 'Refresh 1 · Vault', 'Refresh 1 · Insider', 'Final seed'],
  )
})
test('only the pinned TEE and a successful SDK check yield a timestamp', async () => {
  const url = 'https://devnet-tee.magicblock.app'
  const date = await attest(url + '?token=private', async (u) => assert.equal(u, url))
  assert(Number.isFinite(Date.parse(date)))
  await assert.rejects(attest('https://devnet-tee.magicblock.app.example', async () => {}))
  await assert.rejects(
    attest(url, async () => {
      throw Error('bad challenge')
    }),
    /bad challenge/,
  )
})
test('every v1 Core JSON agrees with the roster and points to shipped art', () => {
  for (const c of CATALOG.creatures) {
    const file = JSON.parse(
      readFileSync(new URL('../public/owned/v1/' + c.id + '.json', import.meta.url), 'utf8'),
    )
    assert.equal(file.name, c.name)
    const image = new URL(file.image)
    assert.equal(image.origin, 'https://crasho.vercel.app')
    assert(existsSync(new URL('../public' + image.pathname, import.meta.url)), file.image)
    assert.deepEqual(
      file.attributes.map((a: { value: string }) => a.value),
      ['v1', String(c.id), CATALOG.tiers[c.tier], c.symbol, String(c.rate)],
    )
  }
})
