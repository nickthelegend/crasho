import { CylinderGeometry, Mesh, MeshBasicMaterial, Scene } from 'three'
export function dropBeam(world: Scene) {
  const beam = new Mesh(
    new CylinderGeometry(1.45, 0.78, 18, 24, 1, true),
    new MeshBasicMaterial({ color: 0xffe74a, transparent: true, opacity: 0.26, depthWrite: false }),
  )
  world.add(beam)
  beam.visible = false
  return beam
}
