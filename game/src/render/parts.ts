import * as T from 'three'
import { C, ball, box, cyl, group, cut, tube, ring, lathe, shape } from './kit'
import { medal } from './medals'
import { Cue as Q } from './acting'
const { eye, white, cream, red, gold, pink, honey, sky, ink, silver, orange, yellow } = C
export const sides = [-1, 1]
export const half = Math.PI / 2
export const tau = 2 * Math.PI
export function parts(root: T.Group, id: number, close = false) {
  let g = root
  const b = (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    n = w < 0.12 ? 6 : w < 0.33 ? 8 : 11,
  ) => ball(g, c, x, y, z, w, h, d, close ? Math.max(16, n * 2) : n)
  const p = (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = Math.min(0.048, w * 0.25, h * 0.25, d * 0.25),
  ) => box(g, c, x, y, z, w, h, d, r)
  const o = (c: number, x: number, y: number, z: number, r: number, t = 0.025, n = 16) =>
    ring(g, c, x, y, z, r, t, close ? 32 : n)
  const d = (c: number, x: number, y: number, z: number, r: number, h: number, r2 = r, n = 14) =>
    cyl(g, c, x, y, z, r, h, r2, close && n > 8 ? 32 : n)
  const pipe = (c: number, r: number, ...pts: number[][]) =>
    tube(g, c, r, pts, Math.min(40, pts.length * (close ? 5 : 2)))
  const slab = (
    c: number,
    x: number,
    y: number,
    z: number,
    pts: number[][],
    depth = 0.045,
    bevel = 0.009,
  ) => cut(g, c, x, y, z, pts, depth, bevel)
  const spin = (c: number, x: number, y: number, z: number, pts: number[][]) =>
    lathe(g, c, x, y, z, pts, close ? 40 : 18)
  const gem = (c: number, x: number, y: number, z: number, r: number) =>
    shape(g, new T.OctahedronGeometry(r), c, x, y, z)
  const badge = (x: number, y: number, z: number, r = 0.093, trim: number = gold) =>
    medal(g, id, x, y, z, r, trim)
  // All recipe coordinates are local. Save the centre once, before packing to vertex buffers.
  function sub(x: number, y: number, z: number, s: number, draw: () => void, rz = 0, ry = 0) {
    const parent = g
    g = group(parent, x, y, z)
    g.userData.noBlink = parent.userData.noBlink
    g.rotation.set(0, ry, rz)
    g.scale.setScalar(s)
    draw()
    g = parent
  }
  function act(
    cue: Q,
    dx: number,
    dy: number,
    angle: number,
    draw: () => void,
    dz = 0,
    origin?: number[],
  ) {
    const parent = g
    g = group(parent)
    g.userData.noBlink = true
    draw()
    g.updateWorldMatrix(true, true)
    g.userData = {
      cue,
      travel: [dx, dy, dz, angle],
      centre: origin
        ? g.localToWorld(new T.Vector3(...origin))
        : new T.Box3().setFromObject(g).getCenter(new T.Vector3()),
    }
    g = parent
  }
  function around(n: number, f: (x: number, y: number, i: number, a: number) => void) {
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n
      f(Math.cos(a), Math.sin(a), i, a)
    }
  }
  function face(x: number, y: number, z: number, s = 1, style = 'happy') {
    sub(x, y, z, s, () => {
      const angry = ['mad', 'vamp', 'smug'].includes(style),
        sad = ['sad', 'shock'].includes(style)
      const eyes = () => {
        for (const j of sides) {
          const a = j * 0.134,
            small = s < 0.65 && !close
          if (style === 'sleep') {
            pipe(eye, 0.017, [a - 0.092, 0, 0.022], [a, -0.047, 0.034], [a + 0.092, 0, 0.022])
            continue
          }
          if (style === 'panda') b(ink, a * 1.12, 0, -0.037, 0.303, 0.337, 0.119).rotation.z = j * 0.3
          b(white, a, 0, 0, 0.258, 0.298, 0.143, small ? 6 : 9)
          b(eye, a - j * 0.018, sad ? 0.02 : 0.001, 0.061, 0.155, 0.192, 0.081, small ? 6 : 8)
          b(0xffffff, a - 0.037, 0.047, 0.099, 0.052, 0.052, 0.018)
          if (!small) b(0xffffff, a + 0.02, 0.006, 0.102, 0.022, 0.024, 0.012)
          if (angry || sad)
            b(eye, a, 0.138, 0.061, 0.244, 0.049, 0.058).rotation.z = j * (sad ? -0.33 : 0.34)
        }
      }
      if (g.parent?.userData.noBlink || style === 'sleep') eyes()
      else act(Q.Blink, 0, 0, 0, eyes)
      if (style === 'eyes') return
      if (style === 'sad' || style === 'sleep' || style === 'smug') {
        pipe(
          eye,
          0.015,
          [-0.094, -0.168, 0.069],
          [0, style === 'sad' ? -0.141 : -0.237, 0.085],
          [0.089, -0.164, 0.069],
        )
        return
      }
      if (style === 'happy' || style === 'mad' || style === 'gums') {
        pipe(eye, 0.017, [-0.146, -0.122, 0.064], [0, -0.151, 0.073], [0.146, -0.121, 0.064])
        b(eye, 0, -0.18, 0.052, 0.281, 0.178, 0.069)
      } else
        b(
          eye,
          0,
          -0.189,
          0.022,
          style === 'shock' ? 0.145 : 0.277,
          style === 'shock' ? 0.18 : 0.157,
          0.066,
        )
      b(0xff5f73, 0, -0.224, 0.086, 0.111, 0.053, 0.019)
      if (style !== 'shock' && style !== 'gums') b(cream, 0, -0.138, 0.083, 0.203, 0.045, 0.024)
      if (style === 'vamp')
        for (const j of sides) d(white, j * 0.088, -0.214, 0.084, 0.039, 0.163, 0.002, 9)
    })
  }
  function glasses(x: number, y: number, z: number, s = 1, c: number = ink, shades = false) {
    sub(x, y, z, s, () => {
      for (const j of sides) {
        if (shades) b(eye, 0.154 * j, 0, 0, 0.31, 0.217, 0.099)
        else o(c, 0.157 * j, 0, 0, 0.155, 0.024)
        b(shades ? sky : white, 0.154 * j - 0.055, 0.05, 0.055, 0.105, 0.019, 0.02).rotation.z = 0.65
      }
      p(c, 0, 0, 0, 0.093, 0.032, 0.05)
    })
  }
  function ears(c: number, x: number, y: number, z: number, s = 0.23, inner: number = pink) {
    for (const j of sides) {
      b(c, x * j, y, z, s, s, s * 0.57)
      b(inner, x * j, y, z + s * 0.24, s * 0.62, s * 0.63, s * 0.2)
    }
  }
  function paws(c: number, spread = 0.18, y = 0.105, z = 0.052, step = false) {
    for (const j of sides) {
      const f = () => {
        b(c, j * spread, y + 0.09, z, 0.138, 0.321, 0.162)
        b(c, j * spread, y, z + 0.065, 0.21, 0.151, 0.258)
      }
      if (step)
        act(
          Q.Stride,
          j * 0.018,
          0.107,
          j * 0.17,
          () => {
            f()
            p(white, j * spread, y - 0.058, z + 0.079, 0.203, 0.039, 0.242)
          },
          0.073,
        )
      else f()
    }
  }
  function arms(c: number, x = 0.35, y = 0.39, up = 0.1, hand = c) {
    for (const j of sides) {
      pipe(c, 0.058, [j * (x - 0.08), y + 0.05, 0], [j * x, y, 0.068], [j * (x + 0.082), y + up, 0.15])
      b(hand, j * (x + 0.082), y + up, 0.15, 0.168)
    }
  }
  function coin(x: number, y: number, z: number, r = 0.078, c: number = gold) {
    d(c, x, y, z, r, 0.042, r, 12).rotation.x = half
    b(0xffed82, x - 0.01, y + 0.01, z + 0.019, r * 1.53, r * 1.53, 0.026)
  }
  function flame(x: number, y: number, z: number, s = 1) {
    act(Q.Fire, 0.017, 0.026, 0.18, () =>
      sub(x, y, z, s, () => {
        b(0xff4d0c, 0, 0.06, 0, 0.184, 0.227, 0.116)
        d(orange, 0.015, 0.19, 0, 0.002, 0.239, 0.089, 10).rotation.z = -0.29
        b(0xfff14f, 0, 0.06, 0.057, 0.095, 0.147, 0.044)
      }),
    )
  }
  function puff(c: number, x: number, y: number, z: number, s: number, n = 5) {
    b(c, x, y, z, s * 1.51, s * 1.33, s)
    around(n, (u, v, i) =>
      b(
        c,
        x + u * s * 0.64,
        y + v * s * 0.48,
        z + 0.061,
        s * (i % 2 ? 0.86 : 1.05),
        s * 0.86,
        s * 0.86,
        7,
      ),
    )
  }
  function star(c: number, x: number, y: number, z: number, s = 0.093) {
    const pts: number[][] = []
    around(10, (u, v, i) => pts.push([v * s * (i % 2 ? 0.5 : 1), u * s * (i % 2 ? 0.5 : 1)]))
    slab(c, x, y, z, pts, 0.02, 0.003)
  }
  function hat(c: number, x: number, y: number, z: number, s = 1) {
    sub(x, y, z, s, () => {
      b(c, 0, 0, 0, 0.703, 0.36, 0.61)
      d(c, 0, -0.043, 0, 0.325, 0.127)
      b(c, 0, -0.096, 0.207, 0.655, 0.074, 0.398)
    })
  }
  function wheel(x: number, y: number, z: number, r = 0.14, c: number = ink) {
    d(c, x, y, z, r, 0.139, r, 16).rotation.x = half
    d(silver, x, y, z + 0.072, r * 0.67, 0.023).rotation.x = half
    d(ink, x, y, z + 0.09, r * 0.25, 0.022).rotation.x = half
    act(Q.Wheel, 0, 0, 1, () => p(white, x, y, z + 0.112, 0.024, r * 0.99, 0.014, 0))
  }
  function fan(x: number, y: number, z: number, r: number, c: number = ink) {
    d(c, x, y, z, r, 0.057, r, 16).rotation.x = half
    act(Q.Spin, 0, 0, 1, () =>
      around(
        6,
        (u, v, i, a) =>
          (b(
            silver,
            x + u * r * 0.47,
            y + v * r * 0.47,
            z + 0.032,
            r * 0.71,
            r * 0.25,
            0.029,
            6,
          ).rotation.z = a + 0.33),
      ),
    )
    b(c, x, y, z + 0.046, r * 0.51, r * 0.51, 0.035)
  }
  function dog(c: number, x: number, y: number, z: number, s: number) {
    sub(x, y, z, s, () => {
      if (id === 49) {
        for (const j of sides)
          b(0xcf7e27, j * 0.308, 0.044, 0.065, 0.248, 0.459, 0.216).rotation.z = 0.331 * j
      } else for (const j of sides) d(c, j * 0.245, 0.284, 0, 0.013, 0.32, 0.142).rotation.z = -j * 0.28
      b(c, 0, 0, 0, 0.782, 0.69, 0.645)
      b(cream, 0, -0.103, 0.205, 0.627, 0.42, 0.292)
      face(0, 0.041, 0.324, 1, 'happy')
      b(eye, 0, -0.061, 0.398, 0.118, 0.076, 0.069)
    })
  }
  const custom = (c: number, geo: T.BufferGeometry) => shape(g, geo, c)
  return {
    custom,
    sub,
    b,
    p,
    o,
    d,
    pipe,
    slab,
    spin,
    gem,
    badge,
    act,
    around,
    face,
    glasses,
    ears,
    paws,
    arms,
    coin,
    flame,
    puff,
    star,
    hat,
    wheel,
    fan,
    dog,
  }
}
export type Parts = ReturnType<typeof parts>
