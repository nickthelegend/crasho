import * as T from 'three'
import { C, ball, bake, box, cyl, group, lathe, ring, tube } from './kit'
// The BONK bat's coin face: the real BONK logo the market strip already uses.
let bonkFace: T.Texture | undefined
const bonkTexture = () => {
  if (!bonkFace) {
    bonkFace = new T.TextureLoader().load('./art/logos/BONK.png')
    bonkFace.colorSpace = T.SRGBColorSpace
  }
  return bonkFace
}
/** A wooden bat with a BONK coin on the barrel, held by its grip at the origin, barrel pointing up +y. */
function bonkBat() {
  const bat = new T.Group()
  const wood = new T.Group()
  lathe(wood, 0xc98a4b, 0, 0, 0, [
    [0, -0.12],
    [0.045, -0.12],
    [0.05, -0.08],
    [0.034, -0.04],
    [0.036, 0.22],
    [0.075, 0.48],
    [0.092, 0.66],
    [0.088, 0.74],
    [0, 0.77],
  ])
  ring(wood, 0x5a3420, 0, -0.02, 0, 0.042, 0.016).rotation.x = Math.PI / 2
  ring(wood, 0x5a3420, 0, 0.04, 0, 0.038, 0.014).rotation.x = Math.PI / 2
  bat.add(bake(wood))
  const coin = new T.Mesh(
    new T.CylinderGeometry(0.105, 0.105, 0.03, 24),
    [
      new T.MeshStandardMaterial({ color: 0xf2a81d, metalness: 0.35, roughness: 0.4 }),
      new T.MeshStandardMaterial({ map: bonkTexture(), roughness: 0.5 }),
      new T.MeshStandardMaterial({ map: bonkTexture(), roughness: 0.5 }),
    ],
  )
  coin.rotation.x = Math.PI / 2
  coin.position.set(0, 0.58, 0.085)
  bat.add(coin)
  return bat
}
export const coats = [C.sky, C.orange, 0x32dcbb, C.violet, 0x4169df, 0x29303c, C.yellow, C.red]
const complexions = [C.skin, 0x9b5529, 0xffc59a, 0xe88953]
const hats = [C.yellow, 0xd22017, 0x299e7e, 0x9222ab, C.cream, C.sky, C.red, 0xff74b4]
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')
export function portrait(i: number) {
  return `<svg aria-hidden="true" class="runnerFace" viewBox="0 0 56 52" stroke="#241833" stroke-width="2.4">
 <path fill="${hex(coats[i])}" d="M6 52Q7 38 28 38T50 52"/>
 <circle fill="${hex(complexions[i % 4])}" cx="28" cy="25" r="19"/>
 <path fill="${hex(hats[i])}" d="M8 19Q9 2 28 2T48 19Z"/><path fill="${hex(hats[i])}" d="M6 17Q28 12 50 17L52 21Q28 18 5 21Z"/>
 <g fill="white"><ellipse cx="21" cy="27" rx="5" ry="6"/><ellipse cx="35" cy="27" rx="5" ry="6"/></g><path stroke-width="5" stroke-linecap="round" d="M22 26v3m12-3v3"/><path fill="white" d="M21 35q7 3 14 0q-6 11-14 0Z"/></svg>`
}
export function runner(i: number) {
  const root = new T.Group(),
    body = group(root),
    m = new T.Group(),
    c = coats[i],
    skin = complexions[i % 4]
  const hair = 0x492530,
    cap = hats[i]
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
  // Left hand: the BONK bat, rested on the shoulder. Right hand: the carry grip for a stolen brainrot.
  const leftArm = limbs[0],
    rightArm = limbs[2]
  const bat = bonkBat()
  bat.position.set(0, -0.3, 0.24)
  bat.rotation.set(-0.35, 0, 0.25)
  bat.scale.setScalar(1.4)
  leftArm.add(bat)
  const grip = new T.Object3D()
  grip.position.set(0, -0.33, 0.3)
  rightArm.add(grip)
  let swingAt = -10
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
    grip,
    /** Swing the BONK bat (a catch). `now` is the same clock passed to pose as `clock`. */
    bonk(now: number) {
      swingAt = now
    },
    pose(t: number, moving: number, jump: boolean, carrying = false, clock = 0) {
      body.position.y = (0.012 + moving * 0.052) * Math.abs(Math.sin(t))
      body.rotation.x = moving * 0.16
      limbs.forEach((l, j) => {
        l.rotation.x = (j === 1 || j === 2 ? 1 : -1) * (jump ? 0.9 : Math.sin(t) * moving * 0.91)
        if (!(j % 2)) l.rotation.z = (j === 0 ? -1 : 1) * (jump ? 1.19 : 0.124)
      })
      // One-hand carry: the right arm holds the brainrot out in front at chest height.
      if (carrying) {
        rightArm.rotation.x = -0.85 + Math.sin(t) * moving * 0.08
        rightArm.rotation.z = 0.18
      }
      // Bat: rests on the shoulder; a catch winds up and swings down over 0.45 s.
      const s = clock - swingAt
      if (s >= 0 && s < 0.45) {
        const wind = Math.min(1, s / 0.12),
          hit = Math.max(0, (s - 0.12) / 0.18),
          back = Math.max(0, (s - 0.3) / 0.15)
        leftArm.rotation.x = -2.7 * wind + 3.4 * Math.min(1, hit) - 0.7 * Math.min(1, back)
        leftArm.rotation.z = -0.35
        body.rotation.y = -0.5 * wind + 0.9 * Math.min(1, hit) - 0.4 * Math.min(1, back)
      } else {
        leftArm.rotation.x = jump ? leftArm.rotation.x : -0.55 + Math.sin(t) * moving * 0.3
        body.rotation.y = 0
      }
    },
  }
}
