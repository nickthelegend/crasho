import * as T from 'three'
import { toy } from './toys'
// One small turntable renderer reused for all sixteen Collection pages.
export function turntable() {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1.1, 1.1, 1, -1, 0.1, 10)
  const sun = new T.DirectionalLight(0xffdfa7, 2.45)
  sun.position.set(-4, 6, 3)
  scene.add(new T.HemisphereLight(0xc9edff, 0xffcfb4, 2.35), sun)
  cam.position.set(0, 1.3, 5)
  cam.lookAt(0, 0.609, 0)
  let renderer: T.WebGLRenderer | undefined,
    model: T.Mesh | undefined,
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
        model.geometry.dispose()
      }
      model = toy(k)
      scene.add(model)
      spin = 0
      last = k
    }
    model.rotation.y = spin + (reduce ? 0 : 0.47 * Math.sin(now / 920))
    model.position.y = reduce ? 0 : 0.03 * Math.sin(now / 311)
    renderer.render(scene, cam)
  }
}
