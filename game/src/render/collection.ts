import * as T from 'three'
import { toy, rigId } from './toys'
import { animate, perform, stageTime } from './acting'
import { collector } from './medals'
// One small turntable renderer reused for all 64 Collection pages.
export function turntable() {
  const finish = perform(collector),
    glaze = perform(collector)
  glaze.transparent = true
  glaze.forceSinglePass = true
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-0.916, 0.916, 0.833, -0.833, 0.1, 10)
  const sun = new T.DirectionalLight(0xffdfa7, 2.45)
  sun.position.set(-4, 6, 3)
  const rim = new T.DirectionalLight(0x95dfff, 3.05)
  rim.position.set(3, 4, -3)
  const softbox = new T.DirectionalLight(0xfff6ed, 0.86)
  softbox.position.set(2, 2, 6)
  scene.add(new T.HemisphereLight(0xfff8ef, 0xffd6cd, 1.87), sun, rim, softbox)
  cam.position.set(0, 1.3, 5)
  cam.lookAt(0, 0.609, 0)
  let renderer: T.WebGLRenderer | undefined,
    model: T.InstancedMesh | undefined,
    last = 0,
    spin = 0,
    lastFrame = 0
  return (now: number, reduce: boolean) => {
    const root = document.getElementById('turntable')
    if (!root || now - lastFrame < 42) return
    lastFrame = now
    if (!renderer) {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setSize(352, 320, false)
      renderer.domElement.style.cssText = 'width:100%;height:100%;touch-action:none'
      let drag = false
      renderer.domElement.onpointerdown = (e) => {
        drag = true
        renderer!.domElement.setPointerCapture(e.pointerId)
      }
      renderer.domElement.onpointermove = (e) => {
        if (drag) spin += e.movementX * 0.02
      }
      renderer.domElement.onlostpointercapture = () => (drag = false)
    }
    if (root.firstChild !== renderer.domElement) root.replaceChildren(renderer.domElement)
    const k = Number(root.dataset.id)
    if (k !== last || !model) {
      if (model) {
        scene.remove(model)
        model.dispose()
        model.geometry.dispose()
      }
      const src = toy(k, false, true)
      const bounds = src.geometry.boundingBox!
      const height = bounds.max.y
      cam.position.set(0, height * 0.5 + 0.65, 5)
      cam.lookAt(0, height * 0.5, 0)
      cam.zoom = k === 63 ? 0.796 : [19, 34, 46].includes(k) ? 1.01 : 1.108
      cam.updateProjectionMatrix()
      model = new T.InstancedMesh(src.geometry, finish, 1)
      model.setMatrixAt(0, new T.Matrix4())
      animate(model, src.geometry.attributes.color.itemSize === 4 ? glaze : finish).setXYZ(
        0,
        rigId(k),
        0.82,
        0,
      )
      scene.add(model)
      spin = 0
      last = k
    }
    stageTime.value = reduce ? 0 : now / 1000
    model.rotation.y = spin + (reduce ? 0 : 0.31 * Math.sin(now / 920))
    model.position.y = reduce ? 0 : 0.03 * Math.sin(now / 311)
    renderer.render(scene, cam)
  }
}
