import { legacy } from '../game/state'
import { medal, enamel } from './medals'
import { assemble } from './parts'
export const rigId = (id: number) => (legacy.indexOf(id) > 0 ? legacy.indexOf(id) : id + 100)
import * as T from 'three'
import { C, PI, ball, bake, box, cut, cyl, group, lathe, ring, shape, tube } from './kit'
const {
  red,
  berry,
  orange,
  lime,
  leaf,
  yellow,
  gold,
  honey,
  sky,
  blue,
  violet,
  plum,
  pink,
  rose,
  cream,
  white,
  ink,
  eye,
  silver,
  cyan,
} = C
const pair = [-1, 1]
function face(p: T.Object3D, y: number, z: number, w: number, angry = true, style = 'grin') {
  const f = group(p, 0, y, z)
  f.scale.setScalar(w)
  f.userData.role = 1
  for (const j of pair) {
    const x = j * 0.137,
      b = style === 'goofy' && j > 0 ? 0.75 : 1
    ball(f, white, x, 0, 0, 0.26 * b, 0.301 * b, 0.149)
    ball(f, eye, x - j * 0.017, 0.005, 0.061, 0.156 * b, 0.194 * b, 0.069)
    ball(f, 0xffffff, x - 0.032, 0.05, 0.094, 0.051, 0.056, 0.022, 7)
    ball(f, 0xffffff, x + 0.023, 0.019, 0.095, 0.023, 0.023, 0.014, 6)
    if (angry)
      ball(f, style === 'fang' ? berry : eye, x, 0.136, 0.058, 0.269, 0.059, 0.066, 10).rotation.z =
        j * (style === 'fang' ? 0.47 : style === 'smug' ? 0.19 : 0.31)
  }
  if (style === 'smug' || style === 'mad') {
    tube(
      f,
      eye,
      0.016,
      [
        [-0.115, -0.17, 0.04],
        [0, style === 'mad' ? -0.14 : -0.205, 0.052],
        [0.12, -0.15, 0.04],
      ],
      5,
    )
  } else if (style === 'beak') {
    ball(f, orange, 0, -0.14, 0.077, 0.14, 0.1, 0.135)
  } else {
    const mouth = group(f, 0, style === 'small' ? -0.168 : -0.202, 0.035)
    mouth.scale.setScalar(style === 'small' ? 0.62 : 1)
    if (style === 'yell') ball(mouth, 0x67102b, 0, 0, 0, 0.18, 0.204, 0.076)
    else
      cut(
        mouth,
        0x5e1124,
        0,
        0,
        -0.022,
        [
          [-0.18, 0.08],
          [-0.089, 0.06],
          [0.066, 0.066],
          [0.175, 0.097],
          [0.155, 0.018],
          [0.099, -0.058],
          [0.031, -0.092],
          [-0.048, -0.088],
          [-0.117, -0.045],
        ],
        0.043,
        0.008,
      )
    ball(mouth, pink, 0.014, -0.043, 0.028, 0.147, 0.083, 0.029)
    if (style !== 'yell') ball(mouth, white, 0, 0.039, 0.032, 0.273, 0.044, 0.024)
    if (style === 'goofy')
      for (const j of pair) box(mouth, white, 0.04 * j, 0.025, 0.05, 0.078, 0.095, 0.048, 0.012)
    if (style === 'fang')
      for (const j of pair) cyl(mouth, white, 0.092 * j, 0.013, 0.05, 0.038, 0.11, 0.002, 6)
  }
  return f
}
function shades(parent: T.Object3D, y: number, z: number, w: number) {
  const p = group(parent)
  p.userData.role = 2
  for (const j of pair) {
    const m = ball(p, ink, j * w * 0.14, y, z, w * 0.265, w * 0.117, 0.066, 8)
    m.rotation.z = j * 0.19
    box(p, plum, j * 0.14 * w, y + 0.041 * w, z + 0.024, 0.29 * w, 0.024, 0.03).rotation.z = j * 0.19
    ball(p, 0xb69dfb, j * 0.14 * w - 0.045, y + 0.015, z + 0.035, 0.044, 0.017, 0.01, 6).rotation.z = 0.5
  }
  box(p, ink, 0, y + 0.028, z, 0.064, 0.025, 0.025)
}
function boot(p: T.Object3D, x: number, y: number, z: number, c: number, jet = false) {
  const g = group(p, x, y, z)
  if (jet) {
    lathe(
      g,
      silver,
      0,
      0,
      0,
      [
        [0, 0],
        [0.135, 0.02],
        [0.13, 0.15],
        [0.082, 0.24],
        [0, 0.24],
      ],
      12,
    )
    for (const yy of [0.04, 0.176])
      ring(g, yy > 0.1 ? gold : lime, 0, yy, 0, 0.122, 0.019, 12).rotation.x = PI / 2
    cut(
      g,
      sky,
      Math.sign(x) * 0.11,
      0.1,
      -0.04,
      [
        [0, 0],
        [Math.sign(x) * 0.103, 0.07],
        [0, 0.099],
      ],
      0.04,
    )
    tube(g, red, 0.034, [
      [0, 0.018, 0],
      [0, -0.07, -0.05],
      [0.03, -0.09, -0.21],
    ])
  } else {
    box(g, white, 0, 0.045, 0.04, 0.236, 0.083, 0.32, 0.035)
    ball(g, c, 0, 0.109, 0.04, 0.248, 0.19, 0.332)
    for (const a of [0, 0.059]) box(g, yellow, 0, 0.195 - a * 0.46, a + 0.074, 0.126, 0.018, 0.025)
  }
}
function helmet(p: T.Object3D, c: number, y: number) {
  ball(p, c, 0, y, 0, 0.74, 0.44, 0.67)
  for (let j = -2; j <= 2; j++)
    box(p, ink, j * 0.091, y + 0.064, 0.306 - Math.abs(j) * 0.022, 0.043, 0.119, 0.018)
  ring(p, gold, 0, y - 0.01, 0, 0.362, 0.025).rotation.x = PI / 2
  cyl(p, gold, 0, y + 0.212, 0, 0.08, 0.095)
  for (let j = 0; j < 3; j++)
    ball(p, red, 0.08 + j * 0.063, y + 0.305, -0.07 * j, 0.18, 0.238, 0.32).rotation.z = 0.8
}
function gem(p: T.Object3D, x: number, y: number, z: number, r: number) {
  return shape(p, new T.OctahedronGeometry(r), cyan, x, y, z)
}
function icing(p: T.Object3D, c: number, y: number, r: number) {
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * r * 0.27
    ball(p, c, x, y - 0.026 * (i % 3), r * Math.cos(x / r), 0.1, 0.14 + 0.048 * (i % 3), 0.1, 7)
  }
}
function sprinkles(p: T.Object3D, y: number, r: number) {
  for (let j = 0; j < 15; j++) {
    const a = j * 2.4,
      b = (j % 4) * 0.22 + 0.15
    ball(
      p,
      [red, lime, gold, sky, pink][j % 5],
      Math.sin(a) * r * Math.cos(b),
      y + r * Math.sin(b),
      Math.cos(a) * r * Math.cos(b),
      0.076,
      0.026,
      0.031,
      6,
    ).rotation.z = j * 0.9
  }
}
export function toy(id: number, edition = false) {
  const k = rigId(id)
  const p = new T.Group()
  switch (k) {
    case 1:
      for (let i = -1; i <= 1; i++)
        ball(
          p,
          0xa807b8,
          i * 0.207,
          0.628,
          0,
          0.587,
          0.69 - 0.09 * Math.abs(i),
          0.7 - 0.08 * Math.abs(i),
          14,
        )
      for (let j = 0; j < 6; j++) {
        const a = (j * PI) / 3
        const g = group(p, 0, 0.92, 0)
        g.rotation.y = a
        ball(g, lime, 0.14, 0.043, 0, 0.42, 0.105, 0.153).rotation.z = -0.29
      }
      tube(p, leaf, 0.037, [
        [0, 0.93, 0],
        [0, 1.08, 0],
        [0.093, 1.134, 0],
      ])
      for (const j of pair) {
        ball(p, red, j * 0.185, 0.36, 0, 0.143, 0.29, 0.15)
        boot(p, j * 0.2, 0.11, j * 0.072, violet, true)
      }
      cyl(p, honey, 0.46, 0.75, 0.148, 0.103, 0.229, 0.082)
      for (const j of pair) {
        cyl(p, gold, j * 0.505, 0.345, 0, 0.026, 0.698)
        ball(p, gold, j * 0.505, 0.706, 0, 0.093)
      }
      face(p, 0.705, 0.317, 1.14)
      break
    case 2: {
      const b = group(p, -0.17, 0.07, 0)
      b.rotation.z = -0.22
      lathe(b, 0xe28a2a, 0, 0, 0, [
        [0, -0.04],
        [0.11, 0],
        [0.1, 0.355],
        [0.17, 0.48],
        [0.31, 0.65],
        [0.32, 0.8],
        [0.235, 0.95],
        [0, 0.99],
      ])
      for (let i = 0; i < 15; i++)
        ball(
          b,
          cream,
          Math.sin(i * 4.1) * 0.09,
          0.099 + i * 0.028,
          0.086 + i * 0.003,
          0.051,
          0.018,
          0.02,
          6,
        ).rotation.z = i
      for (let i = 0; i < 3; i++)
        ball(b, cream, 0.003, 0.21 + i * 0.105, 0.109, 0.18, 0.034, 0.055, 7).rotation.z = 0.47
      helmet(b, gold, 0.921)
      face(b, 0.76, 0.296, 0.906, false, 'goofy')
      break
    }
    case 3:
      for (const j of pair) {
        cyl(p, plum, j * 0.16, 0.295, 0, 0.062, 0.218)
        boot(p, j * 0.16, 0, 0.03, pink)
      }
      lathe(p, pink, 0, 0, 0, [
        [0, 0.36],
        [0.432, 0.407],
        [0.4, 0.727],
        [0.306, 0.925],
        [0.12, 1.042],
        [0, 1.067],
      ])
      for (let i = 0; i < 15; i++) {
        const g = group(p)
        g.rotation.y = (i * PI * 2) / 15
        tube(
          g,
          0xff94ca,
          0.027,
          [
            [0, 0.57, 0.401],
            [0.041, 0.733, 0.39],
            [-0.023, 0.842, 0.342],
            [0, 1.03, 0.144],
          ],
          5,
        )
      }
      cyl(p, rose, 0, 0.527, 0, 0.45, 0.266, 0.478, 20)
      for (let j = 0; j < 17; j++)
        ball(
          p,
          pink,
          0.08 * Math.cos(j * 2.4),
          1.104 + 0.059 * Math.sin(j),
          0.07 * Math.sin(j * 2.4),
          0.178,
          0.179,
          0.16,
          6,
        )
      face(p, 0.578, 0.461, 0.837, true, 'small')
      break
    case 4:
      for (let j = 0; j < 24; j++) {
        const u = (j * PI) / 12
        ball(p, ink, 0.477 * Math.cos(u), 0.546 + 0.477 * Math.sin(u), -0.023, 0.165, 0.167, 0.152, 7)
      }
      ball(p, 0x96d613, 0, 0.546, 0, 1.07, 1.07, 0.66, 16)
      ring(p, 0x8bc400, 0, 0.54, 0, 0.515, 0.032, 26)
      cyl(p, lime, -0.308, 1.035, 0, 0.119, 0.24, 0.07).rotation.z = 0.56
      face(p, 0.647, 0.31, 1.1, true, 'goofy')
      shades(p, 0.576, 0.41, 1.12)
      for (const j of pair)
        tube(p, eye, 0.054, [
          [0, 0.475, 0.431],
          [j * 0.192, 0.424, 0.448],
          [j * 0.344, 0.43, 0.412],
          [j * 0.362, 0.521, 0.401],
        ])
      break
    case 5:
      for (const j of pair) ball(p, orange, j * 0.163, 0.067, 0.07, 0.212, 0.13, 0.266)
      for (let i = 0; i < 3; i++) {
        ball(p, [0xb2ecff, sky, 0x858dff][i], 0, 0.276 + 0.315 * i, 0, 0.72 - i * 0.045, 0.55, 0.623)
        if (!i || i === 2) sprinkles(p, 0.256 + 0.315 * i, 0.313)
      }
      for (const j of pair) {
        ball(p, white, j * 0.085, 0.906, 0.233, 0.315, 0.328, 0.16)
        ball(p, ink, j * 0.233, 0.587, 0.214, 0.137, 0.405, 0.188).rotation.z = -j * 0.76
      }
      face(p, 0.92, 0.315, 0.732, false, 'beak')
      cut(
        p,
        blue,
        0,
        0.51,
        0.333,
        [
          [0, 0],
          [-0.149, 0.122],
          [-0.121, 0.197],
          [-0.067, 0.21],
          [0, 0.16],
          [0.083, 0.21],
          [0.14, 0.17],
          [0.141, 0.116],
        ],
        0.048,
      )
      if (edition) {
        cyl(p, cyan, 0, 0.17, 0, 0.52, 0.32, 0.4)
        for (const j of pair) {
          ball(p, sky, 0.36 * j, 0.49, 0, 0.28)
          face(p, 0.52, 0.15, 0.34, false, 'beak').position.x = 0.36 * j
          box(p, cream, j * 0.411, 0.328, 0.28, 0.16, 0.17, 0.09, 0.03)
        }
      }
      break
    case 6:
      cut(
        p,
        gold,
        0,
        0.093,
        -0.213,
        [
          [-0.456, 0.024],
          [0.406, 0.024],
          [0.171, 0.762],
          [-0.156, 0.684],
        ],
        0.469,
        0.031,
      )
      for (const j of pair) {
        ball(p, honey, j * 0.281, 0.963, -0.014, 0.25, 0.471, 0.28).rotation.z = j * 0.39
        ball(p, orange, j * 0.224, 0.44, 0.278, 0.145, 0.184, 0.111)
        ball(p, honey, j * 0.263, 0.259, 0.26, 0.089)
        ball(p, orange, j * 0.196, 0.082, 0, 0.168, 0.135, 0.207)
      }
      ball(p, gold, 0, 0.821, 0, 0.61, 0.589, 0.476)
      face(p, 0.849, 0.241, 0.845, false)
      ball(p, eye, 0, 0.745, 0.353, 0.102, 0.066, 0.066)
      box(p, ink, 0.306, 0.562, 0.32, 0.225, 0.388, 0.076, 0.039).rotation.z = -0.281
      box(p, sky, 0.306, 0.562, 0.361, 0.192, 0.324, 0.026, 0.026).rotation.z = -0.281
      if (edition) helmet(p, gold, 1.027)
      break
    case 7:
      for (const j of pair) {
        ball(p, red, j * 0.16, 0.307, 0, 0.121, 0.35, 0.125)
        boot(p, j * 0.188, 0, 0, leaf)
        ball(p, red, j * 0.13, 0.464, 0, 0.509, 0.333, 0.667)
      }
      for (let j = -1; j <= 1; j++)
        ball(p, 0xe82917, j * 0.218, 0.673, 0, 0.45, 0.67 - 0.038 * Math.abs(j), 0.605)
      tube(p, leaf, 0.062, [
        [0, 0.94, 0],
        [0.025, 1.104, 0],
        [0.152, 1.145, 0],
      ])
      box(p, 0xaffc60, 0, 0.581, -0.351, 1.019, 1.28, 0.087, 0.036)
      for (const j of pair) {
        box(p, silver, j * 0.504, 0.58, 0.021, 0.045, 1.326, 0.092)
        box(p, silver, 0, 0.58 + 0.636 * j, 0, 1.059, 0.059, 0.092)
      }
      face(p, 0.749, 0.317, 1, true, 'smug')
      shades(p, 0.699, 0.41, 1.07)
      break
    case 8: {
      cut(
        p,
        silver,
        0,
        0.03,
        0,
        [
          [-0.075, 0],
          [0.075, 0],
          [0.04, 0.54],
          [-0.04, 0.54],
        ],
        0.07,
        0.029,
      )
      ball(p, red, 0, 0.173, 0.076, 0.115, 0.22, 0.04)
      const pts = Array.from({ length: 28 }, (_, j) => [
        0.292 * Math.sin((j * PI) / 14),
        0.342 * Math.cos((j * PI) / 14),
      ])
      cut(p, silver, 0, 0.852, -0.014, pts, 0.065, 0.01, [
        [0, 0.238, 0.046],
        [-0.204, 0.095, 0.044],
        [0.204, 0.095, 0.044],
        [-0.114, -0.217, 0.041],
        [0.114, -0.217, 0.041],
      ])
      face(p, 0.844, 0.065, 0.7, true, 'smug')
      ring(p, gold, 0.106, 0.848, 0.151, 0.117, 0.012)
      tube(p, gold, 0.008, [
        [0.215, 0.843, 0.16],
        [0.205, 0.66, 0.14],
        [0.165, 0.739, 0.13],
      ]).userData.role = 3
      break
    }
    case 9:
      for (const j of pair) {
        ball(p, ink, j * 0.136, 0.238, 0, 0.172, 0.417, 0.198).rotation.z = 0.22 * j
        boot(p, j * 0.188, 0.061, 0, ink)
        box(p, j === 1 ? red : lime, j * 0.201, 0.046, -0.052, 0.476, 0.089, 0.131).rotation.z =
          -0.49 * j
        ball(p, ink, j * 0.254, 0.557, 0, 0.141, 0.363, 0.171).rotation.z = -0.699 * j
      }
      box(p, ink, 0, 0.482, 0, 0.417, 0.343, 0.303, 0.065)
      box(p, white, 0, 0.517, 0.164, 0.137, 0.253, 0.05)
      cyl(p, cream, 0, 0.819, 0, 0.393, 0.337, 0.199)
      for (let j = -2; j <= 2; j++)
        tube(
          p,
          0xdd79ec,
          0.051,
          Array.from({ length: 13 }, (_, i) => [
            (i - 6) * 0.06,
            0.991 + Math.cos(i + j) * 0.053,
            j * 0.094,
          ]),
          16,
        )
      face(p, 0.827, 0.302, 0.782, true, 'grin')
      box(p, red, -0.448, 0.63, 0.097, 0.162, 0.243, 0.061).rotation.z = -0.36
      break
    case 10:
      ball(p, 0x00ac98, 0, 0.635, 0, 0.678, 0.643, 0.64, 14)
      face(p, 0.644, 0.31, 1.023, true, 'yell')
      cyl(p, 0x14564e, 0, 0.208, 0, 0.153, 0.416, 0.27)
      for (const j of pair) {
        ball(p, gold, j * 0.081, 0.286, 0.174, 0.057)
        for (let i = 0; i < 4; i++) {
          const y = 0.187 + i * 0.219
          tube(p, 0x00ac98, 0.045, [
            [j * 0.124, 0.157 + i * 0.149, -0.04],
            [j * 0.405, y - 0.066, -0.067],
            [j * 0.556, y + 0.061, -0.012],
            [j * 0.622, y, 0.054],
          ])
          for (let u = 0; u < 3; u++)
            ball(
              p,
              0x7defa3,
              j * (0.385 + 0.064 * u),
              y - 0.096 + 0.045 * u,
              -0.038,
              0.048,
              0.039,
              0.028,
              6,
            )
          const cup = group(p, j * 0.627, y, 0.083)
          cup.rotation.z = -j * 0.56
          cyl(cup, cream, 0, 0, 0, 0.068, 0.132, 0.058, 8)
          cyl(cup, honey, 0, 0.067, 0, 0.057, 0.008, 0.057, 8)
          cyl(cup, red, 0, -0.049, 0, 0.061, 0.038, 0.059, 8)
        }
      }
      break
    case 11: {
      ball(p, 0xdb7522, 0, 0.47, 0, 0.879, 0.874, 0.862, 18)
      sprinkles(p, 0.442, 0.418)
      const g = group(p, 0, 0.392, 0)
      g.rotation.z = 0.147
      g.rotation.x = 0.22
      g.userData.role = 4
      ring(g, white, 0, 0, 0, 0.526, 0.093, 26).rotation.x = PI / 2
      for (let i = 0; i < 17; i++)
        ball(
          g,
          [pink, gold, lime, sky][i % 4],
          0.55 * Math.cos(i * 2.4),
          0.074,
          0.55 * Math.sin(i * 2.4),
          0.084,
          0.03,
          0.052,
          6,
        )
      face(p, 0.615, 0.401, 1.04, false)
      for (const j of pair) {
        gem(p, j * 0.125, 0.588, 0.502, 0.034)
        ball(p, white, j * 0.129, 0.979, 0, 0.068, 0.238, 0.08).rotation.z = -j * 0.72
        ball(p, blue, j * 0.06, 0.91, 0.097, 0.078)
      }
      ball(p, white, 0, 0.957, 0, 0.176, 0.215, 0.152)
      ball(p, white, 0, 1.126, 0, 0.256)
      ball(p, ink, 0, 1.128, 0.09, 0.195, 0.176, 0.091)
      ring(p, gold, 0, 1.129, 0.107, 0.094, 0.014)
      break
    }
    case 12:
      for (const [x, y, z] of [
        [-0.259, 0.395, 0],
        [0.254, 0.395, 0.013],
        [0, 0.901, -0.052],
      ]) {
        ball(p, 0xad3713, x, y, z, 0.62, 0.606, 0.569)
        for (let i = 0; i < 13; i++)
          ball(
            p,
            i % 3 ? orange : gold,
            x + 0.254 * Math.sin(i * 0.486),
            y + 0.251 * Math.cos(i * 0.486),
            z + 0.092,
            0.111,
            0.118,
            0.141,
            6,
          )
        const f = group(p, x, y, z)
        face(f, 0.035, 0.262, 0.714, true, 'mad')
        for (const j of pair) {
          ball(f, red, j * 0.109, 0.035, 0.34, 0.052)
          tube(f, red, 0.016, [
            [j * 0.109, 0.035, 0.354],
            [j * 0.109 + 0.504, 0.126, 0.563],
          ])
        }
      }
      break
    case 13: {
      const g = group(p)
      g.rotation.y = -0.62
      for (let j = 0; j < 6; j++)
        box(g, [red, gold, cream][j % 3], 0, 0.165 + j * 0.065, 0, 0.816, 0.11, 1.236, 0.047)
      for (let j = 0; j < 10; j++)
        for (const side of pair)
          ball(
            g,
            gold,
            0.402 * side,
            0.476 - (j % 3) * 0.022,
            0.544 - 0.12 * j,
            0.092,
            0.124 + (j % 3) * 0.038,
            0.152,
            7,
          )
      box(g, sky, 0, 0.563, -0.057, 0.688, 0.353, 0.668, 0.122)
      box(g, gold, 0, 0.746, -0.072, 0.731, 0.089, 0.613, 0.043)
      for (const j of pair) {
        box(g, violet, 0.21 * j, 0.54, -0.547, 0.048, 0.27, 0.068)
        for (const b of pair) {
          const wheel = group(g, 0.423 * j, 0.204, b * 0.398)
          wheel.rotation.z = PI / 2
          cyl(wheel, ink, 0, 0, 0, 0.198, 0.129)
          cyl(wheel, violet, 0, -j * 0.068, 0, 0.135, 0.027)
          cyl(wheel, lime, 0, -j * 0.082, 0, 0.064, 0.032)
        }
        ball(g, leaf, j * 0.067, 0.524, 0.467, 0.209, 0.056, 0.097).rotation.y = j * 0.45
      }
      box(g, yellow, 0, 0.691, -0.583, 0.89, 0.089, 0.168, 0.04)
      face(g, 0.592, 0.259, 1.069, true, 'smug')
      ball(g, eye, 0, 0.298, 0.61, 0.404, 0.223, 0.088)
      ball(g, white, 0, 0.35, 0.646, 0.339, 0.066, 0.034)
      ball(g, pink, 0, 0.244, 0.643, 0.209, 0.069, 0.042)
      break
    }
    case 14:
      ball(p, 0xff6817, 0, 0.419, 0, 1.009, 0.846, 0.778, 14)
      ball(p, 0xff6817, 0, 0.825, 0, 0.996, 0.722, 0.806, 16)
      ball(p, cream, 0, 0.682, 0.153, 0.901, 0.426, 0.623)
      ball(p, cream, 0, 0.323, 0.36, 0.619, 0.49, 0.133)
      for (const j of pair) {
        ball(p, orange, 0.473 * j, 0.511, 0.265, 0.22, 0.43, 0.23).rotation.z = j * 0.84
        ball(p, silver, j * 0.196, 1.012, 0.348, 0.236, 0.072, 0.06).rotation.z = j * 0.27
        ring(p, gold, j * 0.139, 0.875, 0.467, 0.124, 0.012)
        ball(p, orange, 0.585 + 0.119 * j, 0.84, -0.292, 0.228, 0.394, 0.16).rotation.z = -j * 0.69
      }
      face(p, 0.882, 0.389, 1.05, false, 'smug')
      cyl(p, honey, -0.523, 0.749, 0.344, 0.028, 0.483)
      ball(p, gold, -0.523, 1.044, 0.344, 0.227)
      ball(p, red, -0.523, 1.044, 0.344, 0.233, 0.096, 0.233)
      break
    case 15: {
      const path = (a: number) => 0.38 * Math.cos(a * PI * 2)
      for (let j = 0; j < 18; j++) {
        const a = j / 18,
          b = (j + 1) / 18,
          z = (path(a) + path(b)) / 2,
          l = Math.hypot(0.061, path(a) - path(b))
        const g = group(p, 0.25 * (z - 0.38), 0.072 + (1.08 * (a + b)) / 2, z)
        g.rotation.x = Math.atan2(path(b) - path(a), 0.06)
        box(g, 0x59016a, 0, 0, 0, 0.962, l + 0.025, 0.041)
        for (const i of pair) {
          box(g, 0x10e49c, 0.446 * i, 0, 0, 0.064, l + 0.024, 0.057)
          box(g, j % 2 ? sky : white, 0.387 * i, 0, 0, 0.076, l + 0.012, 0.064)
        }
        if (j % 3 === 1) {
          box(g, 0x10e49c, 0, 0, 0, 0.191, 0.191, 0.063).rotation.z = PI / 4
          box(g, violet, 0, 0, 0, 0.112, 0.112, 0.071).rotation.z = PI / 4
        }
      }
      for (const y of [0.035, 1.185])
        for (let i = -7; i <= 7; i++) ball(p, 0x70ffad, i * 0.064, y, 0.338, 0.064, 0.138, 0.081, 6)
      face(p, 1.013, 0.38, 1.14, true)
      p.rotation.y = 0.12
      break
    }
    case 16:
      ball(p, plum, 0, 0.373, -0.1, 0.953, 0.707, 0.464)
      for (const j of pair) {
        tube(p, cream, 0.045, [
          [j * 0.186, 0.631, 0.038],
          [j * 0.361, 0.519, 0.074],
          [j * 0.484, 0.098, 0],
        ])
        tube(p, red, 0.054, [
          [j * 0.194, 0.521, 0.149],
          [j * 0.357, 0.392, 0.18],
          [j * 0.236, 0.306, 0.213],
        ])
        ball(p, red, j * 0.223, 0.315, 0.223, 0.138)
      }
      lathe(p, red, 0, 0, 0, [
        [0, 0],
        [0.43, 0.026],
        [0.26, 0.112],
        [0.246, 0.634],
        [0.28, 0.931],
        [0, 0.931],
      ])
      for (let i = 0; i < 10; i++)
        ball(
          p,
          red,
          0.374 * Math.cos(i * 0.628),
          0.041,
          0.364 * Math.sin(i * 0.628),
          0.201,
          0.083,
          0.203,
          7,
        )
      icing(p, red, 0.883, 0.254)
      face(p, 0.736, 0.244, 0.912, true, 'fang')
      cyl(p, red, 0, 0.971, 0, 0.028, 0.129)
      cyl(p, 0xb687fa, 0, 1.054, 0, 0.305, 0.129, 0.258)
      for (let i = -1; i <= 1; i++) {
        gem(p, i * 0.201, 1.078, 0.28 - 0.069 * Math.abs(i), 0.044)
        ball(p, 0xed58ff, i * 0.208, 1.191, 0, 0.139, 0.24 - 0.06 * Math.abs(i), 0.116)
        ball(p, yellow, i * 0.205, 1.181, 0.046, 0.082, 0.148, 0.066)
      }
      gem(p, 0, 0.439, 0.264, 0.076)
      break
    default:
      assemble(p, id, face)
      break
  }
  const mount = group(p)
  if (k === 15) mount.rotation.y = -p.rotation.y
  if (k === 13) mount.rotation.y = -0.62
  medal(mount, id)
  const mesh = bake(p, enamel, true),
    g = mesh.geometry,
    b = g.boundingBox!,
    v = b.getCenter(new T.Vector3()),
    size = b.getSize(new T.Vector3())
  const baseY = b.min.y
  g.translate(-v.x, -baseY, -v.z)
  const s = ([13, 14, 15].includes(k) ? 1.55 : 1.2) / Math.max(size.x, size.y, size.z)
  const tag = g.getAttribute('pivot')
  for (let i = 0; i < tag.count; i++) tag.setY(i, (tag.getY(i) - baseY) * s)
  g.scale(s, s, s)
  g.computeBoundingBox()
  return mesh
}
