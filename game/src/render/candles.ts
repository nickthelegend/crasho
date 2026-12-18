import * as T from 'three'
import { crashBear } from './crashBear'
import { box, cyl, ring, group, bake, solid, C } from './kit'

// The collision circle's outer edge is also the first accessible ledge.
export const candleHeight = (q: number) =>
  q > 1 ? 0.13 : 0.48 * Math.min(9, 1 + Math.floor((1 - q) / 0.058))
export function bull(parent: T.Object3D, x: number, z: number, r: number) {
  const g = group(parent, x, 0, z)
  for (let i = 0; i < 9; i++) {
    const rad = r * (1 - i * 0.058)
    cyl(g, i === 8 ? 0x46ff35 : i % 2 ? 0x00aa50 : 0x00ce47, 0, 0.24 + 0.48 * i, 0, rad, 0.48, rad, 32)
    ring(g, i === 8 ? 0xf3ff88 : 0x8bff47, 0, 0.45 + 0.48 * i, 0, rad - 0.042, 0.05, 32).rotation.x =
      Math.PI / 2
  }
  const rr = r * 0.533
  for (let j = 0; j < 4; j++) {
    const a = (Math.PI * (j + 0.5)) / 2,
      dx = rr * Math.sin(a),
      dz = rr * Math.cos(a)
    cyl(g, 0x006033, dx, 5.02, dz, 0.099, 1.52)
    cyl(g, 0xd9ff45, dx, 5.83, dz, 0.145, 0.25)
  }
  for (const k of [-1, 1]) {
    box(g, C.white, k * 0.46, 4.345, -0.23, 0.28, 0.055, 1.38).rotation.y = k * 0.8
    box(g, C.white, 0, 4.345, 0.46, 0.32, 0.058, 1.28)
  }
}
// The +Z face of every body and the lava volume stop at the same frontier.
export function bearWave(world: T.Scene, width: number, opening = false) {
  const crest = group(world),
    unit = new T.Group()
  const rider = crashBear(!opening)
  world.add(rider)
  box(unit, 0x990222, 0, 2, -0.83, 1.62, 4, 1.58, 0.13)
  box(unit, 0xff1732, 0, 2, -0.16, 1.57, 3.91, 0.27, 0.099)
  box(unit, 0xff7646, -0.63, 2.08, -0.015, 0.106, 3.28, 0.025)
  box(unit, 0xffb120, 0, 3.96, -0.765, 1.57, 0.13, 1.47)
  box(unit, 0x8a1125, 0, 4.68, -0.74, 0.185, 1.55, 0.18)
  box(unit, 0xff8433, 0, 5.42, -0.74, 0.185, 0.29, 0.18)
  for (const k of [-1, 1]) {
    box(unit, 0xfff3a5, k * 0.32, 2.76, -0.012, 0.4, 0.235, 0.022).rotation.z = k * 0.28
    box(unit, 0x49122f, k * 0.33, 2.91, -0.007, 0.59, 0.132, 0.015).rotation.z = k * 0.28
  }
  const m = bake(unit, new T.MeshBasicMaterial({ vertexColors: true, fog: false })),
    n = Math.ceil(width / 1.69)
  const bodies = new T.InstancedMesh(m.geometry, m.material, n * 2)
  bodies.frustumCulled = false
  crest.add(bodies)
  const coals = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.12, 0),
    new T.MeshBasicMaterial({ color: 0xffde64, fog: false }),
    n * 6,
  )
  coals.frustumCulled = false
  crest.add(coals)
  const fire = new T.ShaderMaterial({
    uniforms: { tm: { value: 0 }, mega: { value: 0 } },
    vertexShader:
      'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 p;uniform float tm,mega;
 void main(){
 vec2 q=vec2(p.x,p.z-p.y*1.3-tm*2.6);
 float v=sin(1.4*q.x+sin(q.y*2.+tm))+sin(q.y*1.7+sin(q.x*2.))+0.4*sin(4.*q.x+2.*q.y+tm);
 vec3 c=mix(vec3(.82-.24*mega,.018,.06),vec3(1.,.29,.012),smoothstep(-1.,1.6,v));
 c=mix(c,vec3(1.,.82,.14),smoothstep(.47,.5,abs(fract(v*.27+tm*.12)-.5))*.85);
 gl_FragColor=vec4(c,1.);}`,
  })
  const sea = new T.Mesh(new T.BoxGeometry(width, 1, 1), fire)
  const lip = new T.Mesh(new T.BoxGeometry(width, 3.5, 2.5), fire)
  lip.position.set(0, 1.7, -1.38)
  crest.add(lip)
  world.add(sea)
  const o = new T.Object3D()
  let retreat = -1,
    tail = 0,
    wasMega = false
  return (t: number, front: number | null, back: number, mega: boolean, reduced = false, kind = 1) => {
    if (front !== null) {
      tail = front
      retreat = t
      wasMega = mega
    }
    const drain = front === null ? Math.min(1, (t - retreat) / 0.78) : 0
    crest.visible = sea.visible = rider.visible = drain < 1 && retreat >= 0
    if (!crest.visible) return
    const z = tail + (back - tail) * drain * drain
    crest.position.z = z
    crest.scale.y = (wasMega ? 1.62 : 1) * (1 - drain)
    const h = (wasMega ? 2.2 : 1.58) * (1 - drain)
    sea.scale.set(1, h, Math.max(0.01, z - back))
    sea.position.set(0, h / 2 - 0.04, (z + back) / 2)
    const clock = reduced ? 0 : t * [0.54, 1, 1.68][kind]
    const lean = Math.sin(2.8 * clock)
    const size = opening ? (innerWidth < 750 ? 0.86 : 1.05) : wasMega ? 2.35 : 1.7
    rider.scale.setScalar(size * (1 - drain))
    rider.position.set(
      opening ? 0.68 * lean : Math.min(6, width * 0.16) * Math.sin(clock * 1.25),
      (4.35 * [0.81, 1, 1.59][kind] + 0.23 * Math.sin(clock * 5)) * crest.scale.y,
      z + 0.22,
    )
    rider.rotation.set(-0.04, 0.17 * lean, 0.09 + 0.085 * Math.sin(clock * 4))
    fire.uniforms.tm.value = clock
    fire.uniforms.mega.value = +wasMega
    for (let i = 0; i < n * 2; i++) {
      const j = i % n,
        backRow = i >= n
      o.position.set(((j + 0.5 - n / 2) * width) / n + (backRow ? 0.67 : 0), 0, backRow ? -2.15 : -0.015)
      o.scale.set(
        (width / n / 1.68) * [1.13, 1, 0.72][kind],
        (backRow ? 1.35 : 1.06) * [0.81, 1, 1.59][kind] +
          0.23 * Math.cos(2.72 * i) +
          0.12 * Math.sin(6 * clock + i),
        1,
      )
      o.updateMatrix()
      bodies.setMatrixAt(i, o.matrix)
    }
    ;(bodies.material as T.MeshBasicMaterial).color.set(wasMega ? 0xd65856 : 0xffffff)
    bodies.instanceMatrix.needsUpdate = true
    for (let i = 0; i < coals.count; i++) {
      const u = (clock * (0.7 + (i % 5) * 0.08) + i * 0.618) % 1
      o.position.set(
        width * (((i * 0.387) % 1) - 0.5),
        3 + Math.sin(u * 3.14) * (2 + (i % 5)),
        -0.22 - u * (1 + (i % 7)),
      )
      o.scale.setScalar((1 - u) * 1.6)
      if (kind === 2 && i % 2 === 0) o.scale.z *= 12
      o.updateMatrix()
      coals.setMatrixAt(i, o.matrix)
    }
    coals.instanceMatrix.needsUpdate = true
  }
}
