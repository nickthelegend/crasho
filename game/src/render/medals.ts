import * as T from 'three'
import { cast } from '../game/cast'
import { C, ring, shape, cyl, vinyl } from './kit'
export const enamel = vinyl.clone()
const atlas = new T.TextureLoader().load('./art/medals.png')
atlas.colorSpace = T.SRGBColorSpace
atlas.anisotropy = 4
enamel.map = atlas
enamel.roughness = 0.245
// Same atlas and UVs as the playfield. Clearcoat is reserved for the close-up.
export const collector = new T.MeshPhysicalMaterial({
  map: atlas,
  vertexColors: true,
  roughness: 0.255,
  metalness: 0.04,
  clearcoat: 0.38,
  clearcoatRoughness: 0.19,
  side: T.DoubleSide,
})
export function medal(
  g: T.Object3D,
  id: number,
  x: number,
  y: number,
  z: number,
  r: number,
  trim = C.gold,
) {
  cyl(g, 0x874019, x, y, z - 0.024, r + 0.016, 0.052, r + 0.016, 18).rotation.x = Math.PI / 2
  ring(g, trim, x, y, z, r + 0.005, 0.012, 18)
  const disc = shape(g, new T.CircleGeometry(r, 32), 0xffffff, x, y, z + 0.006)
  disc.userData.mark = cast[id].mark
}
