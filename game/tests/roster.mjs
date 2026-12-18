import { launch } from './browser.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const tag = process.argv[2] || 'after'
const url = process.env.GAME_URL || 'http://127.0.0.1:4185/'
const out = '../judge/'
const b = await launch()
const errors = []
try {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('pageerror', (m) => errors.push(m.message))
  await p.goto(url + '?replay&practice')
  await p.waitForFunction(() => !!window.lab)
  const report = await p.evaluate(
    async ({ skip, path }) => {
      const T = await import('/node_modules/.vite/deps/three.js')
      const { toy, rigId } = await import(path + 'toys.ts')
      const { animate, stageTime } = await import(path + 'acting.ts')
      const { levels, prepareLOD } = await import(path + 'lod.ts')
      await prepareLOD
      const scene = new T.Scene(),
        cam = new T.OrthographicCamera(-6.4, 6.4, 6.4, -6.4, 0.1, 30)
      const r = lab.view.renderer
      r.setPixelRatio(1)
      r.setSize(1024, 1024)
      cam.position.set(0, 0, 10)
      scene.background = new T.Color(0x352846)
      const sun = new T.DirectionalLight(0xffebce, 2.35)
      sun.position.set(-4, 6, 4)
      scene.add(sun, new T.HemisphereLight(0xe5eaff, 0xffdab3, 2.15))
      const tris = [],
        models = []
      for (let i = 0; i < 64; i++) {
        const src = toy(i + 1)
        if (i === 0) await src.material.map.image.decode()
        function verifyBadge(src, label) {
          const { uv, position } = src.geometry.attributes
          const pts = []
          for (let k = 0; k < uv.count; k++)
            if (uv.getY(k) > 0.36) pts.push(new T.Vector3().fromBufferAttribute(position, k))
          if (pts.length !== 96) throw new Error('Missing logo decal ' + (i + 1))
          const center = new T.Box3().setFromPoints(pts).getCenter(new T.Vector3())
          let occluded = 0
          for (const v of [center, ...pts.filter((_, j) => j % 12 === 1)]) {
            const start = new T.Vector3().lerpVectors(center, v, 0.72)
            start.z = 4
            const hit = new T.Raycaster(start, new T.Vector3(0, 0, -1)).intersectObject(src, false)[0]
            if (!hit || hit.uv.y < 0.36) occluded++
          }
          if (occluded && path === '/src/render/')
            throw Error(label + ' obstructed ' + (i + 1) + ' ' + occluded + '/9')
        }
        verifyBadge(src, 'playfield')
        if (skip) {
          const close = toy(i + 1, false, true)
          verifyBadge(close, 'turntable')
          close.geometry.dispose()
        }
        const list = [src, ...levels(src)]
        tris.push(list.map((m) => (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3))
        const obj = new T.InstancedMesh(src.geometry, src.material, 1)
        obj.setMatrixAt(0, new T.Matrix4())
        animate(obj).setXYZ(0, rigId(i + 1), i * 0.17, 0)
        obj.position.set(((i % 8) - 3.5) * 1.6, 5.02 - Math.floor(i / 8) * 1.6, 0)
        scene.add(obj)
        models.push({ obj, list })
      }
      const frames = [],
        grids = []
      for (let lod = 0; !skip && lod < 3; lod++) {
        for (const { obj, list } of models) {
          const a = obj.geometry.attributes.act
          obj.geometry = list[lod].geometry
          obj.geometry.setAttribute('act', a)
        }
        for (let i = -9; i < 48; i++) {
          await new Promise(requestAnimationFrame)
          if (i === 0) frames.push({ start: performance.now(), lod })
          stageTime.value = i / 30
          for (const { obj } of models) obj.rotation.y = Math.sin(i * 0.09) * 0.36
          r.render(scene, cam)
        }
        const row = frames.at(-1)
        row.fps = 48000 / (performance.now() - row.start)
        row.calls = r.info.render.calls
        row.triangles = r.info.render.triangles
        delete row.start
        grids.push(r.domElement.toDataURL().split(',')[1])
      }
      // Exercise both market branches outside the measured frames.
      for (const mood of [1, -1]) {
        for (const { obj, list } of models) {
          const a = obj.geometry.attributes.act
          obj.geometry = list[0].geometry
          a.setZ(0, mood)
          a.needsUpdate = true
        }
        stageTime.value += 0.33
        r.render(scene, cam)
      }
      return { frames, tris, grids }
    },
    { skip: tag === 'inspect', path: process.env.RENDER_PATH || '/src/render/' },
  )
  console.log(report.frames, errors)
  if (tag === 'after')
    for (const [i, g] of report.grids.entries())
      writeFileSync(out + 'v8-lod-' + i + '.png', Buffer.from(g, 'base64'))
  delete report.grids
  if (tag !== 'before') {
    assert(report.tris.every(([a, b, c]) => a <= 2600 && b <= 1100 && c <= 240))
    assert(report.frames.every((f) => f.calls === 64))
  }

  assert.deepEqual(errors, [])
  if (tag === 'after' || tag === 'inspect') {
    // Re-enter the actual practice collection after the isolated benchmark.
    await p.reload()
    await p.waitForFunction(() => !!window.lab)
    await p.evaluate(async () => {
      const { s, advance } = window.lab
      const { make } = await import('/src/game/state.ts')
      const player = s.ps[0]
      player.bag.push(make(s, 10))
      advance(3)
      player.seen = Array.from({ length: 64 }, (_, i) => i + 1)
    })
    await p.locator('[data-go="book"]:visible').first().click()
    await p.waitForSelector('[data-go="detail:1"]')
    if ((await p.locator('.grid .tile').count()) !== 64) throw new Error('Collection is missing a toy')
    await p.locator('[data-go="detail:1"]').first().click()
    await p.waitForSelector('#turntable canvas')
    await p.screenshot({ path: out + 'v8-collection.png' })

    mkdirSync(out + 'turntables', { recursive: true })
    await p.evaluate(async () => {
      // Keep cards and the renderer in sync, including the unlocked Insider slots.
      window.openSlot = (id) => document.querySelector('[data-go="detail:' + id + '"]').click()
    })
    for (let k = 1; k <= 64; k++) {
      const buf = await p.evaluate((k) => {
        if (k > 1) window.openSlot(k)
        const el = document.getElementById('turntable')
        if (+el.dataset.id !== k) throw Error('Wrong Collection slot ' + k)
        let now = 2 * Math.PI * 920 * (k + 200) + 186
        // Catch the two ephemeral copies at the widest point of their orbit.
        if (k === 57) now += ((0.5 - (((now / 1000 + 0.82) * 0.48) % 1)) * 1000) / 0.48
        // Capture between blinks, on the turntable's front pass.
        if ((now / 1000 + 0.82) % 3.72 < 0.14) now += 160
        window.lab.renderBook(now, false)
        return el.firstElementChild.toDataURL().split(',')[1]
      }, k)
      writeFileSync(
        out + 'turntables/' + String(k).padStart(2, '0') + '.png',
        Buffer.from(buf, 'base64'),
      )
    }
    assert.deepEqual(errors, [])
  }
  if (tag !== 'inspect')
    writeFileSync(out + 'v8-' + tag + '.json', JSON.stringify({ ...report, errors }, null, 2) + '\n')
} finally {
  await b.close()
}
