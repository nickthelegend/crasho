import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const PI = Math.PI,
  C = {
    red: 0xf51e35,
    berry: 0xa50932,
    orange: 0xff7428,
    lime: 0xa5e600,
    leaf: 0x579420,
    green: 0x39ff58,
    yellow: 0xffe32d,
    gold: 0xffb914,
    honey: 0xbc600b,
    sky: 0x32bfff,
    blue: 0x1876d4,
    violet: 0xa727ed,
    plum: 0x571083,
    pink: 0xff61ab,
    rose: 0xc61562,
    cream: 0xffe8c2,
    white: 0xfff5e3,
    ink: 0x31243c,
    eye: 0x28151d,
    silver: 0xc6d4e7,
    cyan: 0x53e7ff,
    skin: 0xffac73,
  }
export const colors = [C.lime, C.sky, C.violet, C.gold, C.red]
const geo = new Map<string, T.BufferGeometry>()
const cached = (id: string, build: () => T.BufferGeometry) => {
  if (!geo.has(id)) geo.set(id, build())
  return geo.get(id)!
}
const mat = new Map<number, T.MeshBasicMaterial>()
export function put<TP extends T.Object3D>(p: T.Object3D, m: TP, x = 0, y = 0, z = 0) {
  m.position.set(x, y, z)
  p.add(m)
  return m
}
export const group = (p: T.Object3D, x = 0, y = 0, z = 0) => put(p, new T.Group(), x, y, z)
export function shape(p: T.Object3D, g: T.BufferGeometry, c: number, x = 0, y = 0, z = 0) {
  if (!mat.has(c)) mat.set(c, new T.MeshBasicMaterial({ color: c }))
  return put(p, new T.Mesh(g, mat.get(c)!), x, y, z)
}
export function ball(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
  n = 10,
) {
  const m = shape(
    p,
    cached('s' + n, () => new T.SphereGeometry(0.5, n, Math.max(4, Math.floor(n * 0.65)))),
    c,
    x,
    y,
    z,
  )
  m.scale.set(w, h, d)
  return m
}
export function box(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) {
  const m = shape(
    p,
    r
      ? cached([w, h, d, r].join(','), () => new RoundedBoxGeometry(w, h, d, 1, r))
      : cached('box', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
  )
  if (!r) m.scale.set(w, h, d)
  return m
}
export function cyl(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  r2 = r,
  n = 14,
) {
  const m = shape(
    p,
    cached('c' + r2 / r + ':' + n, () => new T.CylinderGeometry(1, r2 / r, 1, n)),
    c,
    x,
    y,
    z,
  )
  m.scale.set(r, h, r)
  return m
}
export function ring(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  n = 16,
) {
  const m = shape(
    p,
    cached('r' + t / r + ':' + n, () => new T.TorusGeometry(1, t / r, 5, n)),
    c,
    x,
    y,
    z,
  )
  m.scale.setScalar(r)
  return m
}
export function lathe(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  profile: number[][],
  n = 16,
) {
  return shape(
    p,
    new T.LatheGeometry(
      profile.map(([a, b]) => new T.Vector2(a, b)),
      n,
    ),
    c,
    x,
    y,
    z,
  )
}
export function tube(p: T.Object3D, c: number, r: number, pts: number[][], n = 7) {
  return shape(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map(([x, y, z]) => new T.Vector3(x, y, z))),
      n,
      r,
      5,
      false,
    ),
    c,
  )
}
export function cut(
  p: T.Object3D,
  c: number,
  x: number,
  y: number,
  z: number,
  pts: number[][],
  depth = 0.05,
  bevel = 0.012,
  holes: number[][] = [],
) {
  const contour = new T.Shape(pts.map(([a, b]) => new T.Vector2(a, b)))
  for (const [a, b, r] of holes) {
    const path = new T.Path()
    path.absarc(a, b, r, 0, 2 * PI, true)
    contour.holes.push(path)
  }
  return shape(
    p,
    new T.ExtrudeGeometry(contour, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 6,
      steps: 1,
      bevelEnabled: !!bevel,
    }),
    c,
    x,
    y,
    z,
  )
}
export const vinyl = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.3,
  metalness: 0.08,
  side: T.DoubleSide,
})
export const solid = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
export function bake(p: T.Object3D, material: T.Material = vinyl, puppet = false) {
  p.updateMatrixWorld(true)
  // Only sculpts with glass or ghost parts need a fourth colour component.
  const alpha = puppet && !!p.getObjectByProperty('name', 'glass')
  const stride = alpha ? 4 : 3
  const items: T.BufferGeometry[] = [],
    v = new T.Vector3()
  p.traverse((m) => {
    if (!(m instanceof T.Mesh)) return
    // The puppet reducer consumes triangle soup. Scenery and runners can
    // keep their original indices, including hard normal and colour seams.
    const g = puppet && m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    if (!puppet && !g.index) {
      const index = new Uint32Array(g.attributes.position.count)
      for (let i = 0; i < index.length; i++) index[i] = i
      g.setIndex(new T.BufferAttribute(index, 1))
    }
    g.applyMatrix4(m.matrixWorld)
    const a = g.getAttribute('normal'),
      tint = m.material.color as T.Color,
      data = new Float32Array(a.count * stride)
    for (let j = 0; j < a.count; j++) {
      const b = 0.91 + 0.09 * v.fromBufferAttribute(a, j).y
      data[j * stride] = tint.r * b
      data[j * stride + 1] = tint.g * b
      data[j * stride + 2] = tint.b * b
      if (alpha) data[j * stride + 3] = m.userData.glass ?? 1
    }
    if (puppet) {
      let part: T.Object3D | null = m
      while (part && !part.userData.cue) part = part.parent
      const tag = new Float32Array(a.count * 4),
        moves = new Float32Array(a.count * 4)
      if (part) {
        const centre = part.userData.centre as T.Vector3
        const values = [centre.x, centre.y, centre.z, part.userData.cue]
        for (let i = 0; i < a.count; i++) {
          tag.set(values, 4 * i)
          moves.set(part.userData.travel, 4 * i)
        }
      }
      g.setAttribute('pivot', new T.BufferAttribute(tag, 4))
      g.setAttribute('travel', new T.BufferAttribute(moves, 4))
    }
    g.setAttribute('color', new T.BufferAttribute(data, stride))
    if (puppet) {
      const uv = g.getAttribute('uv'),
        mark = m.userData.mark
      for (let i = 0; i < uv.count; i++) {
        if (mark === undefined) uv.setXY(i, 0.5, 0.09)
        else
          uv.setXY(
            i,
            ((mark % 8) + 0.015 + 0.97 * uv.getX(i)) / 8,
            1 - (Math.floor(mark / 8) + 0.985 - 0.97 * uv.getY(i)) / 8,
          )
      }
    } else g.deleteAttribute('uv')
    items.push(g)
  })
  const geometry = mergeGeometries(items)
  geometry.computeBoundingBox()
  return new T.Mesh(geometry, material)
}
// Keep nearby street decoration in a single draw, but don't submit the
// whole length of the street from the plaza. Each slice owns whole objects.
export function streetBatch(source: T.Group, material = solid) {
  const slices = new Map<number, T.Group>()
  for (const child of [...source.children]) {
    const key = Math.floor(child.position.z / 36)
    let slice = slices.get(key)
    if (!slice) slices.set(key, (slice = new T.Group()))
    slice.add(child)
  }
  const parts = [...slices.entries()].sort(([a], [b]) => a - b).map(([, g]) => bake(g, solid).geometry)
  let start = 0
  const ranges = parts.map((g) => {
    const first = start
    start += g.index!.count
    return { first, end: start, box: g.boundingBox! }
  })
  const mesh = new T.Mesh(mergeGeometries(parts), material)
  mesh.userData.clip = (frustum: T.Frustum, cam: T.Camera, range: number) => {
    let first = start,
      end = 0
    for (const row of ranges) {
      // Include a margin through the fog transition and nearby shadow casters.
      if (
        row.box.distanceToPoint(cam.position) > range + 30 ||
        (!frustum.intersectsBox(row.box) && row.box.distanceToPoint(cam.position) > 26)
      )
        continue
      first = Math.min(first, row.first)
      end = row.end
    }
    mesh.visible = end > first
    mesh.geometry.setDrawRange(first, Math.max(0, end - first))
  }
  return mesh
}
export function stamp(parent: T.Object3D, prototype: T.Mesh, poses: number[][]) {
  const mesh = new T.InstancedMesh(prototype.geometry, prototype.material, poses.length),
    temp = new T.Object3D()
  poses.forEach(([x, y, z, a = 0, s = 1], i) => {
    temp.position.set(x, y, z)
    temp.rotation.y = a
    temp.scale.setScalar(s)
    temp.updateMatrix()
    mesh.setMatrixAt(i, temp.matrix)
  })
  const matrices = poses.map((_, i) => {
    const m = new T.Matrix4()
    mesh.getMatrixAt(i, m)
    return m
  })
  prototype.geometry.computeBoundingSphere()
  const bounds = matrices.map((m) => prototype.geometry.boundingSphere!.clone().applyMatrix4(m))
  mesh.frustumCulled = false
  const sphere = new T.Sphere()
  const visible = Int32Array.from(poses, (_, i) => i)
  mesh.userData.clip = (f: T.Frustum, cam: T.Camera, range: number) => {
    let n = 0,
      changed = false
    for (let j = 0; j < poses.length; j++) {
      if (mesh.userData.hidden?.has(j)) continue
      sphere.copy(bounds[j]).applyMatrix4(parent.matrixWorld)
      const dist = sphere.center.distanceTo(cam.position)
      if (dist > range + sphere.radius || (!f.intersectsSphere(sphere) && dist > 16 + sphere.radius))
        continue
      // Camera motion often leaves the compacted list exactly the same.
      if (visible[n] !== j) {
        visible[n] = j
        mesh.setMatrixAt(n, matrices[j])
        changed = true
      }
      n++
    }
    mesh.count = n
    mesh.visible = n > 0
    if (changed) mesh.instanceMatrix.needsUpdate = true
  }
  parent.add(mesh)
  return mesh
}
export function canvasMap(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!,
    map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return { canvas, ctx, map }
}
