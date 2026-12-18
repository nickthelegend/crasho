import { bearWave, bull, candleHeight } from '../render/candles'
import { makeHouse } from '../render/homes'
import { spotXZ, walkFloor, storey } from '../game/home'
import { income } from './rules'
import * as T from 'three'
import { MAP, rules, type RoomState, type AvatarState } from '@crasho/sdk'
import { C, group, ball, cyl, box, ring, bake, solid, colors, stamp } from '../render/kit'
import { building, tree, market, tower, ground, arrow } from '../render/town'
import { runner, coats } from '../render/runner'
import { toy } from '../render/toys'
import { levels, prepareLOD } from '../render/lod'
import { logo } from '../ui/format'
import { store } from '../save'
import { length, xy, type Pos, type XY } from './rules'

const { cream, ink, gold, white, lime, red, sky } = C
const pi = Math.PI
function buildTown(world: T.Scene) {
  const g = new T.Group()
  ground(world, 120, 225, 12.5, 0xffdeb1, true)
  const bands = [
    [56, 28, 0xa9df60],
    [28, 3, 0xffdc54],
    [3, -24, 0xff9652],
    [-24, -60, 0xff5464],
    [-60, -100, 0x9261ee],
  ]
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
  for (const [i, [x, z]] of MAP.slots.entries()) {
    const base = group(g, x / 10, 0, z / 10)
    cyl(base, ink, 0, 0.117, 0, 1.69, 0.207, 1.76, 28)
    cyl(base, 0x4e3d6b, 0, 0.228, 0, 1.565, 0.133, 1.61, 28)
    ring(base, colors[MAP.slotTier[i]], 0, 0.282, 0, 1.5, 0.11, 32).rotation.x = pi / 2
  }
  const [px, pz, pr] = MAP.vaultPlate
  cyl(g, gold, px / 10, 0.09, pz / 10, pr / 10, 0.15, pr / 10, 36)
  ring(g, ink, px / 10, 0.178, pz / 10, pr / 10 - 0.31, 0.091, 36).rotation.x = pi / 2
  arrow(g, 0, 0.2, -68, 2.3)
  for (const j of [-1, 1]) {
    box(g, ink, 5.85 * j, 3.5, -74, 1.52, 7, 1.96, 0.2)
    box(g, gold, 5.85 * j, 3.5, -73, 0.64, 6, 0.167)
  }
  box(g, gold, 0, 7, -74, 13.44, 1, 2.11, 0.19)
  const doorGroup = new T.Group()
  box(doorGroup, 0x433366, 0, 3.4, 0, 10.3, 6.8, 0.73, 0.27)
  for (const j of [-1, 1]) box(doorGroup, gold, 3.38 * j, 3.4, 0.38, 0.58, 6.8, 0.14)
  ring(doorGroup, gold, 0, 3.4, 0.4, 2.1, 0.27, 30)
  for (let k = 0; k < 6; k++)
    box(doorGroup, gold, 0, 3.4, 0.424, 0.23, 4.25, 0.22).rotation.z = (pi * k) / 6
  const door = bake(doorGroup, solid)
  world.add(door)
  for (const [x, z, r] of MAP.highGround) bull(g, x / 10, z / 10, r / 10)
  for (let i = -59; i < 60; i += 2) {
    box(g, ink, i, 0.04, -98.5, 1.98, 0.08, 3)
    box(g, gold, i, 0.13, -98.5, 0.34, 0.14, 3)
  }
  world.add(bake(g, solid))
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
  const { door, lockGates, homes } = buildTown(world)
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
    return { ...model, shadow, x: pt[0], z: pt[1], respawns: -1, floor: 0 }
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
    if (!master.has(k)) {
      const a = toy(k)
      master.set(k, [a, ...levels(a)])
    }
    const src = master.get(k)![dist < 8 ? 0 : dist < 17 ? 1 : 2]
    let m = pool[count++]
    if (!m) {
      m = new T.Mesh(src.geometry, src.material)
      pool.push(m)
      world.add(m)
    }
    m.geometry = src.geometry
    m.visible = true
    m.position.set(x, y + 0.082 * Math.sin(4 * t + k), z)
    m.rotation.set(0, yaw + 0.24 * Math.sin(t + k), 0.049 * Math.cos(3 * t + k))
    m.scale.setScalar(size)
  }
  const labels = document.getElementById('labels')!,
    list: HTMLDivElement[] = []
  const used: number[][] = []
  let n = 0,
    last = 0
  function label(x: number, y: number, z: number, text: string, cls: string) {
    const v = new T.Vector3(x, y, z).project(cam)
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
    if (!phone && sy < 210 && (sx < 306 || sx > innerWidth - 210)) return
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
    item.className = 'net-label ' + cls
    item.style.transform =
      'translate(' +
      Math.round(((1 + v.x) * innerWidth) / 2) +
      'px,' +
      Math.round(((1 - v.y) * innerHeight) / 2) +
      'px) translate(-50%,-100%)'
  }
  function height(p: XY) {
    for (const [x, z, r] of MAP.highGround) {
      const q = length(p, [x, z]) / r
      if (q <= 1) return candleHeight(q)
    }
    return 0.126
  }
  let rise = 0
  function draw(
    room: RoomState,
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
    const dt = Math.min(0.12, t - last)
    last = t
    const phone = innerWidth < 768
    if (
      cam.aspect !== innerWidth / innerHeight ||
      !renderer.domElement.style.width ||
      parseFloat(renderer.domElement.style.width) !== innerWidth
    ) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1))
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
    const alarm =
      !!room.crashTop && clock < room.crashAt + MAP.crash.warn + MAP.crash.rise + MAP.crash.hold
    ;(world.fog as T.Fog).far = alarm ? 195 : 102
    ;(world.fog as T.Fog).near = alarm ? 62 : 31
    ;(world.background as T.Color).set(alarm ? 0xffb080 : 0x91dbff)
    const tremor =
      room.crashTop && store.prefs.shake && !store.prefs.reduce ? (room.mega ? 0.11 : 0.051) : 0
    rise += (high - rise) * (1 - Math.exp(-dt * 18))
    let follow = phone ? 8.35 : 7.55
    if (z < -74 && z - dz * follow > -74 && Math.abs(x) < 6.6) follow = Math.max(1.2, (-74.6 - z) / -dz)
    cam.position.set(
      x - dx * follow + tremor * Math.sin(t * 71),
      5.69 + rise + tremor * Math.cos(t * 45),
      z - dz * follow,
    )
    cam.lookAt(x + dx * 2.65, 1.14 + rise, z + dz * 2.65)
    if (overview) {
      const sign = oz > 95 ? -1 : 1
      cam.position.set(ox + (phone ? 6.5 : 7.5), phone ? 11.9 : 10.6, oz + sign * (phone ? 24 : 17.4))
      cam.lookAt(ox, 4.36, oz)
    } else if (alarm && z > 5 && Math.abs(yaw) < 0.9) {
      cam.position.set(
        x - dx * 10.5 + tremor * Math.sin(t * 71),
        8.1 + rise + tremor * Math.cos(t * 45),
        z - dz * 10.5,
      )
      cam.lookAt(x + dx * 5, 2.45 + rise, z + dz * 5)
    }
    cam.updateMatrixWorld()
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
      b.root.visible = b.shadow.visible = d < 58
      if (!b.root.visible) continue
      const site = MAP.bases.findIndex((_, k) => rules.atBase(xy(b), k))
      b.floor = own
        ? floor
        : site < 0
          ? 0
          : walkFloor(
              (b.x - MAP.bases[site][0]) / 10,
              (b.z - MAP.bases[site][1]) / 10,
              room.bases[site].upgrades[2],
              b.floor,
            )
      const groundY = height(xy(b)) + 0.11 + b.floor * storey,
        y = groundY + (own ? jump : 0),
        speed = Math.min(1, Math.hypot(b.x - px, b.z - pz) / Math.max(0.01, dt * 55))
      b.root.position.set(b.x / 10, y, b.z / 10)
      b.shadow.position.set(b.x / 10, groundY + 0.015, b.z / 10)
      if (speed > 0.1) b.root.rotation.y = Math.atan2(b.x - px, b.z - pz)
      else if (own) b.root.rotation.y = pi - yaw
      b.pose(t * 13 + i, speed, own && jump > 0.03)
      for (let j = 0; j < a.carrying; j++)
        show(a.carry[j], b.x / 10, y + 2.02 + j * 0.98, b.z / 10, 1, t, -yaw, d)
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
      const b = room.bases[i],
        d = length(pos, [bx, bz]) / 10
      lockGates[i].visible = b.lockUntil > sec
      const house = homes[i]
      const cut = overview ? 2 : d < 7.7 ? Math.floor(floor + 0.02) : 2
      house.root.visible = d < 64
      if (!house.root.visible) continue
      house.update(b.upgrades[2], t, cut, cam, store.prefs.reduce)
      for (const [j, p] of b.pads.entries()) {
        const f = rules.floorOf(j)
        if (!p.creature || f > cut) continue
        const [px, pz] = spotXZ(j),
          ax = bx / 10 + px,
          az = bz / 10 + pz
        show(p.creature, ax, 0.51 + house.height(f), az, 1.38, t, overview ? 0 : -yaw, d)
        if (d < 16) {
          const c = rules.creature(p.creature)
          label(
            ax,
            2.52 + house.height(f),
            az,
            logo(c.symbol) + ' $' + income(room, p, sec) + '/s',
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
            (b.lockUntil > sec ? 'Locked ' + (b.lockUntil - sec) + 's' : 'Open'),
          i === seat ? 'home' : 'base',
        )
    }
    for (const [i, pt] of MAP.slots.entries()) {
      const id = room.street[i].creature,
        d = length(pos, pt) / 10
      if (!id) continue
      show(id, pt[0] / 10, 0.45, pt[1] / 10, 1.65, t, -yaw, d)
      if (
        !(alarm && phone) &&
        !overview &&
        d < (phone ? 15 : 21) &&
        (i !== MAP.vaultSlot || room.vaultOpenUntil > sec || z < -74)
      ) {
        const c = rules.creature(id)
        label(
          pt[0] / 10,
          2.91,
          pt[1] / 10,
          logo(c.symbol) + c.name + '<small>' + c.rate + ' Wen/s</small>',
          'listing',
        )
      }
    }
    MAP.highGround.forEach(([hx, hz, r], i) => {
      if (length(pos, [hx, hz]) < (phone ? 174 : 300) && !rules.within(pos, [hx, hz], r))
        label(hx / 10, 5.22, hz / 10, '↑ Green candle', 'roof')
    })
    const open = sec < room.vaultOpenUntil
    door.position.set(0, open ? 7.3 : 0, -74)
    if (z < -38)
      label(
        0,
        7.8,
        -74,
        open ? 'Open · ' + (room.vaultOpenUntil - sec) + 's' : 'Rug Vault · Step on gold',
        'roof',
      )
    const w = rules.waveFront(room.crashAt, room.crashTop, clock)
    lava(t, w === null ? null : w / 10, MAP.crash.floor / 10, room.mega, store.prefs.reduce)
    drops.visible = room.rainUntil > sec
    if (drops.visible) {
      const o = new T.Object3D()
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
    for (let i = n; i < list.length; i++) list[i].className = 'net-hidden'
    for (let i = count; i < pool.length; i++) pool[i].visible = false
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    )
    for (const child of world.children) child.userData.clip?.(frustum, cam, 82)
    renderer.render(world, cam)
  }
  return draw
}
