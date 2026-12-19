import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
  logLevel: 'error',
})
try {
  const { sheetHTML } = await server.ssrLoadModule('/src/online/sheet.ts')
  const [base, er] = readFileSync('../qa/round24/replay-read.txt', 'utf8').split('\n')
  const rows = [...JSON.parse(base.slice(5)), ...JSON.parse(er.slice(4).split(' callbacks')[0])]
  const local = JSON.parse(
    readFileSync('../qa/round24/products-local.txt', 'utf8').split('Worker ')[1].split('\n')[0],
  )
  const html = sheetHTML(91, rows, local)
  assert.ok(
    html.includes('Magic Action') &&
      html.includes('Base VRF') &&
      html.includes('Pricing Oracle') &&
      !html.includes('WEN') &&
      !html.includes('token='),
  )
  assert.equal((html.match(/address\//g) || []).length, 33)
  const worker = sheetHTML(99, [], local)
  assert.ok(
    worker.includes('private transfer') &&
      worker.includes('withdrawal') &&
      worker.includes('SOAR') &&
      !worker.includes('Magic Action'),
  )
  console.log(
    'Rendered Room 91 archived receipts, 33 feed links, no cross-room or token leakage. Rendered local Room 99 SOAR and WEN receipts separately.',
  )
} finally {
  await server.close()
}
