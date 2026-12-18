import * as T from 'three'
import { ball, box, group, tube, cut, bake, C } from './kit'

// The same rider is lit like a toy at dusk and backlit by the lava in play.
// The origin is the middle of the candlestick, so banking pivots at the waterline.
export function crashBear(shadow = false) {
  const g = new T.Group()
  const wax = shadow ? 0x310d29 : 0xe80a21,
    dark = shadow ? 0x19091f : 0x990c20,
    glaze = shadow ? 0x5e122e : 0xff4731,
    ember = 0xffac29,
    eye = 0x220e29
  box(g, dark, 0, 0, 0, 3.82, 0.39, 1.03, 0.15)
  box(g, wax, 0, 0.055, 0.02, 3.8, 0.3, 1.06, 0.13)
  box(g, ember, 0, -0.064, 0.55, 3.54, 0.045, 0.03)
  box(g, dark, 0, 0, 0, 4.64, 0.14, 0.14, 0.06)
  ball(g, wax, 0, 1, 0, 1.68, 1.59, 1.44, 20)
  ball(g, glaze, 0, 0.99, 0.37, 1.22, 1.15, 0.88, 16)
  for (const s of [-1, 1]) {
    ball(g, wax, 0.76 * s, 0.59, 0, 0.86, 0.87, 0.73, 14)
    ball(g, wax, 0.91 * s, 0.38, 0.21, 0.86, 0.43, 0.77, 14)
    for (let k = -1; k <= 1; k++) ball(g, wax, 0.92 * s + k * 0.2, 0.36, 0.54, 0.26, 0.25, 0.21)
    const y = s === 1 ? 1.88 : 1.15
    tube(g, wax, 0.235, [
      [0.58 * s, 1.27, 0],
      [1.16 * s, 1.39, -0.1],
      [1.63 * s, y, 0],
    ])
    ball(g, wax, 1.62 * s, y, 0, 0.62, 0.51, 0.5, 12)
    for (const finger of [-1, 0, 1])
      ball(g, wax, 1.64 * s + finger * 0.18, y + 0.05, 0.175, 0.215, 0.32, 0.22)
  }
  for (const s of [-1, 1]) {
    const x = 1.65 + s * 0.29
    tube(g, wax, 0.11, [
      [x, 1.92, 0],
      [x + s * 0.07, 2.06, 0],
      [x + s * 0.18, 2.22, 0],
    ])
    ball(g, wax, x + s * 0.18, 2.22, 0, 0.22)
  }
  const head = group(g, 0, 2.05, 0.1)
  head.rotation.z = 0.08
  ball(head, wax, 0, 0, 0, 2.28, 1.94, 1.8, 28)
  for (const s of [-1, 1]) {
    ball(head, wax, s * 0.84, 0.68, -0.07, 0.83, 0.85, 0.56, 18)
    ball(head, dark, s * 0.85, 0.69, 0.12, 0.55, 0.56, 0.3, 14)
    ball(head, wax, s * 1.16, 0.47, 0.015, 0.15, 0.54, 0.2)
    ball(head, wax, s * 1.16, 0.23, 0.015, 0.17)
    ball(head, shadow ? ember : C.cream, 0.38 * s, 0.12, 0.789, 0.5, 0.5, 0.25, 16)
    ball(head, eye, 0.31 * s, 0.095, 0.9, 0.252, 0.294, 0.11, 16)
    ball(head, C.white, 0.31 * s - 0.043, 0.16, 0.954, 0.074)
    ball(head, dark, 0.387 * s, 0.316, 0.873, 0.77, 0.233, 0.21, 16).rotation.z = s * 0.37
    tube(head, ember, 0.023, [
      [s * 0.98, 0.13, 0.46],
      [s * 0.86, -0.065, 0.599],
      [s * 0.925, -0.19, 0.5],
      [s * 0.8, -0.29, 0.57],
    ])
  }
  ball(head, glaze, 0, -0.31, 0.74, 1.42, 0.928, 0.55, 24)
  const grin = group(head, 0, -0.23, 1.022)
  grin.rotation.z = 0.115
  cut(
    grin,
    eye,
    0,
    0,
    0,
    [
      [-0.52, 0],
      [-0.29, -0.073],
      [0, -0.08],
      [0.28, -0.053],
      [0.51, 0.06],
      [0.43, -0.15],
      [0.27, -0.32],
      [0.05, -0.395],
      [-0.22, -0.37],
      [-0.41, -0.22],
    ],
    0.04,
    0.025,
  )
  cut(grin, C.cream, 0, 0, 0.055, [
    [-0.455, -0.058],
    [-0.19, -0.125],
    [0.14, -0.124],
    [0.16, -0.305],
    [-0.024, -0.35],
    [-0.2, -0.306],
    [-0.365, -0.18],
  ])
  cut(grin, C.gold, 0, 0, 0.055, [
    [0.187, -0.12],
    [0.446, -0.016],
    [0.369, -0.164],
    [0.21, -0.28],
  ])
  ball(head, eye, 0, -0.112, 1.023, 0.395, 0.254, 0.229, 14)
  ball(head, C.cream, -0.06, -0.055, 1.116, 0.089, 0.036, 0.02)
  for (const [x, y] of [
    [-0.54, -0.75],
    [0.61, -0.66],
    [-0.12, 0.77],
  ])
    ball(head, wax, x, y, y < 0 ? 0.48 : 0.562, 0.17, 0.48, 0.19)
  tube(head, eye, 0.073, [
    [0, 0.89, 0],
    [0.065, 1.11, 0],
    [-0.038, 1.25, 0],
  ])
  ball(head, 0xff6207, -0.09, 1.37, 0, 0.333, 0.515, 0.29).rotation.z = 0.55
  ball(head, 0xfff78c, -0.069, 1.34, 0.13, 0.18, 0.297, 0.132).rotation.z = 0.5
  return bake(
    g,
    shadow
      ? new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })
      : new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.25,
          metalness: 0.03,
          side: T.DoubleSide,
          fog: false,
        }),
  )
}
