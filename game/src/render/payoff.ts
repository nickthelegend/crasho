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
  reduced = false,
  start = -Infinity,
  slot = -1
export function placed(index: number, rate: number, reduce: boolean) {
  if (index < 0 || rate <= 0) return
  slot = index
  count++
  reduced = reduce
  start = performance.now()
  const id = 'yield-' + count
  announce('<strong id="' + id + '">+' + short(rate) + ' Wen/s · #' + (index + 1) + '</strong>', 1450)
  if (reduce) return
  const queued = performance.now()
  let first = 0
  function roll(t: number) {
    const label = document.getElementById(id)
    if (label) {
      first ||= t
      const p = Math.min(1, (t - first) / 690)
      label.textContent =
        '+' + short(Math.max(Math.min(1, rate), rate * (1 - (1 - p) ** 3))) + ' Wen/s · #' + (index + 1)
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
  if (p >= 1 || (skip && !reduced)) return -1
  if (!visible(slot)) {
    start = -Infinity
    return -1
  }
  aim.set(...at(slot))
  savedPosition.copy(cam.position)
  const fits = () => {
    cam.updateMatrixWorld()
    const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
    for (const dx of [-1.18, 1.18])
      for (const dy of [-1, 2])
        for (const dz of [-1.18, 1.18]) {
          screen.set(dx, dy, dz).add(aim).project(cam)
          if (Math.abs(screen.z) >= 1) return false
          const x = ((1 + screen.x) * innerWidth) / 2,
            y = ((1 - screen.y) * innerHeight) / 2
          bounds.left = Math.min(x, bounds.left)
          bounds.right = Math.max(x, bounds.right)
          bounds.top = Math.min(y, bounds.top)
          bounds.bottom = Math.max(y, bounds.bottom)
        }
    const banner = document.getElementById('moment')
    if (banner) {
      const width = banner.offsetWidth,
        height = banner.offsetHeight
      const left = (innerWidth - width) / 2
      const top = Math.min(innerHeight * 0.32, bounds.top - height - 18)
      const area = { top, left, bottom: top + height, right: left + width }
      // A narrow viewport still has the verified credit and rate in the side feed.
      banner.style.visibility = top < 8 || behindLane(area) ? 'hidden' : ''
      banner.style.top = top + 'px'
    }
    return (
      bounds.left > 10 &&
      bounds.right < innerWidth - 10 &&
      bounds.top > 10 &&
      bounds.bottom < innerHeight - 10 &&
      !behindLane(bounds)
    )
  }
  if (reduced) {
    fits()
    return -1
  }
  original.copy(cam.quaternion)
  const restore = () => {
    cam.position.copy(savedPosition)
    cam.quaternion.copy(original)
    cam.updateMatrixWorld()
  }
  const a = reduced ? 0 : Math.sin(Math.PI * p) ** 2
  offset.subVectors(savedPosition, aim)
  if (offset.length() > 5) cam.position.lerp(offset.clone().setLength(5).add(aim), a * 0.55)
  cam.lookAt(aim)
  cam.quaternion.slerp(original, 1 - a)
  if (!fits()) {
    // A doorway or the action cluster can cut off the nearest corner.
    // Try a wider shoulder on each side before conceding the camera.
    const axis = new T.Vector3(0, 1, 0)
    let framed = false
    for (const turn of [0, 0.34, -0.34]) {
      cam.position
        .copy(offset)
        .applyAxisAngle(axis, turn)
        .setLength(Math.max(offset.length(), innerWidth < 768 ? 9 : 7))
        .add(aim)
      cam.lookAt(aim)
      if (fits()) {
        framed = true
        break
      }
    }
    if (!framed) {
      restore()
      return -1
    }
  }
  revealing = true
  return slot
}
export function dropHeight() {
  if (reduced) return 0
  const p = (performance.now() - start) / 1000
  return p < 0.5 ? 0.72 * (1 - 4 * p * p) : 0.19 * Math.sin(Math.min(1, (p - 0.5) * 4) * Math.PI)
}

// Opaque signs and pad tops mark their visible pixels before street furniture
// draws. Preserve normal depth testing against runners, houses and toys.
export function protectSurface(mesh: T.Mesh, pad = false) {
  mesh.renderOrder = -2
  Object.assign(mesh.material, {
    stencilWrite: true,
    stencilRef: pad ? 2 : 1,
    stencilZPass: T.ReplaceStencilOp,
  })
}
export const streetMaterial = solid.clone()
streetMaterial.onBeforeCompile = fadeMaterial.onBeforeCompile
streetMaterial.stencilWrite = true
streetMaterial.stencilRef = 0
streetMaterial.stencilFunc = T.EqualStencilFunc
// Floors and decks still occlude pads below them. Signs stay legible.
export const structureMaterial = streetMaterial.clone()
structureMaterial.onBeforeCompile = fadeMaterial.onBeforeCompile
structureMaterial.stencilRef = 1
structureMaterial.stencilFunc = T.NotEqualStencilFunc

export function padMarkers(scene: T.Scene) {
  const markers = new Map<number, T.Sprite>()
  const ring = new T.Mesh(
    new T.RingGeometry(1, 1.12, 48),
    new T.MeshBasicMaterial({ color: 0xcaff48, side: T.DoubleSide }),
  )
  ring.rotation.x = -Math.PI / 2
  scene.add(ring)
  return (
    active: boolean,
    selected: number | undefined,
    available: (j: number) => boolean,
    at: (j: number) => [number, number, number],
    t: number,
    reduce: boolean,
    occupied: (j: number) => boolean,
  ) => {
    ring.visible = false
    for (const marker of markers.values()) marker.visible = false
    const steady = !revealing && performance.now() - start < 1450 && occupied(slot)
    if (!active && !steady) return
    if (steady) selected = slot
    for (let j = 0; j < 12; j++) {
      if (!(steady && j === slot) && (!active || !available(j))) continue
      let marker = markers.get(j)
      if (!marker) {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 128
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = '#281738'
        ctx.beginPath()
        ctx.arc(64, 64, 58, 0, Math.PI * 2)
        ctx.fill()
        ctx.lineWidth = 7
        ctx.strokeStyle = '#fff4cb'
        ctx.stroke()
        ctx.fillStyle = '#fff4cb'
        ctx.textAlign = 'center'
        ctx.font = '76px "Lilita One"'
        ctx.fillText(String(j + 1), 64, 90)
        const map = new T.CanvasTexture(canvas)
        map.colorSpace = T.SRGBColorSpace
        marker = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
        scene.add(marker)
        markers.set(j, marker)
      }
      const [x, y, z] = at(j)
      marker.visible = true
      marker.position.set(x, y + (steady && j === slot ? 2.5 : 0.66), z)
      marker.scale.setScalar(j === selected ? 0.97 : 0.76)
      marker.material.color.setHex(j === selected ? 0xcaff48 : 0xffffff)
      if (j === selected) {
        ring.visible = true
        ring.position.set(x, y + 0.03, z)
        ring.scale.setScalar(reduce ? 1.08 : 1.08 + 0.08 * Math.sin(t * 6))
      }
    }
  }
}
