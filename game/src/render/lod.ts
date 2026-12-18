import { Cue } from './acting'
import * as T from 'three'
import { MeshoptSimplifier } from 'meshoptimizer'
export const prepareLOD = MeshoptSimplifier.ready
// Simplify on a dense position buffer. Leaving the thousands of orphaned seam
// vertices in that buffer makes the simplifier classify almost every edge as locked.
function reduce(src: T.BufferGeometry) {
  const { position: pos, uv } = src.attributes
  // Reuse identical vertices on the near mesh too, keeping hard edges and
  // animation seams intact. This also cuts repeated vertex shader work.
  const near = new Uint32Array(pos.count)
  const { normal, color, pivot, travel } = src.attributes
  const identical = (a: T.BufferAttribute | T.InterleavedBufferAttribute, i: number, j: number) => {
    for (let k = 0; k < a.itemSize; k++) if (a.getComponent(i, k) !== a.getComponent(j, k)) return false
    return true
  }
  const indices: number[] = [],
    unique = new Map<string, number>(),
    original: number[] = [],
    coords: number[] = [],
    protectedIndices: number[] = []
  for (let i = 0; i < pos.count; i++) {
    if (uv.getY(i) > 0.36 || pivot.getW(i) === Cue.Lens) {
      near[i] = i
      protectedIndices.push(i)
      continue
    }
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const key = Math.round(x * 1e5) + '/' + Math.round(y * 1e5) + '/' + Math.round(z * 1e5)
    let at = unique.get(key)
    // Two touching pieces must remain separate when either one moves.
    const seam =
      at !== undefined && (!identical(pivot, i, original[at]) || !identical(travel, i, original[at]))
    const group = seam
      ? key + '/' + pivot.getW(i) + '/' + pivot.getX(i) + '/' + pivot.getY(i) + '/' + travel.getX(i)
      : key
    if (seam) at = unique.get(group)
    if (at === undefined) {
      at = original.length
      original.push(i)
      unique.set(group, at)
      coords.push(x, y, z)
    }
    const k = original[at]
    near[i] = identical(normal, i, k) && identical(color, i, k) ? k : i
    indices.push(at)
  }
  src.setIndex(new T.BufferAttribute(near, 1))
  const map = new Uint32Array(indices),
    xyz = new Float32Array(coords)
  return (budget: number) => {
    const target = Math.min(map.length, budget * 3 - protectedIndices.length)
    const [out] = MeshoptSimplifier.simplify(map, xyz, 3, target, 0.55)
    const index = new Uint32Array(out.length + protectedIndices.length)
    for (let i = 0; i < out.length; i++) index[i] = original[out[i]]
    index.set(protectedIndices, out.length)
    return new T.BufferAttribute(index, 1)
  }
}
export function levels(mesh: T.Mesh) {
  const src = mesh.geometry as T.BufferGeometry
  const shrink = reduce(src)
  // The turntable uses the unsimplified sculpt. Reserve the playfield
  // vertex budget for the props closest to the camera.
  if (src.index!.count > 3 * 2600) src.setIndex(shrink(2600))
  return [1100, 240].map((n) => {
    const geo = new T.BufferGeometry()
    for (const attr of ['position', 'normal', 'color', 'uv', 'pivot', 'travel'])
      geo.setAttribute(attr, src.getAttribute(attr))
    geo.setIndex(shrink(n))
    return new T.Mesh(geo, mesh.material)
  })
}
