import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = [],
    requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', (r) => {
    if (!r.url().includes('-tee.magicblock.app') || r.method() !== 'POST') return
    const data = r.postDataJSON()
    requests.push([r.url(), data.method, data.params[0].length])
  })
  // A JSON-RPC error forces fallback without fabricating an account or a quote.
  await page.route('https://devnet-tee.magicblock.app/**', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'unavailable' } },
    }),
  )
  await page.goto('http://127.0.0.1:4173/?replay')
  await page.waitForSelector('#world canvas')
  assert.equal(await page.evaluate(() => typeof window.lab), 'undefined')
  await page.locator('button[data-go=play]').click()
  await page.waitForFunction(
    () =>
      document.querySelector('#ticker')?.textContent.includes('USD ') &&
      !document.querySelector('#ticker')?.textContent.includes('USD —'),
    null,
    { timeout: 20000 },
  )
  assert(requests[0][0].includes('devnet-tee'))
  assert(requests.some((a) => a[0].includes('mainnet-tee')))
  assert(requests.every((a) => a[1] === 'getMultipleAccounts' && a[2] === 33))
  await page.waitForTimeout(1400)
  await page.screenshot({ path: '../qa/round2/production-fallback.png' })
  await page.keyboard.press('t')
  await page.waitForFunction(() => document.querySelector('#auto')?.textContent === 'Auto on')
  await page.keyboard.press('w')
  await page.waitForFunction(() => document.querySelector('#auto')?.textContent === 'Auto')
  await page.keyboard.press('Escape')
  await page.locator('[data-go=leave]').click()
  await page.locator('[data-go=play]').click()
  await page.keyboard.press('Tab')
  await page.locator('#modal [data-go=local]').click()
  assert((await page.locator('#modal').innerText()).includes('#1 You'))
  assert.deepEqual(errors, [])
  console.log('Static build, fallback, Auto, match commit and local scores passed', requests.slice(0, 4))
} finally {
  await b.close()
}
