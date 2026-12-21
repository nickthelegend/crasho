import { registerSign } from './sightline'
import { houseWidth } from '../game/home'
import { MAP } from '@crasho/sdk'
import { structureMaterial, protectSurface, streetMaterial } from './payoff'
import { makeHouse } from './homes'
import * as T from 'three'
import {
  C,
  PI,
  bake,
  ball,
  box,
  canvasMap,
  cut,
  cyl,
  group,
  lathe,
  put,
  ring,
  solid,
  stamp,
  streetBatch,
  tube,
} from './kit'
import { home, side, decks, type State } from '../game/state'
import { district } from './district'
const {
  red,
  orange,
  green,
  leaf,
  cream,
  white,
  gold,
  yellow,
  honey,
  blue,
  sky,
  violet,
  plum,
  ink,
  lime,
  silver,
  cyan,
} = C
const roofs = [red, lime, gold, sky, violet, red, lime, gold]
function tile(plaza = false) {
  const { ctx, map } = canvasMap(512, 512)
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 512, 512)
  const step = plaza ? 128 : 256
  for (let i = 0; i < 512; i += step)
    for (let j = 0; j < 512; j += step) {
      ctx.fillStyle = '#dacfd1'
      ctx.fillRect(i, j, step, step)
      ctx.fillStyle = plaza ? ((i + j) % 256 ? '#f9f3eb' : '#fffaf5') : '#fdfcf5'
      ctx.beginPath()
      ctx.roundRect(i + 2, j + 2, step - 4, step - 4, 8)
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()
    }
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
export function ground(p: T.Object3D, w: number, d: number, z: number, c: number, plaza = false) {
  const map = tile(plaza)
  map.repeat.set(w / 4, d / 4)
  put(
    p,
    new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map, color: c })),
    0,
    0,
    z,
  ).rotation.x = -PI / 2
}
export function arrow(p: T.Object3D, x: number, y: number, z: number, s: number) {
  const a = cut(
    p,
    white,
    x,
    y,
    z,
    [
      [-0.6, -0.38],
      [0, 0],
      [0.6, -0.38],
      [0.6, -0.12],
      [0, 0.3],
      [-0.6, -0.12],
    ],
    0.014,
    0,
  )
  a.rotation.x = -PI / 2
  a.scale.setScalar(s)
}
function awning(p: T.Object3D, c: number, w: number, y: number, z: number, n = 7) {
  for (let j = 0; j < n; j++) {
    const x = w * ((j + 0.5) / n - 0.5)
    box(p, j % 2 ? white : c, x, y, z, w / n, 0.136, 1.42).rotation.x = 0.33
    ball(p, j % 2 ? white : c, x, y - 0.204, z + 0.665, w / n + 0.013, 0.54, 0.188, 7)
  }
}
export function building(col: number, kind: number) {
  const p = new T.Group(),
    h = 6 + kind * 1.47
  box(p, kind % 2 ? 0xffcd85 : 0xffdfa5, 0, h / 2, 0, 7.92, h, 6)
  for (const y of [3.15, h - 0.41, h]) box(p, white, 0, y, 0, 8.23, 0.271, 6.34)
  for (const x of [-2.53, 0, 2.53]) {
    for (let y = 4.34; y < h - 1; y += 2.91) {
      for (const size of [1.68, 1.335]) {
        const z = size > 1.4 ? 3.046 : 3.104,
          c = size > 1.4 ? white : 0x317fa0
        box(p, c, x, y, z, size, 1.55, 0.09)
        ball(p, c, x, y + 0.747, z, size, size * 0.91, 0.096, 10)
      }
      box(p, cream, x, y, 3.197, 0.072, 1.883, 0.05)
      box(p, col, x, y - 0.732, 3.203, 1.94, 0.354, 0.44)
    }
  }
  box(p, col, 0, h + 0.214, 0, 7.83, 0.411, 5.94)
  if (kind % 2) {
    cyl(p, cream, 0, h + 0.666, 0, 2.21, 1.04)
    ball(p, col, 0, h + 1.266, 0, 4.69, 3.51, 4.69, 14)
    ball(p, gold, 0, h + 3, 0, 0.601)
  }
  awning(p, col, 7.92, 2.788, 3.638, 11)
  return bake(p, streetMaterial)
}
export function tree() {
  const p = new T.Group()
  cyl(p, 0x9b5025, 0, 1, 0, 0.21, 2, 0.35, 7)
  for (const [x, y, z, r] of [
    [0, 3.4, 0, 2.5],
    [0.92, 2.7, 0.2, 1.76],
    [-0.87, 2.4, 0.3, 1.91],
    [0, 2.45, -0.67, 1.76],
  ])
    ball(p, y > 3 ? 0x98d832 : 0x58b333, x, y, z, r, r * 1.04, r, 8)
  return bake(p, streetMaterial)
}
export function tower() {
  const p = new T.Group()
  box(p, cream, 0, 6, 0, 4.84, 12, 4.84)
  for (const y of [3, 7.5, 11.8, 15.36]) box(p, white, 0, y, 0, 5.46, 0.4, 5.46)
  for (const j of [-1, 1]) for (const k of [-1, 1]) cyl(p, cream, j * 1.93, 13.56, k * 1.93, 0.381, 3.5)
  for (let i = 0; i < 4; i++) {
    const q = group(p)
    q.rotation.y = (PI * i) / 2
    ball(q, white, 0, 9.7, 2.41, 3.6, 3.6, 0.4)
    ring(q, gold, 0, 9.7, 2.551, 1.82, 0.124, 32)
    box(q, ink, 0.443, 9.7, 2.653, 1.11, 0.125, 0.09)
    box(q, ink, -0.31, 10.1, 2.667, 0.14, 1.07, 0.09).rotation.z = 0.58
  }
  lathe(p, gold, 0, 12.466, 0, [
    [0, 0],
    [1.417, 0],
    [1.463, 0.177],
    [1.05, 0.48],
    [0.926, 1.751],
    [0.56, 2.102],
    [0, 2.32],
  ])
  ball(p, red, 0, 15.47, 0, 5.83, 4, 5.83, 18)
  ball(p, gold, 0, 17.67, 0, 0.78)
  return bake(p, streetMaterial)
}
export function market() {
  const p = new T.Group()
  box(p, 0xce6430, 0, 0.53, 0, 4.5, 1.06, 1.69, 0.073)
  for (const j of [-1, 1]) cyl(p, honey, j * 2.1, 1.65, -0.571, 0.079, 3.3)
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 2; j++)
      ball(
        p,
        [red, orange, lime, violet][Math.floor(i / 3)],
        (i - 4.5) * 0.435,
        1.234 + 0.124 * j,
        j * 0.46,
        0.57,
        0.563,
        0.544,
        6,
      )
  awning(p, red, 4.956, 3.14, 0)
  return bake(p, streetMaterial)
}
function base(i: number, color: number) {
  const p = new T.Group(),
    sg = side(i),
    z = -home(i).d
  box(p, cream, sg * 23, 0.012, z, 16, 0.024, 9.968)
  for (const j of [-1, 1]) {
    box(p, color, sg * 23, 0.382, z + j * 4.937, 16, 0.764, 0.184)
    box(p, white, sg * 23, 0.814, z + j * 4.937, 16, 0.128, 0.235)
    box(p, color, sg * 15, 0.484, z + j * 3.5, 0.31, 0.966, 3)
    cyl(p, white, sg * 15.13, 1.359, z + j * 2, 0.18, 2.718, 0.18)
    cyl(p, ink, sg * 15.13, 1.358, z + j * 2, 0.208, 2.108, 0.208)
    cyl(p, lime, sg * 15.13, 1.358, z + j * 2, 0.222, 1.82, 0.222)
    ball(p, gold, sg * 15.13, 2.785, z + j * 2, 0.54)
  }
  box(p, sky, sg * 14.5, 0.031, z, 1, 0.044, 4)
  return bake(p, streetMaterial)
}
function stairs() {
  const p = new T.Group()
  for (let j = 0; j < 16; j++) {
    const y = ((j + 1) * 4.6) / 16,
      x = 4 + (j + 0.5) * 0.375
    box(p, j % 2 ? 0x00aa46 : 0x00df51, x, y / 2, 0, 0.376, y, 5.96)
    box(p, white, x - 0.13, y + 0.011, 0, 0.114, 0.026, 5.975)
  }
  for (const j of [-1, 1]) {
    box(p, 0xbeff42, 7, 2.438, j * 2.95, 7.61, 0.195, 0.198).rotation.z = 0.654
    for (const x of [4, 10]) {
      cyl(p, cream, x, x === 4 ? 0.29 : 2.56, j * 2.88, 0.176, x === 4 ? 0.58 : 5.12)
      ball(p, gold, x, x === 4 ? 0.65 : 5.24, j * 2.88, 0.416)
    }
  }
  // Arrows on the centre treads identify climbable bays from either approach.
  for (const x of [4.78, 6.64, 8.54]) {
    const g = group(p, x, ((x - 4) * 4.6) / 6 + 0.335, 0)
    g.rotation.z = 0.654
    const a = group(g)
    a.rotation.y = -PI / 2
    arrow(a, 0, 0, 0, 1.69)
  }
  box(p, 0x009848, 12, 2.29, 0, 4, 4.58, 6)
  for (const j of [-1, 1]) {
    cyl(p, 0x004626, 13.48, 5.37, j * 2.47, 0.109, 1.52)
    cyl(p, 0xd3ff41, 13.48, 6.14, j * 2.47, 0.18, 0.21)
  }

  box(p, 0x65ff26, 12, 4.617, 0, 3.755, 0.044, 5.75)
  for (const j of [-1, 1]) {
    box(p, white, 12, 4.642, j * 2.72, 4, 0.035, 0.207)
    cyl(p, cream, 13.6, 2, j * 2.49, 0.276, 4)
  }
  for (let j = 0; j < 3; j++) {
    const a = group(p, 10.6 + j * 0.776, 4.652, 0)
    a.rotation.y = -PI / 2
    arrow(a, 0, 0, 0, 1.27)
  }
  return bake(p, structureMaterial)
}
export function floatSign(
  p: T.Object3D,
  x: number,
  y: number,
  z: number,
  a: number,
  title: string,
  bg: string,
  w: number,
) {
  const { ctx, map } = canvasMap(640, 126)
  ctx.fillStyle = '#fff2d2'
  ctx.beginPath()
  ctx.roundRect(0, 0, 640, 126, 28)
  ctx.fill()
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(6, 6, 628, 114, 24)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.font = '900 76px "Lilita One",sans-serif'
  ctx.fillText(title, 320, 89, 602)
  const sign = put(
    p,
    new T.Mesh(new T.PlaneGeometry(w, w * 0.197), new T.MeshBasicMaterial({ map, alphaTest: 0.4 })),
    x,
    y,
    z,
  )
  protectSurface(sign)
  sign.rotation.y = a
  if (p instanceof T.Scene) registerSign(p, sign, w, title.startsWith('BASE'))
  return sign
}
const halfWidth = MAP.streetHalfWidth / 10
export const sectionColors = [0x9bdc65, 0xffda61, 0xff994e, 0xe05d4f, 0x9261ee]
export function section(world: T.Scene, deco: T.Group, i: number, z: number, length: number) {
  const hue = sectionColors[i]
  const dark = ['#147c48', '#ad7000', '#cb5015', '#ad153d', '#762bd2'][i]
  for (const side of [-1, 1]) {
    const x = halfWidth * side
    for (let d = 0; d <= length; d += 4) {
      cyl(deco, cream, x, 0.51, z - d, 0.16, 1.02)
      ball(deco, hue, x, 1.05, z - d, 0.24)
    }
    for (const y of [0.28, 0.78]) box(deco, hue, x, y, z - length / 2, 0.23, 0.23, length)
    if (i < 4) {
      cyl(deco, cream, x, 2.6, z, 0.46, 5.2)
      for (const y of [0.6, 4.8]) cyl(deco, hue, x, y, z, 0.62, 0.84)
    }
  }
  if (i === 4) {
    const width = z === -240 ? 3.22 : 5.85,
      height = z === -240 ? 8.45 : 6.52
    tube(
      deco,
      gold,
      0.28,
      Array.from({ length: 21 }, (_, j) => [
        width * Math.cos((PI * j) / 20),
        height - 1.7 + 1.7 * Math.sin((PI * j) / 20),
        z + (width > 4 ? 1.08 : 0.42),
      ]),
      32,
    )
    return
  }
  tube(
    deco,
    hue,
    0.48,
    Array.from({ length: 21 }, (_, j) => [
      halfWidth * Math.cos((PI * j) / 20),
      5 + 2.6 * Math.sin((PI * j) / 20),
      z,
    ]),
    32,
  )
  floatSign(world, 0, 7.55, z + 0.55, 0, ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'][i], dark, 9)
}
export function town(world: T.Scene) {
  const skyGeo = new T.SphereGeometry(316, 24, 16)
  const skyDome = new T.Mesh(
    skyGeo,
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying float h;void main(){h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying float h;void main(){gl_FragColor=vec4(mix(vec3(.68,.91,1.),vec3(.035,.439,1.),smoothstep(-.08,.48,h)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  world.add(skyDome)
  const deco = new T.Group(),
    greenery: number[][] = [],
    markets: number[][] = []
  ground(world, 64, 48, 24, 0xffdfb6, true)
  ground(world, 88, 63, 25, 0x97ca48, true)
  world.children.at(-1)!.position.y = -0.14
  for (let i = 0; i < 5; i++) {
    const length = i === 4 ? 24 : MAP.bandLength,
      z = -MAP.blockLength * i
    ground(world, 2 * halfWidth, length, z - length / 2, sectionColors[i])
    if (i < 4)
      ground(world, 2 * halfWidth, MAP.blockLength - length, z - (length + MAP.blockLength) / 2, 0xffdfb6, true)
    section(world, deco, i, z, length)
    for (const j of [-1, 1]) {
      box(deco, cream, j * halfWidth, -0.01, z - length / 2, 0.32, 0.354, length)
      for (let t = 0; t < length; t += 3) box(deco, white, j * 4, 0.012, z - t - 1, 0.095, 0.016, 1.64)
    }
    for (let d = 0; d < length; d += 10) {
      arrow(deco, 0, 0.022, z - d - 2.6, 1.22)
      arrow(deco, 0, 0.022, z - d - 3.27, 1.22)
    }
  }
  for (let j = -halfWidth; j < halfWidth; j++)
    for (let y = 0; y < 2; y++)
      box(deco, (j + y) % 2 ? white : ink, j + 0.5, 0.02, y * 0.56 - 0.29, 1, 0.033, 0.56)
  for (let k = 0; k < 5; k++) {
    const poses: number[][] = []
    for (let z = -264; z <= 40; z += 8)
      for (const j of [-1, 1]) {
        if ((Math.abs(z / 8 + 8 * j) + 6) % 5 !== k) continue
        const x = z < 0 ? halfWidth + 6 : 39
        poses.push([j * x, 0, z, (-j * PI) / 2])
        if (z < 0 && !(z % 16)) greenery.push([j * (halfWidth + 1.72), 0, z + 3, 0, 1.4])
        if (z >= 0) poses.push([z - 20, 0, 54, PI])
      }
    stamp(world, building(roofs[k], k), poses)
  }
  for (let j = 0; j < 12; j++) greenery.push([(j - 6) * 5, 0, 48, 0, 1.13])
  for (const j of [-1, 1]) {
    for (const d of decks) markets.push([j * (halfWidth + 3.4), 0, -d, (-j * PI) / 2])
  }
  stamp(world, market(), markets)
  stamp(world, tree(), greenery)
  const rise = new T.Group()
  world.add(rise)
  district(world, rise)
  for (let i = 0; i < 8; i++) {
    const h = home(i),
      j = side(i)
    floatSign(world, j * 30.625, 2.283, -h.d, (-j * PI) / 2, 'BASE 0' + (i + 1), '#432275', 4.75)
  }
  const stairSet = stamp(
    rise,
    stairs(),
    decks.flatMap((d) => [
      [0, 0, -d],
      [0, 0, -d, PI],
    ]),
  )
  const hidden = new Set<number>()
  stairSet.userData.hidden = hidden
  const bell = tower()
  stamp(world, bell, [
    [-halfWidth - 1, 0, -86, 0, 1.33],
    [-halfWidth - 4.5, 0, -17, 0, 1.13],
    [18, 0, 45, 0, 1.22],
  ])
  box(deco, plum, 0, 7.65, -265, 2 * halfWidth + 6, 15.3, 2)
  for (const j of [-1, 1]) {
    box(deco, violet, ((halfWidth + 3) / 2) * j, 4.8, -240, halfWidth - 3, 9.6, 0.53)
    box(deco, gold, 3.22 * j, 4.42, -240, 0.37, 8.84, 0.786)
  }
  for (const d of [234, 246]) cyl(deco, gold, 0, 0.038, -d, 1.6, 0.076)
  box(deco, plum, 0, 10.22, -240, 2 * halfWidth + 1, 3.54, 1)
  floatSign(world, 0, 10.131, -239.47, 0, 'RUG VAULT', '#762bd2', 11)
  const door = new T.Group()
  box(door, ink, 0, 4.276, 0, 6, 8.55, 0.311)
  ring(door, gold, 0, 4, 0.236, 2.58, 0.214, 24)
  ring(door, honey, 0, 4, 0.266, 1.373, 0.24)
  for (let j = 0; j < 4; j++) box(door, gold, 0, 4, 0.421, 0.25, 4.2, 0.236).rotation.z = (j * PI) / 4
  ball(door, gold, 0, 4, 0.441, 1.43, 1.43, 0.6)
  const gate = put(world, bake(door, streetMaterial), 0, 0, -240)
  const desk = new T.Group()
  for (const j of [-1, 1]) cyl(desk, honey, 2.426 * j, 1.83, 0, 0.088, 3.66)
  box(desk, violet, 0, 0.418, 0, 4.92, 0.836, 0.71, 0.132)
  box(desk, gold, 0, 0.913, 0, 5.175, 0.163, 0.932, 0.069)
  awning(desk, violet, 5.512, 3.382, 0, 9)
  const counter = put(world, bake(desk, streetMaterial), 0, 0, 18)
  for (const j of [-1, 1])
    floatSign(world, 0, 3.966, 18 + j * 0.505, j < 0 ? PI : 0, 'PAWN SHOP', '#7b229b', 5.085)
  world.add(streetBatch(deco, streetMaterial))
  const clouds = new T.Group()
  for (let i = 0; i < 6; i++)
    ball(clouds, white, (i - 3) * 2, Math.sin(i * 3) * 0.76, 0, 6 + (i % 3), 4 + (i % 3), 5, 7)
  stamp(
    world,
    bake(clouds, solid),
    Array.from({ length: 36 }, (_, j) => [
      Math.sin(j * 4.7) * 60,
      17 + (j % 6) * 4,
      55 - j * 10,
      0,
      1.2 + (j % 3),
    ]),
  )
  const houses = roofs.map((c, i) => {
    const house = makeHouse(world, side(i) * 23, -home(i).d, i ? c : sky, (-side(i) * PI) / 2)
    house.root.scale.x = houseWidth
    return house
  })
  const bases = roofs.map((c, i) => {
    const b = base(i, c)
    world.add(b)
    return b
  })
  let lastSkin = 0
  const lasers = roofs.map((_, i) => {
    const g = new T.Group()
    for (let j = 0; j < 5; j++)
      box(g, cyan, side(i) * 15, 0.33 + j * 0.524, -home(i).d, 0.093, 0.126, 4.16)
    return put(
      world,
      bake(
        g,
        new T.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.86, depthWrite: false }),
      ),
    )
  })
  return (s: State, cam: T.Camera, preview = false, reduce = false) => {
    for (const [i, h] of houses.entries()) {
      const p = s.ps[0]
      h.root.visible = Math.abs(p.d - home(i).d) < 66
      h.update(
        s.ps[i].up[2],
        s.t / 60,
        !preview && side(i) * p.x > 18 && Math.abs(p.d - home(i).d) < 5 ? Math.floor(p.floor + 0.02) : 2,
        cam,
        reduce,
        false,
      )
    }
    skyDome.position.copy(cam.position)
    const hero = s.ps[0]
    // Cut away only the stair instance between the lens and the player.
    hidden.clear()
    if (Math.abs(cam.position.z + hero.d) < 11) {
      for (let i = 1; i <= 18; i++) {
        const u = i / 18,
          x = hero.x + (cam.position.x - hero.x) * u
        if (Math.abs(x) < 4) continue
        const d = hero.d + (-cam.position.z - hero.d) * u
        const y = hero.y + 0.6 + (cam.position.y - hero.y - 0.6) * u
        if (y > Math.min(1, (Math.abs(x) - 4) / 6) * (4.6 + s.rise) + 0.54) continue
        const j = decks.findIndex((v) => Math.abs(v - d) <= 3.22)
        if (j >= 0 && !(Math.abs(hero.d - decks[j]) <= 3 && Math.abs(hero.x) > 4))
          hidden.add(j * 2 + +(x < 0))
      }
    }
    counter.visible = Math.abs(hero.d + 18) > 1.1 || Math.abs(hero.x) > 2.9
    if (lastSkin !== s.ps[0].skin) {
      lastSkin = s.ps[0].skin
      world.remove(bases[0])
      bases[0].geometry.dispose()
      bases[0] = base(0, [red, violet, gold, green, C.pink, silver][lastSkin])
      world.add(bases[0])
    }
    const f = Math.min(1, (s.gate - s.t + 18) / 18, (s.t - s.gate + 498) / 18)
    gate.position.y = s.gate ? Math.max(0, f) * 9 : 0
    rise.scale.y = 1 + s.rise / 4.6
    lasers.forEach((a, i) => {
      a.visible = Math.max(s.ps[i].manual, s.ps[i].robbed) > s.t
      const blocked =
        cam.position.x * side(i) > 15 && hero.x * side(i) < 15 && Math.abs(hero.d - home(i).d) < 3
      ;(a.material as T.MeshBasicMaterial).opacity = blocked ? 0.2 : 0.84
    })
    return houses
  }
}
