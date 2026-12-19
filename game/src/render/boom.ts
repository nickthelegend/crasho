import type { PerspectiveCamera } from 'three'
import { Box3, Ray, Vector3 } from 'three'
import { storey } from '../game/home'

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
        box(x + i * (practice ? 3.94 : 3.76), 5.5, z + j * (practice ? 2.9 : 3.94), 0.2, 5.5, 0.2)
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
    for (let n = 0; n < 4; n++) box(0, 7.56, -0.9 - 60 * n, n ? 2.9 : 4.1, 0.7, 0.1)
    for (const sign of [-1, 1])
      for (let n = 0; n < 6; n++) {
        box(sign * 12, 3.18, -20 - 40 * n, 0.16, 3.2, 0.16)
        box(sign * 12, 6.97, -20 - 40 * n, 2.05, 1.3, 1.52)
      }
  } else for (const i of [-1, 1]) box(i * 16, 3.4, 55, 0.33, 3.4, 0.33)
  const slab = new Box3()
  return (eye: Vector3, camera: Vector3, dt: number, built: (i: number) => number) => {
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
    plots.forEach(([x, z], i) => {
      if (Math.abs(x - eye.x) > 16 || Math.abs(z - eye.z) > 16) return
      for (let f = 1; f <= built(i); f++) {
        const y = f * storey
        slab.min.set(x - 4.44, y - 0.4, z - (practice ? 3.3 : 4.45))
        slab.max.set(x + 4.44, y + 0.45, z + (practice ? 3.3 : 4.45))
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

// Look across the line from the thief to the toy. Hide the local mesh when
// the two occupy the same spot, where no orbit can separate them.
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
  const aim = new Vector3(px, y + 1.15, pz)
  const side = new Vector3(Math.cos(angle), 0, -Math.sin(angle))
  if (side.dot(cam.position.clone().sub(aim)) < 0) side.negate()
  const old = cam.quaternion.clone()
  cam.position.lerp(
    aim
      .clone()
      .addScaledVector(side, 4.6)
      .add(new Vector3(0, 2.1, 0)),
    weight,
  )
  cam.lookAt(aim)
  cam.quaternion.slerp(old, 1 - weight)
  return Math.hypot(px - x, pz - z) < 1.2
}
