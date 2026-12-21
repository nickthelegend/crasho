import * as T from 'three'

// What a steal and a bonk look like. Every effect here starts from a confirmed room change (a brainrot lifted off a
// pad, a tag on a thief): nothing plays that did not happen on the rollup.

type Point = readonly [number, number, number]
export type Flight = {
  id: number
  from: Point
  to: Point
  at: number
  secs: number
  height: number
  /** Where it lands: that place shows nothing until the flight is over. */
  lands: string
  turns: number
  /** Share of the flight spent hanging over the start. */
  hang?: number
}
const ease = (k: number) => 1 - (1 - k) * (1 - k)

/**
 * Position and spin of a flying brainrot, or null once it has landed. A lift is one quick arc. A rescue (`hang`) pops
 * up over the thief first, so the owner sees what they saved, then speeds home.
 */
export function flightAt(f: Flight, t: number) {
  const k = (t - f.at) / f.secs
  if (k < 0 || k >= 1) return null
  const hang = f.hang ?? 0
  const up = hang ? Math.sin((Math.PI / 2) * Math.min(1, k / hang)) : 0
  const e = hang ? Math.max(0, (k - hang) / (1 - hang)) ** 1.6 : ease(k)
  const lerp = (i: 0 | 1 | 2) => f.from[i] + (f.to[i] - f.from[i]) * e
  return {
    x: lerp(0),
    y: lerp(1) + f.height * (hang ? up * (1 - e * e) : Math.sin(Math.PI * e)),
    z: lerp(2),
    spin: f.turns * Math.PI * 2 * k,
  }
}

export const KNOCK = 1.15
/** A bonked thief: thrown back, flat on the ground, then up again. `out` is metres, `tip` radians, `hop` metres. */
export function knock(age: number) {
  if (age < 0 || age >= KNOCK) return { out: 0, tip: 0, hop: 0 }
  const fly = Math.min(1, age / 0.38)
  const rise = Math.max(0, (age - 0.8) / (KNOCK - 0.8))
  return {
    out: 1.9 * ease(fly) * (1 - rise),
    tip: 1.42 * ease(fly) * (1 - ease(rise)),
    hop: Math.sin(Math.PI * fly) * 0.95,
  }
}

/**
 * Two runners at the same spot are drawn side by side. Returns the shift (in decimetres) for each seat, never for
 * `keep` (the local runner), so nobody stands inside anybody else.
 */
export function apart(
  runners: readonly { x: number; z: number; level?: number; seen: boolean }[],
  keep: number,
  side: readonly [number, number],
  gap = 14,
) {
  const shift = runners.map(() => [0, 0] as [number, number])
  for (let i = 0; i < runners.length; i++) {
    if (i === keep || !runners[i].seen) continue
    for (let j = 0; j < runners.length; j++) {
      // The local runner first, then lower seats: each pair moves one runner only.
      if (j === i || !runners[j].seen || (j !== keep && j > i)) continue
      if (Math.abs((runners[i].level ?? 0) - (runners[j].level ?? 0)) > 0.5) continue
      let dx = runners[i].x + shift[i][0] - runners[j].x - shift[j][0]
      let dz = runners[i].z + shift[i][1] - runners[j].z - shift[j][1]
      const d = Math.hypot(dx, dz)
      if (d >= gap) continue
      if (d < 3) {
        const s = i % 2 ? 1 : -1
        dx = side[0] * s
        dz = side[1] * s
      } else {
        // Lean the shift sideways on screen: two runners in line with the camera would still cover each other.
        const across = dx * side[0] + dz * side[1],
          s = across ? Math.sign(across) : i % 2 ? 1 : -1
        dx = dx / d + side[0] * s
        dz = dz / d + side[1] * s
        const n = Math.hypot(dx, dz)
        dx /= n
        dz /= n
      }
      shift[i][0] += dx * (gap - d)
      shift[i][1] += dz * (gap - d)
    }
  }
  return shift
}

/** Gold stars: a burst on the hit, then three circling the thief's head while they are down. */
export function heistStars(world: T.Scene) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.44 : 1,
      a = (i * Math.PI) / 5 + Math.PI / 2
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  const mesh = new T.InstancedMesh(
    new T.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }),
    new T.MeshBasicMaterial({ color: 0xffd23a }),
    96,
  )
  mesh.frustumCulled = false
  world.add(mesh)
  const o = new T.Object3D()
  let n = 0
  const add = (x: number, y: number, z: number, size: number, spin: number, yaw: number) => {
    if (n >= 96 || size <= 0) return
    o.position.set(x, y, z)
    o.rotation.set(0, yaw, spin)
    o.scale.setScalar(size)
    o.updateMatrix()
    mesh.setMatrixAt(n++, o.matrix)
  }
  return {
    reset() {
      n = 0
    },
    burst(x: number, y: number, z: number, age: number, yaw: number) {
      if (age < 0 || age > 0.55) return
      const k = age / 0.55
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          r = 0.3 + 1.9 * ease(k)
        const side = Math.cos(a) * r
        add(
          x + side * Math.cos(yaw),
          y + Math.sin(a) * r * 0.8,
          z - side * Math.sin(yaw),
          (0.2 + 0.08 * (i % 3)) * (1 - k),
          a + age * 9,
          yaw,
        )
      }
    },
    dizzy(x: number, y: number, z: number, t: number, yaw: number) {
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3
        add(x + Math.cos(a) * 0.62, y, z + Math.sin(a) * 0.62, 0.15, t * 4, yaw)
      }
    },
    trail(x: number, y: number, z: number, k: number, yaw: number, spin: number) {
      add(x, y, z, 0.16 * (1 - k), spin, yaw)
    },
    commit() {
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
