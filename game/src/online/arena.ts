import { fadeMaterial, auras, framePad, dropHeight, armFade, moodChip } from '../render/payoff'
import { measureLane, fadeLabels } from '../ui/lane'
import { dropBeam } from '../render/airdrop'
import { holdView, keepRunnerInFrame, springArm, stackLift } from '../render/boom'
import { bearWave } from '../render/candles'
import { makeHouse } from '../render/homes'
import { spotXZ, storey } from '../game/home'
import {
  rainPositions,
  band,
  padQuote,
  loot,
  runaway,
  refuges,
  sockets,
  mood,
  type Market,
} from './rules'
import * as T from 'three'
import { MAP, rules, type RoomState, type HomeState, type AvatarState } from '@crasho/sdk'
import { C, group, ball, cyl, box, ring, bake, solid, colors, stamp, streetBatch } from '../render/kit'
import { building, tree, market, tower, ground, arrow } from '../render/town'
import { runner, coats } from '../render/runner'
import { toy } from '../render/toys'
import { animate, stageTime } from '../render/acting'
import { levels, prepareLOD } from '../render/lod'
import { logo } from '../ui/format'
import { store } from '../save'
import { length, xy, type Pos, type XY } from './rules'

const { cream, ink, gold, white, lime, red, sky } = C
const pi = Math.PI
function buildTown(world: T.Scene) {
  const g = new T.Group()
  ground(world, 120, 225, 12.5, 0xffdeb1, true)
  const bands = [0, 600, 1200, 1800, 2400].map((d, i) => [
    MAP.dToZ(d) / 10,
    MAP.dToZ(i === 4 ? 2640 : d + 600) / 10,
    [0xa9df60, 0xffdc54, 0xff9652, 0xff5464, 0x9261ee][i],
  ])
  cyl(g, gold, 0, 0.11, 90, 4, 0.18, 4, 48)
  ring(g, white, 0, 0.23, 90, 3.7, 0.14, 48).rotation.x = pi / 2
  for (const [end, start, c] of bands) {
    const road = group(world, 0, 0.014)
    ground(road, 32, end - start, (end + start) / 2, c)
    for (const j of [-1, 1]) {
      box(g, white, 16 * j, 0.037, (end + start) / 2, 0.31, 0.045, end - start)
      for (let z = start + 2; z < end; z += 4) box(g, white, 8.9 * j, 0.031, z, 0.13, 0.02, 1.66)
    }
    for (let z = start + 6; z < end; z += 10)
      for (const off of [0, 0.71]) arrow(g, 0, 0.05, z + off, 1.55)
  }
  for (let j = -16; j < 16; j++)
    for (let i = 0; i < 2; i++) box(g, (i + j) % 2 ? white : ink, j + 0.5, 0.046, 55.5 - i, 1, 0.055, 1)
  for (const j of [-1, 1]) {
    box(g, red, 60 * j, 0.38, 12.5, 0.45, 0.76, 225)
    box(g, cream, 60 * j, 0.87, 12.5, 0.58, 0.22, 225)
    box(g, red, 0, 0.38, 12.5 + j * 112.5, 120, 0.76, 0.45)
  }
  for (let j = 0; j < 4; j++) {
    const sets: number[][] = []
    for (let k = 0; k < 7; k++)
      for (const a of [-1, 1]) sets.push([65 * a, 0, -99 + 8 * (4 * k + j), (-pi / 2) * a])
    for (let k = 0; k < 4; k++)
      for (const a of [-1, 1]) sets.push([-60 + 8 * (4 * k + j), 0, 12.5 + a * 117, a > 0 ? pi : 0])
    stamp(world, building([red, lime, sky, gold][j], j + 1), sets)
  }
  const trees: number[][] = [],
    stalls: number[][] = []
  for (const j of [-1, 1])
    for (let i = 0; i < 19; i++) {
      trees.push([j * 45, 0, 119 - 11 * i, 0, 1.45])
      if (i < 13) {
        stalls.push([j * 34, 0, 49 - 11 * i, (-j * pi) / 2, 1.5])
        trees.push([j * 33, 0, 44 - 11 * i, 0, 1.17])
      }
    }
  stamp(world, tree(), trees)
  stamp(world, market(), stalls)
  for (const j of [-1, 1]) {
    cyl(g, cream, j * 16, 3.33, 55, 0.26, 6.66)
    ball(g, gold, j * 16, 6.72, 55, 0.93)
  }
  for (let i = 0; i < 24; i++) {
    const u = i / 23
    const x = -15.3 + u * 30.6
    const y = 6.42 - 1.66 * Math.sin(pi * u)
    cyl(g, ink, x, y + 0.37, 55, 0.028, 1.44).rotation.z = pi / 2 - 0.17 * Math.cos(pi * u)
    cyl(g, [sky, red, gold, lime][i % 4], x, y, 55, 0.56, 0.75, 0.003, 3)
  }
  const lockGates: T.Mesh[] = []
  const homes = MAP.bases.map(([x, z], i) => makeHouse(world, x / 10, z / 10, coats[i]))
  for (const [i, [x, z]] of MAP.bases.entries()) {
    const b = group(g, x / 10, 0, z / 10)
    const hue = coats[i]
    cyl(b, hue, 0, 0.041, 0, 8, 0.078, 8, 56)
    cyl(b, 0xffedc9, 0, 0.08, 0, 7.56, 0.06, 7.56, 56)
    ring(b, white, 0, 0.112, 0, 7.73, 0.056, 56).rotation.x = pi / 2
    for (const j of [-1, 1])
      for (const k of [-1, 1]) {
        cyl(b, hue, j * 5.45, 0.595, k * 5.45, 0.149, 1.19)
        ball(b, gold, j * 5.45, 1.23, k * 5.45, 0.425)
      }
    const bars = group(new T.Group())
    for (let j = 0; j < 3; j++)
      ring(bars, 0x1feaff, 0, 0.4 + j * 0.55, 0, 8, 0.061, 48).rotation.x = pi / 2
    const mesh = bake(bars, solid)
    mesh.position.set(x / 10, 0, z / 10)
    world.add(mesh)
    lockGates.push(mesh)
  }
  // One instance list per tier replaces 94 permanently submitted bases.
  for (const [tier, start] of [0, 24, 48, 72, 92].entries()) {
    const base = new T.Group()
    base.scale.set(0.57, 1, 0.57)
    cyl(base, ink, 0, 0.117, 0, 1.69, 0.207, 1.76, 28)
    cyl(base, 0x4e3d6b, 0, 0.228, 0, 1.565, 0.133, 1.61, 28)
    ring(base, colors[tier], 0, 0.282, 0, 1.5, 0.11, 32).rotation.x = pi / 2
    const end = tier === 3 ? 92 : start + 24
    stamp(
      world,
      bake(base, solid),
      sockets.slice(start, end).map(([x, z]) => [x / 10, 0, z / 10]),
    )
  }
  for (const [px, pz, pr] of [MAP.vaultPlate, MAP.vaultPlateIn]) {
    cyl(g, gold, px / 10, 0.09, pz / 10, pr / 10, 0.15, pr / 10, 36)
    ring(g, ink, px / 10, 0.178, pz / 10, pr / 10 - 0.31, 0.091, 36).rotation.x = pi / 2
  }
  arrow(g, 0, 0.2, MAP.vaultPlate[1] / 10 + 2, 1.3)
  for (const j of [-1, 1]) {
    box(g, ink, 5.85 * j, 3.5, MAP.vaultWallZ / 10, 1.52, 7, 1.96, 0.2)
    box(g, gold, 5.85 * j, 3.5, MAP.vaultWallZ / 10 + 1, 0.64, 6, 0.167)
  }
  box(g, gold, 0, 7, MAP.vaultWallZ / 10, 13.44, 1, 2.11, 0.19)
  const doorGroup = new T.Group()
  box(doorGroup, 0x433366, 0, 3.4, 0, 10.3, 6.8, 0.73, 0.27)
  for (const j of [-1, 1]) box(doorGroup, gold, 3.38 * j, 3.4, 0.38, 0.58, 6.8, 0.14)
  ring(doorGroup, gold, 0, 3.4, 0.4, 2.1, 0.27, 30)
  for (let k = 0; k < 6; k++)
    box(doorGroup, gold, 0, 3.4, 0.424, 0.23, 4.25, 0.22).rotation.z = (pi * k) / 6
  const door = bake(doorGroup, solid)
  world.add(door)
  for (const side of [-1, 1]) {
    const deck = new T.Group()
    const width = (MAP.refugeX[1] - MAP.refugeX[0]) / 10,
      depth = (2 * MAP.refugeHalf) / 10
    const centre = (side * (MAP.refugeX[1] + MAP.refugeX[0])) / 20
    box(deck, 0x00b760, 0, 1.95, 0, width, 3.9, depth, 0.16)
    for (const face of [-1, 1]) {
      box(deck, 0x17e46e, 0, 2, face * (depth / 2), width - 0.28, 3.44, 0.07, 0.03)
      for (const dir of [-1, 1])
        box(
          deck,
          0xe1ff71,
          0.41 * dir,
          2.37,
          face * (depth / 2 + 0.06),
          1.19,
          0.28,
          0.09,
          0.04,
        ).rotation.z = -dir * 0.79
    }
    box(deck, 0xaaff30, 0, 4, 0, width, 0.25, depth, 0.09)
    for (const a of [-1, 1]) {
      cyl(deck, 0x00724a, side * 1.77, 4.69, 1.41 * a, 0.12, 1.3)
      ball(deck, 0xcdff62, side * 1.77, 5.35, 1.41 * a, 0.17)
      box(deck, white, -2 * side, 2.85, a * 0.32, 0.13, 1.15, 0.26).rotation.x = a * 0.6
    }
    for (let j = 0; j < 6; j++)
      box(
        deck,
        j % 2 ? 0x34fc66 : 0x0ec66a,
        -side * (3.54 - j * 0.28),
        0.34 + j * 0.623,
        0,
        0.45,
        0.64,
        2.35,
        0.08,
      )
    stamp(
      world,
      bake(deck, solid),
      MAP.refugeZ.map((z) => [centre, 0, z / 10]),
    )
  }
  for (let i = -59; i < 60; i += 2) {
    box(g, ink, i, 0.04, -98.5, 1.98, 0.08, 3)
    box(g, gold, i, 0.13, -98.5, 0.34, 0.14, 3)
  }
  world.add(streetBatch(g, fadeMaterial))
  return { door, lockGates, homes }
}
export async function arena() {
  await prepareLOD
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  document.querySelector('#world')!.append(renderer.domElement)
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(55, 1, 0.1, 240)
  world.background = new T.Color(0x91dbff)
  world.fog = new T.Fog(0xafe5ff, 31, 102)
  const sun = new T.DirectionalLight(0xffe2b7, 2.18)
  sun.position.set(-4, 8, 4)
  world.add(sun, new T.HemisphereLight(0xd8efff, 0xffd89a, 1.95))
  const { door, lockGates, homes } = buildTown(world),
    glow = auras(world)
  const pillar = dropBeam(world)
  const lava = bearWave(world, 120)
  const team = MAP.bases.map((pt, i) => {
    const model = runner(i)
    world.add(model.root)
    const shadow = new T.Mesh(
      new T.CircleGeometry(0.65, 18),
      new T.MeshBasicMaterial({ color: 0x281833, transparent: true, opacity: 0.24 }),
    )
    shadow.rotation.x = -pi / 2
    world.add(shadow)
    const timer = new T.Mesh(
      new T.RingGeometry(7.7, 8.04, 60),
      new T.MeshBasicMaterial({ color: 0x00fbff }),
    )
    timer.rotation.x = -pi / 2
    timer.position.set(pt[0] / 10, 0.29, pt[1] / 10)
    world.add(timer)
    return { ...model, shadow, timer, x: pt[0], z: pt[1], respawns: -1, floor: 0 }
  })
  const pointer = new T.Mesh(
    new T.RingGeometry(0.74, 0.86, 32),
    new T.MeshBasicMaterial({ color: 0xffffff }),
  )
  pointer.rotation.x = -pi / 2
  world.add(pointer)
  const beam = new T.Mesh(
    new T.RingGeometry(1.9, 2.07, 36),
    new T.MeshBasicMaterial({ color: 0xffff84 }),
  )
  beam.rotation.x = -pi / 2
  world.add(beam)
  const drops = new T.InstancedMesh(
    new T.CylinderGeometry(0.132, 0.132, 0.059, 8),
    new T.MeshBasicMaterial({ color: 0x59ff19 }),
    84,
  )
  world.add(drops)
  drops.frustumCulled = false
  let rainStart = 0,
    rain: XY[] = []
  const pickups = new T.InstancedMesh(
    new T.CylinderGeometry(0.32, 0.32, 0.1, 16),
    new T.MeshBasicMaterial({ color: 0xffdc31 }),
    15,
  )
  pickups.frustumCulled = false
  world.add(pickups)
  const frustum = new T.Frustum(),
    clipMatrix = new T.Matrix4()
  const bounds = new T.Sphere(new T.Vector3(), 1)
  const proj = new T.Vector3(),
    pickup = new T.Object3D(),
    raindrop = new T.Object3D()
  let moodMap: Market
  const master = new Map<number, T.Mesh[]>(),
    pool: T.Mesh[] = []
  let count = 0
  function show(
    k: number,
    x: number,
    y: number,
    z: number,
    size: number,
    t: number,
    yaw: number,
    dist: number,
  ) {
    if (!k || dist > 36) return
    bounds.center.set(x, y + size * 0.6, z)
    bounds.radius = size * 1.3
    if (!frustum.intersectsSphere(bounds)) return
    if (!master.has(k)) {
      const a = toy(k)
      const set = [a, ...levels(a)]
      for (const model of set) animate(model).setXYZ(0, k, k * 0.31, 0)
      master.set(k, set)
    }
    const src = master.get(k)![dist < 8 ? 0 : dist < 17 ? 1 : 2]
    let m = pool[count++]
    if (!m) {
      const instance = new T.InstancedMesh(src.geometry, src.material, 1)
      instance.setMatrixAt(0, new T.Matrix4())
      instance.frustumCulled = false
      m = instance
      pool.push(m)
      world.add(m)
    }
    const attr = src.geometry.getAttribute('act')
    const state = Math.sign(mood(moodMap, rules.creature(k).coin, Math.floor(Date.now() / 1000)) - 10000)
    if (attr.getZ(0) !== state) {
      attr.setZ(0, state)
      attr.needsUpdate = true
    }
    m.material = src.material
    m.geometry = src.geometry
    m.visible = true
    m.position.set(x, y + 0.082 * Math.sin(4 * t + k), z)
    m.rotation.set(0, yaw + 0.24 * Math.sin(t + k), 0.049 * Math.cos(3 * t + k))
    m.scale.setScalar(size)
  }
  const labels = document.getElementById('labels')!,
    list: HTMLDivElement[] = []
  const used: number[][] = []
  let holdTime = 0
  let n = 0,
    last = 0
  function label(x: number, y: number, z: number, text: string, cls: string) {
    const v = proj.set(x, y, z).project(cam)
    const sx = ((1 + v.x) * innerWidth) / 2,
      sy = ((1 - v.y) * innerHeight) / 2
    const phone = innerWidth < 768
    if (
      v.z >= 1 ||
      v.z < -1 ||
      sx < (phone ? 52 : 91) ||
      sx > innerWidth - (phone ? 52 : 91) ||
      sy < (cls === 'human' ? 95 : phone ? 209 : 145) ||
      sy > innerHeight * 0.81
    )
      return
    if (cls !== 'human' && Math.abs(v.x) < (phone ? 0.36 : 0.14) && sy > innerHeight * 0.46) return
    if (cls !== 'human' && !phone && sy < 210 && (sx < 306 || sx > innerWidth - 210)) return
    if (
      cls !== 'human' &&
      used.some(([x, y]) => Math.abs(x - sx) < (phone ? 132 : 196) && Math.abs(y - sy) < 54)
    )
      return
    used.push([sx, sy])
    const item = list[n++] ?? document.createElement('div')
    if (!item.parentElement) {
      labels.append(item)
      list.push(item)
    }
    if (item.dataset.text !== text) {
      item.innerHTML = text
      item.dataset.text = text
    }
    if (item.dataset.crown) delete item.dataset.crown
    if (item.dataset.seat) {
      delete item.dataset.seat
      delete item.dataset.pos
    }
    const className = 'net-label ' + cls + (item.classList.contains('dimLabel') ? ' dimLabel' : '')
    if (item.className !== className) item.className = className
    const transform =
      'translate(' +
      Math.round(((1 + v.x) * innerWidth) / 2) +
      'px,' +
      Math.round(((1 - v.y) * innerHeight) / 2) +
      'px) translate(-50%,-100%)'
    if (item.style.transform !== transform) item.style.transform = transform
  }
  function height(p: XY) {
    if (rules.onHighGround(p)) return 4.12
    if (MAP.refugeZ.some((z) => Math.abs(z - p[1]) < 12))
      return (
        Math.min(1, Math.max(0, (Math.abs(p[0]) - 23) / 17)) * 4.12 * (Math.abs(p[0]) < 40 ? 1 : 0) +
        0.126
      )
    return 0.126
  }
  const collision = springArm(MAP.bases.map(([x, z]) => [x / 10, z / 10])),
    subject = new T.Vector3()
  let rise = 0
  function draw(
    room: RoomState,
    bases: HomeState[],
    prices: Market,
    av: AvatarState[],
    seat: number,
    local: Pos,
    names: string[],
    t: number,
    yaw: number,
    jump: number,
    goal: XY | null,
    floor: number,
    overview: boolean,
  ) {
    moodMap = prices
    stageTime.value = store.prefs.reduce ? 0 : t
    const dt = Math.min(0.12, t - last)
    last = t
    const phone = innerWidth < 768
    if (
      cam.aspect !== innerWidth / innerHeight ||
      !renderer.domElement.style.width ||
      parseFloat(renderer.domElement.style.width) !== innerWidth
    ) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, store.prefs.quality === 'Low' ? 0.85 : 1))
      renderer.setSize(innerWidth, innerHeight)
      cam.aspect = innerWidth / innerHeight
      cam.fov = phone ? 68 : 54
      cam.updateProjectionMatrix()
    }
    const pos = xy(local),
      x = local.x / 10,
      z = local.z / 10
    const clock = Date.now() / 1000,
      sec = Math.floor(clock),
      dx = Math.sin(yaw),
      dz = -Math.cos(yaw)
    const high = height(pos) + floor * storey + 0.11
    const [ox, oz] = MAP.bases[seat].map((v) => v / 10)
    const alarm = clock < room.crashEnd
    const w = band(room, clock)
    const gap = w ? z - w[0] / 10 : 0
    const lift =
      !store.prefs.reduce && gap > 0 ? Math.max(0, Math.min(1, (82 - gap) / 32, gap / 12, -dz * 2)) : 0
    ;(world.fog as T.Fog).far = alarm ? 195 : 102
    ;(world.fog as T.Fog).near = alarm ? 62 : 31
    ;(world.background as T.Color).set(alarm ? 0xffb080 : 0x91dbff)
    const tremor =
      room.crashEnd && store.prefs.shake && !store.prefs.reduce ? (!!room.crashMega ? 0.11 : 0.051) : 0
    rise += (high - rise) * (1 - Math.exp(-dt * 18))
    const stack = stackLift(av[seat].carrying)
    let follow = (phone ? 8.35 : 7.55) + stack * 0.75
    if (z < MAP.vaultWallZ / 10 && z - dz * follow > MAP.vaultWallZ / 10 && Math.abs(x) < 6.6)
      follow = Math.max(1.2, (-86.6 - z) / -dz)
    cam.position.set(
      x - dx * follow + tremor * Math.sin(t * 71),
      5.69 + rise + stack + tremor * Math.cos(t * 45),
      z - dz * follow,
    )
    cam.lookAt(x + dx * 2.65, 1.14 + rise + stack * 0.32 + lift * 2.6, z + dz * 2.65)
    if (overview) {
      const sign = oz > 95 ? -1 : 1
      cam.position.set(ox + (phone ? 6.5 : 7.5), phone ? 11.9 : 10.6, oz + sign * (phone ? 24 : 17.4))
      cam.lookAt(ox, 4.36, oz)
    } else if (alarm && z > 5 && Math.abs(yaw) < 0.9) {
      cam.position.set(
        x - dx * 10.5 + tremor * Math.sin(t * 71),
        8.1 + rise + stack + tremor * Math.cos(t * 45),
        z - dz * 10.5,
      )
      cam.lookAt(x + dx * 5, 2.45 + rise + lift * 2.9, z + dz * 5)
    }
    if (!overview) {
      subject.set(x, 1.3 + rise + stack * 0.32, z)
      const desired = subject.distanceTo(cam.position)
      collision(subject, cam.position, dt, (i) => bases[i].upgrades[2])
      if (subject.distanceTo(cam.position) < desired - 0.1) cam.lookAt(subject)
    }
    const thief = av[seat]
    let hideThief = false
    if (!overview && thief.yoinkSeat) {
      const [bx, bz] = MAP.bases[thief.yoinkSeat - 1],
        [px, pz] = spotXZ(thief.yoinkPad)
      holdTime += dt
      hideThief = holdView(
        cam,
        x,
        z,
        bx / 10 + px,
        bz / 10 + pz,
        high,
        store.prefs.reduce ? 1 : Math.min(1, holdTime * 4),
      )
    } else holdTime = 0
    const reveal = framePad(
      cam,
      (j) => {
        const [px, pz] = spotXZ(j)
        return [ox + px, 1.25 + storey * rules.floorOf(j), oz + pz]
      },
      store.prefs.reduce || overview,
    )
    cam.updateMatrixWorld()
    if (!thief.yoinkSeat && !overview && reveal < 0) keepRunnerInFrame(cam, x, high + 1.1, z)
    measureLane()
    glow.reset()
    armFade(cam, x, 1.1 + rise, z, overview)
    frustum.setFromProjectionMatrix(
      clipMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    count = 0
    n = 0
    used.length = 0
    pointer.position.set(x, high + 0.039, z)
    beam.visible = !!goal
    if (goal) beam.position.set(goal[0] / 10, 0.22, goal[1] / 10)
    for (const [i, a] of av.entries()) {
      const b = team[i],
        own = i === seat
      const target = own ? local : a
      const k = b.respawns !== a.respawns || own ? 1 : 1 - Math.exp(-dt * 13)
      const px = b.x,
        pz = b.z
      b.x += (target.x - b.x) * k
      b.z += (target.z - b.z) * k
      b.respawns = a.respawns
      const d = length(pos, xy(b)) / 10
      b.root.visible = b.shadow.visible = d < 58 && !(own && hideThief)
      if (!b.root.visible) continue
      b.floor = own ? floor : a.level === 4 ? 0 : Math.max(0, a.level - 1)
      const groundY = height(xy(b)) + 0.11 + b.floor * storey,
        y = groundY + (own ? jump : 0),
        speed = Math.min(1, Math.hypot(b.x - px, b.z - pz) / Math.max(0.01, dt * 55))
      b.root.position.set(b.x / 10, y, b.z / 10)
      b.shadow.position.set(b.x / 10, groundY + 0.015, b.z / 10)
      if (speed > 0.1) b.root.rotation.y = Math.atan2(b.x - px, b.z - pz)
      else if (own) b.root.rotation.y = pi - yaw
      const heavy = loot(a)
      b.bag.visible = heavy
      b.root.rotation.order = 'YXZ'
      b.root.rotation.x = heavy ? 0.29 : 0
      b.pose(t * (heavy ? 9.75 : 13) + i, speed, own && jump > 0.03)
      if (own && alarm) {
        const delay = rules.arrivalMs(a.z, room.crashKind)
        const left = room.crashAt + MAP.crash.warn - clock + (delay ?? 0) / 1000
        if (delay !== null && left > 0)
          label(
            b.x / 10,
            y + 3.06 + a.carrying,
            b.z / 10,
            'Lava here in ' + left.toFixed(1) + ' s',
            'human',
          )
      }
      for (let j = 0; j < a.carrying; j++)
        show(a.carry[j], b.x / 10, y + 2.55 + j * 0.95, b.z / 10, 0.75, t, -yaw, d)
      if (!own && d < (phone ? 20 : 32)) {
        const idx = n
        label(b.x / 10, y + 2.45 + a.carrying, b.z / 10, names[i], a.bot ? 'bot' : 'human')
        if (!a.bot && n > idx) {
          list[idx].dataset.seat = String(i)
          list[idx].dataset.pos = xy(b).join(',')
        }
      }
    }
    for (const [i, [bx, bz]] of MAP.bases.entries()) {
      const b = bases[i],
        d = length(pos, [bx, bz]) / 10
      const until = room.gateUntil[i]
      const timer = team[i].timer
      timer.visible = lockGates[i].visible = until > sec
      timer.geometry.setDrawRange(
        0,
        6 * Math.ceil((60 * (until - clock)) / rules.lockSecs(b.upgrades[2], b.upgrades[3])),
      )
      const house = homes[i]
      const cut = overview ? 2 : d < 7.7 ? Math.floor(floor + 0.02) : 2
      house.root.visible = d < 64
      if (!house.root.visible) continue
      house.update(b.upgrades[2], t, cut, cam, store.prefs.reduce, d > 8)
      for (const [j, p] of b.pads.entries()) {
        const f = rules.floorOf(j)
        if (!p.creature || p.lifted || f > cut) continue
        const [px, pz] = spotXZ(j),
          ax = bx / 10 + px,
          az = bz / 10 + pz
        const mult = mood(prices, rules.creature(p.creature).coin, sec) / 10000
        glow.add(ax, 0.51 + house.height(f), az, mult)
        show(
          p.creature,
          ax,
          0.51 + house.height(f) + (i === seat && j === reveal ? dropHeight() : 0),
          az,
          1.38,
          t,
          overview ? 0 : -yaw,
          d,
        )
        if (d < 16) {
          const c = rules.creature(p.creature)
          label(
            ax,
            2.52 + house.height(f),
            az,
            moodChip(mult) +
              logo(c.symbol) +
              ' ' +
              padQuote(prices, p, sec, bases[seat], i === seat) +
              ' Wen/s' +
              (p.lev && p.levEntry && p.levUntil > sec ? '<small>' + p.lev + '× Send It</small>' : ''),
            'spot',
          )
        }
      }
      if (!overview && d < (phone ? 23 : 34) && d > 8)
        label(
          bx / 10,
          9.1,
          bz / 10,
          (i === seat ? 'Your home' : names[i]) +
            ' · ' +
            (until > sec ? 'Locked ' + (until - sec) + 's' : 'Open'),
          i === seat ? 'home' : 'base',
        )
    }
    const crown = room.prod.indexOf(Math.max(...room.prod))
    if (room.prod[crown] > 0) {
      const idx = n
      label(0, 3.5, 82, '♛ ' + names[crown] + ' · +25%', 'base')
      if (n > idx) list[idx].dataset.crown = String(crown)
    }
    if (length(pos, MAP.pawnShop) < 300) label(0, 1.6, 90, 'Pawn Shop · U', 'roof')
    for (const o of room.runaways)
      if (o.creature) {
        const { at } = runaway(o, sec)
        show(o.creature, at[0] / 10, 0.6, at[1] / 10, 1.3, t, -yaw, length(pos, at) / 10)
      }
    pillar.visible = false
    for (let i = 0; i <= MAP.insiderSlot; i++) {
      const o = i === MAP.insiderSlot ? room.insider : room.street[i]
      const pt: XY = i === MAP.insiderSlot ? [room.insiderX, room.insiderZ] : sockets[o.socket]
      const id = o.creature,
        d = id ? length(pos, pt) / 10 : 0
      if (!id || (pt[1] <= MAP.vaultWallZ && room.vaultOpenUntil <= sec && pos[1] > MAP.vaultWallZ))
        continue
      const mult = mood(prices, rules.creature(id).coin, sec) / 10000
      glow.add(pt[0] / 10, 0.45, pt[1] / 10, mult)
      const left = o.airdrop ? Math.max(0, o.listedAt - clock) : 0
      if (o.airdrop) {
        pillar.visible = true
        pillar.position.set(pt[0] / 10, 9, pt[1] / 10)
        label(
          pt[0] / 10,
          4,
          pt[1] / 10,
          left ? 'Airdrop · ' + Math.ceil(left) + 's' : 'Grab the Airdrop!',
          'listing',
        )
      }
      show(id, pt[0] / 10, 0.45 + left * 1.3, pt[1] / 10, 1.25, t, -yaw, d)
      if (
        !(alarm && phone) &&
        !overview &&
        d < (phone ? 11 : 17) &&
        (pt[1] > MAP.vaultWallZ || room.vaultOpenUntil > sec || z < MAP.vaultWallZ / 10)
      ) {
        const c = rules.creature(id)
        label(
          pt[0] / 10,
          2.91,
          pt[1] / 10,
          moodChip(mult) + logo(c.symbol) + c.name + '<small>' + c.rate + ' Wen/s</small>',
          'listing',
        )
      }
    }
    refuges.forEach(([hx, hz], i) => {
      if (length(pos, [hx, hz]) < (phone ? 174 : 300) && !rules.onHighGround(pos))
        label(hx / 10, 5.22, hz / 10, '↑ Green candle', 'roof')
    })
    const open = sec < room.vaultOpenUntil
    door.position.set(0, open ? 7.3 : 0, MAP.vaultWallZ / 10)
    if (z < -38)
      label(
        0,
        7.8,
        MAP.vaultWallZ / 10,
        open ? 'Open · ' + (room.vaultOpenUntil - sec) + 's' : 'Rug Vault · Step on gold',
        'roof',
      )
    lava(
      t,
      w ? w[0] / 10 : null,
      w ? w[1] / 10 : MAP.streetTop / 10,
      !!room.crashMega,
      store.prefs.reduce,
      room.crashKind,
    )
    drops.visible = room.rainStart + 20 > sec
    pickups.count = 0
    if (drops.visible) {
      if (room.rainStart !== rainStart) {
        rainStart = room.rainStart
        rain = []
        void rainPositions(room)
          .then((pts) => {
            if (room.rainStart === rainStart) rain = pts
          })
          .catch(() => {})
      }
      const taken = (room.rainBits ?? room.rainTaken).map((b) => BigInt(b)),
        age = sec - room.rainStart
      const coin = pickup
      for (let j = Math.max(0, age - 2) * 5; j < Math.min(rain.length, 5 * (age + 1)); j++) {
        if ((taken[Math.floor(j / 64)] >> BigInt(j % 64)) & 1n) continue
        coin.position.set(rain[j][0] / 10, 1 + 0.12 * Math.sin(t * 4 + j), rain[j][1] / 10)
        coin.rotation.set(Math.PI / 2, t * 3 + j, 0, 'YXZ')
        coin.updateMatrix()
        pickups.setMatrixAt(pickups.count++, coin.matrix)
      }
      pickups.instanceMatrix.needsUpdate = true
      const o = raindrop
      for (let i = 0; i < drops.count; i++) {
        o.position.set(
          x + Math.sin(i * 47) * 11,
          10 - ((t * 6 + i * 0.81) % 10),
          z + Math.cos(i * 17) * 11,
        )
        o.rotation.x = t * 7 + i
        o.updateMatrix()
        drops.setMatrixAt(i, o.matrix)
      }
      drops.instanceMatrix.needsUpdate = true
    }
    for (let i = n; i < list.length; i++) {
      if (list[i].className === 'net-hidden') continue
      list[i].className = 'net-hidden'
      delete list[i].dataset.seat
      delete list[i].dataset.pos
    }
    for (let i = count; i < pool.length; i++) pool[i].visible = false
    for (const child of world.children) child.userData.clip?.(frustum, cam, 82)
    fadeLabels(labels)
    renderer.render(world, cam)
  }
  return draw
}
