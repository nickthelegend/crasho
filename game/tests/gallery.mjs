import { launch } from './browser.mjs'
import { mkdirSync } from 'node:fs'
mkdirSync('../qa/round2', { recursive: true })
const b = await launch()
try {
  const page = await b.newPage({ viewport: { width: 1680, height: 1680 } })
  page.on('pageerror', console.error)
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 500))
  })
  await page.goto((process.env.GAME_URL || 'http://127.0.0.1:5173/') + '?replay')
  await page.waitForFunction(() => !!window.lab, null, { timeout: 15000 })
  await page.evaluate(async () => {
    const T = await import('/node_modules/.vite/deps/three.js'),
      { toy } = await import('/src/render/toys.ts')
    const r = lab.view.renderer,
      scene = new T.Scene(),
      cam = new T.OrthographicCamera(-6.4, 6.4, 6.4, -6.4, 0.1, 30)
    cam.position.set(0, 0, 10)
    scene.background = new T.Color(0xdbe2fa)
    const sun = new T.DirectionalLight(0xffefdc, 2.47)
    sun.position.set(-4, 6, 4)
    scene.add(sun, new T.HemisphereLight(0xe5eaff, 0xffdab3, 2.2))
    for (let i = 0; i < 64; i++) {
      const m = toy(i + 1)
      const { uv, position } = m.geometry.attributes
      const pts = []
      for (let k = 0; k < uv.count; k++)
        if (uv.getY(k) > 0.36) pts.push(new T.Vector3().fromBufferAttribute(position, k))
      if (pts.length !== 96) throw new Error('Missing logo decal ' + (i + 1))
      const center = new T.Box3().setFromPoints(pts).getCenter(new T.Vector3())
      let occluded = 0
      for (const v of [center, ...pts.filter((_, j) => j % 12 === 1)]) {
        const start = new T.Vector3().lerpVectors(center, v, 0.72)
        start.z = 4
        const hit = new T.Raycaster(start, new T.Vector3(0, 0, -1)).intersectObject(m, false)[0]
        if (!hit || hit.uv.y < 0.36) occluded++
      }
      if (occluded) throw Error('Obstructed ' + (i + 1) + ' ' + occluded + '/9')
      scene.add(m)
      m.position.set(((i % 8) - 3.5) * 1.6, 5.03 - Math.floor(i / 8) * 1.6, 0)
    }
    const tex = scene.children.at(-1).material.map
    if (tex.image) await tex.image.decode()
    r.setSize(1680, 1680)
    r.render(scene, cam)
    document.getElementById('ui').remove()
  })
  await page.screenshot({ path: '../qa/round2/toys-64.png' })
} finally {
  await b.close()
}
