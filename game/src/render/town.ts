import { makeHouse } from './homes'
import { formatPrice } from '../market/oracle'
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
  shape,
  solid,
  stamp,
  streetBatch,
  tube,
} from './kit'
import { home, pad, side, decks, cast, groups, type State } from '../game/state'
import { coins } from '../market/accounts'
import { change } from '../market/oracle'
import { district } from './district'
import { crashBear } from './crashBear'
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
  return bake(p, solid)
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
  return bake(p, solid)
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
  return bake(p, solid)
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
  return bake(p, solid)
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
  return bake(p, solid)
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
  return bake(p, solid)
}
function floatSign(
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
    new T.Mesh(new T.PlaneGeometry(w, w * 0.197), new T.MeshBasicMaterial({ map, transparent: true })),
    x,
    y,
    z,
  )
  sign.rotation.y = a
  return sign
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
    const length = i === 4 ? 24 : 60,
      z = -60 * i
    ground(world, 28, length, z - length / 2, [0x9bdc65, 0xffda61, 0xff994e, 0xe05d4f, 0x614078][i])
    for (const j of [-1, 1]) {
      box(deco, cream, j * 14, -0.01, z - length / 2, 0.32, 0.354, length)
      for (let t = 0; t < length; t += 3) box(deco, white, j * 4, 0.012, z - t - 1, 0.095, 0.016, 1.64)
    }
    for (let d = 0; d < length; d += 10) {
      arrow(deco, 0, 0.022, z - d - 2.6, 1.22)
      arrow(deco, 0, 0.022, z - d - 3.27, 1.22)
    }
  }
  for (let j = -14; j < 14; j++)
    for (let y = 0; y < 2; y++)
      box(deco, (j + y) % 2 ? white : ink, j + 0.5, 0.02, y * 0.56 - 0.29, 1, 0.033, 0.56)
  for (let k = 0; k < 5; k++) {
    const poses: number[][] = []
    for (let z = -264; z <= 40; z += 8)
      for (const j of [-1, 1]) {
        if ((Math.abs(z / 8 + 8 * j) + 6) % 5 !== k) continue
        const x = z < 0 ? 20 : 39
        poses.push([j * x, 0, z, (-j * PI) / 2])
        if (z < 0 && !(z % 16)) greenery.push([j * 15.72, 0, z + 3, 0, 1.4])
        if (z >= 0) poses.push([z - 20, 0, 54, PI])
      }
    stamp(world, building(roofs[k], k), poses)
  }
  for (let j = 0; j < 12; j++) greenery.push([(j - 6) * 5, 0, 48, 0, 1.13])
  for (const j of [-1, 1]) {
    for (let t = 0; t < 7; t++) markets.push([j * 11.96, 0, -t * 40 - 10, (-j * PI) / 2])
    for (let t = 0; t < 6; t++) {
      const z = -20 - 40 * t
      box(deco, ink, j * 12, 3.182, z, 0.29, 6.375, 0.276)
      box(deco, ink, j * 12, 6.97, z, 4.985, 2.585, 0.303, 0.145).rotation.y = -j * 0.64
    }
    for (const z of [-30, -90]) {
      cyl(deco, cream, 12 * j, 1.93, z, 1.82, 3.88)
      for (let t = 0; t < 3; t++)
        cyl(deco, t % 2 ? cyan : white, 12 * j, 0.48 + t * 1.21, z, 2.01 - t * 0.23, 0.411)
    }
    for (const z of [-70, -110]) {
      box(deco, blue, 12 * j, 1.921, z, 3.81, 3.79, 5.411, 0.271)
      box(deco, sky, 12 * j, 2.412, z + 2.664, 3.326, 1.531, 0.268, 0.13)
      for (const k of [-1, 1]) ball(deco, yellow, 12 * j + k * 1.18, 1.111, z + 2.68, 0.562, 0.56, 0.272)
    }
    for (const z of [-150, -190, -230, -252]) {
      for (const k of [-1, 1]) {
        box(deco, gold, 12 * j, 2, z + k * 2.48, 5.4, 0.193, 0.19).rotation.z = 0.828 * k
        box(deco, silver, 12 * j, 2, z + k * 2.48, 5.4, 0.192, 0.187).rotation.z = -0.828 * k
      }
    }
  }
  stamp(world, market(), markets)
  stamp(world, tree(), greenery)
  const rise = new T.Group()
  world.add(rise)
  district(world, rise)
  for (const [i, name] of ['DEGEN STREET', 'YELLOW', 'ORANGE', 'RED'].entries()) {
    const bg = ['#157c48', '#b9740a', '#cf4f1f', '#b10939'][i]
    floatSign(world, 0, 7.564, -0.9 - 60 * i, 0, name, bg, i ? 5.7 : 8.1)
  }
  for (let i = 0; i < 8; i++) {
    const h = home(i),
      j = side(i)
    floatSign(
      world,
      j * 30.625,
      2.283,
      -h.d,
      (-j * PI) / 2,
      i ? 'BASE 0' + (i + 1) : 'HOME',
      '#432275',
      4.75,
    )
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
    [-15, 0, -86, 0, 1.33],
    [-18.5, 0, -17, 0, 1.13],
    [18, 0, 45, 0, 1.22],
  ])
  const arch = new T.Group()
  for (const z of [-210, -208]) {
    tube(
      arch,
      cream,
      1.01,
      Array.from({ length: 19 }, (_, j) => [
        Math.cos((j * PI) / 18) * 14,
        Math.sin((j * PI) / 18) * 7,
        z,
      ]),
      24,
    )
    box(arch, cream, 0, 7.92, z, 32, 1.82, 1.63)
    box(arch, red, 0, 8.978, z, 32, 0.353, 1.87)
  }
  rise.add(bake(arch, solid))
  put(rise, crashBear(), -9.5, 9.44, -207).rotation.z = 0.1
  box(deco, plum, 0, 7.65, -265, 34, 15.3, 2)
  for (const j of [-1, 1]) {
    box(deco, violet, 8.5 * j, 4.8, -240, 11, 9.6, 0.53)
    box(deco, gold, 3.22 * j, 4.42, -240, 0.37, 8.84, 0.786)
  }
  for (const d of [234, 246]) cyl(deco, gold, 0, 0.038, -d, 1.6, 0.076)
  box(deco, plum, 0, 10.22, -240, 29, 3.54, 1)
  floatSign(world, 0, 10.131, -239.47, 0, 'RUG VAULT', '#762bd2', 11)
  const door = new T.Group()
  box(door, ink, 0, 4.276, 0, 6, 8.55, 0.311)
  ring(door, gold, 0, 4, 0.236, 2.58, 0.214, 24)
  ring(door, honey, 0, 4, 0.266, 1.373, 0.24)
  for (let j = 0; j < 4; j++) box(door, gold, 0, 4, 0.421, 0.25, 4.2, 0.236).rotation.z = (j * PI) / 4
  ball(door, gold, 0, 4, 0.441, 1.43, 1.43, 0.6)
  const gate = put(world, bake(door), 0, 0, -240)
  const desk = new T.Group()
  for (const j of [-1, 1]) cyl(desk, honey, 2.426 * j, 1.83, 0, 0.088, 3.66)
  box(desk, violet, 0, 0.418, 0, 4.92, 0.836, 0.71, 0.132)
  box(desk, gold, 0, 0.913, 0, 5.175, 0.163, 0.932, 0.069)
  awning(desk, violet, 5.512, 3.382, 0, 9)
  const counter = put(world, bake(desk, solid), 0, 0, 18)
  for (const j of [-1, 1])
    floatSign(world, 0, 3.966, 18 + j * 0.505, j < 0 ? PI : 0, 'PAWN SHOP', '#7b229b', 5.085)
  world.add(streetBatch(deco))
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
    house.root.scale.x = 0.77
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
  const avatars = coins.map((c) => {
    const i = new Image()
    i.src = './art/logos/' + c + '.png'
    return i
  })
  const bills = coins.slice(0, 12).map((_, i) => {
    const { ctx, map } = canvasMap(512, 256),
      j = side(i),
      angle = -j * 0.64
    const b = put(
      world,
      new T.Mesh(new T.PlaneGeometry(4.73, 2.392), new T.MeshBasicMaterial({ map, side: T.DoubleSide })),
      j * 12 + Math.sin(angle) * 0.18,
      6.97,
      -20 - Math.floor(i / 2) * 40 + Math.cos(angle) * 0.18,
    )
    b.rotation.y = angle
    return { i, ctx, map, panel: b, feed: null as State['feed'] | null }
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
    for (const bill of bills) {
      if (bill.feed === s.feed || Math.abs(bill.panel.position.z - cam.position.z) > 135) continue
      bill.feed = s.feed
      const { i, ctx, map } = bill
      const index = (i + Math.floor(s.t / 600)) % coins.length,
        coin = coins[index]
      const q = s.feed[coin] || [],
        delta = change(q),
        price = q.at(-1)?.price
      ctx.fillStyle = '#221933'
      ctx.fillRect(0, 0, 512, 256)
      ctx.fillStyle = '#fff5dc'
      ctx.font = '44px "Lilita One"'
      if (avatars[index].naturalWidth) ctx.drawImage(avatars[index], 16, 10, 56, 56)
      ctx.fillText(coin, 85, 57, 226)
      ctx.font = 'bold 38px Nunito'
      ctx.fillText(price ? 'USD ' + formatPrice(price) : 'USD —', 24, 109)
      ctx.fillStyle = delta === null ? '#ffc537' : delta >= 0 ? '#84ff59' : '#ff565d'
      ctx.fillText(
        q.at(-1)?.closed
          ? 'market closed'
          : delta === null
            ? q.length + '/60'
            : (delta > 0 ? '+' : '') + delta.toFixed(2) + '%',
        328,
        57,
        165,
      )
      const slice = q.slice(-60).map((a) => a.price),
        lo = Math.min(...slice),
        hi = Math.max(...slice)
      const h = (v: number) => 226 - ((v - lo) / Math.max(1e-15, hi - lo)) * 94
      for (let j = 0; j + 4 < slice.length; j += 5) {
        const v = slice.slice(j, j + 5),
          x = 34 + 7.9 * j
        ctx.fillStyle = v[4] >= v[0] ? '#9cff40' : '#ff3454'
        ctx.fillRect(x, h(Math.max(...v)), 3, Math.max(2, h(Math.min(...v)) - h(Math.max(...v))))
        ctx.fillRect(x - 10, h(Math.max(v[0], v[4])), 23, Math.max(3, Math.abs(h(v[0]) - h(v[4]))))
      }
      map.needsUpdate = true
    }
    return houses
  }
}
