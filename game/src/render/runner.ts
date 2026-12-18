import * as T from 'three'
import { C, PI, ball, bake, box, cyl, group, lathe, put, ring, tube } from './kit'
export const coats = [C.sky, C.orange, 0x32dcbb, C.violet, 0x4169df, 0x29303c, C.yellow, C.red]
export function runner(i: number) {
  const root = new T.Group(),
    body = group(root),
    m = new T.Group(),
    c = coats[i],
    skin = [C.skin, 0x9b5529, 0xffc59a, 0xe88953][i % 4]
  const hair = 0x492530,
    cap = [C.yellow, 0xd22017, 0x299e7e, 0x9222ab, C.cream, C.sky, C.red, 0xff74b4][i]
  ball(m, c, 0, 0.824, 0, 0.638, 0.694, 0.478, 14)
  cyl(m, c, 0, 0.592, 0, 0.276, 0.12, 0.25)
  ball(m, C.ink, 0, 0.511, 0, 0.537, 0.254, 0.387)
  ball(m, 0x10569b, 0, 1, -0.156, 0.692, 0.311, 0.453)
  ball(m, c, 0, 1.028, -0.149, 0.69, 0.32, 0.459)
  ball(m, skin, 0, 1.284, 0.02, 0.714, 0.701, 0.651, 18)
  ball(m, hair, 0, 1.365, -0.101, 0.766, 0.578, 0.647, 14)
  for (const j of [-1, 1]) {
    ball(m, skin, j * 0.345, 1.271, 0, 0.112, 0.152, 0.101)
    ball(m, C.white, j * 0.127, 1.299, 0.321, 0.161, 0.188, 0.069)
    ball(m, C.eye, j * 0.124, 1.299, 0.351, 0.092, 0.132, 0.045)
    ball(m, 0xffffff, j * 0.122 - 0.017, 1.331, 0.375, 0.029)
    ball(m, hair, j * 0.127, 1.405, 0.303, 0.161, 0.037, 0.044).rotation.z = 0.25 * j
    tube(m, C.white, 0.012, [
      [j * 0.08, 1.064, 0.17],
      [j * 0.096, 0.966, 0.209],
      [j * 0.129, 0.829, 0.235],
    ])
    ball(m, hair, j * 0.302, 1.394, 0.16, 0.166, 0.191, 0.17)
  }
  for (let j = 0; j < 6; j++)
    ball(
      m,
      hair,
      0.294 * Math.cos(j * 0.595),
      1.239,
      -0.259 * Math.sin(j * 0.595) - 0.04,
      0.183,
      0.224,
      0.176,
    )
  ball(m, C.eye, 0, 1.166, 0.332, 0.152, 0.092, 0.024)
  ball(m, C.white, 0, 1.186, 0.347, 0.128, 0.03, 0.013)
  ball(m, cap, 0, 1.514, -0.015, 0.81, 0.371, 0.786, 18)
  ball(m, cap, 0, 1.461, -0.33, 0.703, 0.08, 0.599, 16)
  ball(m, cap, 0, 1.701, 0, 0.078, 0.052, 0.078)
  box(m, hair, 0, 1.464, 0.357, 0.195, 0.106, 0.03, 0.015)
  box(m, cap, 0, 1.433, 0.371, 0.213, 0.041, 0.02)
  if (i === 4) box(m, C.cyan, 0, 1.32, 0.357, 0.471, 0.125, 0.048, 0.022)
  if (i === 6) {
    box(m, C.red, 0, 0.823, -0.31, 0.431, 0.412, 0.255, 0.066)
    box(m, C.yellow, 0, 0.823, -0.446, 0.065, 0.412, 0.04)
  }
  if (i === 5) for (const j of [-1, 1]) ball(m, C.cyan, 0.39 * j, 0.81, 0.094, 0.127)
  body.add(bake(m))
  const limbs = [-1, 1].flatMap((j) =>
    [false, true].map((leg) => {
      const pivot = group(body, j * (leg ? 0.142 : 0.328), leg ? 0.548 : 0.98, 0)
      const part = new T.Group()
      if (leg) {
        ball(part, C.ink, 0, -0.083, 0, 0.259, 0.358, 0.286)
        cyl(part, skin, 0, -0.299, 0, 0.083, 0.224)
        cyl(part, C.white, 0, -0.374, 0, 0.087, 0.108)
        box(part, C.white, 0, -0.451, 0.062, 0.224, 0.168, 0.357, 0.067)
        box(part, i === 7 ? C.red : C.lime, 0, -0.43, 0.035, 0.228, 0.054, 0.179, 0.018)
        box(part, 0xd19c64, 0, -0.524, 0.057, 0.221, 0.042, 0.349, 0.018)
      } else {
        ball(part, c, 0, -0.158, 0, 0.242, 0.498, 0.263)
        ball(part, c, 0, -0.292, 0.072, 0.218, 0.253, 0.342).rotation.x = 0.541
        ball(part, skin, 0, -0.297, 0.231, 0.195, 0.214, 0.201)
        ball(part, skin, -j * 0.077, -0.254, 0.237, 0.088, 0.094, 0.095)
      }
      pivot.add(bake(part))
      return pivot
    }),
  )
  const bag = group(root, 0, 1.12, -0.47)
  const sack = new T.Group()
  lathe(sack, 0xf75826, 0, 0, 0, [
    [0, -0.48],
    [0.38, -0.39],
    [0.47, -0.12],
    [0.41, 0.21],
    [0.18, 0.4],
    [0.28, 0.56],
    [0, 0.53],
  ])
  cyl(sack, C.gold, 0, 0.38, 0, 0.22, 0.1, 0.22)
  ring(sack, C.yellow, 0, -0.04, -0.39, 0.21, 0.048)
  box(sack, C.yellow, 0, -0.04, -0.48, 0.2, 0.2, 0.04).rotation.z = 0.785
  bag.add(bake(sack))
  bag.visible = false
  const shine = new T.Mesh(
    new T.SphereGeometry(0.54, 12, 8),
    new T.MeshBasicMaterial({
      color: 0xffab25,
      transparent: true,
      opacity: 0.25,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  bag.add(shine)
  return {
    root,
    bag,
    pose(t: number, moving: number, jump: boolean) {
      body.position.y = (0.012 + moving * 0.052) * Math.abs(Math.sin(t))
      body.rotation.x = moving * 0.16
      limbs.forEach((l, j) => {
        l.rotation.x = (j === 1 || j === 2 ? 1 : -1) * (jump ? 0.9 : Math.sin(t) * moving * 0.91)
        if (!(j % 2)) l.rotation.z = (j === 0 ? -1 : 1) * (jump ? 1.19 : 0.124)
      })
    },
  }
}
export function nana() {
  const p = new T.Group()
  ball(p, C.violet, 0, 0.554, 0, 0.68, 0.786, 0.522)
  for (const j of [-1, 1]) {
    ball(p, C.violet, j * 0.174, 0.266, 0, 0.289, 0.376, 0.313)
    ball(p, C.cream, j * 0.177, 0.084, 0.059, 0.294, 0.172, 0.411)
    ball(p, C.violet, j * 0.334, 0.72, 0, 0.291, 0.706, 0.29).rotation.z = -j * 0.827
    ball(p, C.skin, j * 0.553, 0.961, 0, 0.224)
  }
  ball(p, C.silver, 0, 1.251, -0.059, 0.919, 0.91, 0.846)
  ball(p, C.skin, 0, 1.118, 0.093, 0.853, 0.79, 0.701)
  ball(p, C.lime, 0, 1.652, 0, 0.385, 0.16, 0.373)
  ball(p, C.silver, 0, 1.787, 0, 0.46, 0.39, 0.45)
  for (const j of [-1, 1]) {
    ball(p, C.white, j * 0.15, 1.228, 0.398, 0.221, 0.246, 0.139)
    ball(p, C.eye, j * 0.135, 1.214, 0.467, 0.111, 0.148, 0.044)
    ball(p, C.silver, j * 0.159, 1.364, 0.432, 0.327, 0.088, 0.071).rotation.z = 0.38 * j
    ring(p, C.gold, j * 0.142, 1.145, 0.503, 0.134, 0.016)
  }
  ball(p, C.berry, 0, 0.987, 0.402, 0.262, 0.266, 0.108)
  lathe(p, C.red, -0.477, 0.986, 0.058, [
    [0, 0],
    [0.077, 0.01],
    [0.083, 0.238],
    [0.226, 0.503],
    [0.198, 0.521],
    [0.062, 0.318],
    [0, 0.312],
  ]).rotation.x = PI / 2
  return bake(p)
}
