import * as T from 'three'
import { MeshoptSimplifier } from 'meshoptimizer'
export const prepareLOD = MeshoptSimplifier.ready
// Weld coincident vertices only for the simplification pass. Copies share the source buffers.
export function levels(mesh: T.Mesh) {
  const src = mesh.geometry as T.BufferGeometry
  const pos = src.getAttribute('position'),
    indices = new Uint32Array(pos.count),
    unique = new Map<string, number>()
  for (let j = 0; j < indices.length; j++) {
    const key =
      Math.round(pos.getX(j) * 1e5) +
      '/' +
      Math.round(pos.getY(j) * 1e5) +
      '/' +
      Math.round(pos.getZ(j) * 1e5)
    if (!unique.has(key)) unique.set(key, j)
    indices[j] = unique.get(key)!
  }
  return [1100, 240].map((n) => {
    const [index] = MeshoptSimplifier.simplify(indices, pos.array as Float32Array, 3, n * 3, 0.27)
    const geo = new T.BufferGeometry()
    for (const attr of ['position', 'normal', 'color', 'uv', 'pivot'])
      geo.setAttribute(attr, src.getAttribute(attr))
    geo.setIndex(new T.BufferAttribute(index, 1))
    return new T.Mesh(geo, mesh.material)
  })
}
