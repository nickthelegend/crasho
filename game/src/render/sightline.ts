import { Camera, Mesh, Vector3, type Scene } from 'three'
import { behindLane, clampLabel } from '../ui/lane'

const point = new Vector3(),
  right = new Vector3(),
  up = new Vector3()
type Sign = { mesh: Mesh; origin: Vector3; width: number; base: boolean }
const signs = new WeakMap<Scene, Sign[]>()
export function registerSign(scene: Scene, mesh: Mesh, width: number, base: boolean) {
  const list = signs.get(scene) || []
  list.push({ mesh, origin: mesh.position.clone(), width, base })
  signs.set(scene, list)
}
// Reproject after every adjustment. A rotated sign's near edge can be
// considerably larger than the far edge in portrait.
export function fitSigns(scene: Scene, cam: Camera) {
  right.setFromMatrixColumn(cam.matrixWorld, 0)
  up.setFromMatrixColumn(cam.matrixWorld, 1)
  for (const { mesh, origin, width, base } of signs.get(scene) || []) {
    mesh.visible = false
    mesh.position.copy(origin)
    mesh.scale.setScalar(1)
    const centre = point.copy(origin).project(cam)
    if (Math.abs(centre.z) >= 1 || Math.abs(centre.x) > 1.08 || Math.abs(centre.y) > 1.1) continue
    const depth = -point.copy(origin).applyMatrix4(cam.matrixWorldInverse).z
    const unit = (2 * depth) / (cam.projectionMatrix.elements[0] * innerWidth)
    for (let pass = 0; pass < 5; pass++) {
      mesh.updateMatrixWorld()
      let left = Infinity,
        top = Infinity,
        r = -Infinity,
        bottom = -Infinity
      for (const x of [-0.5, 0.5])
        for (const y of [-0.0985, 0.0985]) {
          point
            .set(x * width, y * width, 0)
            .applyMatrix4(mesh.matrixWorld)
            .project(cam)
          const px = ((1 + point.x) * innerWidth) / 2,
            py = ((1 - point.y) * innerHeight) / 2
          left = Math.min(left, px)
          top = Math.min(top, py)
          r = Math.max(r, px)
          bottom = Math.max(bottom, py)
        }
      const w = r - left
      if (w > innerWidth - 20) {
        mesh.scale.multiplyScalar((innerWidth - 24) / w)
        continue
      }
      const shift = clampLabel(left, w, innerWidth) - left
      if (Math.abs(shift) > 0.5) {
        mesh.position.addScaledVector(right, (shift + Math.sign(shift) * 2) * unit)
        continue
      }
      if (top < 6 || behindLane({ left, right: r, top, bottom })) {
        if (base && top > innerHeight * 0.5) break
        mesh.position.addScaledVector(up, -Math.max(16, Math.min(60, innerHeight * 0.21 - top)) * unit)
        continue
      }
      mesh.visible = bottom <= innerHeight - 6
      break
    }
  }
}
