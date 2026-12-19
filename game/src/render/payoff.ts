import * as T from 'three'
import { short } from '../ui/format'
import { behindLane, announce } from '../ui/lane'
import { solid } from './kit'

export const moodChip = (m: number) =>
  m === 1 ? '' : '<b class="mult ' + (m > 1 ? 'pump">1.5' : 'dump">0.7') + '×</b>'

// A single draw for the aura of every active pad and listing.
export function auras(scene: T.Scene) {
  const geometry = new T.RingGeometry(0.62, 0.86, 32)
  const mesh = new T.InstancedMesh(
    geometry,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide }),
    192,
  )
  mesh.frustumCulled = false
  mesh.count = 0
  scene.add(mesh)
  const mat = new T.Matrix4().makeRotationX(-Math.PI / 2),
    color = new T.Color()
  return {
    reset() {
      mesh.count = 0
    },
    add(x: number, y: number, z: number, m: number) {
      if (m === 1 || mesh.count >= 192) return
      mesh.setMatrixAt(mesh.count, mat.setPosition(x, y + 0.04, z))
      mesh.setColorAt(mesh.count++, color.setHex(m > 1 ? 0x1aff61 : 0xff2046))
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    },
  }
}

// Fade only fragments between the runner and the camera. The same material
// works on baked house beams and on instanced trees without unbatching either.
const target = new T.Vector3()
export const fadeMaterial = solid.clone()
fadeMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.armEnd = { value: target }
  shader.vertexShader =
    'varying vec3 armPoint;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\narmPoint=mvPosition.xyz;',
    )
  shader.fragmentShader =
    'varying vec3 armPoint; uniform vec3 armEnd;\n' +
    shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
 float u=dot(armPoint,armEnd)/max(.01,dot(armEnd,armEnd));
 if(u>0. && u<1.) {
   float obscure=(1.-smoothstep(1.05,1.88,length(armPoint-u*armEnd)))*(1.-smoothstep(.96,1.,u));
   if(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))<.96*obscure)discard;
 }`,
    )
}
export function armFade(cam: T.Camera, x: number, y: number, z: number, off: boolean) {
  if (revealing) target.copy(aim).applyMatrix4(cam.matrixWorldInverse)
  else if (off) target.setScalar(0)
  else target.set(x, y, z).applyMatrix4(cam.matrixWorldInverse)
}

let count = 0,
  start = -Infinity,
  slot = -1
export function placed(index: number, rate: number, reduce: boolean) {
  if (index < 0 || rate <= 0 || count++ >= 3) return
  slot = index
  start = reduce ? -Infinity : performance.now()
  const id = 'yield-' + count
  announce('<strong id="' + id + '">+' + short(rate) + ' Wen/s</strong>', 1450)
  if (reduce) return
  const queued = performance.now()
  let first = 0
  function roll(t: number) {
    const label = document.getElementById(id)
    if (label) {
      first ||= t
      const p = Math.min(1, (t - first) / 690)
      label.textContent = '+' + short(Math.max(Math.min(1, rate), rate * (1 - (1 - p) ** 3))) + ' Wen/s'
      if (p === 1) return
    }
    if (t - queued < 12000) requestAnimationFrame(roll)
  }
  requestAnimationFrame(roll)
}
let revealing = false
const savedPosition = new T.Vector3(),
  screen = new T.Vector3()
const aim = new T.Vector3(),
  original = new T.Quaternion(),
  offset = new T.Vector3()
export function framePad(
  cam: T.Camera,
  at: (j: number) => [number, number, number],
  skip: boolean,
  visible: (j: number) => boolean = () => true,
) {
  revealing = false
  const p = (performance.now() - start) / 1000
  if (skip || p >= 1) return -1
  if (!visible(slot)) {
    start = -Infinity
    return -1
  }
  aim.set(...at(slot))
  savedPosition.copy(cam.position)
  const fits = () => {
    cam.updateMatrixWorld()
    screen.copy(aim).project(cam)
    const x = ((1 + screen.x) * innerWidth) / 2,
      y = ((1 - screen.y) * innerHeight) / 2
    const margin = Math.min(innerWidth * 0.14, 92)
    return (
      Math.abs(screen.z) < 1 &&
      x > margin &&
      x < innerWidth - margin &&
      y > margin &&
      y < innerHeight - margin &&
      !behindLane({ left: x - margin, right: x + margin, top: y - margin, bottom: y + margin })
    )
  }
  if (!fits()) {
    start = -Infinity
    return -1
  }
  const a = Math.sin(Math.PI * p) ** 2
  original.copy(cam.quaternion)
  offset.subVectors(cam.position, aim)
  if (offset.length() > 4) cam.position.lerp(offset.setLength(4).add(aim), a * 0.72)
  cam.lookAt(aim)
  cam.quaternion.slerp(original, 1 - a)
  if (!fits()) {
    cam.position.copy(savedPosition)
    cam.quaternion.copy(original)
    cam.updateMatrixWorld()
    start = -Infinity
    return -1
  }
  revealing = true
  return slot
}
export function dropHeight() {
  const p = (performance.now() - start) / 1000
  return p < 0.5 ? 0.72 * (1 - 4 * p * p) : 0.19 * Math.sin(Math.min(1, (p - 0.5) * 4) * Math.PI)
}
