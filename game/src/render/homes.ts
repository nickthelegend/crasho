import { clampLabel, reserveSign } from '../ui/lane'
import { structureMaterial, streetMaterial, protectSurface } from './payoff'
import * as T from 'three'
import { rules } from '@crasho/sdk'
import { spotXZ, storey, buildText } from '../game/home'
import { C, box, cyl, ring, bake, solid, group, canvasMap } from './kit'
const { ink, white, cream, gold } = C
const corner = new T.Vector3()
function covered(sign: T.Mesh, cam: T.Camera, adjust = true): boolean {
  sign.updateWorldMatrix(true, false)
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const x of [-3.825, 3.825])
    for (const y of [-0.63, 0.63]) {
      corner.set(x, y, 0).applyMatrix4(sign.matrixWorld).project(cam)
      if (corner.z > 1 || corner.z < -1) return true
      const sx = ((1 + corner.x) * innerWidth) / 2,
        sy = ((1 - corner.y) * innerHeight) / 2
      left = Math.min(left, sx)
      right = Math.max(right, sx)
      top = Math.min(top, sy)
      bottom = Math.max(bottom, sy)
    }
  // Slide a partly visible sign along the camera's right vector. Use the
  // sign's center depth, then check the actual four corners after moving.
  const width = right - left
  if (adjust && width <= innerWidth - 16 && right > 6 && left < innerWidth - 6) {
    const shift = clampLabel(left, width, innerWidth) - left
    if (shift) {
      const depth = -sign.getWorldPosition(corner).applyMatrix4(cam.matrixWorldInverse).z
      const dx =
        (2 * (shift + Math.sign(shift) * 2) * depth) / (cam.projectionMatrix.elements[0] * innerWidth)
      corner.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(dx)
      sign.getWorldPosition(sign.position).add(corner)
      sign.parent!.worldToLocal(sign.position)
      return covered(sign, cam, false)
    }
  }
  return !reserveSign({ left, top, right, bottom })
}
const signage = new Map<number, T.MeshBasicMaterial>()
function sign(l: number) {
  if (!signage.has(l)) {
    const { ctx, map } = canvasMap(768, 126)
    ctx.fillStyle = '#2c1945'
    ctx.beginPath()
    ctx.roundRect(5, 5, 758, 116, 26)
    ctx.fill()
    ctx.lineWidth = 7
    ctx.strokeStyle = '#ffcd33'
    ctx.stroke()
    ctx.font = '900 47px "Nunito", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffef88'
    ctx.fillText(buildText(l), 384, 65, 720)
    signage.set(l, new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.3 }))
  }
  return new T.Mesh(new T.PlaneGeometry(7.65, 1.26), signage.get(l))
}
export function makeHouse(parent: T.Object3D, x: number, z: number, hue: number, rotation = 0) {
  const root = group(parent, x, 0, z)
  root.rotation.y = rotation
  const floors = Array.from({ length: rules.maxPads / rules.padsPerFloor }, (_, f) => {
    const slab = new T.Group(),
      posts = new T.Group(),
      frame = new T.Group(),
      stairs = new T.Group()
    box(slab, ink, 0, -0.055, 0, 7.98, 0.32, 8.38, 0.12)
    box(slab, hue, 0, 0.039, 0, 8.04, 0.26, 8.42, 0.12)
    box(slab, cream, 0, 0.18, 0, 7.81, 0.1, 8.16, 0.06)
    for (const k of [-1, 1]) {
      box(slab, white, 0, 0.023, k * 4.208, 7.48, 0.084, 0.028)
      for (const m of [-1, 1]) {
        const sx = k * 3.76,
          sz = m * 3.94
        cyl(posts, hue, sx, 1.8, sz, 0.139, 3.42)
        cyl(posts, gold, sx, 0.44, sz, 0.22, 0.47)
        cyl(posts, white, sx, 3.36, sz, 0.21, 0.36)
        cyl(frame, 0xffbd3b, sx, 1.83 - storey, sz, 0.078, 3.67)
        box(frame, 0xffeb9e, sx, -0.14, 0, 0.096, 0.11, 7.93)
        box(frame, 0xffbe35, 0, -0.14, sz, 7.65, 0.14, 0.12)
        for (const dir of [-1, 1])
          box(frame, 0xe08d29, sx, -1.86, 0, 0.07, 0.086, 8.34).rotation.x = dir * 0.395
      }
    }
    const pads = new T.Group()
    for (let j = 0; j < 4; j++) {
      const [u, v] = spotXZ(j)
      cyl(pads, ink, u, 0.31, v, 0.983, 0.16, 1.04, 24)
      cyl(pads, hue, u, 0.406, v, 0.877, 0.081, 0.94, 24)
      ring(pads, 0xcaff48, u, 0.456, v, 0.843, 0.083, 24).rotation.x = Math.PI / 2
      ring(pads, white, u, 0.455, v, 0.677, 0.032, 24).rotation.x = Math.PI / 2
    }
    if (f > 0) {
      const sx = f === 1 ? 4.88 : -4.88
      for (let j = 0; j < 14; j++) {
        const y = -storey + (storey * (j + 1)) / 14,
          v = 2.75 - (5.5 * (j + 0.5)) / 14
        box(stairs, hue, sx, y + 0.077, v, 1.97, 0.29, 0.44)
        box(stairs, j % 2 ? gold : cream, sx, y + 0.237, v, 1.97, 0.04, 0.42)
      }
      box(stairs, hue, sx, 0.11, -3.46, 1.98, 0.25, 1.4)
      box(stairs, hue, sx, 0.115 - storey, 3.46, 1.98, 0.24, 1.4)
      box(stairs, white, sx + Math.sign(sx) * 0.93, 1.02 - storey / 2, 0, 0.1, 0.105, 6.65).rotation.x =
        Math.atan2(storey, 5.5)
      for (let j = 0; j <= 4; j++)
        cyl(
          stairs,
          ink,
          sx + Math.sign(sx) * 0.93,
          0.62 - (storey * j) / 4,
          -2.75 + (5.5 * j) / 4,
          0.054,
          0.94,
        )
    }
    if (f === 2) {
      for (const k of [-1, 1]) box(slab, hue, 0, 3.59, k * 3.94, 7.95, 0.23, 0.28)
      cyl(slab, ink, 0, 4.52, -3.92, 0.069, 2.72)
      box(slab, hue, 1.01, 5.27, -3.92, 2.02, 1.05, 0.11, 0.04)
      box(slab, white, 0.36, 5.27, -3.85, 0.15, 1.04, 0.025)
    }
    const mesh = bake(slab, structureMaterial),
      wire = bake(frame, streetMaterial)
    const banner = f ? sign(f - 1) : undefined
    const padMesh = bake(pads, solid.clone())
    protectSurface(padMesh, true)
    mesh.add(padMesh, bake(posts, streetMaterial))
    root.add(mesh, wire)
    if (banner) {
      protectSurface(banner)
      root.add(banner)
    }
    const ramp = f ? bake(stairs, structureMaterial) : undefined
    if (ramp) root.add(ramp)
    return { mesh, wire, banner, ramp }
  })
  const dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xffefbc }),
    22,
  )
  dust.frustumCulled = false
  root.add(dust)
  let last = -1,
    builtAt = -10
  function update(level: number, t: number, cut: number, cam: T.Camera, reduce = false, signs = true) {
    if (last >= 0 && level > last) builtAt = t
    last = level
    const age = reduce ? 5 : t - builtAt
    for (const [f, { mesh, wire, banner, ramp }] of floors.entries()) {
      mesh.visible = f <= level && f <= cut
      mesh.position.y = f * storey + (f === level ? Math.pow(Math.max(0, 1 - age * 3), 2) * 2.4 : 0)
      if (ramp) {
        ramp.visible = f <= level && f <= cut + 1
        ramp.position.y = mesh.position.y
      }
      wire.visible = f > level && f <= cut
      wire.position.y = f * storey
      if (banner) {
        banner.visible =
          signs &&
          wire.visible &&
          f === level + 1 &&
          Math.hypot(cam.position.x - x, cam.position.z - z) > 8 &&
          (!rotation || (cam.position.x - x) * Math.sin(rotation) > 4.3)
        banner.position.set(0, f * storey + 0.06, cam.position.z > z ? 4.21 : -4.21)
        banner.rotation.y = cam.position.z > z ? 0 : Math.PI
        if (rotation) {
          banner.position.z = 4.22
          banner.rotation.y = 0
        }
        if (banner.visible && covered(banner, cam)) banner.visible = false
      }
    }
    dust.visible = age > 0.28 && age < 0.93
    if (dust.visible) {
      const p = (age - 0.28) / 0.65,
        m = new T.Object3D()
      for (let i = 0; i < dust.count; i++) {
        m.position.set(
          Math.sin(i * 7.1) * (3.5 + p * 1.3),
          level * storey + Math.sin(p * 3.14) * (0.4 + (i % 4) * 0.23),
          Math.cos(i * 7.1) * (4 + p),
        )
        m.scale.setScalar(0.43 * (1 - p))
        m.updateMatrix()
        dust.setMatrixAt(i, m.matrix)
      }
      dust.instanceMatrix.needsUpdate = true
    }
  }
  return { root, update, height: (f: number) => floors[f].mesh.position.y }
}
