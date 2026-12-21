import {
  structureMaterial,
  protectSurface,
  padMarkers,
  streetMaterial,
  auras,
  framePad,
  dropHeight,
  armFade,
} from '../render/payoff'
import { measureLane, fadeLabels } from '../ui/lane'
import { dropBeam } from '../render/airdrop'
import { apart, flightAt, heistStars, knock, KNOCK, type Flight } from '../render/heist'
import { holdView, keepRunnerInFrame, springArm, stackLift } from '../render/boom'
import { bearWave } from '../render/candles'
import { makeHouse } from '../render/homes'
import { fitSigns } from '../render/sightline'
import { spotXZ, storey } from '../game/home'
import { rainPositions, band, loot, runaway, sockets, mood, type Market } from './rules'
import * as T from 'three'
import { MAP, rules, type RoomState, type HomeState, type AvatarState } from '@crasho/sdk'
import { C, group, ball, cyl, box, ring, bake, solid, colors, stamp, streetBatch } from '../render/kit'
import { section, sectionColors, floatSign, building, tree, market, ground, arrow } from '../render/town'
import { runner, coats } from '../render/runner'
import { toy } from '../render/toys'
import { animate, stageTime } from '../render/acting'
import { levels, prepareLOD } from '../render/lod'
import { store } from '../save'
import { length, xy, type Pos, type XY } from './rules'

const { cream, ink, gold, white, lime, red, sky } = C
const pi = Math.PI
function buildTown(world: T.Scene) {
  const g = new T.Group()
  ground(world, 120, 335, -42.5, 0xffdeb1, true)
  const halfWidth = MAP.streetHalfWidth / 10
  const bands = sectionColors
    .map((_, i) => i * 10 * MAP.blockLength)
    .map((d, i) => [
      MAP.dToZ(d) / 10,
      (i === MAP.vaultBlock ? MAP.streetEnd : MAP.dToZ(d + MAP.bandLength * 10)) / 10,
      sectionColors[i],
    ])
  cyl(g, gold, 0, 0.11, 90, 4, 0.18, 4, 48)
  ring(g, white, 0, 0.23, 90, 3.7, 0.14, 48).rotation.x = pi / 2
  for (const [i, [end, start, c]] of bands.entries()) {
    section(world, g, i, end, end - start)
    const road = group(world, 0, 0.014)
    ground(road, 2 * halfWidth, end - start, (end + start) / 2, c)
    for (const j of [-1, 1]) {
      box(g, white, halfWidth * j, 0.037, (end + start) / 2, 0.31, 0.045, end - start)
      for (let z = start + 2; z < end; z += 4) box(g, white, 14.9 * j, 0.031, z, 0.13, 0.02, 1.66)
    }
    for (let z = start + 6; z < end; z += 10)
      for (const off of [0, 0.71]) arrow(g, 0, 0.05, z + off, 1.55)
  }
  for (let j = -halfWidth - 2; j < halfWidth + 2; j++)
    for (let i = 0; i < 2; i++) box(g, (i + j) % 2 ? white : ink, j + 0.5, 0.046, 55.5 - i, 1, 0.055, 1)
  for (const j of [-1, 1]) {
    box(g, red, 60 * j, 0.38, -42.5, 0.45, 0.76, 335)
    box(g, cream, 60 * j, 0.87, -42.5, 0.58, 0.22, 335)
    box(g, red, 0, 0.38, -42.5 + j * 167.5, 120, 0.76, 0.45)
  }
  for (let j = 0; j < 4; j++) {
    const sets: number[][] = []
    for (let k = 0; k < 11; k++)
      for (const a of [-1, 1]) sets.push([65 * a, 0, -209 + 8 * (4 * k + j), (-pi / 2) * a])
    for (let k = 0; k < 4; k++)
      for (const a of [-1, 1]) sets.push([-60 + 8 * (4 * k + j), 0, -42.5 + a * 172, a > 0 ? pi : 0])
    stamp(world, building([red, lime, sky, gold][j], j + 1), sets)
  }
  const trees: number[][] = [],
    stalls: number[][] = []
  for (const j of [-1, 1])
    for (let i = 0; i < 30; i++) {
      trees.push([j * 45, 0, 119 - 11 * i, 0, 1.45])
      if (i < 23) {
        stalls.push([j * 34, 0, 49 - 11 * i, (-j * pi) / 2, 1.5])
        trees.push([j * 33, 0, 44 - 11 * i, 0, 1.17])
      }
    }
  stamp(world, tree(), trees)
  stamp(world, market(), stalls)
  floatSign(world, 0, 7.4, MAP.vaultWallZ / 10 + 1.16, 0, 'RUG VAULT', '#762bd2', 10)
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
    const mesh = bake(bars, streetMaterial)
    mesh.position.set(x / 10, 0, z / 10)
    world.add(mesh)
    lockGates.push(mesh)
  }
  // One instance list per tier replaces 94 permanently submitted bases.
  for (const [tier, start] of MAP.blockStart.slice(0, -1).entries()) {
    const base = new T.Group()
    base.scale.set(0.57, 1, 0.57)
    cyl(base, ink, 0, 0.117, 0, 1.69, 0.207, 1.76, 28)
    cyl(base, 0x4e3d6b, 0, 0.228, 0, 1.565, 0.133, 1.61, 28)
    ring(base, colors[tier], 0, 0.282, 0, 1.5, 0.11, 32).rotation.x = pi / 2
    const end = MAP.blockStart[tier + 1]
    protectSurface(
      stamp(
        world,
        bake(base, solid.clone()),
        sockets.slice(start, end).map(([x, z]) => [x / 10, 0, z / 10]),
      ),
      true,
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
  const door = bake(doorGroup, streetMaterial)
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
        -side * (width / 2 + (5.5 - j) * 0.5),
        0.34 + j * 0.623,
        0,
        0.57,
        0.64,
        2.35,
        0.08,
      )
    stamp(
      world,
      bake(deck, structureMaterial),
      MAP.refugeZ.map((z) => [centre, 0, z / 10]),
    )
  }
  for (let i = -59; i < 60; i += 2) {
    box(g, ink, i, 0.04, -208.5, 1.98, 0.08, 3)
    box(g, gold, i, 0.13, -208.5, 0.34, 0.14, 3)
  }
  world.add(streetBatch(g, streetMaterial))
  return { door, lockGates, homes }
}
export async function arena() {
  await prepareLOD
  const renderer = new T.WebGLRenderer({
    stencil: true,
    antialias: false,
    powerPreference: 'high-performance',
  })
  document.querySelector('#world')!.append(renderer.domElement)
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(55, 1, 0.1, 240)
  world.background = new T.Color(0x91dbff)
  world.fog = new T.Fog(0xafe5ff, 31, 102)
  const sun = new T.DirectionalLight(0xffe2b7, 2.18)
  sun.position.set(-4, 8, 4)
  world.add(sun, new T.HemisphereLight(0xd8efff, 0xffd89a, 1.95))
  if (new URLSearchParams(location.search).has('night')) {
    await (await import('./bookingInvite')).installStreetBanner(world).catch(console.warn)
  }
  const { door, lockGates, homes } = buildTown(world),
    markers = padMarkers(world),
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
    return {
      ...model,
      shadow,
      timer,
      x: pt[0] as number,
      z: pt[1] as number,
      respawns: -1,
      floor: 0,
      // Entity interpolation for other seats: the last two rollup positions and when each arrived.
      sx: pt[0] as number,
      sz: pt[1] as number,
      tx: pt[0] as number,
      tz: pt[1] as number,
      at: 0,
      gap: 0.25,
      // A bonk throws the thief away from the owner. The owner faces the thief while the bat swings.
      hit: -10,
      hitX: 0,
      hitZ: 0,
      swing: -10,
      swingYaw: 0,
      // Eased sideways shift that keeps two runners from standing inside each other.
      ox: 0,
      oz: 0,
    }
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
  const steps = new T.Group()
  for (let j = 0; j < 6; j++) box(steps, 0xe1ff71, j * 0.5, j * 0.623, 0, 0.51, 0.055, 1.94)
  const climb = bake(steps, solid)
  world.add(climb)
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
        Math.min(1, Math.max(0, (Math.abs(p[0]) - 40) / (MAP.refugeX[0] - 40))) *
          4 *
          (Math.abs(p[0]) < MAP.refugeX[0] ? 1 : 0) +
        0.126
      )
    return 0.126
  }
  // BONK! pop-ups: one per seat, shown over a thief for 0.9 s when its owner catches it (the on-chain tag).
  const bonks = MAP.bases.map(() => {
    const el = document.createElement('div')
    el.className = 'bonkPop'
    el.textContent = 'BONK!'
    el.hidden = true
    document.getElementById('labels')!.append(el)
    return { el, at: -10, x: 0, y: 0, z: 0 }
  })
  const stars = heistStars(world)
  let flights: Flight[] = []
  const flying = new Set<string>()
  // What each runner held last frame: a new stolen item means a lift, a missing one with a new tag means a rescue.
  const held: { id: number; from: number; pad: number }[][] = []
  const pop = (i: number, text: string, t: number, x: number, y: number, z: number) => {
    const p = bonks[i]
    p.el.textContent = text
    p.el.classList.toggle('yoinkPop', text !== 'BONK!')
    Object.assign(p, { at: t, x, y, z })
  }
  const seenTags: number[][] = []
  const hand = new T.Vector3()
  const collision = springArm(MAP.bases.map(([x, z]) => [x / 10, z / 10])),
    subject = new T.Vector3()
  let rise = 0
  let seenPennants = -1
  // Final camera smoothing: follow, spring arm, grab/steal framing and keep-in-frame each move the camera directly,
  // so their hand-offs used to snap the view. The rendered camera eases toward their combined pose instead.
  const easedPos = new T.Vector3(),
    easedQuat = new T.Quaternion()
  let eased = false
  function draw(
    room: RoomState,
    bases: HomeState[],
    prices: Market,
    av: AvatarState[],
    seat: number,
    local: Pos,
    _names: string[],
    t: number,
    yaw: number,
    jump: number,
    goal: XY | null,
    floor: number,
    overview: boolean,
    preferred?: number,
    highlightedRefuge?: XY,
  ) {
    if (seenPennants !== room.id) {
      seenPennants = room.id
      void import('./bookingInvite').then((m) => m.showPennants(world, room)).catch(console.warn)
    }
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
    // Free Fire-style third person: further back and lower, so the street ahead reads, not just the player's feet.
    let follow = (phone ? 10.6 : 9.9) + stack * 0.75
    if (z < MAP.vaultWallZ / 10 && z - dz * follow > MAP.vaultWallZ / 10 && Math.abs(x) < 6.6)
      follow = Math.max(1.2, (MAP.vaultWallZ / 10 - 0.6 - z) / -dz)
    cam.position.set(
      x - dx * follow + tremor * Math.sin(t * 71),
      5.2 + rise + stack + tremor * Math.cos(t * 45),
      z - dz * follow,
    )
    cam.lookAt(x + dx * 4.2, 1.55 + rise + stack * 0.32 + lift * 2.6, z + dz * 4.2)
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
      collision(subject, cam.position, dt, (i) => bases[i].upgrades[2], phone)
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
    let nearest: XY | undefined,
      distance = Infinity,
      nearestIndex = -1
    if (!overview && !thief.level && thief.carrying < rules.carryCap(bases[seat].upgrades[1])) {
      for (let i = 0; i <= MAP.insiderSlot; i++) {
        const insider = i === MAP.insiderSlot
        const o = insider ? room.insider : room.street[i]
        if (!o.creature || (o.airdrop && o.listedAt > sec)) continue
        const pt: XY = insider ? [room.insiderX, room.insiderZ] : sockets[o.socket]
        const behindDoor = pt[1] <= MAP.vaultWallZ
        if (room.vaultOpenUntil <= sec && behindDoor !== pos[1] <= MAP.vaultWallZ) continue
        const d = length(pos, pt)
        if (d < distance) {
          nearest = pt
          distance = d
          nearestIndex = i
        }
      }
      if (!alarm && !thief.yoinkSeat && nearest && distance <= MAP.grabRadius)
        hideThief = holdView(
          cam,
          x,
          z,
          nearest[0] / 10,
          nearest[1] / 10,
          high,
          store.prefs.reduce ? 1 : Math.min(1, (MAP.grabRadius + 1 - distance) / 6),
        )
    }
    measureLane()
    const reveal = framePad(
      cam,
      (j) => {
        const [px, pz] = spotXZ(j)
        return [ox + px, 1.25 + storey * rules.floorOf(j), oz + pz]
      },
      store.prefs.reduce || overview || !!thief.yoinkSeat,
      (j) =>
        !!bases[seat].pads[j]?.creature &&
        !bases[seat].pads[j].lifted &&
        rules.floorOf(j) <= Math.floor(floor + 0.02),
    )
    cam.updateMatrixWorld()
    if (!thief.yoinkSeat && !overview && reveal < 0) keepRunnerInFrame(cam, x, high + 1.1, z)
    if (!eased || store.prefs.reduce || easedPos.distanceTo(cam.position) > 40) {
      easedPos.copy(cam.position)
      easedQuat.copy(cam.quaternion)
      eased = true
    } else {
      const k = 1 - Math.exp(-dt * 7.5)
      easedPos.lerp(cam.position, k)
      easedQuat.slerp(cam.quaternion, k)
      cam.position.copy(easedPos)
      cam.quaternion.copy(easedQuat)
    }
    cam.updateMatrixWorld()
    fitSigns(world, cam)
    glow.reset()
    armFade(cam, x, 1.1 + rise, z, overview)
    frustum.setFromProjectionMatrix(
      clipMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    count = 0
    n = 0
    used.length = 0
    pointer.position.set(x, high + 0.039, z)
    const stairs =
      goal && MAP.refugeZ.includes(goal[1]) && rules.onHighGround(goal) ? goal : highlightedRefuge
    climb.visible = !!stairs && thief.level !== 4
    if (climb.visible && stairs) {
      climb.scale.x = Math.sign(stairs[0])
      climb.position.set(climb.scale.x * (MAP.refugeX[0] / 10 - 2.75), 0.71, stairs[1] / 10)
    }
    beam.visible = !!goal
    if (goal) beam.position.set(goal[0] / 10, height(goal) + 0.12, goal[1] / 10)
    stars.reset()
    flights = flights.filter((f) => t < f.at + f.secs)
    flying.clear()
    for (const f of flights) flying.add(f.lands)
    const padPoint = (owner: number, j: number): [number, number, number] => {
      const [px, pz] = spotXZ(j)
      return [
        MAP.bases[owner][0] / 10 + px,
        0.51 + homes[owner].height(rules.floorOf(j)),
        MAP.bases[owner][1] / 10 + pz,
      ]
    }
    const shifts = apart(
      team.map((b, i) => ({
        x: b.x,
        z: b.z,
        level: b.floor,
        seen: i === seat || (b.root.visible && t - b.hit > KNOCK),
      })),
      seat,
      [Math.cos(yaw), Math.sin(yaw)],
    )
    for (const [i, a] of av.entries()) {
      const b = team[i],
        own = i === seat
      const target = own ? local : a
      const px = b.x,
        pz = b.z
      let correcting = false
      if (own && b.respawns === a.respawns) {
        // A server correction (a rejected or timed-out step) moves our runner further than one frame of running.
        // Ease into it instead of popping, and don't turn to face the jump.
        const jump = Math.hypot(target.x - b.x, target.z - b.z)
        if (jump > MAP.runSpeed * 2.6 * dt + 3 && jump < 160) {
          const k = 1 - Math.exp(-dt * 16)
          b.x += (target.x - b.x) * k
          b.z += (target.z - b.z) * k
          correcting = true
        } else {
          b.x = target.x
          b.z = target.z
        }
        b.sx = b.tx = b.x
        b.sz = b.tz = b.z
        b.at = t
      } else if (own || b.respawns !== a.respawns || Math.hypot(a.x - b.tx, a.z - b.tz) > 160) {
        b.x = b.sx = b.tx = target.x
        b.z = b.sz = b.tz = target.z
        b.at = t
      } else {
        // Other players and bots arrive as discrete rollup steps. Glide from where they are drawn to each new
        // position over the usual gap between updates, so they run at an even speed instead of hopping.
        if (a.x !== b.tx || a.z !== b.tz) {
          if (b.at) b.gap = Math.min(0.7, Math.max(0.08, b.gap * 0.75 + (t - b.at) * 0.25))
          b.sx = b.x
          b.sz = b.z
          b.tx = a.x
          b.tz = a.z
          b.at = t
        }
        const f = Math.min(1, (t - b.at) / (b.gap * 1.1))
        b.x = b.sx + (b.tx - b.sx) * f
        b.z = b.sz + (b.tz - b.sz) * f
      }
      b.respawns = a.respawns
      const d = length(pos, xy(b)) / 10
      b.root.visible = b.shadow.visible = d < 58
      if (!b.root.visible) continue
      b.floor = own ? floor : a.level === 4 ? 0 : Math.max(0, a.level - 1)
      const groundY = height(xy(b)) + 0.11 + b.floor * storey,
        y = groundY + (own ? jump : 0),
        speed = Math.min(1, Math.hypot(b.x - px, b.z - pz) / Math.max(0.01, dt * 55))
      const eased = 1 - Math.exp(-dt * 10)
      b.ox += (shifts[i][0] - b.ox) * eased
      b.oz += (shifts[i][1] - b.oz) * eased
      const thrown = store.prefs.reduce ? knock(-1) : knock(t - b.hit)
      const bx = (b.x + b.ox) / 10 + b.hitX * thrown.out,
        bz = (b.z + b.oz) / 10 + b.hitZ * thrown.out
      b.root.position.set(bx, y + thrown.hop, bz)
      if (own && hideThief)
        b.root.position.addScaledVector(new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), -1.16)
      b.shadow.position.set(b.root.position.x, groundY + 0.015, b.root.position.z)
      // Turn toward the heading over a few frames, so a one-frame wobble never spins the runner around.
      const heading = correcting
        ? null
        : speed > 0.1
          ? Math.atan2(b.x - px, b.z - pz)
          : own
            ? pi - yaw
            : null
      if (t - b.swing < 0.5) b.root.rotation.y = b.swingYaw
      else if (t - b.hit < KNOCK) b.root.rotation.y = Math.atan2(-b.hitX, -b.hitZ)
      else if (heading !== null) {
        const turn = Math.atan2(
          Math.sin(heading - b.root.rotation.y),
          Math.cos(heading - b.root.rotation.y),
        )
        b.root.rotation.y += turn * (1 - Math.exp(-dt * 18))
      }
      const heavy = loot(a)
      b.bag.visible = heavy && !a.carrying
      b.root.rotation.order = 'YXZ'
      b.root.rotation.x = thrown.tip ? -thrown.tip : heavy ? 0.29 : 0
      const mine = Array.from({ length: a.carrying }, (_, j) => ({
        id: a.carry[j],
        from: a.carryFrom[j],
        pad: a.carryPad[j],
      }))
      const same = (p: (typeof mine)[number]) => (q: (typeof mine)[number]) =>
        p.id === q.id && p.from === q.from && p.pad === q.pad
      // A new tag slot on this avatar means its owner just caught it: the owner swings, the thief goes flying and
      // the brainrot sails home to the pad it came from.
      const tags = a.tagSlots ?? []
      if (seenTags[i])
        tags.forEach((slot, owner) => {
          if (slot <= (seenTags[i][owner] ?? 0) || !team[owner]) return
          const o = team[owner]
          const far = Math.hypot(b.x - o.x, b.z - o.z)
          b.hitX = far > 2 ? (b.x - o.x) / far : dx
          b.hitZ = far > 2 ? (b.z - o.z) / far : dz
          b.hit = t
          o.swing = t
          o.swingYaw = Math.atan2(b.hitX, b.hitZ)
          o.bonk(t)
          pop(i, 'BONK!', t, bx, y + 4.2, bz)
          const back = (held[i] ?? []).find((p) => p.from === owner + 1 && !mine.some(same(p)))
          if (!back || back.pad >= rules.padCap(bases[owner].upgrades[2])) return
          const to = padPoint(owner, back.pad)
          const way = Math.hypot(to[0] - bx, to[2] - bz)
          flights.push({
            id: back.id,
            from: [bx, y + 1, bz],
            to,
            at: t + 0.12,
            secs: Math.max(1.25, Math.min(2.1, 0.55 + way / 17)),
            height: 2.1,
            lands: 'pad:' + owner + ':' + back.pad,
            turns: 2,
            hang: 0.38,
          })
          flying.add('pad:' + owner + ':' + back.pad)
        })
      seenTags[i] = [...tags]
      // A stolen brainrot leaps off its pad into the thief's hand.
      if (held[i])
        for (const p of mine)
          if (p.from && !held[i].some(same(p)) && p.pad < rules.padCap(bases[p.from - 1].upgrades[2])) {
            flights.push({
              id: p.id,
              from: padPoint(p.from - 1, p.pad),
              to: [bx, y + 0.95, bz],
              at: t,
              secs: 0.42,
              height: 1.5,
              lands: 'hand:' + i,
              turns: 1,
            })
            flying.add('hand:' + i)
            pop(i, 'YOINK!', t, bx, y + 4, bz)
          }
      held[i] = mine
      if (t - b.hit < KNOCK && !store.prefs.reduce) {
        stars.burst(bx, y + 1.3, bz, t - b.hit, -yaw)
        if (t - b.hit > 0.3)
          stars.dizzy(
            bx + b.hitX * 1.25 * Math.sin(thrown.tip),
            y + 0.35 + 1.45 * Math.cos(thrown.tip),
            bz + b.hitZ * 1.25 * Math.sin(thrown.tip),
            t,
            -yaw,
          )
      }
      b.pose(t * (heavy ? 9.75 : 13) + i, speed, own && jump > 0.03, a.carrying > 0, t)
      if (a.carrying && !flying.has('hand:' + i)) {
        b.root.updateMatrixWorld(true)
        b.grip.getWorldPosition(hand)
        for (let j = 0; j < a.carrying; j++)
          show(a.carry[j], hand.x, hand.y - 0.05 + j * 0.8, hand.z, 0.84, t, -yaw, d)
      }
      if (!own && d < (phone ? 20 : 32)) {
        const idx = n
        const yours = mine.find((p) => p.from === seat + 1)
        if (yours)
          label(bx, y + 2.6, bz, '#' + (i + 1) + ' has your ' + rules.creature(yours.id).name, 'robber')
        else label(bx, y + 2.45, bz, '#' + (i + 1), a.bot ? 'bot' : 'human')
        if (!a.bot && n > idx) {
          list[idx].dataset.seat = String(i)
          list[idx].dataset.pos = xy(b).join(',')
        }
      }
    }
    stars.commit()
    for (const p of bonks) {
      const age = t - p.at
      p.el.hidden = age < 0 || age > 0.9
      if (p.el.hidden) continue
      const v = proj.set(p.x, p.y + age * 0.9, p.z).project(cam)
      p.el.hidden = v.z >= 1
      p.el.style.transform = `translate(${((1 + v.x) * innerWidth) / 2}px, ${((1 - v.y) * innerHeight) / 2}px) translate(-50%, -50%) scale(${1 + Math.min(1, age * 6) * 0.35 - age * 0.25})`
      p.el.style.opacity = String(Math.min(1, (0.9 - age) * 4))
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
      house.update(b.upgrades[2], t, cut, cam, store.prefs.reduce, false)
      if (i === seat)
        markers(
          !!thief.carrying && d < 19,
          preferred,
          (j) =>
            j < rules.padCap(b.upgrades[2]) &&
            !b.pads[j].creature &&
            rules.floorOf(j) === Math.max(0, thief.level - 1),
          (j) => {
            const [px, pz] = spotXZ(j)
            return [ox + px, 0.51 + house.height(rules.floorOf(j)), oz + pz]
          },
          t,
          store.prefs.reduce,
          (j) => d < 19 && !!b.pads[j]?.creature && !b.pads[j].lifted && rules.floorOf(j) <= cut,
        )
      for (const [j, p] of b.pads.entries()) {
        const f = rules.floorOf(j)
        if (!p.creature || p.lifted || f > cut || flying.has('pad:' + i + ':' + j)) continue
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
          1.15,
          t,
          overview
            ? 0
            : (thief.yoinkSeat === i + 1 && thief.yoinkPad === j) || (i === seat && j === reveal)
              ? Math.atan2(cam.position.x - ax, cam.position.z - az)
              : -yaw,
          d,
        )
      }
      if (!overview && d < (phone ? 23 : 34) && d > 8)
        label(bx / 10, 9.1, bz / 10, 'BASE 0' + (i + 1), i === seat ? 'home' : 'base')
    }
    for (const f of flights) {
      const p = flightAt(f, t)
      if (!p) continue
      show(f.id, p.x, p.y, p.z, 1, t, -yaw + p.spin, Math.hypot(p.x - x, p.z - z))
      for (let j = 1; j < 7; j++) {
        const q = flightAt(f, t - j * 0.045)
        if (q) stars.trail(q.x, q.y + 0.5, q.z, j / 7, -yaw, q.spin + j)
      }
    }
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
      }
      // The Tolyscar comes down spinning, twice the size of a listing, and lands in a burst of stars.
      show(
        id,
        pt[0] / 10,
        0.45 + left * 1.3,
        pt[1] / 10,
        o.airdrop ? 1.9 : 1.25,
        t,
        o.airdrop && left ? t * 5 : -yaw,
        d,
      )
      if (o.airdrop && !left && clock - o.listedAt < 0.55)
        stars.burst(pt[0] / 10, 1.6, pt[1] / 10, clock - o.listedAt, -yaw)
      if (
        !overview &&
        !left &&
        ((nearestIndex === i && distance <= 120) || (goal && length(pt, goal) < 1))
      ) {
        const c = rules.creature(id)
        label(
          pt[0] / 10,
          2.91,
          pt[1] / 10,
          '<i class="pip tier' + c.tier + '"></i>' + Math.round(c.rate * mult) + ' /s',
          'listing',
        )
      }
    }
    const open = sec < room.vaultOpenUntil
    door.position.set(0, open ? 7.3 : 0, MAP.vaultWallZ / 10)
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
