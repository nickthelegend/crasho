// Recipes work in metres, facing +Z. Shared heads, muzzles and props become one indexed rig per species.
import * as T from 'three'
import { C, ball, box, ring, cyl, cut, tube, group, lathe } from './kit'
const {
  gold,
  orange,
  cream,
  white,
  red,
  ink,
  eye,
  silver,
  violet,
  blue,
  pink,
  cyan,
  lime,
  honey,
  sky,
  yellow,
} = C
const mint = 0x52efb0,
  coal = 0x302934,
  lav = 0xc294fe,
  ivory = 0xfff2ca,
  fern = 0x1d8560
const both = [-1, 1],
  tau = Math.PI * 2
type Face = (p: T.Object3D, y: number, z: number, w: number, angry?: boolean, style?: string) => void
export function assemble(p: T.Group, id: number, face: Face) {
  const orb = (c: number, x: number, y: number, z: number, w: number, h = w, d = w, n = 10) =>
    ball(p, c, x, y, z, w, h, d, n)
  const panel = (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.04,
  ) => box(p, c, x, y, z, w, h, d, r)
  const hoop = (c: number, x: number, y: number, z: number, r: number, t = 0.025) =>
    ring(p, c, x, y, z, r, t, 20)
  const stalk = (c: number, x: number, y: number, z: number, r: number, h: number, b = r) =>
    cyl(p, c, x, y, z, r, h, b)
  const cord = (c: number, r: number, ...a: number[][]) => tube(p, c, r, a, a.length * 2)
  const orbit = (n: number, r: number, fn: (x: number, y: number, a: number, i: number) => void) => {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n
      fn(Math.sin(a) * r, Math.cos(a) * r, a, i)
    }
  }
  const eyes = (y = 0.75, z = 0.29, w = 0.9, style = 'smug', angry = true, x = 0) =>
    face(group(p, x), y, z, w, angry, style)
  function paws(c: number, x = 0.18, y = 0.118, z = 0.07, shoe = c) {
    for (const j of both) {
      orb(c, j * x, y + 0.076, z, 0.147, 0.303, 0.157)
      orb(shoe, j * x, y, z + 0.073, 0.198, 0.146, 0.255)
    }
  }
  function arms(c: number, x = 0.369, y = 0.435, hand = c, up = 0) {
    for (const j of both) {
      orb(c, j * x, y, 0.044, 0.155, 0.376, 0.19).rotation.z = j * (up ? 0.83 : 0.42)
      orb(hand, j * (x + 0.073), y - 0.1 + up, 0.115, 0.168)
    }
  }
  function ears(c: number, x = 0.222, y = 0.942, r = 0.18, inside = pink) {
    for (const j of both) {
      orb(c, j * x, y, -0.035, r, r, 0.117)
      orb(inside, j * x, y, 0.02, r * 0.61, r * 0.61, 0.039)
    }
  }
  function horns(c: number, x = 0.212, y = 1, h = 0.323) {
    for (const j of both) stalk(c, j * x, y, 0, 0.009, h, 0.074).rotation.z = -j * 0.38
  }
  function pet(c: number, fur: number = c, x = 0, angry = false) {
    orb(c, 0, 0.389, 0, 0.575, 0.608, 0.49)
    orb(fur, 0, 0.374, 0.168, 0.412, 0.395, 0.22)
    orb(c, x, 0.77, 0.029, 0.69, 0.571, 0.552, 14)
    eyes(0.799, 0.284, 0.89, 'smug', angry, x)
    orb(fur, x, 0.657, 0.271, 0.34, 0.155, 0.115)
    orb(eye, x, 0.692, 0.337, 0.111, 0.068, 0.075)
  }
  function crown(x: number, y: number, z: number, w = 1) {
    const g = group(p, x, y, z)
    g.scale.setScalar(w)
    cyl(g, gold, 0, 0, 0, 0.154, 0.111, 0.133)
    for (let i = -1; i <= 1; i++) {
      cyl(g, gold, i * 0.095, 0.078, 0.026, 0.008, 0.121, 0.049)
      ball(g, red, i * 0.095, 0.143, 0.026, 0.046)
    }
  }
  function hat(c: number, y = 1) {
    stalk(c, 0, y, 0, 0.248, 0.129, 0.21)
    orb(c, 0, y - 0.055, 0.182, 0.511, 0.043, 0.266)
  }
  function claws(c: number, y = 0.549) {
    for (const j of both) {
      orb(c, j * 0.373, y - 0.102, 0, 0.16, 0.306, 0.173).rotation.z = -j * 0.61
      orb(c, j * 0.487, y, 0.033, 0.249, 0.279, 0.21)
      for (const k of both)
        orb(c, j * 0.49 + k * 0.071, y + 0.121, 0.051, 0.094, 0.174, 0.134).rotation.z = -k * 0.45
    }
  }
  function spiral(c: number, x: number, y: number, z: number, r: number, turns = 1.9) {
    tube(
      p,
      c,
      0.029,
      Array.from({ length: 23 }, (_, i) => [
        x + ((r * i) / 22) * Math.sin((i * tau * turns) / 22),
        y + ((r * i) / 22) * Math.cos((i * tau * turns) / 22),
        z,
      ]),
      28,
    )
  }
  function fins(c: number, y: number) {
    for (const j of both) orb(c, j * 0.371, y, 0.026, 0.185, 0.5, 0.22).rotation.z = -j * 0.81
  }
  function puff(c: number, x: number, y: number, r: number, sz: number, n = 9) {
    orbit(n, r, (u, v, a, i) => orb(c, x + u, y + v, i % 2 ? -0.01 : 0.052, sz, sz * 0.91, sz, 8))
  }
  function car(c: number) {
    panel(c, 0, 0.268, 0, 0.928, 0.284, 0.825, 0.092)
    panel(silver, 0, 0.215, 0.429, 0.784, 0.088, 0.102)
    for (const j of both) {
      for (const k of both) {
        stalk(ink, j * 0.449, 0.188, 0.251 * k, 0.158, 0.143).rotation.z = Math.PI / 2
        stalk(silver, j * 0.524, 0.188, 0.251 * k, 0.101, 0.024).rotation.z = Math.PI / 2
      }
      orb(white, j * 0.298, 0.321, 0.404, 0.181, 0.168, 0.119)
    }
    hoop(ink, 0.146, 0.472, 0.19, 0.145, 0.019)
  }
  function pizza(x: number, y: number, z: number, w: number, c = gold) {
    const g = group(p, x, y, z)
    g.scale.setScalar(w)
    cyl(g, honey, 0, 0, 0, 0.44, 0.184).rotation.x = Math.PI / 2
    ring(g, orange, 0, 0, 0.06, 0.406, 0.061, 22)
    ball(g, c, 0, 0, 0.094, 0.816, 0.804, 0.113, 16)
    orbit(11, 0.335, (u, v, a, i) => ball(g, i % 3 ? red : fern, u, v, 0.133, 0.101, 0.104, 0.047, 7))
    face(g, 0.053, 0.153, 0.923, false)
  }
  switch (id) {
    case 6:
      ears(0x533265)
      pet(0x542c85, cream)
      arms(0x422471)
      paws(violet, 0.202, 0.162, 0.066, silver)
      for (const j of both) stalk(mint, j * 0.2, 0.05, 0.095, 0.073, 0.138, 0.008)
      cord(0x502456, 0.065, [-0.16, 0.269, -0.09], [-0.483, 0.357, -0.14], [-0.413, 0.559, -0.147])
      orbit(
        10,
        0.105,
        (x, y, a, i) =>
          (orb(i < 5 ? mint : violet, x, 1.2 + y, 0, 0.044, 0.086, 0.04, 6).rotation.z = -a),
      )
      break
    case 7:
      orb(coal, 0, 0.44, 0, 0.447, 0.48, 0.354)
      orb(white, 0, 0.451, 0.171, 0.184, 0.258, 0.043)
      orb(coal, 0, 0.823, 0, 0.633, 0.554, 0.48)
      eyes(0.848, 0.248, 0.861, 'yell', false)
      paws(ink, 0.172, 0.12, 0, coal)
      for (const j of both) {
        cord(ink, 0.019, [j * 0.107, 0.934, 0], [j * 0.26, 1.152, 0], [j * 0.347, 1.064, 0])
        orb(ink, j * 0.347, 1.064, 0, 0.064)
        panel(ink, 0, 0.44, 0.194, 0.345, 0.061, 0.043, 0.008).rotation.z = j * 0.72
      }
      orb(eye, 0.26, 0.437, -0.27, 0.391)
      stalk(honey, -0.404, 0.651, 0.203, 0.036, 0.801).rotation.z = 0.13
      panel(cream, -0.472, 1.12, 0.192, 0.6, 0.429, 0.065, 0.029).rotation.z = 0.123
      orb(coal, -0.39, 0.511, 0.214, 0.164)
      orb(sky, 0.262, 0.677, 0.192, 0.053, 0.12, 0.07)
      break
    case 8:
      orb(0xa0dcff, 0, 0.138, 0, 1.064, 0.254, 0.392)
      orb(0x2222bf, -0.159, 0.507, 0, 0.72, 0.746, 0.496)
      spiral(blue, -0.222, 0.517, 0.256, 0.273)
      orb(0x8ecbff, 0.249, 0.507, 0.087, 0.293, 0.74, 0.265)
      orb(sky, 0.241, 0.88, 0.064, 0.506, 0.439, 0.427)
      eyes(0.903, 0.274, 0.795, 'smug', false, 0.239)
      for (const j of both) {
        hoop(honey, 0.239 + j * 0.1, 0.748, 0.326, 0.088, 0.012)
        stalk(cream, -0.313 + 0.116 * j, 0.871, -0.049, 0.067, 0.544).rotation.z = -j * 0.25
      }
      panel(honey, -0.343, 0.464, 0.206, 0.343, 0.323, 0.173)
      break
    case 9:
      ears(mint, 0.311, 0.966, 0.424)
      pet(mint, cream)
      paws(ink, 0.171, 0.132)
      arms(mint, 0.318, 0.514, fern, 0.167)
      cord(ink, 0.017, [-0.16, 0.271, -0.11], [-0.54, 0.233, 0], [-0.59, 0.532, 0], [-0.483, 0.44, 0])
      orb(yellow, 0.549, 1.021, 0, 0.226)
      orb(orange, 0.505, 1.05, 0.1, 0.043)
      orb(honey, 0.56, 0.973, 0.1, 0.039)
      break
    case 10:
      panel(honey, 0, 0.602, 0, 0.699, 0.728, 0.416, 0.111)
      orb(orange, 0, 0.914, 0, 0.761, 0.327, 0.43)
      panel(0xffb641, 0, 0.656, 0.204, 0.599, 0.583, 0.107, 0.085)
      eyes(0.761, 0.258, 1, 'grin')
      paws(red)
      for (const j of both) {
        cord(honey, 0.047, [j * 0.31, 0.569, 0], [j * 0.462, 0.702, 0], [j * 0.489, 0.887, 0])
        orb(orange, j * 0.489, 0.89, 0, 0.165)
      }
      panel(red, 0.491, 0.951, 0.059, 0.096, 0.204, 0.119, 0.02)
      stalk(orange, 0.477, 1.132, 0.07, 0.001, 0.229, 0.07).rotation.z = 0.32
      orb(yellow, 0.476, 1.093, 0.091, 0.076)
      break
    case 11:
      ears(eye, 0.243, 1.018, 0.257, coal)
      orb(0xd5e2ef, 0, 0.59, 0, 0.77, 0.787, 0.514)
      pet(white, 0xeceffa)
      paws(coal)
      arms(eye, 0.335)
      cut(
        p,
        gold,
        0,
        0.405,
        0.26,
        [
          [-0.348, 0.189],
          [0.348, 0.189],
          [0.294, -0.093],
          [0, -0.324],
          [-0.294, -0.093],
        ],
        0.078,
      )
      for (const j of both) orb(ink, j * 0.149, 0.82, 0.254, 0.227, 0.272, 0.066)
      break
    case 12:
      cord(cream, 0.184, [-0.181, 0.202, 0], [0.047, 0.355, 0], [0.055, 0.644, 0], [0.01, 0.863, 0])
      for (let i = 0; i < 5; i++)
        stalk(i % 2 ? ink : cream, 0.017, 0.828 + 0.041 * i, 0, 0.227, 0.043).rotation.z = 0.142
      paws(ink, 0.311)
      arms(cream, 0.285, 0.464, ivory, 0.252)
      eyes(0.624, 0.196, 0.835, 'yell')
      cord(gold, 0.041, [0.13, 0.969, 0], [-0.121, 1.028, 0], [0.137, 1.185, 0], [-0.124, 1.284, 0])
      stalk(gold, 0, 1.135, 0, 0.02, 0.424)
      for (const j of both) orb(sky, j * 0.247, 0.566, 0.112, 0.058, 0.137, 0.071)
      break
    case 13:
      for (const j of both) {
        const x = j * 0.313,
          c = j === 1 ? gold : silver,
          y = j === 1 ? 0.621 : 0.325,
          r = j === 1 ? 0.313 : 0.188
        stalk(c, x, y, 0, r, y * 1.54)
        for (const side of both) stalk(c, x, y * (1 + side * 0.769), 0, r + 0.012, 0.066)
        hoop(c, x, y * 1.77 + 0.076, 0, 0.079, 0.021).rotation.z = 0.675
        eyes(y * 1.177, r, j === 1 ? 0.94 : 0.568, j === 1 ? 'grin' : 'yell', j === 1, x)
        if (j === 1) {
          for (const q of both) {
            orb(honey, x + q * 0.155, 0.099, 0.019, 0.21, 0.253, 0.246)
            orb(gold, x + q * 0.263, 0.676, 0.163, 0.287, 0.232, 0.242)
          }
        } else {
          for (const q of both) orb(silver, x + q * 0.085, 0.062, 0, 0.122, 0.112, 0.17)
        }
      }
      break
    case 14:
      for (const j of both) orb(0xe62427, 0.14 * j, 0.607, 0, 0.536, 0.729, 0.655)
      stalk(coal, 0, 1.017, 0, 0.029, 0.228).rotation.z = -0.37
      orb(fern, 0.118, 1.094, 0, 0.238, 0.109, 0.092).rotation.z = 0.461
      eyes(0.69, 0.331, 0.931, 'grin')
      paws(coal, 0.212)
      arms(red, 0.349, 0.529, white)
      for (let i = -1; i <= 1; i++) {
        orb(silver, -0.375, 0.64 + i * 0.207, 0.103, 0.239)
        orb(ink, -0.382, 0.64 + i * 0.207, 0.182, 0.192)
        orb(blue, -0.392, 0.656 + i * 0.207, 0.263, 0.085)
      }
      cord(honey, 0.014, [0, 1.046, 0], [0.477, 0.937, 0.168], [0.523, 0.758, 0.168])
      panel(cream, 0.522, 0.644, 0.205, 0.264, 0.362, 0.061)
      break
    case 18:
      puff(lav, 0, 0.558, 0.307, 0.332, 12)
      pet(0xe9caff, white)
      paws(cream, 0.221, 0.129, 0, coal)
      for (const j of both) {
        spiral(lav, 0.269 * j, 1.058, 0.04, 0.184)
        orb(cream, j * 0.289, 0.896, 0.063, 0.154, 0.324, 0.143).rotation.z = 0.99 * j
      }
      for (let i = 0; i < 6; i++)
        hoop(white, (i - 2.5) * 0.109, 0.546 - 0.05 * Math.cos(i), 0.201, 0.092, 0.025)
      break
    case 19:
      orb(white, 0, 0.337, 0, 0.724, 0.63, 0.662)
      puff(white, 0, 0.787, 0.208, 0.182)
      orb(cream, 0, 0.806, 0.095, 0.49, 0.449, 0.379)
      eyes(0.819, 0.272, 0.78, 'mad')
      stalk(red, 0, 1.027, 0, 0.206, 0.154, 0.267)
      orb(red, 0, 1.168, 0, 0.146)
      for (const j of both) {
        orb(white, j * 0.399, 0.806, -0.116, 0.273)
        orb(white, j * 0.399, 0.974, -0.116, 0.221)
        orb(red, j * 0.399, 1.055, -0.113, 0.199, 0.105, 0.157)
        eyes(0.972, 0.003, 0.317, 'grin', false, j * 0.399)
      }
      orb(red, 0, 0.55, 0.047, 0.671, 0.145, 0.539)
      orb(red, 0.349, 0.593, -0.021, 0.437, 0.119, 0.121).rotation.z = 0.44
      arms(white, 0.339, 0.61, white, 0.14)
      break
    case 20:
      orb(sky, 0, 0.554, 0, 0.851, 0.999, 0.585)
      fins(sky, 0.582)
      eyes(0.838, 0.266, 0.86, 'grin', false)
      for (const j of both) {
        orb(white, 0.131 * j, 0.702, 0.318, 0.329, 0.146, 0.124)
        stalk(white, j * 0.108, 0.532, 0.329, 0.037, 0.234, 0.009)
        orb(sky, j * 0.266, 0.164, 0.171, 0.368, 0.215, 0.296)
      }
      for (let i = -3; i <= 3; i++)
        hoop(silver, i * 0.118, 0.34 + i * i * 0.014, 0.317, 0.068, 0.022).rotation.y = (i % 2) * 0.93
      hoop(silver, 0.282, 0.581, 0.334, 0.149, 0.029)
      panel(blue, 0.231, 0.373, 0.377, 0.413, 0.327, 0.135)
      break
    case 21:
      orb(0x1d32b4, 0, 0.573, 0, 0.813, 0.869, 0.563)
      fins(0x243bc1, 0.528)
      eyes(0.749, 0.284, 1.03, 'beak')
      orb(white, 0, 0.455, 0.211, 0.623, 0.554, 0.213)
      for (const j of both) orb(blue, j * 0.491, 0.578, 0, 0.38, 0.153, 0.219)
      for (let i = -2; i <= 2; i++)
        orb(blue, i * 0.108, 0.389, 0.246 - Math.abs(i) * 0.025, 0.157, 0.207, 0.071).rotation.z =
          i * 0.21
      horns(blue, 0.273, 0.935, 0.211)
      break
    case 22:
      for (let i = 0; i < 6; i++)
        stalk(i % 2 ? lav : ivory, Math.sin(i) * 0.053, 0.121 + i * 0.084, 0, 0.087 + i * 0.045, 0.087)
      orb(lav, 0, 0.679, 0, 0.69, 0.76, 0.55)
      hoop(white, 0, 0.759, -0.032, 0.336, 0.07)
      eyes(0.76, 0.258, 0.96, 'grin', false)
      fins(lav, 0.622)
      break
    case 23:
      for (let i = 0; i < 6; i++)
        panel(i % 2 ? ivory : 0xe5bf79, 0, 0.105 + 0.07 * i, 0, 0.965, 0.079, 0.643, 0.018)
      panel(ink, 0, 0.264, 0, 0.993, 0.114, 0.685, 0.014)
      orb(0x21525a, 0.061, 0.592, 0, 0.716, 0.441, 0.488)
      orb(0x74ab8c, -0.304, 0.617, 0.075, 0.46, 0.384, 0.39)
      eyes(0.659, 0.253, 0.667, 'smug', false, -0.304)
      stalk(honey, 0.12, 0.892, 0, 0.018, 0.327)
      panel(cream, 0.239, 0.98, 0, 0.234, 0.133, 0.032, 0.009)
      break
    case 24:
    case 33: {
      const c = id === 24 ? red : 0xc8df16
      orb(c, -0.072, 0.43, 0, 0.838, 0.422, 0.402)
      orb(c, 0.159, 0.732, 0, 0.603, 0.495, 0.482)
      cord(
        c,
        0.065,
        [-0.276, 0.443, 0],
        [-0.544, 0.645, 0],
        [-0.482, 0.971, 0],
        [-0.311, 0.982, 0],
        [-0.328, 0.859, 0],
      )
      paws(c, 0.324, 0.142)
      eyes(0.759, 0.25, 0.888, 'grin', true, 0.153)
      if (id === 24) {
        panel(coal, 0.049, 0.365, 0.266, 0.903, 0.194, 0.137)
        for (let i = 0; i < 7; i++)
          panel(i < 6 ? red : ink, -0.302 + 0.114 * i, 0.366, 0.341, 0.099, 0.121, 0.026, 0.014)
        for (const j of both) {
          hoop(white, 0.221 * j - 0.094, 0.489, 0.202, 0.098, 0.014)
          for (let i = 0; i < 4; i++) orb(red, j * (0.258 + i * 0.048), 0.058, 0.21, 0.075)
        }
      } else {
        panel(silver, 0.314, 0.269, 0.299, 0.542, 0.243, 0.137)
        for (let i = 0; i < 2; i++) {
          panel(
            coal,
            0.216 + i * 0.221,
            0.498 + i * 0.171,
            0.268,
            0.241,
            0.309,
            0.097,
            0.021,
          ).rotation.z = i * 0.363
          hoop(lime, 0.214 + i * 0.221, 0.503 + i * 0.169, 0.327, 0.084, 0.019)
          orb(coal, 0.141 + i * 0.354, 0.1, 0.33, 0.117)
        }
        ears(c, 0.278, 0.93, 0.206, cream)
        for (let i = 0; i < 8; i++)
          panel(
            coal,
            -0.412 + i * 0.069,
            0.456 + Math.sin(i * 4) * 0.104,
            0.19,
            0.063,
            0.067,
            0.039,
            0.007,
          ).rotation.z = i
      }
      break
    }
    case 25:
      orb(coal, 0.26, 0.685, -0.229, 0.616, 0.854, 0.408)
      spiral(coal, 0.298, 0.757, -0.011, 0.237)
      pet(coal, white)
      ears(ink, 0.22, 0.986, 0.222)
      paws(white)
      hoop(cyan, 0, 1.043, 0.201, 0.116, 0.024)
      spiral(cyan, 0, 1.042, 0.213, 0.091)
      for (const j of both) {
        orb(gold, j * 0.267, 0.441, 0.221, 0.189, 0.247, 0.181)
        stalk(honey, j * 0.267, 0.543, 0.221, 0.109, 0.085)
      }
      break
    case 26:
      ears(gold, 0.296, 0.961, 0.246, honey)
      for (let i = 0; i < 5; i++)
        panel(
          i % 2 ? gold : 0xffac05,
          0,
          0.264 + i * 0.163,
          0,
          0.64 + Math.cos(i * 2) * 0.099,
          0.203,
          0.608,
        )
      panel(0x95471c, 0, 0.393, 0, 0.72, 0.436, 0.683, 0.113)
      panel(coal, 0.489, 0.671, 0.173, 0.176, 0.294, 0.069, 0.02)
      eyes(0.827, 0.311, 1, 'mad')
      orb(honey, 0, 0.719, 0.372, 0.134, 0.068, 0.084)
      for (const j of both) {
        panel(gold, j * 0.254, 0.128, 0.187, 0.289, 0.242, 0.311)
        panel(gold, j * 0.418, 0.471, 0, 0.18, 0.223, 0.243).rotation.z = j * 0.576
      }
      break
    case 30:
    case 36:
    case 43: {
      const c = id === 30 ? 0xff319c : id === 36 ? 0x3036c0 : mint
      orb(c, 0, 0.446, 0, 0.659, 0.448, 0.469)
      orb(c, 0.069, 0.716, 0, 0.313, 0.591, 0.28).rotation.z = -0.213
      orb(c, 0.131, 0.92, 0, 0.487, 0.389, 0.421)
      eyes(0.961, 0.215, 0.766, 'smug', true, 0.126)
      for (const j of both) {
        stalk(c, 0.21 * j, 0.224, 0, 0.072, 0.408, 0.049)
        orb(ink, 0.21 * j, 0.057, 0.046, 0.171, 0.104, 0.179)
      }
      if (id === 30) {
        panel(silver, 0.137, 1.17, 0.146, 0.217, 0.272, 0.087)
        panel(white, 0.138, 1.201, 0.216, 0.122, 0.145, 0.08).rotation.x = 0.49
        stalk(ivory, 0.155, 1.208, 0, 0.006, 0.32, 0.075)
        spiral(pink, -0.294, 0.632, 0, 0.206)
        puff(pink, -0.071, 0.889, 0.143, 0.16)
      }
      if (id === 36) {
        panel(gold, 0, 0.098, 0.132, 0.938, 0.161, 0.387)
        for (let i = 0; i < 4; i++)
          panel(white, 0, 0.177 + i * 0.036, 0.095, 0.779, 0.033, 0.384, 0.005).rotation.y = i * 0.11
        horns(honey, 0.154, 1.167, 0.446)
        panel(coal, 0.079, 1.139, 0.006, 0.535, 0.058, 0.471).rotation.y = 0.54
        stalk(gold, 0.378, 1.05, 0, 0.014, 0.191)
      }
      if (id === 43) {
        puff(0xc1ff92, 0.095, 0.934, 0.2, 0.171)
        horns(mint, 0.123, 1.186, 0.229)
        for (const j of both) {
          stalk(fern, 0.211 * j, -0.267, 0, 0.031, 0.577)
          orb(mint, j * 0.21, -0.546, 0, 0.13, 0.069, 0.157)
        }
      }
      break
    }
    case 31:
      claws(gold)
      orb(gold, 0, 0.526, 0, 0.706, 0.678, 0.56)
      orb(gold, 0, 0.854, 0, 0.734, 0.425, 0.526)
      hoop(honey, 0, 0.691, 0.036, 0.381, 0.024)
      panel(cream, 0, 1.079, 0, 0.182, 0.065, 0.163)
      eyes(0.721, 0.293, 1.023, 'grin')
      for (let i = -2; i <= 2; i++)
        orb(gold, 0.147 * i, 0.197, 0, 0.098, 0.316, 0.093).rotation.z = i * 0.21
      break
    case 32:
      car(red)
      cord(red, 0.093, [-0.163, 0.287, 0], [-0.338, 0.6, 0], [0.043, 0.964, 0], [0.244, 0.88, 0])
      orb(red, 0.232, 0.897, 0, 0.427, 0.382, 0.345)
      eyes(0.944, 0.177, 0.65, 'yell', true, 0.232)
      cord(
        yellow,
        0.018,
        [-0.324, 0.385, 0.102],
        [-0.35, 0.623, 0.096],
        [-0.146, 0.691, 0.12],
        [-0.165, 0.8, 0.1],
        [0.071, 0.933, 0.1],
      )
      break
    case 34:
      orb(gold, 0, 0.621, 0, 0.859, 0.547, 0.514)
      for (const j of both)
        orb(orange, 0.419, 0.627 + j * 0.103, 0, 0.145, 0.348, 0.124).rotation.z = -0.664 * j
      stalk(orange, 0, 0.956, 0, 0.004, 0.273, 0.121).rotation.z = -0.268
      eyes(0.699, 0.249, 0.91, 'grin', true, -0.104)
      hoop(cyan, 0, 0.593, -0.03, 0.551, 0.021)
      hoop(pink, 0, 0.593, -0.012, 0.529, 0.011)
      break
    case 35:
      hat(coal, 1.024)
      claws(0x452733, 0.524)
      orb(coal, 0, 0.503, 0, 0.524, 0.794, 0.457)
      for (const j of both) {
        cord(coal, 0.016, [j * 0.081, 0.814, 0], [j * 0.238, 1.156, 0], [j * 0.344, 1.037, 0])
        orb(0xa65678, j * 0.501, 0.728, 0.093, 0.195)
        panel(cream, j * 0.08, 0.501, 0.201, 0.129, 0.298, 0.057).rotation.z = -j * 0.481
      }
      eyes(0.754, 0.226, 0.862, 'yell')
      paws(coal)
      break
    case 37:
      orb(0x7292ff, 0, 0.49, 0, 0.719, 0.79, 0.57)
      orb(white, 0, 0.396, 0.151, 0.639, 0.57, 0.33)
      orb(white, 0, 0.821, 0, 0.567, 0.52, 0.489)
      stalk(honey, 0, 0.253, 0.078, 0.314, 0.335, 0.234)
      for (const j of both) orb(cyan, j * 0.157, 0.676, 0.316, 0.078, 0.268, 0.061)
      eyes(0.834, 0.254, 0.852, 'beak', false)
      paws(orange)
      fins(0x7399fd, 0.689)
      spiral(blue, 0, 1.074, 0, 0.119)
      break
    case 41:
    case 45:
    case 46: {
      const c = id === 41 ? silver : id === 45 ? ink : orange,
        a = id === 45 ? lime : id === 46 ? gold : white
      orb(c, 0, 0.486, 0, 0.831, 0.697, 0.642)
      orb(c, 0, 0.884, 0, 0.606, 0.569, 0.502)
      eyes(0.903, 0.26, 0.929, 'mad')
      paws(c, 0.237)
      for (const j of both) {
        orb(c, j * 0.412, 0.489, 0, 0.283, 0.628, 0.336).rotation.z = j * 0.41
        orb(a, j * 0.521, 0.238, 0.092, 0.268, 0.241, 0.283)
        for (let i = 0; i < 4; i++) {
          const y = 0.338 + i * 0.116
          if (id === 41) orb(silver, j * 0.421, y, 0.156, 0.154, 0.233, 0.064).rotation.z = j * 0.41
          if (id === 45) panel(a, 0.422 * j, y, 0.166, 0.213, 0.042, 0.121, 0.013).rotation.z = j * 0.321
        }
      }
      if (id === 41) {
        stalk(silver, 0, 0.288, 0.301, 0.079, 1.187).rotation.z = 1.571
      }
      if (id === 45) {
        for (const j of both)
          orb(ink, 0.104 * j, 0.386, 0.322, 0.618, 0.188, 0.161).rotation.z = j * 0.338
        for (const j of both) hoop(lime, 0.138 * j, 0.893, 0.293, 0.142, 0.031)
        panel(lime, 0, 1.141, 0, 0.346, 0.093, 0.329)
      }
      if (id === 46) {
        ears(orange)
        for (let i = -2; i <= 2; i++) {
          orb(i % 2 ? white : orange, i * 0.23, 1.447 - 0.032 * i * i, 0, 0.369, 0.277, 0.457)
          cord(cream, 0.01, [i * 0.23, 1.364 - 0.032 * i * i, 0], [i * 0.128, 0.758, 0.041])
        }
        panel(gold, 0, 0.307, 0.189, 0.544, 0.396, 0.298, 0.09)
        stalk(honey, -0.443, 0.799, 0.211, 0.041, 0.901).rotation.z = 0.24
        orb(orange, -0.57, 1.211, 0.26, 0.598, 0.182, 0.204).rotation.z = 0.35
      }
      break
    }
    case 42:
      lathe(
        p,
        coal,
        0,
        0,
        0,
        [
          [0, 0.276],
          [0.238, 0.291],
          [0.379, 0.532],
          [0.393, 0.758],
          [0, 0.768],
        ],
        22,
      )
      for (let i = 0; i < 3; i++)
        hoop([mint, violet, cyan][i], 0, 0.404 + i * 0.059, 0, 0.313 + i * 0.018, 0.026).rotation.x =
          1.46
      orb(gold, 0, 0.772, 0, 0.705, 0.153, 0.682)
      for (let i = -2; i <= 2; i++) hoop(orange, i * 0.113, 0.819, 0.076, 0.085, 0.029)
      eyes(0.671, 0.378, 0.885, 'grin', false)
      for (const j of both) {
        stalk(silver, j * 0.174, 0.221, 0, 0.094, 0.19, 0.112).rotation.z = -j * 0.23
        stalk(mint, j * 0.211, 0.087, 0, 0.074, 0.19, 0.003)
        for (const q of [0, 1])
          stalk(q ? pink : lav, j * 0.461, 0.471 + q * 0.143, 0, 0.02, 0.469).rotation.z = -j * 1.12
        cord(
          white,
          0.011,
          [j * 0.122, 0.847, 0],
          [j * 0.191, 0.942, 0],
          [j * 0.104, 1.057, 0],
          [j * 0.129, 1.113, 0],
        )
      }
      break
    case 44:
      stalk(cream, 0, 0.511, 0, 0.342, 0.881, 0.281)
      stalk(ink, 0, 0.938, 0, 0.351, 0.099)
      puff(fern, 0, 1.026, 0.141, 0.203)
      spiral(cyan, 0, 1.063, 0.193, 0.166)
      panel(silver, 0, 0.271, 0.089, 0.604, 0.43, 0.524, 0.079)
      for (let i = 0; i < 2; i++) {
        orb(honey, 0, 0.594 - i * 0.253, 0.336 + i * 0.092, 0.333, 0.312, 0.247)
        eyes(0.611 - i * 0.25, 0.461 + i * 0.093, 0.461, 'grin', false)
      }
      for (const j of both) {
        cord(
          coal,
          0.032,
          [j * 0.241, 0.395, 0.019],
          [j * 0.493, 0.541, 0.036],
          [j * 0.442, 0.82, 0.061],
          [j * 0.347, 0.758, 0.111],
        )
        panel(white, 0, 0.324, 0.284, 0.528, 0.067, 0.042, 0.009).rotation.z = j * 0.396
      }
      eyes(0.811, 0.327, 0.848, 'grin')
      break
    case 49:
      orb(gold, 0, 0.555, 0, 0.861, 0.869, 0.708, 18)
      stalk(gold, 0.358, 0.914, 0, 0.009, 0.356, 0.143).rotation.z = -0.78
      hoop(cream, 0, 0.748, 0.315, 0.308, 0.034)
      orb(honey, 0, 0.741, 0.309, 0.634, 0.539, 0.113)
      for (let j = -1; j <= 1; j++) {
        const g = group(p, j * 0.196, 0.711 + Math.abs(j) * 0.079, 0.394)
        ball(g, yellow, 0, 0, 0, 0.191, 0.215, 0.164)
        face(g, 0.026, 0.073, 0.313, false)
        for (const a of both) ball(g, honey, a * 0.081, 0.058, 0, 0.074, 0.112, 0.052)
      }
      for (const j of both) {
        stalk(orange, j * 0.231, 0.197, 0, 0.068, 0.238, 0.089).rotation.z = -0.43
        orb(yellow, j * 0.231 - 0.074, 0.067, 0, 0.104, 0.191, 0.108).rotation.z = -0.43
      }
      break
    case 50:
      orb(coal, 0, 0.688, 0, 0.61, 0.821, 0.511)
      eyes(0.794, 0.251, 1.046, 'yell')
      for (const j of both) {
        for (let i = 0; i < 5; i++)
          orb(cream, j * (0.308 - i * i * 0.008), 0.683 + 0.09 * i, 0, 0.18, 0.173, 0.431)
        for (let i = 0; i < 4; i++) {
          const y = 0.147 + i * 0.241,
            x = j * (0.638 - i * 0.031)
          cord(coal, 0.053, [j * 0.089, 0.483, 0], [j * 0.478, y - 0.061, -0.044], [x, y, 0.051])
          stalk(honey, x, y + 0.079, 0.071, 0.014, 0.172)
          stalk(gold, x, y + 0.176, 0.071, 0.046, 0.136).rotation.z = 1.27
        }
      }
      puff(white, 0, 1.072, 0.121, 0.173, 7)
      break
    case 51:
      lathe(
        p,
        cream,
        0,
        0,
        0,
        [
          [0, 0.031],
          [0.307, 0.074],
          [0.439, 0.312],
          [0.404, 0.591],
          [0.226, 0.823],
          [0.081, 0.959],
          [0.161, 1.035],
          [0, 1.092],
        ],
        22,
      )
      for (let j = -3; j <= 3; j++)
        cord(
          white,
          0.022,
          [j * 0.097, 0.265, 0.25],
          [j * 0.118, 0.527, 0.216],
          [j * 0.04, 0.874, 0.118],
          [j * 0.035, 1.036, 0.071],
        )
      orb(coal, 0, 0.626, 0.279, 0.698, 0.241, 0.247)
      eyes(0.642, 0.391, 0.862, 'smug')
      orb(gold, 0, 0.432, 0, 0.947, 0.228, 0.851)
      orb(yellow, 0.404, 0.716, -0.054, 0.211, 0.613, 0.098).rotation.z = -0.707
      break
    case 52:
      orb(0x6721a7, 0, 0.774, 0, 0.677, 0.509, 0.484)
      orb(eye, 0, 0.76, 0.192, 0.514, 0.373, 0.138)
      eyes(0.799, 0.264, 0.847, 'grin')
      for (const j of both) {
        cord(lav, 0.059, [0, 0.509, 0], [j * 0.421, 0.626, 0], [j * 0.55, 0.894, 0.183])
        stalk(lav, j * 0.537, 0.968, 0.191, 0.101, 0.038).rotation.z = j * 0.41
      }
      for (let i = 0; i < 5; i++)
        orb(
          i % 2 ? lav : violet,
          Math.sin(i) * 0.038,
          0.102 + i * 0.077,
          0,
          0.211 + i * 0.087,
          0.086,
          0.246,
        ).rotation.z = 0.321
      cord(violet, 0.089, [-0.214, 0.815, -0.087], [-0.344, 1.087, 0], [-0.531, 1.112, 0])
      break
    case 53:
      stalk(ink, 0, 0.485, 0, 0.304, 0.46)
      stalk(ivory, 0, 0.717, 0, 0.316, 0.114)
      stalk(orange, 0, 0.791, 0, 0.241, 0.052)
      eyes(0.602, 0.299, 0.718, 'yell', false)
      arms(cream, 0.303, 0.46, ivory, 0.159)
      hoop(sky, 0, 0.565, -0.064, 0.507, 0.073)
      cord(
        0x862a0d,
        0.086,
        [0.377, 0.17, 0.118],
        [-0.337, 0.136, 0.092],
        [-0.471, 0.597, 0.058],
        [-0.306, 0.861, 0.019],
        [-0.116, 0.894, 0],
      )
      orb(cyan, 0, 0.124, 0.051, 0.874, 0.157, 0.531)
      stalk(sky, 0, 1.105, -0.04, 0.007, 0.351, 0.154)
      break
    case 54:
      stalk(gold, 0, 0.593, 0, 0.48, 0.453).rotation.x = Math.PI / 2
      hoop(honey, 0, 0.589, 0.228, 0.395, 0.026)
      orbit(12, 0.397, (x, y) => orb(cream, x, 0.589 + y, 0.246, 0.049, 0.048, 0.034, 7))
      eyes(0.752, 0.247, 1.039, 'grin', false)
      for (const j of both) {
        orb(cream, j * 0.157, 0.638, 0.329, 0.298, 0.097, 0.093).rotation.z = j * 0.22
        orb(white, j * 0.152, 0.911, 0.256, 0.247, 0.068, 0.054).rotation.z = j * 0.35
      }
      arms(gold, 0.476)
      paws(gold, 0.238)
      stalk(honey, -0.554, 0.271, 0.236, 0.023, 0.518)
      orb(gold, -0.554, 0.533, 0.236, 0.118)
      break
    case 55:
      for (const j of both) {
        const x = j * 0.239,
          c = j < 0 ? orange : gold
        for (let i = 0; i < 6; i++)
          panel(
            [c, honey, gold, 0x71220d, cream, c][i],
            x,
            0.105 + i * 0.099,
            0,
            0.457,
            0.124,
            0.602,
            0.059,
          )
        orb(c, x, 0.69, 0, 0.457, 0.461, 0.616)
        for (let i = 0; i < 6; i++)
          orb(
            cream,
            x + Math.sin(i * 4) * 0.107,
            0.832 + Math.cos(i * 5) * 0.05,
            0.171,
            0.049,
            0.027,
            0.042,
            6,
          )
      }
      eyes(0.692, 0.32, 0.996, 'grin', false)
      break
    case 56:
      for (let j = -1; j <= 1; j++)
        tube(
          p,
          j === 0 ? lav : ivory,
          0.059,
          Array.from({ length: 27 }, (_, i) => [
            Math.sin(i * 0.327) * 0.389 + j * 0.053,
            0.104 + i * 0.029,
            0.111 * Math.sin(i * 0.539) + j * 0.052,
          ]),
          34,
        )
      orb(lav, -0.139, 0.949, 0, 0.597, 0.483, 0.494)
      eyes(0.98, 0.248, 0.927, 'yell', true, -0.136)
      for (const j of both) {
        cord(cream, 0.039, [-0.141, 0.987, 0], [j * 0.343, 1.225, 0], [j * 0.317, 1.313, 0])
        cord(pink, 0.018, [-0.126, 0.875, 0.251], [j * 0.497, 0.784, 0.244], [j * 0.55, 0.974, 0.194])
      }
      for (let i = 0; i < 8; i++)
        stalk(violet, 0.191 + i * 0.048, 0.18 + i * 0.022, 0, 0.007, 0.109, 0.044).rotation.z = -0.73
      break
    case 57:
      orbit(13, 0.49, (x, y, a, i) => {
        stalk(i % 2 ? gold : lime, x, 0.607 + y, 0, 0.007, 0.217, 0.114).rotation.z = -a
        orb(violet, x, 0.607 + y, 0.064, 0.078)
      })
      pizza(0, 0.603, 0, 0.951, mint)
      for (const j of both) orb(ink, j * 0.148, 0.647, 0.257, 0.283, 0.159, 0.083).rotation.z = j * 0.15
      break
    case 58:
      orb(ink, 0, 0.546, 0, 0.813, 0.72, 0.585)
      orb(ink, 0, 0.904, -0.066, 0.756, 0.682, 0.418)
      panel(cream, 0, 0.972, 0, 0.517, 0.383, 0.367)
      for (const j of both) {
        cord(gold, 0.018, [j * 0.256, 0.733, 0.203], [j * 0.158, 0.501, 0.329], [0, 0.409, 0.334])
        orb(ink, j * 0.141, 0.65, 0.278, 0.461, 0.163, 0.171).rotation.z = j * 0.318
      }
      eyes(1.009, 0.187, 0.713, 'mad')
      for (const j of both) {
        orb(ink, j * 0.176, 0.093, 0.087, 0.348, 0.159, 0.458)
        panel(silver, j * 0.213, 0.196, 0, 0.271, 0.35, 0.327)
        for (let i = 0; i < 4; i++)
          panel(
            i % 2 ? coal : ink,
            j * (0.55 - 0.041 * i),
            0.326 + i * 0.147,
            0,
            0.258,
            0.162,
            0.427,
          ).rotation.z = j * 0.26
        panel(cream, j * 0.621, 0.303, 0.073, 0.271, 0.23, 0.297)
      }
      break
    case 59:
      orb(gold, 0, 0.562, 0, 0.883, 0.937, 0.717)
      ears(gold, 0.287, 0.977, 0.183, cream)
      orb(cream, 0, 0.756, 0.182, 0.623, 0.528, 0.401)
      eyes(0.804, 0.391, 0.809, 'mad', false)
      panel(silver, 0, 0.256, 0.273, 0.731, 0.331, 0.391)
      panel(coal, 0.207, 0.509, 0.351, 0.342, 0.287, 0.055).rotation.x = -0.324
      for (const j of both) orb(gold, j * 0.297, 0.433, 0.361, 0.118)
      paws(cream, 0.326)
      break
    case 60:
      orb(gold, 0, 0.426, 0, 0.495, 0.62, 0.464)
      orb(cream, 0, 0.775, 0, 0.319, 0.536, 0.241)
      orb(honey, 0.023, 0.964, 0.032, 0.51, 0.337, 0.334)
      ears(honey, 0.187, 1.068, 0.131)
      eyes(0.989, 0.21, 0.668, 'smug', false, 0.042)
      orb(cream, 0.083, 0.904, 0.224, 0.29, 0.111, 0.133)
      for (let i = 0; i < 5; i++)
        panel(i % 2 ? honey : gold, -0.46 + i * 0.061, 0.613, -0.173, 0.098, 1.217, 0.083, 0.027)
      cord(honey, 0.05, [0.124, 0.289, 0], [0.497, 0.198, 0], [0.512, 0.51, 0], [0.381, 0.473, 0])
      paws(honey)
      arms(cream, 0.259)
      break
    case 61:
      hoop(orange, 0, 0.655, 0, 0.292, 0.154)
      eyes(0.781, 0.161, 0.962, 'grin', false)
      paws(red)
      orbit(
        20,
        0.353,
        (x, y, a) => (orb(cream, x, 0.655 + y, 0.137, 0.057, 0.026, 0.031, 6).rotation.z = a),
      )
      for (const j of both) {
        for (let i = 0; i < 2; i++) {
          const x = j * (0.351 + 0.147 * i)
          hoop(honey, x, 0.428, 0.166, 0.106, 0.016)
          panel(i ? red : white, x, 0.263, 0.154 - 0.086 * i, 0.225, 0.291, 0.224, 0.022).rotation.z =
            j * i * 0.34
        }
        orb(honey, j * 0.361, 0.55, 0.14, 0.119)
      }
      break
    case 62:
      panel(red, 0, 0.329, 0, 0.755, 0.497, 0.661)
      panel(eye, 0, 0.621, 0, 0.666, 0.16, 0.55)
      for (const j of both) {
        panel(white, j * 0.266, 0.331, 0.33, 0.077, 0.472, 0.025, 0.004)
        orb(cream, 0.101 * j, 0.618, 0.275, 0.136, 0.127, 0.053)
        orb(eye, 0.098 * j, 0.62, 0.309, 0.081, 0.095, 0.037)
      }
      stalk(red, 0, 0.873, 0, 0.053, 0.484, 0.578).rotation.y = 0.78
      panel(white, 0, 0.919, 0.189, 0.575, 0.063, 0.043, 0.005).rotation.z = -0.657
      break
    case 63:
      pizza(-0.159, 0.437, 0.12, 0.859)
      pizza(0.329, 0.937, -0.113, 0.583)
      crown(-0.173, 0.895, 0.063, 0.78)
      crown(0.332, 1.261, -0.111, 0.58)
      hoop(cream, 0, 0.64, 0, 0.625, 0.009).rotation.x = 1.042
      for (const j of both) orb(gold, j * 0.558, 0.596 + j * 0.169, 0.172, 0.071)
      break
    case 64:
      stalk(0x52ee19, 0, 0.585, 0, 0.251, 0.726)
      orb(lime, 0, 0.951, 0, 0.502, 0.093, 0.493)
      stalk(fern, 0, 1.043, 0, 0.02, 0.163)
      eyes(0.77, 0.235, 0.906, 'grin', false)
      hoop(gold, 0, 1.142, 0, 0.261, 0.027).rotation.x = 1.45
      for (let i = 0; i < 3; i++)
        stalk([violet, mint, gold][i], 0, 0.147 + i * 0.084, 0, 0.273, 0.079, 0.317)
      for (const j of both)
        for (let i = 0; i < 4; i++) {
          const x = j * (0.416 + i * 0.089),
            y = 0.97 - i * 0.18
          cord(0x3dda20, 0.047, [j * 0.16, 0.619 - i * 0.077, 0], [x * 0.88, y - 0.142, 0], [x, y, 0])
          stalk(lime, x, y + 0.056, 0, 0.003, 0.146, 0.096)
        }
      break
    default:
      throw Error('Missing toy recipe ' + id)
  }
}
