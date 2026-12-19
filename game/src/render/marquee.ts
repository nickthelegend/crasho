import * as T from 'three'
import { bearWave } from './candles'
import { building, tree, tower, ground, arrow } from './town'
import { toy, rigId } from './toys'
import { animate, stageTime } from './acting'
import { box, cyl, ring, ball, bake, solid, stamp, group, tube } from './kit'

// A real stretch of the town, staged from the plaza at sunset.
export function marquee() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.1, 165)
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  })
  document.querySelector('#world')!.append(renderer.domElement)
  scene.fog = new T.FogExp2(0xf27b89, 0.025)
  const sun = new T.DirectionalLight(0xffe1a7, 2.65),
    rim = new T.DirectionalLight(0xff80a9, 2.1)
  sun.position.set(-4, 7, 4)
  rim.position.set(1, 2, -6)
  scene.add(sun, rim, new T.HemisphereLight(0xf3dbff, 0xf8858d, 1.72))
  const blocks = new T.Group(),
    lanterns = new T.Group(),
    trees: number[][] = []
  ground(scene, 46, 121, -36, 0x7c5582, true)
  ground(scene, 15, 121, -36, 0x64416a)
  const neon = new T.MeshBasicMaterial({ vertexColors: true })
  const pal = [0xfd435c, 0x7748f5, 0xff8833, 0x159be8]
  for (let i = 0; i < 4; i++) {
    const poses: number[][] = []
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const k = i + j * 4
        poses.push([side * 14.2, 0, 6 - 8 * k, (-side * Math.PI) / 2])
      }
    stamp(scene, building(pal[i], i + 1), poses)
  }
  for (const side of [-1, 1]) {
    const watch = tower()
    watch.position.set(side * 9.2, 0, side < 0 ? -19 : -38)
    scene.add(watch)
    for (let j = 0; j < 10; j++) {
      const z = 6 - j * 8
      trees.push([side * 9.4, 0, z, 0, 1.26])
      box(blocks, j % 2 ? 0xff657d : 0xffdeb6, side * 7.6, 0.1, z, 1, 0.22, 8, 0.09)
      box(lanterns, 0xffbf77, side * 6.94, 0.08, z, 0.08, 0.04, 7.8)
      for (let i = 0; i < 3; i++)
        box(blocks, 0xffc9ad, side * 3.27, 0.023, z - i * 2.66, 0.1, 0.04, 1.28)
    }
    for (let j = 0; j < 6; j++) {
      const z = -3 - j * 10,
        x = side * 5.62,
        h = 4.55 + (j % 3)
      box(blocks, 0x00824e, x, h / 2, z, 2.54, h, 2.65, 0.26)
      box(lanterns, 0x00ee76, x, h / 2, z + 1.27, 2.36, h - 0.2, 0.24, 0.1)
      box(lanterns, 0xaaff66, x, h, z, 2.6, 0.24, 2.72, 0.12)
      box(blocks, 0x00783f, x + side * 1.02, h + 0.76, z - 0.92, 0.28, 1.64, 0.28, 0.09)
      ball(lanterns, 0xe3ff69, x + side * 1.02, h + 1.6, z - 0.92, 0.42)
      for (const a of [-1, 1])
        box(lanterns, 0xe2ff9f, x + a * 0.36, h * 0.66, z + 1.42, 0.93, 0.21, 0.06).rotation.z =
          -a * 0.69
      for (let i = 0; i < 4; i++)
        box(
          blocks,
          i % 2 ? 0x62f956 : 0x07b663,
          x - side * (2.75 - i * 0.44),
          0.47 + i * 0.94,
          z,
          0.53,
          0.91,
          2.28,
          0.08,
        )
    }
  }
  for (let j = 0; j < 7; j++) {
    const z = 2 - 11 * j
    arrow(blocks, 0, 0.06, z, 1.55)
    const pts = Array.from({ length: 27 }, (_, i) => [
      (i - 13) * 0.83,
      8.3 + 2.66 * ((i - 13) / 13) ** 2,
      z,
    ])
    tube(blocks, 0x351646, 0.039, pts, 6)
    for (const [i, [x, y]] of pts.entries()) {
      cyl(blocks, 0x391c48, x, y - 0.095, z, 0.055, 0.2)
      ball(lanterns, [0xfffcba, 0xffb044, 0xffcdd8][i % 3], x, y - 0.26, z, 0.21, 0.3, 0.21)
    }
  }
  for (let j = -13; j <= 13; j++) {
    const h = 3 + Math.sin(j * 3.5) * 2.2
    box(lanterns, 0xff342f, j * 0.84, h / 2, -54, 0.72, h, 0.8, 0.06)
    box(lanterns, 0xff7437, j * 0.84, h, -54, 0.11, 2, 0.12)
  }
  stamp(scene, tree(), trees)
  scene.add(bake(blocks, solid), bake(lanterns, neon))
  const lava = bearWave(scene, 19)
  const skyGlow = new T.PointLight(0xff4500, 330, 28)
  skyGlow.position.set(0, 4, -29)
  scene.add(skyGlow)
  const leads = [1, 15, 17, 28].map((id, i) => {
    const side = i % 2 ? 1 : -1
    const base = group(scene),
      g = new T.Group()
    cyl(g, 0x281a4a, 0, 0.21, 0, 2.08, 0.45, 2.21, 48)
    cyl(g, 0x784ed3, 0, 0.46, 0, 1.93, 0.17, 2.02, 48)
    ring(g, i % 2 ? 0x58ffb6 : 0xffc629, 0, 0.52, 0, 1.82, 0.088, 48).rotation.x = Math.PI / 2
    base.add(bake(g))
    const a = toy(id, false, i < 2),
      mesh = new T.InstancedMesh(a.geometry, a.material, 1)
    animate(mesh).setXYZ(0, rigId(id), i * 0.8, 0)
    mesh.setMatrixAt(0, new T.Matrix4())
    scene.add(mesh)
    return { side, base, mesh }
  })
  const coins = Array.from({ length: 14 }, (_, i) => {
    const g = new T.Group()
    cyl(g, 0xffb700, 0, 0, 0, 0.31, 0.1, 0.31, 18).rotation.x = Math.PI / 2
    ring(g, 0xffed61, 0, 0, 0.06, 0.25, 0.036, 18)
    box(g, 0xffee77, 0, 0, 0.07, 0.16, 0.16, 0.04).rotation.z = 0.785
    const m = bake(g)
    scene.add(m)
    return m
  })
  let sampleTime = 0,
    frames = 0,
    scale = 1
  let w = 0,
    h = 0
  return (t: number, dive: number) => {
    const phone = innerWidth < 750
    // Keep UI and lettering at native resolution even if the 3D backdrop
    // exceeds its frame budget on integrated GPUs or software WebGL.
    const pixelRatio = Math.min(devicePixelRatio, phone ? 1.16 : 1)
    if (w !== innerWidth || h !== innerHeight) {
      w = innerWidth
      h = innerHeight
      scale = 1
      sampleTime = t
      frames = 0
      renderer.setPixelRatio(pixelRatio)
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.fov = phone ? 60 : 46
      camera.updateProjectionMatrix()
    } else {
      frames++
      const elapsed = t - sampleTime
      if (elapsed >= 0.8 || elapsed < 0) {
        if (elapsed >= 0.8 && elapsed < 1.5 && frames / elapsed < 42 && scale > 0.7) {
          scale = Math.max(0.7, scale * Math.sqrt(frames / elapsed / 54))
          renderer.setPixelRatio(pixelRatio * scale)
        }
        sampleTime = t
        frames = 0
      }
    }
    const q = t % 12,
      phase = Math.max(0, Math.min(1, (q - 7.1) / 2.04))
    stageTime.value = t
    const show = Math.max(0, Math.min(1, (q - 7.1) / 0.88, (11.9 - q) / 0.85))
    const focus = show * show * (3 - 2 * show)
    const front = phase > 0 && q < 10.92 ? -48 + 45 * phase : null
    lava(t, front, -49, false, false, 1)
    camera.position.set(
      Math.sin(t * 0.41) * 0.22,
      5.18 + focus * (phone ? 2.7 : 2.1) + 0.08 * Math.sin(t * 0.78) - 2.8 * dive,
      13.6 + (phone ? 4 + focus * 1.45 : 0) - dive * 35,
    )
    camera.lookAt(0, 3.55 + focus * (phone ? -1.84 : 1.12) - dive * 2, -27 + focus * 26 - dive * 30)
    leads.forEach(({ side, base, mesh }, i) => {
      const far = i > 1
      const compact = phone && h <= 735 && camera.aspect < 0.8
      const z = far ? -10 : compact ? 4.0 : phone ? 7.72 : 1
      const x = side * (far ? 3.4 : compact ? 2.05 : phone ? 1.73 : Math.min(6.3, 3.48 * camera.aspect))
      const jump = Math.max(0, Math.min(1, (q - 7.26 + i * 0.08) / 1.17, (11.9 - q) / 0.92))
      const size = far ? 1.85 : compact ? 1.45 : phone ? 1.2 : 3.05
      const pedestal = compact && !far ? 3.78 : 0
      base.position.set(x, pedestal, z)
      base.scale.setScalar(size / 3.05)
      mesh.position.set(
        T.MathUtils.lerp(x, side * (phone ? 4.57 : 5.62), jump),
        ((0.54 * size) / 3.05 + pedestal) * (1 - jump) +
          0.135 * Math.sin(t * 3 + i) +
          jump * (far ? 5.61 : 4.61) +
          Math.sin(jump * Math.PI) * 2,
        T.MathUtils.lerp(z, far ? -12.5 : -2.5, jump),
      )
      mesh.rotation.set(
        0.04 * Math.cos(t * 2 + i),
        -side * 0.34 + 0.17 * Math.sin(t * 1.97 + i) + side * 1.7 * Math.sin(jump * Math.PI),
        0.07 * Math.cos(t * 2 + i),
      )
      mesh.scale.setScalar(size * (1 + (phone && !far ? 0.21 : -0.28) * jump))
    })
    coins.forEach((m, i) => {
      m.position.set(
        (i % 2 ? 1 : -1) * (3.96 + Math.sin(i * 4) * 1.67),
        1.7 + (i % 5) + 0.25 * Math.cos(t * 2 + i),
        -6.5 + (i % 4) * 1.85,
      )
      m.rotation.set(0.25, t * 1.65 + i * 2.9, 0.45)
    })
    skyGlow.position.z = front ?? -29
    camera.updateMatrixWorld()
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const child of scene.children) child.userData.clip?.(frustum, camera, 54)
    renderer.render(scene, camera)
  }
}
