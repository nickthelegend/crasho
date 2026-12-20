import type { PerspectiveCamera } from 'three'
import { Box3, Ray, Vector3 } from 'three'
import { houseWidth, storey } from '../game/home'

export const stackLift = (bags: number) => (bags > 0 ? 1.1 + (bags - 1) * 0.78 : 0)

// Conservative lens clearance against the solid scenery, independent of baked batches.
// Shorten immediately on collision. Extend exponentially to avoid bouncing at door posts.
export function springArm(plots: readonly (readonly number[])[], practice = false) {
  const boxes: Box3[] = [],
    ray = new Ray(),
    hit = new Vector3()
  let reach = Infinity
  function box(x: number, y: number, z: number, w: number, h: number, d: number) {
    boxes.push(
      new Box3(new Vector3(x - w, y - h, z - d), new Vector3(x + w, y + h, z + d)).expandByScalar(0.19),
    )
  }
  for (const [x, z] of plots) {
    for (const i of [-1, 1]) {
      for (const j of [-1, 1])
        box(
          x + i * (practice ? 3.94 : 3.76),
          5.5,
          z + j * (practice ? 3.76 * houseWidth : 3.94),
          0.2,
          5.5,
          0.2,
        )
      if (!practice) for (const j of [-1, 1]) box(x + i * 5.45, 0.8, z + j * 5.45, 0.36, 0.85, 0.36)
      if (practice) {
        box(Math.sign(x) * 15, 0.5, z + i * 3.5, 0.2, 0.5, 1.5)
        box(Math.sign(x) * 15.13, 2.78, z + i * 2, 0.52, 0.52, 0.52)
        box(Math.sign(x) * 15.13, 1.52, z + 2 * i, 0.25, 1.52, 0.25)
        box(x, 0.45, z + i * 4.94, 8, 0.45, 0.14)
      }
    }
  }
  if (practice) {
    box(0, 4, 18, 2.7, 0.65, 0.54)
    for (const [x, z] of plots) box(Math.sign(x) * 30.625, 2.28, z, 0.15, 0.65, 2.42)
  }
  for (let n = 0; n < 4; n++) {
    const z = (practice ? 0 : 54) - 60 * n
    for (const side of [-1, 1]) box(side * 14, 2.6, z, 0.48, 2.6, 0.48)
    box(0, 7.55, z + 0.55, 4.5, 0.9, 0.12)
  }
  const slab = new Box3()
  return (eye: Vector3, camera: Vector3, dt: number, built: (i: number) => number, portrait = false) => {
    ray.origin.copy(eye)
    ray.direction.subVectors(camera, eye)
    let limit = ray.direction.length()
    if (!limit) return
    ray.direction.normalize()
    function test(b: Box3) {
      if (!b.containsPoint(eye) && ray.intersectBox(b, hit))
        limit = Math.min(limit, Math.max(0.16, eye.distanceTo(hit) - 0.08))
    }
    for (const b of boxes) test(b)
    // Fade close posts and beams. A solid floor overhead still stops the lens.
    limit = Math.min(eye.distanceTo(camera), Math.max(3.25, limit))
    // Keep the lens out of the runner's bag when a post cuts the arm short.
    // Posts use the sightline fade, floors still cap the vertical offset.
    if (limit < 4.6 && portrait) {
      const lift = Math.min(1.25, Math.max(0, 4.6 - limit))
      camera.y += lift
      ray.direction.subVectors(camera, eye).normalize()
      limit = Math.max(limit, Math.min(4.6, eye.distanceTo(camera)))
    }
    plots.forEach(([x, z], i) => {
      if (Math.abs(x - eye.x) > 16 || Math.abs(z - eye.z) > 16) return
      for (let f = 1; f <= built(i); f++) {
        const y = f * storey
        slab.min.set(x - 4.44, y - 0.4, z - (practice ? 4.45 * houseWidth : 4.45))
        slab.max.set(x + 4.44, y + 0.45, z + (practice ? 4.45 * houseWidth : 4.45))
        test(slab)
      }
    })
    reach = limit <= reach ? limit : limit + (reach - limit) * Math.exp(-dt * 7)
    ray.at(reach, camera)
  }
}

// At narrow aspect ratios the shoulder offset can outgrow the shortened boom.
const chest = new Vector3()
export function keepRunnerInFrame(cam: PerspectiveCamera, x: number, y: number, z: number) {
  chest.set(x, y, z).project(cam)
  if (Math.abs(chest.x) <= 0.83 && Math.abs(chest.y) <= 0.8 && Math.abs(chest.z) < 1) return
  cam.lookAt(x, y, z)
  cam.updateMatrixWorld()
}

// Capture the camera basis once per uninterrupted movement gesture. Feeding
// follow yaw back into held S/A/D would turn straight runs into circles.
export function steering() {
  let basis = 0,
    last = NaN
  return (x: number, forward: number, yaw: number, manual = false) => {
    const angle = Math.atan2(x, forward)
    if (manual || !Number.isFinite(last) || Math.abs(angle - last) > 0.5) basis = yaw
    last = x || forward ? angle : NaN
    return basis
  }
}
export function followYaw(yaw: number, heading: number, dt: number) {
  const diff = heading - yaw
  return yaw + Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 4.8))
}

// Centre both subjects. Signal overlap so the renderer can stage the runner
// alongside the toy without changing the authoritative movement position.
export function holdView(
  cam: PerspectiveCamera,
  x: number,
  z: number,
  px: number,
  pz: number,
  y: number,
  weight: number,
) {
  const angle = Math.atan2(px - x, pz - z)
  const gap = Math.hypot(px - x, pz - z)
  const aim = new Vector3((px + x) / 2, y + 1.15, (pz + z) / 2)
  const side = new Vector3(Math.cos(angle), 0, -Math.sin(angle))
  if (side.dot(cam.position.clone().sub(aim)) < 0) side.negate()
  const old = cam.quaternion.clone()
  cam.position.lerp(
    aim
      .clone()
      .addScaledVector(
        side,
        Math.max(4.6, (gap * 0.5 + 1.65) / (cam.aspect * Math.tan((cam.fov * Math.PI) / 360))),
      )
      .add(new Vector3(0, 2.1, 0)),
    weight,
  )
  cam.lookAt(aim)
  cam.quaternion.slerp(old, 1 - weight)
  return gap < 1.2
}
