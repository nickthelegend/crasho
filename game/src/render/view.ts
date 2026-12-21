import { fitSigns } from './sightline'
import { focusGoal } from '../ui/hud'
import { protectSurface, padMarkers, auras, framePad, dropHeight, armFade } from './payoff'
import { measureLane, fadeLabels } from '../ui/lane'
import { dropBeam } from '../render/airdrop'
import { holdView, keepRunnerInFrame, springArm, stackLift } from './boom'
import { MAP, rules } from '@crasho/sdk'
import { store } from '../save'
import { bearWave } from './candles'
import { storey, holdTicks } from '../game/home'
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { C, PI, bake, canvasMap, cyl, put, ring } from './kit'
import { runner } from './runner'
import { animate, stageTime } from './acting'
import { levels } from './lod'
import { toy, rigId } from './toys'
import { town } from './town'
import {
  preferred,
  reserved,
  cast,
  visibleTo,
  dist,
  home,
  lot,
  names,
  pad,
  point,
  rate,
  side,
  amt,
  type Point,
  type State,
  type Item,
} from '../game/state'
import { front, clamp, nearDeck, safe, refuge, groundedHeight, context } from '../game/physics'
import { mood } from '../market/oracle'
import { short } from '../ui/format'
export type Options = { low: boolean; reduce: boolean; shake: boolean; overview?: boolean }
function disc() {
  const g = new T.Group()
  cyl(g, 0x3c3256, 0, 0.044, 0, 0.789, 0.088)
  cyl(g, 0x786886, 0, 0.1, 0, 0.752, 0.059)
  ring(g, 0xc6ff4e, 0, 0.141, 0, 0.699, 0.056, 22).rotation.x = PI / 2
  return bake(g)
}
function pool(world: T.Scene, m: T.Mesh, n: number) {
  const mesh = put(world, new T.InstancedMesh(m.geometry, m.material, n))
  mesh.frustumCulled = false
  mesh.count = 0
  const tmp = new T.Object3D(),
    tint = new T.Color()
  return {
    mesh,
    add(x: number, y: number, z: number, a = 0, w = 1, h = w, d = w, rx = 0, rz = 0, color?: number) {
      if (mesh.count >= n) return
      tmp.position.set(x, y, z)
      tmp.scale.set(w, h, d)
      tmp.rotation.set(rx, a, rz, 'YXZ')
      tmp.updateMatrix()
      if (color !== undefined) mesh.setColorAt(mesh.count, tint.setHex(color))
      mesh.setMatrixAt(mesh.count++, tmp.matrix)
    },
  }
}
export function createView() {
  const renderer = new T.WebGLRenderer({
    // MSAA is fixed when WebGL creates its drawing buffer. Avoid the four
    // samples per pixel on Auto even after it has stepped down to Low.
    antialias: innerWidth >= 768 && store.prefs.quality === 'High',
    alpha: false,
    stencil: true,
    powerPreference: 'high-performance',
  })
  const canvas = renderer.domElement
  document.querySelector('#world')!.append(canvas)
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 0.08, 340)
  world.background = new T.Color(0x96ddff)
  world.fog = new T.Fog(0xa6e1ff, 38, 155)
  renderer.outputColorSpace = T.SRGBColorSpace
  const sun = put(world, new T.DirectionalLight(0xffe1b0, 2.4), -4, 6, 3)
  world.add(new T.HemisphereLight(0xc1e7ff, 0xffca9f, 1.64))
  const pm = new T.PMREMGenerator(renderer),
    env = new RoomEnvironment()
  world.environment = pm.fromScene(env, 0.04).texture
  world.environmentIntensity = 0.62
  pm.dispose()
  env.dispose()
  const updateTown = town(world),
    markers = padMarkers(world),
    glow = auras(world)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  sun.castShadow = true
  const shadowSize = innerWidth >= 768 && store.prefs.quality !== 'High' ? 768 : 1024
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 104 })
  sun.shadow.normalBias = 0.036
  sun.shadow.bias = -0.0005
  sun.shadow.intensity = 0.72
  world.add(sun.target)
  world.traverse((m) => {
    if (m instanceof T.Mesh && !m.material.isShaderMaterial) {
      m.receiveShadow = true
      m.castShadow = !(m.geometry instanceof T.PlaneGeometry)
    }
  })
  const frustum = new T.Frustum(),
    clipMatrix = new T.Matrix4(),
    testSphere = new T.Sphere(new T.Vector3(), 1.6)
  const scenery: Array<(f: T.Frustum, c: T.Camera, r: number) => void> = []
  world.traverse((m) => {
    if (m.userData.clip) scenery.push(m.userData.clip)
  })
  const inside = (x: number, y: number, z: number) => {
    testSphere.center.set(x, y, z)
    return frustum.intersectsSphere(testSphere)
  }
  const players = names.map((_, i) => {
    const m = runner(i)
    world.add(m.root)
    return m
  })
  for (const player of players) player.root.traverse((m) => (m.castShadow = true))
  const toys = cast.slice(1).map((_, j) => pool(world, toy(j + 1), 112)),
    special = [pool(world, toy(16, true), 4), pool(world, toy(17, true), 4)]
  const lod = toys.map((m) => levels(m.mesh).map((l) => pool(world, l, 112)))
  const rigs = new Map([...toys, ...lod.flat(), ...special].map((o) => [o, animate(o.mesh)]))
  const props = pool(world, disc(), 160)
  props.mesh.material = (props.mesh.material as T.Material).clone()
  protectSurface(props.mesh, true)
  props.mesh.castShadow = true
  toys.forEach((o) => (o.mesh.castShadow = true))
  const coin = pool(
    world,
    new T.Mesh(
      new T.CylinderGeometry(0.16, 0.16, 0.058, 12),
      new T.MeshStandardMaterial({ color: C.gold, roughness: 0.24, metalness: 0.43 }),
    ),
    470,
  )
  const halo = pool(
    world,
    new T.Mesh(new T.TorusGeometry(0.59, 0.034, 5, 24), new T.MeshBasicMaterial()),
    200,
  )
  const { ctx, map } = canvasMap(64, 64),
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 31)
  grad.addColorStop(0, '#2a102ab0')
  grad.addColorStop(0.56, '#2a102a87')
  grad.addColorStop(1, '#2a102a00')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const shadow = pool(
    world,
    new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    ),
    190,
  )
  const spark = pool(world, new T.Mesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial()), 500)
  const beam = dropBeam(world)
  const halfWidth = MAP.streetHalfWidth / 10
  const wave = bearWave(world, 2 * halfWidth)
  const pools = [...toys, ...lod.flat(), ...special, props, coin, halo, shadow, spark]
  const fx: {
    x: number
    y: number
    z: number
    v: number
    w: number
    c: number
    end: number
    dur: number
  }[] = []
  let shakeEnd = 0,
    shakeSize = 0,
    focus = new T.Vector3(),
    first = true,
    aspect = '',
    lastLabels = '',
    lastTime = 0
  const collision = springArm(
    Array.from({ length: 8 }, (_, i) => [side(i) * 23, -home(i).d]),
    true,
  )
  const boomOffset = new T.Vector3()
  const nearDrops: State['stock'] = []
  const labels = document.getElementById('labels')!,
    proj = new T.Vector3(),
    eye = new T.Vector3()
  let pressure = 0,
    qualityScale = 1
  let html = '',
    lastLabelTime = -1,
    refreshLabels = true
  const labelRects: number[][] = []
  function label(pt: Point, y: number, text: string, cls: string, action = '', wide = 110) {
    if (!refreshLabels) return
    proj.set(pt.x, y, -pt.d).project(cam)
    if (Math.abs(proj.x) > 1 || Math.abs(proj.y) > 1 || proj.z > 1 || proj.z < 0) return
    const x = Math.round(((proj.x + 1) * innerWidth) / 2),
      h = Math.round(((1 - proj.y) * innerHeight) / 2)
    if (
      x < wide * 0.65 ||
      x > innerWidth - wide * 0.65 ||
      h < (innerWidth < 768 ? 292 : 106) ||
      h > innerHeight - 80
    )
      return
    if (
      cls !== 'refuge' &&
      Math.abs(x - innerWidth / 2) < wide / 2 + 40 &&
      h > innerHeight * 0.4 &&
      h < innerHeight * 0.675
    )
      return
    if (labelRects.some(([a, b, w]) => Math.abs(x - a) < (wide + w) / 2 && Math.abs(h - b) < 57)) return
    labelRects.push([x, h, wide])
    html +=
      '<div class="float ' +
      cls +
      '" style="left:' +
      x +
      'px;top:' +
      h +
      'px" ' +
      (action ? 'data-go="' + action + '"' : '') +
      '>' +
      text +
      '</div>'
  }
  function burst(pt: Point, y: number, n: number, c: number, clock: number) {
    for (let j = 0; j < n; j++)
      fx.push({
        x: pt.x,
        y,
        z: -pt.d,
        v: Math.random() * 6.28,
        w: 1 + Math.random() * 2,
        c: c || [C.red, C.lime, C.sky, C.yellow, C.violet][j % 5],
        end: clock + (c ? 0.6 : 1.8),
        dur: c ? 0.6 : 1.8,
      })
  }
  function draw(s: State, t: number, yaw: number, pitch: number, opt: Options, title = false) {
    const p = s.ps[0],
      phone = innerWidth < 768
    const falling = !title && p.stun > s.t && p.stun - s.t >= 56 && p.impact !== undefined
    const subject = falling ? p.impact : p,
      sy = falling ? p.impactY : p.y
    // Keep UI native. Lower only the 3D buffer after sustained slow presentation.
    if (!title && opt.low && lastTime) {
      const frame = t - lastTime
      pressure = clamp(pressure + (frame > 0.038 ? 1 : frame < 0.028 ? -0.25 : 0), 0, 28)
      if (pressure >= 9) qualityScale = phone ? 0.79 : 0.64
      if (!pressure) qualityScale = 1
    } else {
      pressure = 0
      qualityScale = 1
    }
    const size = innerWidth + '-' + innerHeight + '-' + opt.low + '-' + qualityScale
    if (aspect !== size) {
      renderer.setPixelRatio(
        opt.low ? Math.min(1, devicePixelRatio) * qualityScale : Math.min(1.5, devicePixelRatio),
      )
      renderer.setSize(innerWidth, innerHeight)
      cam.aspect = innerWidth / innerHeight
      aspect = size
    }
    stageTime.value = opt.reduce ? 0 : t
    for (const a of pools) a.mesh.count = 0
    const dt = clamp(t - lastTime, 0, 0.1)
    lastTime = t
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw),
      stack = stackLift(p.bag.length),
      boom = (phone ? 9.6 : 8.6) + stack * 0.75
    eye.set(subject.x + dx * 0.6, sy + 1.25 + stack * 0.32, -subject.d + dz * 0.6)
    // At the blue stripe the default sightline runs straight down the row of
    // gate posts. Move the shoulder into the aisle before testing the spring
    // arm so an escaping runner's sack doesn't fill the screen at each gate.
    if (!title && p.d < 0 && !falling) {
      const lane = 1 - T.MathUtils.smoothstep(Math.abs(Math.abs(eye.x) - 15.13), 0.32, 1.85)
      const parallel = 1 - T.MathUtils.smoothstep(Math.abs(dx), 0.06, 0.4)
      eye.x -= Math.sign(eye.x) * 1.15 * lane * parallel
    }
    if (title) {
      const d = opt.reduce ? 14 : 12 + ((t * 5) % 157)
      cam.position.set(5 * Math.sin(t * 0.34), 8 + Math.sin(t * 0.54), -d + 14)
      cam.lookAt(0, 2, -d - 6)
      cam.fov = 53
      first = true
    } else {
      if (first || opt.reduce || focus.distanceTo(eye) > 6) focus.copy(eye)
      else focus.lerp(eye, 1 - Math.pow(0.5, dt / 0.075))
      first = false
      cam.position
        .copy(focus)
        .add(
          boomOffset
            .set(-dx * Math.cos(pitch), Math.sin(pitch), -dz * Math.cos(pitch))
            .multiplyScalar(boom),
        )
      if (lot(p) >= 0) {
        cam.position.x = clamp(cam.position.x, -30.39, 30.39)
        const door = -home(lot(p)).d
        cam.position.z = clamp(cam.position.z, door - 4.53, door + 4.53)
        cam.position.y = Math.min(cam.position.y, 4.05 + p.y + stack)
      }
      if (p.d < 0 && Math.abs(p.x) > 12.2 && Math.abs(p.x) <= 15 && Math.abs(cam.position.x) > 15) {
        cam.position.x = clamp(cam.position.x, -18.7, 18.7)
        cam.position.z = clamp(cam.position.z, -p.d - 3.33, -p.d + 3.33)
      }
      if (p.d > 0) cam.position.x = clamp(cam.position.x, -halfWidth + 0.1, halfWidth - 0.1)
      if (p.d >= 0 && Math.abs(cam.position.x) > 4 && Math.abs(p.x) < 4)
        cam.position.y += Math.min(3, (Math.abs(cam.position.x) - 4) * 0.8)
      if (p.d >= 0 && p.d < 240 && cam.position.z < -239.6) cam.position.z = -239.6
      if (!opt.reduce && opt.shake && t < shakeEnd) cam.position.x += Math.sin(t * 107) * shakeSize
      if (p.d >= 0 && Math.abs(p.x) > 4 && Math.abs(nearDeck(p.d) - p.d) > 3) {
        cam.position.x = clamp(cam.position.x, -halfWidth + 3.75, halfWidth - 3.75)
        cam.position.y = Math.max(cam.position.y, sy + 4.6)
      }
      // Keep the crest of the approaching candles in frame, fading the
      // extra headroom when looking away or once the wave has passed.
      const gap = front(s) - p.d
      const lift =
        s.wave.active && !opt.reduce && !falling
          ? clamp((82 - gap) / 32, 0, 1) * clamp(gap / 12, 0, 1) * clamp(-dz * 2, 0, 1)
          : 0
      cam.position.y += stack * 0.65
      collision(focus, cam.position, dt, (i) => s.ps[i].up[2], phone)
      cam.lookAt(focus.x, focus.y + lift * (phone ? 1.65 : 1.4), focus.z)
      cam.fov = phone ? 65 : 58
    }
    if (opt.overview && !title) {
      cam.position.set(phone ? 1 : -5, phone ? 12 : 11.8, 13.8)
      cam.lookAt(-23, phone ? 6.5 : 5.8, 6)
    }
    const held = p.hold && s.ps[p.hold.victim].items.find((a) => a.uid === p.hold?.uid)
    let hideThief = false
    if (held && p.hold && !title && !opt.overview) {
      const q = pad(p.hold.victim, held.slot)
      hideThief = holdView(
        cam,
        p.x,
        -p.d,
        q.x,
        -q.d,
        p.y,
        opt.reduce ? 1 : Math.min(1, (s.t - p.hold.start) / 14),
      )
    }
    if (!held && !title && !opt.overview && !s.wave.active) {
      const action = context(s, p)
      const target =
        action.verb === 'Grab' && action.id ? s.stock.find((o) => o.item.uid === action.id) : undefined
      if (target)
        hideThief = holdView(
          cam,
          p.x,
          -p.d,
          target.x,
          -target.d,
          p.y,
          opt.reduce ? 1 : Math.min(1, (2.1 - dist(p, target)) * 1.8),
        )
    }
    measureLane()
    cam.updateProjectionMatrix()
    const reveal = framePad(
      cam,
      (j) => {
        const pt = pad(0, j)
        return [pt.x, 1.22 + storey * rules.floorOf(j), -pt.d]
      },
      !!(opt.reduce || title || opt.overview || held),
      (j) =>
        p.items.some((a) => a.slot === j) &&
        (lot(p) !== 0 || rules.floorOf(j) <= Math.floor(p.floor + 0.02)),
    )
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    if (!held && !title && !opt.overview && reveal < 0) keepRunnerInFrame(cam, p.x, p.y + 1.1, -p.d)
    fitSigns(world, cam)
    glow.reset()
    armFade(cam, p.x, p.y + 1.1, -p.d, !!(title || opt.overview))
    sun.castShadow = !opt.low
    renderer.shadowMap.enabled = !opt.low
    const px = title ? cam.position.x : p.x,
      pz = title ? cam.position.z : -p.d
    sun.position.set(px - 24, 36, pz + 18)
    sun.target.position.set(px, 0, pz)
    const houses = updateTown(s, cam, !!opt.overview, opt.reduce)
    markers(
      !title && !!p.bag.length && dist(home(0), p) < 19,
      preferred(s, p),
      (j) =>
        j < rules.padCap(p.up[2]) &&
        !reserved(s, p, j) &&
        rules.floorOf(j) <= Math.floor(p.floor + 0.02),
      (j) => {
        const q = pad(0, j)
        return [q.x, houses[0].height(rules.floorOf(j)) + 0.51, -q.d]
      },
      t,
      opt.reduce,
      (j) => !title && !held && dist(home(0), p) < 19 && p.items.some((a) => a.slot === j),
    )
    frustum.setFromProjectionMatrix(
      clipMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    for (const clip of scenery) clip(frustum, cam, opt.low ? 46 : 105)
    ;(world.fog as T.Fog).near = opt.low ? 30 : 44
    ;(world.fog as T.Fog).far = opt.low ? 74 : 133
    const centre = title ? point(cam.position.x, -cam.position.z) : subject
    const range = opt.low ? 28 : 51
    html = ''
    // Cap DOM replacement while panning. Keep phone, replay, and instant
    // redraws (including settings and overview changes) synchronous.
    refreshLabels = phone || title || t <= lastLabelTime || t - lastLabelTime >= 1 / 30 || !!opt.overview
    if (refreshLabels) lastLabelTime = t
    labelRects.length = 0
    function toyAt(a: Item, x: number, y: number, d: number, yaw: number, w: number, body?: number) {
      const k = rigId(a.k),
        mod = opt.reduce ? 0 : 1,
        phase = t * 3.49 + a.uid * 1.81
      const moodNow = mood(s.feed[cast[a.k].coin]),
        pump = moodNow > 1,
        dump = moodNow < 1
      const bounce = mod * (0.024 * Math.sin(phase) + (pump ? 0.2 : 0) * Math.abs(Math.sin(phase * 1.4)))
      const tilt = mod * (k === 2 ? 0.147 : k === 7 ? 0.111 : 0.051) * Math.sin(phase * 0.72)
      const h = w * (1 + mod * 0.029 * Math.sin(phase) - (dump ? 0.12 : 0))
      if (body === undefined) shadow.add(x, y + 0.013, -d, 0, w * 1.34, 1.12 * w, 1, -PI / 2)
      const pose = pump && [2, 47].includes(k) ? t * 3 * mod : 0
      const range = Math.hypot(x - centre.x, d - centre.d)
      const model = a.edition
        ? special[a.k - 16]
        : range > (opt.low ? 18 : 30)
          ? lod[a.k - 1][1]
          : range > (opt.low ? 7 : 12)
            ? lod[a.k - 1][0]
            : toys[a.k - 1]
      const squash = dump && [5, 16, 41, 55, 61].includes(k) ? 0.71 : 1
      const length = k === 47 ? 1 + 0.12 * Math.sin(phase) * mod : 1
      const angle = k === 39 && pump ? 0.09 * Math.sin(phase) * mod : 0
      const lift = k === 34 ? 0.1 * Math.abs(Math.sin(phase)) * mod : 0
      const roll = k === 43 ? tilt * 2.1 : tilt
      rigs.get(model)!.setXYZ(model.mesh.count, k, (a.uid % 117) * 0.91, pump ? 1 : dump ? -1 : 0)
      model.add(
        x,
        y + Math.max(0, bounce) + lift,
        -d,
        yaw + pose,
        w,
        h * squash * (k === 48 && pump ? 1.22 : 1),
        w * length,
        angle,
        roll,
        k === 48 && dump ? 0x372642 : 0xffffff,
      )
      if (cast[a.k].tier >= 4 && body === undefined && range < 17) {
        const hue = [0xff3985, 0x23eada, 0x64ff64, 0xffef98][cast[a.k].tier - 4]
        for (let i = 0; i < 6; i++) {
          const r = (i / 6) * PI * 2 + mod * t * 1.4
          spark.add(
            x + 0.71 * Math.cos(r),
            y + 0.54 + 0.41 * Math.sin(r * 2 + t * mod),
            -d + 0.71 * Math.sin(r),
            r,
            0.047,
            0.12,
            0.047,
            0,
            0,
            hue,
          )
        }
      }
      if (k === 1 && pump)
        for (let j = 0; j < 4; j++)
          spark.add(
            x + 0.19 * (j % 2 ? 1 : -1),
            y + 0.05 + j * 0.07,
            -d - 0.19,
            0,
            0.067,
            0.14,
            0.058,
            0,
            0,
            C.red,
          )
      if ((k === 10 && pump) || (k === 8 && dump))
        for (let j = 0; j < 5; j++)
          spark.add(
            x + (j - 2) * 0.19,
            y + 0.56 - ((t + j * 0.18) % 0.58),
            -d + 0.09,
            0,
            0.032,
            0.064,
            0.032,
            0,
            0,
            C.honey,
          )
      if (a.from >= 0) {
        for (let j = 0; j < 2; j++)
          halo.add(x, y + 0.23 + j * 0.23, -d, t, 0.93, 0.93, 1, PI / 2, 0.13 * j, 0xff29af)
        for (let j = 0; j < 5; j++)
          spark.add(
            x - 0.12 * j * Math.sin(yaw),
            y + 0.3 + 0.11 * Math.sin(j + t * 12),
            -d - j * 0.12 * Math.cos(yaw),
            0,
            0.055,
            0.064,
            0.055,
            0,
            0,
            0xff29af,
          )
      }
      if (pump || dump)
        for (let j = 0; j < (pump ? 5 : 3); j++)
          spark.add(
            x + 0.54 * Math.cos(j * 3 + t),
            y + (pump ? 0.32 + ((t + j * 0.21) % 1) : 1.41 - ((t + j * 0.28) % 1)),
            -d + 0.5 * Math.sin(j * 3 + t),
            0,
            0.047,
            pump ? 0.072 : 0.115,
            0.047,
            0,
            0,
            pump ? C.green : C.sky,
          )
    }
    const alarm = !title && s.wave.active && p.d >= 0
    const target = context(s, p),
      aim = !title ? focusGoal(s)[0] : null
    if (alarm && !safe(s, p)) {
      const { d, x } = refuge(p)
      for (const j of [Math.sign(x)]) {
        for (let n = 0; n < 10; n++) {
          const x = 4.2 + n * 0.63,
            y = groundedHeight(s, point(x, d)) + 0.52
          halo.add(j * x, y, -d, 0, 0.41, 0.41, 0.41, Math.PI / 2, -j * 0.64, 0x94ff31)
        }
      }
    }
    beam.visible = false
    nearDrops.length = 0
    let nearest: State['stock'][number] | undefined,
      closest = 12
    for (const list of [s.stock, s.loose])
      for (const o of list) {
        if (
          p.ground &&
          p.y < 0.65 &&
          p.bag.length <= p.up[1] &&
          (o.d >= 0 || list === s.stock) &&
          visibleTo(p, o) &&
          (!o.landing || o.landing <= s.t) &&
          (s.gate > s.t || o.d >= 240 === p.d >= 240) &&
          dist(o, p) <= closest
        ) {
          nearest = o
          closest = dist(o, p)
        }
        if (
          Math.abs(o.d - centre.d) <= range &&
          dist(o, centre) <= range &&
          inside(o.x, 1, -o.d) &&
          visibleTo(centre, o)
        )
          nearDrops.push(o)
      }
    nearDrops.sort((a, b) => dist(a, centre) - dist(b, centre))
    for (const b of s.ps) {
      const i = b.i,
        distB = dist(b, centre),
        m = players[i],
        h = home(i)
      m.root.visible =
        (!i && falling) || (distB < range && b.stun <= s.t && (!i || distB > 1.18 || title))

      m.root.rotation.z = 0
      if (i && !inside(b.x, b.y + 1.1, -b.d)) m.root.visible = false
      if (m.root.visible) {
        const moving = Math.min(1, Math.hypot(b.vx, b.vd) / 5)
        m.root.position.set(b.x, b.y + 0.03, -b.d)
        if (!i && hideThief)
          m.root.position.addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), -1.16)
        m.root.rotation.y = PI - b.yaw
        if (!i && falling) {
          const k = (72 - b.stun + s.t) / 16
          m.root.position.set(subject.x, sy + Math.sin(k * PI) * 3.05, -subject.d + 2 * k)
          m.root.rotation.z = k * 3
        }
        const hauling = b.bag.some((a) => a.from >= 0)
        m.bag.visible = hauling && !b.bag.length
        m.root.rotation.order = 'YXZ'
        m.root.rotation.x = hauling ? 0.28 : 0
        m.pose(t * (moving ? (hauling ? 9 : 12) : 3) + i, moving, !!b.vy, b.bag.length > 0, t)
        shadow.add(b.x, b.ground ? b.y + 0.061 : 0.042, -b.d, 0, 1.29, 0.94, 1, -PI / 2)
        if (!i && !falling) halo.add(b.x, b.y + 0.075, -b.d, 0, 0.97, 0.97, 1, PI / 2, 0, 0xffffff)
        if (b.bag.length) {
          // One-hand carry: the toy sits in the right hand; extra toys stack on it.
          m.root.updateMatrixWorld(true)
          const hand = m.grip.getWorldPosition(new T.Vector3())
          b.bag.forEach((a, j) =>
            toyAt(a, hand.x, hand.y - 0.05 + 0.5 * j, -hand.z, Math.PI - b.yaw + PI, 0.5, i),
          )
        }
      }
      if (dist(h, centre) > range) continue
      const own = i === 0
      if (opt.overview && !own) continue
      const cut =
        !opt.overview && side(i) * p.x > 18 && Math.abs(p.d - h.d) < 5 ? Math.floor(p.floor + 0.02) : 2
      for (let j = 0; j < Math.min(14, Math.floor(amt(b.pile) / 50)); j++)
        coin.add(h.x, 0.094 + 0.063 * j, -h.d, 0, 1.6, 1, 1.6)
      for (let j = 0; j < rules.padCap(Math.min(cut, b.up[2])); j++) {
        const pt = pad(i, j)
        halo.add(
          pt.x,
          0.47 + houses[i].height(rules.floorOf(j)),
          -pt.d,
          0,
          1.42,
          1.42,
          1,
          PI / 2,
          0,
          C.lime,
        )
      }
      for (const a of b.items) {
        if (a.slot < 0 || rules.floorOf(a.slot) > cut) continue
        const q = pad(i, a.slot),
          lift = houses[i].height(rules.floorOf(a.slot))
        if (dist(q, centre) > range || !inside(q.x, lift + 0.8, -q.d)) continue
        const mult = mood(s.feed[cast[a.k].coin])
        glow.add(q.x, 0.51 + lift, -q.d, mult)
        toyAt(
          a,
          q.x,
          0.5 + lift + (own && a.slot === reveal ? dropHeight() : 0),
          q.d,
          held === a || (own && a.slot === reveal)
            ? Math.atan2(cam.position.x - q.x, cam.position.z + q.d)
            : (-side(i) * PI) / 2,
          1,
        )
        if (target.id === a.uid || (aim && dist(aim, q) < 0.1))
          label(
            q,
            2.14 + lift,
            '<i class="pip tier' +
              cast[a.k].tier +
              '"></i>' +
              short(rate(s, p, own ? a : { ...a, slot: 0 })) +
              ' /s',
            'cash',
            own ? 'item:' + a.uid : 'base:' + i,
            88,
          )
        const k = ((t + a.uid * 0.215) % 1) / 0.65
        if (k < 1 && dist(q, centre) < 24 && (dist(h, p) > 1 || k < 0.68))
          coin.add(
            q.x + (h.x - q.x) * k,
            (1.42 + lift) * (1 - k) + Math.sin(k * PI) * 1.55 + 0.322,
            -q.d + (q.d - h.d) * k,
            t * 5,
            1,
            1,
            1,
            PI / 2,
          )
      }
    }
    for (const o of nearDrops) {
      const a = o.item
      const left = Math.max(0, ((o.landing || 0) - s.t) / 60)
      if (o.landing) {
        beam.visible = true
        beam.position.set(o.x, 9, -o.d)
      }
      const loose = o.owner >= 0,
        y = loose
          ? Math.max(0, Math.sin(Math.min(1, (s.t - o.start) / 36) * PI) * 4)
          : 0.157 + left * 1.3
      if (!loose && !o.landing && cast[a.k].tier <= 4) props.add(o.x, 0.014, -o.d)
      if (!title && target.verb === 'Grab' && target.id === a.uid) {
        const size = 1.72 + (opt.reduce ? 0 : 0.12 * Math.sin(t * 8))
        halo.add(o.x, 0.209, -o.d, 0, size, size, 1, PI / 2, 0, 0xfff039)
      }
      const mult = mood(s.feed[cast[a.k].coin])
      glow.add(o.x, y, -o.d, mult)
      toyAt(a, o.x, y, o.d, Math.atan2(centre.x - o.x, o.d - centre.d), 1)
      if (!title && !left && (o === nearest || o === aim))
        label(
          o,
          y + 1.55,
          '<i class="pip tier' + cast[a.k].tier + '"></i>' + short(cast[a.k].base * mult) + ' /s',
          'drop',
          'pin:' + a.k,
          88,
        )
    }
    if (!title) {
      const hold = p.hold
      if (hold) {
        const v = s.ps[hold.victim],
          a = v.items.find((a) => a.uid === hold.uid)
        if (a) {
          const q = pad(v.i, a.slot)
          for (let j = 0; j < Math.ceil((30 * (s.t - hold.start)) / holdTicks(a.slot)); j++) {
            const theta = (j * PI) / 15
            spark.add(
              q.x + 0.99 * Math.cos(theta),
              0.5 + storey * rules.floorOf(a.slot),
              -q.d + 0.99 * Math.sin(theta),
              0,
              0.091,
              0.095,
              0.091,
              0,
              0,
              0xff27bb,
            )
          }
        }
      }
      if ((hold || p.bag.length) && !alarm) {
        const l = lot(p),
          goal = l > 0 ? home(l) : p.d >= 0 ? point(-2, -1) : home(0),
          d = dist(p, goal)
        for (let i = 0; i < Math.min(15, d / 0.85); i++) {
          const v = ((i + ((t * 1.74) % 1)) * 0.85) / Math.max(0.001, d)
          spark.add(
            p.x + v * (goal.x - p.x),
            0.19,
            -p.d - v * (goal.d - p.d),
            t,
            0.088,
            0.088,
            0.088,
            0,
            0,
            0xffef5e,
          )
        }
      }
    }
    const f = front(s)
    wave(
      t,
      s.wave.active && s.t >= s.wave.launch ? -Math.max(0, f) : null,
      Math.max(-264, -f - s.wave.speed * 2.5),
      s.wave.mega,
      opt.reduce,
      s.wave.kind,
    )
    for (const c of s.coins)
      coin.add(
        c.x,
        0.45 + Math.max(0, (c.life - 159) * 0.3),
        -c.d,
        t * 4,
        1.6,
        1.6,
        1.6,
        PI / 2,
        0,
        C.green,
      )
    for (let i = fx.length - 1; i >= 0; i--) {
      const a = fx[i],
        k = 1 - (a.end - t) / a.dur
      if (k >= 1) {
        fx.splice(i, 1)
        continue
      }
      const l = a.w * (a.dur > 1 ? 0.25 + 0.75 * k : k)
      spark.add(
        a.x + l * Math.sin(a.v),
        a.y + Math.sin(k * PI) * a.w + (a.dur > 1 ? 0.36 * Math.cos(a.v) : 0),
        a.z + l * Math.cos(a.v),
        t * 4,
        0.067,
        0.115,
        0.036,
        k * 9,
        0,
        a.c,
      )
    }
    if (title) html = ''
    if (refreshLabels && html !== lastLabels) {
      labels.innerHTML = html
      lastLabels = html
    }
    for (const a of pools) {
      a.mesh.visible = !!a.mesh.count
      if (a.mesh.count) {
        a.mesh.instanceMatrix.needsUpdate = true
        const attr = rigs.get(a)
        if (attr) attr.needsUpdate = true
        if (a.mesh.instanceColor) a.mesh.instanceColor.needsUpdate = true
      }
    }
    fadeLabels(labels)
    renderer.render(world, cam)
  }
  return {
    draw,
    burst,
    canvas,
    renderer,
    shake(t: number, v: number) {
      shakeEnd = t + 0.23
      shakeSize = v
    },
  }
}
