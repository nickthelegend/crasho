// Offline only. round26-frame.json comes from CRASHO_QA_FRAME=1 cargo test round25 -- --nocapture.
import sharp from 'sharp'
import { build } from 'vite'
import { launch } from './browser.mjs'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, extname } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
const round32 = process.env.ROUND32_DIR
const round30 = round32 || process.env.ROUND30_DIR
const evidence = round30 || process.env.ROUND28_DIR
const capture = !!evidence || process.argv.includes('--capture'),
  before = process.env.ROUND26_BEFORE
const root = mkdtempSync(tmpdir() + '/round26-')
const server = createServer((req, res) => {
  const file = resolve(
    root,
    '.' + (req.url.startsWith('/?') || req.url === '/' ? '/index.html' : req.url),
  )
  try {
    if (!file.startsWith(root + '/')) throw Error()
    const data = readFileSync(file)
    res.setHeader(
      'content-type',
      {
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.woff2': 'font/woff2',
        '.png': 'image/png',
        '.webp': 'image/webp',
      }[extname(file)] || 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
})
let browser
const counts = {},
  errors = []
try {
  await build({
    logLevel: 'error',
    build: { outDir: root, target: 'esnext', minify: false },
    plugins: [
      {
        name: 'local-practice',
        enforce: 'pre',
        transformIndexHtml: {
          order: 'pre',
          handler: (html) => html.replace('/src/entry.ts', '/tests/round26-page.js'),
        },
        load(id) {
          if (before && id.startsWith(resolve('src') + '/')) {
            const old = before + id.slice(resolve('src').length)
            if (existsSync(old)) return readFileSync(old, 'utf8')
          }
        },
        transform(code, id) {
          if (round30 && id.endsWith('/round26-page.js'))
            return code
              .replace('        7,', '        tick28+=0.1,')
              .replace(
                'window.show =',
                readFileSync('tests/round28-fixture.js', 'utf8') +
                  '\n' +
                  readFileSync('tests/round30-page.js', 'utf8') +
                  (round32 ? readFileSync('tests/round32-page.js', 'utf8') : '') +
                  '\nwindow.show =',
              )
          if (round30 && (id.endsWith('/replay/history.ts') || id.endsWith('/online/sheet.ts')))
            return code

          if (evidence && id.endsWith('/round26-page.js'))
            return code
              .replace('        7,', '        tick28+=0.1,')
              .replace(
                'window.show =',
                readFileSync('tests/round28-fixture.js', 'utf8') + '\nwindow.show =',
              )
          if (evidence && id.endsWith('/replay/history.ts'))
            return code
              .replace(
                'export async function currentBuild() {',
                'export async function currentBuild() {return null;',
              )
              .replace(
                'export async function history(id: number, progress: (s: string) => void) {',
                `export async function history(id: number, progress: (s: string) => void) {
            return {version:3,waves:[],waveLinks:[],drops:[],checks:[{label:'Refresh 1 · Slot 1',expected:'#1',ok:true},{label:'Refresh 3 · Insider',expected:'#59 @ -35, -1459',actual:'#59 @ -35, -626',ok:false},{label:'SHA-256 blocks',expected:'4',ok:true},{label:'Final seed',expected:'0011',ok:true}],count:3,outputs:['0011'],crashes:1,signature:'1'.repeat(88),receipts:[],links:[]};`,
              )
          if (evidence && id.endsWith('/online/sheet.ts'))
            return code.replace(
              '  if (node.dataset.phase',
              `  node.innerHTML=sheetHTML(id,[{label:'Hydra · tick',value:'1'.repeat(88),kind:'er'},{label:'Rollup VRF callback',value:'6'.repeat(88),kind:'er'},{label:'Rollup VRF callback',value:'2'.repeat(88),kind:'er'},{label:'Host settlement',value:'3'.repeat(88),kind:'tx'}],{id,links:[{label:'Prize',value:'4'.repeat(88),kind:'tx'}]});return
  if (node.dataset.phase`,
            )

          if (id.endsWith('/replay/history.ts'))
            return code
              .replace(
                'export async function currentBuild() {',
                'export async function currentBuild() {return null;',
              )
              .replace(
                'export async function history(id: number, progress: (s: string) => void) {',
                `export async function history(id: number, progress: (s: string) => void) {
      return {version:3,waves:[],waveLinks:[],drops:[],checks:[{label:'Slot 1',expected:'1',ok:true},{label:'Slot 2',expected:'2',ok:true}],count:2,outputs:[],crashes:0,signature:'',receipts:[],links:[]};`,
              )
          if (id.endsWith('/online/index.ts'))
            return code
              .replace(
                '  choose()\n',
                '  Object.assign(window,{errors26:error,progress26:progress,find26:begin,roster26:typeof showRoster==="function"?showRoster:null})\n  choose()\n',
              )
              .replace(
                '        const index = Number(choice.split',
                '        if (import.meta.env.MODE) return; const index = Number(choice.split',
              )
          if (id.endsWith('/online/network.ts'))
            return code
              .replace(
                'export function guest(): Identity {',
                round32
                  ? 'export function guest(): Identity {return {owner:PublicKey.default};'
                  : 'export function guest(): Identity {throw Error("No QA guest keys");',
              )
              .replace(
                'export async function read(path: string) {',
                `export async function read(path: string) {
      if(path.startsWith('/wen/'))return window.reserveFixture
      if(path==='/health' && window.rewardRules)return {rewardRules:window.rewardRules}
      if(path.startsWith('/proof/'))return window.proofFixture
      if(path.startsWith('/home/'))return window.fixtureHome
      if(path==='/leaderboard')return Array.from({length:8},(_,i)=>({owner:'P'+(i+1)+'xyz',wins:60-i,best:3210}))
      if(path.startsWith('/week') && window.weekBoard)return window.weekBoard
      if(path.startsWith('/week'))return {n:2911,key:'Week',coinWen:[1000,500],soar:{board:'Board',rows:[{owner:'Runner1',points:230,entry:'Entry'}]}}
      throw Error('Offline')`,
              )
          if (id.endsWith('/online/sheet.ts'))
            return code.replace(
              '  if (node.dataset.phase',
              `  node.innerHTML=sheetHTML(id,[{label:'Hydra · tick',value:'1'.repeat(44),kind:'account'}]);return
    if (node.dataset.phase`,
            )
        },
      },
    ],
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))

  const base = 'http://127.0.0.1:' + server.address().port
  for (const [prefix, width, height] of [
    ['d', 1440, 900],
    ['p', 390, 844],
  ]) {
    browser = await launch()
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: prefix === 'p',
      isMobile: prefix === 'p',
      reducedMotion: 'reduce',
    })
    p.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    await p.route('**/*', (route) =>
      route
        .request()
        .url()
        .startsWith(base + '/')
        ? route.continue()
        : route.abort(),
    )
    await p.clock.setFixedTime(new Date(1100000))
    await p.goto(base + '/?' + (capture ? 'capture' : 'test'))
    await p.waitForFunction(() => !!window.show, null, { timeout: 30000 })
    if (evidence) {
      const harness = round32
        ? await import('./round32.mjs')
        : round30
          ? await import('./round30.mjs')
          : await import('./round28.mjs')
      await harness.capture(p, base, evidence, prefix, !!before)
      await browser.close()
      browser = undefined
      continue
    }
    async function shot(name, selector, limit = 25) {
      const words = await p.evaluate((selector) => {
        const roots = document.querySelectorAll(selector)
        if (!roots.length) throw Error('Missing ' + selector)
        const words = []
        for (const root of roots) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
          while (walker.nextNode()) {
            const node = walker.currentNode,
              el = node.parentElement
            if (
              !el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
              !node.textContent.trim()
            )
              continue
            const range = document.createRange()
            range.selectNodeContents(node)
            if (!range.getClientRects().length) continue
            words.push(
              ...(node.textContent.replace(/(\d)[kMB]\b/g, '$1').match(/\p{L}+(?:[’'-]\p{L}+)*/gu) ||
                []),
            )
          }
        }
        return words
      }, selector)
      console.log(prefix, name, words.length, words.slice(0, 24).join(' '))
      ;(counts[name] ??= {})[prefix] = words.length
      if (!before) {
        assert.ok(words.length > 0, 'No rendered text in ' + name)
        for (const tip of await p
          .locator(selector)
          .locator('[title]')
          .evaluateAll((nodes) => nodes.map((n) => n.title))) {
          if (tip && tip.split(/\s+/).length > 3) errors.push(name + ' tooltip: ' + tip)
        }
      }
      if (!before && words.length > limit) errors.push(name + ': ' + words.length + ' > ' + limit)
      if (capture) {
        await p.evaluate(async () => {
          await Promise.all(Array.from(document.images, (img) => img.decode().catch(() => {})))
          await document.fonts.ready
        })
        await p.waitForTimeout(name === 'reveal' || name === 'room-reveal' ? 900 : 180)
        const bytes = await p.screenshot({ type: 'png', timeout: 15000 })
        await sharp(bytes)
          .jpeg({ mozjpeg: true, quality: prefix === 'd' ? 36 : 48 })
          .toFile('../qa/round26/' + prefix + '-' + name + '.jpg')
      }
    }
    const show = (name) => p.evaluate((n) => window.show(n), name)
    for (const name of ['street', 'gate', 'lane', 'crash', 'base-play', 'busy']) {
      await show(name)
      await shot(name, '#hud,#moment,#toast', 12)
      if (name === 'street' && !before) {
        for (const selector of ['#guide', '#focusPrice']) {
          const bounds = await p.locator(selector).boundingBox()
          assert.ok(bounds && bounds.height >= 44, selector + ' touch target')
        }
        const feed = p.locator('#scoreLines>div')
        await p.evaluate(() => {
          window.feedEvent({ kind: 'collected', amount: 476 })
          window.feedEvent({ kind: 'drop', seconds: 9.8 })
        })
        assert.deepEqual(await feed.allTextContents(), ['Drop 10s', 'Collected +476'])
        await shot('credit', '#hud,#moment,#toast', 12)
        await p.evaluate(() => window.feedEvent({ kind: 'stolen', rate: 6 }))
        assert.deepEqual(await feed.allTextContents(), ['Stolen −6/s', 'Drop 10s'])
        await shot('loss', '#hud,#moment,#toast', 12)
      }
      if (name === 'busy' && !before) {
        assert.equal(await p.locator('#scoreLines>div').count(), 2)
        assert.equal(await p.locator('#moment').count(), 1)
        assert.equal(await p.locator('#focusPrice img').count(), 1)
        assert.equal(await p.locator('#radar svg>circle').count(), 9)
        assert.equal(await p.locator('.combat .joystick').isVisible(), prefix === 'p')
        assert.equal(await p.locator('.combat .shortcuts26').isVisible(), prefix === 'd')
        for (const text of await p.locator('#scoreLines>div').allTextContents())
          assert.ok((text.match(/\p{L}+/gu) || []).length <= 4)
        await p.waitForFunction(() => !document.querySelector('#scoreLines>div,#moment'), null, {
          timeout: 3500,
        })
      }
    }
    const modalNames =
      'home upgrade inventory skins item away cover send cycle gift menu settings display inputs bind help scores rules season local wars base book detail pawn swap confirm reveal market receipt share lockInfo restore pause'.split(
        ' ',
      )
    for (const name of modalNames) {
      if (before && ['rules', 'lockInfo', 'inventory', 'display', 'inputs'].includes(name)) continue
      await show(name)
      await shot(name, '#modal article')
    }
    await show('street')
    for (const key of 'play base scores market book detail exit inventory item pawn swapShop gift lockInfo cycleInfo rules reveal proof results'.split(
      ' ',
    )) {
      if (
        before &&
        ![
          'play',
          'base',
          'scores',
          'market',
          'book',
          'detail',
          'exit',
          'reveal',
          'proof',
          'results',
        ].includes(key)
      )
        continue
      await show('room-' + key)
      await shot(
        'room-' + key,
        { play: '#net-play', proof: '#proof', results: '#net-results' }[key] || '#net-overlay article',
        key === 'play' ? 12 : 25,
      )
    }
    await p.goto(base + '/?' + (capture ? 'capture' : 'test'))
    await p.waitForFunction(() => !!window.show)
    await show('title')
    await shot('title', '#opening')
    if (!before) {
      const shortcuts = await p.locator('#hero .shortcuts').boundingBox()
      assert.ok(shortcuts.x + shortcuts.width < width * 0.25, 'Title controls must stay at left')
    }
    for (const [k, n] of [
      ['base', 'my-base'],
      ['leaders', 'leaderboard'],
      ['weekly', 'week'],
      ['close', ''],
      ['wallet', 'wallet'],
    ]) {
      await p
        .locator('[data-go="' + k + '"]')
        .first()
        .evaluate((el) => el.click())
      if (n) await shot(n, '#dialog article')
      if (k === 'base' && !before) {
        await p.evaluate(() => {
          const h = window.fixtureHome
          h.inRoom = '11111111111111111111111111111111'
          h.claimSeq = 0
          h.pads.find((a) => a.creature).owned = true
          sessionStorage.removeItem('crasho.wallet')
          document.querySelector('#hero [data-go=base]').click()
        })
        const claim = p.locator('#dialog [data-claim]').first()
        await claim.evaluate((el) => {
          for (let parent = el.parentElement; parent; parent = parent.parentElement)
            if (parent instanceof HTMLDetailsElement) parent.open = true
        })
        assert.match(await p.locator('#dialog').innerText(), /Guest · this browser only/)
        await shot('guest-claim', '#dialog article')
      }
      if (k === 'weekly' && !before && existsSync('src/online/booking.ts')) {
        await p.locator('#dialog .hostHeist').click()
        await p.locator('#dialog [data-go=dismissNight]').waitFor({ timeout: 5000 })
        await shot('booking', '#dialog article')
        await p.locator('#dialog [data-go=dismissNight]').click()
        await p.locator('#hero [data-go=leaders]').evaluate((el) => el.click())
      }
    }
    {
      await p.locator('#dialog [data-go=disconnect]').evaluate((el) => el.click())
      await shot('disconnected', '#dialog article')
      await p.locator('#dialog [data-go=wallet]').evaluate((el) => el.click())
      await shot('pick-wallet', '#dialog article')
      await p.locator('#dialog [data-go=close]').evaluate((el) => el.click())
    }
    if (!before) {
      await p.evaluate(() => document.querySelector('#opening').classList.add('resting'))
      await p.locator('#launch26 [data-go=bots]').evaluate((el) => el.click())
      await shot('title-quota', '#dialog article')
    }
    await show('lobby')
    await shot('lobby', '#net-lobby')
    await p.locator('[data-go=connect]').evaluate((el) => el.click())
    await shot('connect', '#net-lobby')
    await p.evaluate(() => window.find26())
    await shot('finding', '#net-lobby')
    await p.evaluate(() => window.errors26(Error('Room failed: Offline')))
    await shot('failure', '#net-lobby')
    await p.evaluate(() => window.errors26(Error('sponsorship limit')))
    await shot('quota', '#net-lobby')
    await p.goto(base + '/?test')
    await p.waitForFunction(() => !!window.show)
    await show('replay')
    await shot('replay', 'main')
    await browser.close()
    browser = undefined
  }
  if (!evidence && (capture || before))
    writeFileSync(before ? '/tmp/before26.json' : '/tmp/after26.json', JSON.stringify(counts))
  assert.deepEqual(errors, [])
  if (evidence)
    console.log(
      round32
        ? 'Round 32A captured at both sizes'
        : round30
          ? 'Round 30A captured at both sizes'
          : 'Round 28 captured at both sizes',
    )
  else
    console.log(
      before ? 'Baseline measured' : 'Word budgets passed',
      Object.keys(counts).length,
      'screens × 2',
    )
} finally {
  await browser?.close()
  server.closeAllConnections()
  server.close()
  rmSync(root, { recursive: true, force: true })
}
