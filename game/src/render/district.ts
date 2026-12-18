import * as T from 'three'
import {
  C,
  PI,
  bake,
  ball,
  box,
  cyl,
  group,
  lathe,
  put,
  ring,
  solid,
  stamp,
  streetBatch,
  tube,
  cut,
} from './kit'
import { home, side } from '../game/state'
const { red, white, cream, gold, leaf, sky, violet, lime, cyan, honey, ink, orange } = C
function planter() {
  const p = new T.Group()
  box(p, 0xa54527, 0, 0.18, 0, 2, 0.36, 0.74)
  box(p, 0xe07b3d, 0, 0.366, 0, 2.1, 0.16, 0.82, 0.054)
  for (let i = 0; i < 6; i++) {
    const x = i * 0.33 - 0.84
    ball(p, i % 2 ? leaf : 0x81c529, x, 0.49, 0.013, 0.6, 0.518, 0.63, 7)
    ball(p, [white, red, gold][i % 3], x, 0.651, 0.164, 0.216, 0.212, 0.222, 6)
  }
  return bake(p, solid)
}
function lamp() {
  const p = new T.Group()
  cyl(p, ink, 0, 1.37, 0, 0.058, 2.74, 0.105, 8)
  cyl(p, ink, 0, 0.24, 0, 0.154, 0.48, 0.236, 8)
  cyl(p, gold, 0, 2.64, 0, 0.253, 0.155, 0.18, 8)
  ball(p, 0xfff4a6, 0, 2.977, 0, 0.621, 0.686, 0.621, 10)
  cyl(p, ink, 0, 3.286, 0, 0.077, 0.206, 0.291, 8)
  ball(p, gold, 0, 3.436, 0, 0.145)
  return bake(p, solid)
}
function parasol() {
  const p = new T.Group()
  cyl(p, cream, 0, 1.252, 0, 0.063, 2.51)
  for (let i = 0; i < 10; i++) {
    const g = group(p, 0, 2.453, 0)
    g.rotation.y = (i * PI) / 5
    const c = i % 2 ? white : red
    shapeCone(g, c)
    ball(g, c, 0.43, -0.033, 1.296, 0.876, 0.376, 0.38, 6).rotation.y = 0.315
  }
  ball(p, gold, 0, 3.11, 0, 0.187)
  return bake(p, solid)
}
function shapeCone(p: T.Group, c: number) {
  const a = ball(p, c, 0, 0, 0, 0.01)
  a.geometry = new T.CylinderGeometry(0.015, 1.456, 0.618, 3, 1, true, 0, PI / 5)
  a.scale.setScalar(1)
  a.position.y = 0.309
}
function spray() {
  const p = new T.Group()
  lathe(p, cream, 0, 0, 0, [
    [0, 0],
    [0.89, 0],
    [1, 0.144],
    [0.918, 0.33],
    [0.314, 0.411],
    [0.114, 1.42],
    [0, 1.42],
  ])
  cyl(p, cyan, 0, 0.356, 0, 0.82, 0.084)
  for (let i = 0; i < 6; i++) {
    const g = group(p)
    g.rotation.y = (i * PI) / 3
    tube(
      g,
      0x64daff,
      0.046,
      [
        [0, 1.43, 0],
        [0.261, 1.616, 0],
        [0.48, 1.361, 0],
        [0.755, 0.501, 0],
      ],
      9,
    )
    ball(g, white, 0.655, 0.97, 0, 0.096, 0.183, 0.09, 6)
  }
  ball(p, sky, 0, 1.578, 0, 0.334)
  return bake(p, solid)
}
export function district(world: T.Scene, high: T.Group) {
  const flowers: number[][] = [],
    lights: number[][] = [],
    umbrellas: number[][] = [],
    sprays: number[][] = []
  const p = new T.Group()
  for (const j of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = 6 + i * 12
      for (const v of [-1, 1]) flowers.push([j * 14.86, 0.032, z + v * 3.63, PI / 2, 0.875])
      lights.push([j * 14.9, 0, z + 5.46])
      for (let k = 0; k < 3; k++) {
        const x = (8.4 + k * 1.38) * j
        const q = group(p, x, 0.013, z)
        q.rotation.y = (-j * PI) / 2
        cut(
          q,
          i || j === 1 ? 0xfff3ce : sky,
          0,
          0,
          0,
          [
            [-0.544, -0.464],
            [0, -0.122],
            [0.544, -0.464],
            [0.544, -0.064],
            [0, 0.292],
            [-0.544, -0.064],
          ],
          0.018,
          0,
        ).rotation.x = -PI / 2
      }
    }
    box(p, white, 12.9 * j, 0.012, 24, 0.123, 0.023, 47)
    box(p, 0xff8c47, 13.1 * j, 0.011, 24, 0.109, 0.021, 47)
    for (let k = 0; k < 12; k++) box(p, white, j * 3.6, 0.013, 2 + k * 4, 0.153, 0.025, 2.5)
    for (const d of [10, 50, 130, 170]) {
      umbrellas.push([13.244 * j, 4.643, -d - 1.826, 0, 0.883])
      flowers.push([13.42 * j, 4.652, -d + 1.772, PI / 2, 0.76])
    }
    sprays.push([13.263 * j, 4.647, -30])
    for (let d = 0; d < 240; d += 20) {
      lights.push([13.522 * j, 0, -d - 4])
      flowers.push([13.245 * j, 0, -d - 5.5, PI / 2])
    }
    for (const d of [150, 190, 230]) {
      for (const k of [-1, 1]) {
        cyl(p, orange, 10.178 * j, 2.31, -d + 2.88 * k, 0.119, 4.62, 0.119, 8)
        box(p, orange, 11.615 * j, 1.022, -d + 2.93 * k, 3.1, 0.205, 0.145)
      }
    }
  }
  for (const d of [1, 61, 121, 181]) {
    const color = [lime, gold, orange, red][Math.floor(d / 60)]
    for (const j of [-1, 1]) {
      cyl(p, white, 13.63 * j, 4.385, -d, 0.18, 8.77, 0.215)
      ball(p, gold, j * 13.63, 8.81, -d, 0.59)
    }
    tube(
      p,
      ink,
      0.038,
      [
        [-13.6, 8.44, -d],
        [0, 7.024, -d],
        [13.6, 8.44, -d],
      ],
      28,
    )
    for (let j = -12; j <= 12; j++) {
      const y = 7.02 + j * j * 0.00751
      cut(
        p,
        j % 2 === 0 ? color : white,
        j,
        y,
        -d,
        [
          [-0.354, 0],
          [0.354, 0],
          [0, -0.747],
        ],
        0.04,
        0,
      )
    }
  }
  // Shallow park edge behind each garage. Leave the chase lane empty.
  for (const j of [-1, 1])
    for (let i = 0; i < 11; i++) {
      const z = 2.5 + i * 4.2
      ball(p, 0x55b741, j * 32.92, 0.586, z, 2.29, 2.144, 4.85, 8)
    }
  world.add(streetBatch(p))
  stamp(
    world,
    planter(),
    flowers.filter((a) => a[1] < 4),
  )
  stamp(world, lamp(), lights)
  stamp(
    high,
    planter(),
    flowers.filter((a) => a[1] >= 4),
  )
  stamp(high, parasol(), umbrellas)
  stamp(high, spray(), sprays)
}
