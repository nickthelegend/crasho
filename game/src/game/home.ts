import { rules } from '@crasho/sdk'

export const storey = 3.7
// Local metres. The two staircases alternate sides, each rising toward -Z.
export const spotXZ = (j: number): [number, number] => [
  (j % 2 ? 1 : -1) * 2.55,
  (j % 4 < 2 ? -1 : 1) * 2.22,
]
export function walkFloor(x: number, z: number, level: number, previous: number) {
  if (Math.abs(x) > 5.95 || Math.abs(z) > 4.35) return 0
  const f = Math.min(level, Math.round(previous))
  const stair = x > 3.85 ? 0 : x < -3.85 ? 1 : -1
  if (stair >= 0 && level > stair && (f === stair || f === stair + 1)) {
    const u = Math.max(0, Math.min(1, (2.75 - z) / 5.5))
    if (Math.abs(stair + u - previous) < 0.42) return stair + u
  }
  return f
}
export function nearestSpot(
  level: number,
  occupied: (j: number) => boolean,
  x: number,
  z: number,
  floor: number,
) {
  const cost = (j: number) => {
    const [a, b] = spotXZ(j)
    return Math.hypot(a - x, b - z, (rules.floorOf(j) - floor) * storey)
  }
  return Array.from({ length: rules.padCap(level) }, (_, j) => j)
    .filter((j) => !occupied(j))
    .sort((a, b) => cost(a) - cost(b) || rules.floorOf(b) - rules.floorOf(a))[0]
}
export const buildText = (level: number) =>
  'Build floor ' + (level + 2) + ' · ' + rules.upgradeCost(2, level).toLocaleString('en-US') + ' Wen'
export const holdTicks = (slot: number) => Math.round(rules.yoinkHoldMs(slot) * 0.06)
