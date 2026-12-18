// Optional local trace recorder. This utility is not imported by the application.
import { addresses } from '../src/market/accounts.ts'
import { mkdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const rows = []
async function capture() {
  const r = await fetch('https://devnet-tee.magicblock.app', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getMultipleAccounts',
      params: [Object.values(addresses), { encoding: 'base64' }],
    }),
    signal: AbortSignal.timeout(900),
  })
  const { result } = await r.json()
  rows.push([Date.now(), result.context.slot, ...result.value.map((v) => v?.data[0])])
}
const n = Number(process.argv[2] || 90)
for (let i = 0; i < n; i++)
  await Promise.all([capture(), new Promise((resolve) => setTimeout(resolve, 1000))])
mkdirSync('qa', { recursive: true })
writeFileSync('qa/capture-' + Date.now() + '.json.gz', gzipSync(JSON.stringify(rows)))
