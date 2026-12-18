import { MAP, rules, type AvatarState, type RoomState, type Pad } from '@crasho/sdk'
export type XY = readonly [number, number]
export type Pos = { x: number; z: number }
export const xy = (p: Pos): XY => [Math.round(p.x), Math.round(p.z)]
export const length = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const loot = (a: AvatarState) => a.carryFrom.slice(0, a.carrying).some(Boolean)
export function limited(from: XY, to: XY, dt: number, lvl: number, stolen: boolean): XY {
  // Reserve the entire 25 dm network grace. Even on a stalled frame keep packets
  // under the smallest legal gap so two consecutive sends can land in one slot.
  const cap = Math.min(
    0.8 * (rules.maxStep(dt, lvl, stolen) - 25),
    0.8 * rules.maxStep(100, lvl, stolen) - 1,
  )
  const k = Math.min(1, cap / (length(from, to) || 1))
  const { minX, maxX, minZ, maxZ } = MAP.bounds
  return [
    Math.max(minX, Math.min(maxX, Math.round(from[0] + k * (to[0] - from[0])))),
    Math.max(minZ, Math.min(maxZ, Math.round(from[1] + k * (to[1] - from[1])))),
  ]
}
export const levels = rules.upgradeMax
export function mood(r: RoomState, c: number, t: number) {
  const a = r.coinPrice[c],
    b = r.coinRef[c]
  if (!a || !b || t - r.coinTs[c] > 120) return 10000
  const bp = ((a - b) * 10000n) / b
  return bp > 20n ? 15000 : bp < -20n ? 7000 : 10000
}
export function income(r: RoomState, p: Pad, t: number) {
  if (!p.creature) return 0
  const c = rules.creature(p.creature)
  return (
    Math.floor((c.rate * mood(r, c.coin, t) * (p.levUntil > t ? p.lev : 1)) / 10000) *
    (r.rainUntil > t ? 2 : 1)
  )
}
export const line = (price: bigint, lev: number) => (price * BigInt(10000 - 100 / lev)) / 10000n
export const fresh = (r: RoomState, c: number, t: number) => !!r.coinPrice[c] && t - r.coinTs[c] <= 10
export const thiefOf = (a: AvatarState[], seat: number) =>
  a.find((b) => b.carryFrom.slice(0, b.carrying).includes(seat + 1))
export function eligible(r: RoomState, victim: number, j: number, t: number) {
  const v = r.bases[victim],
    p = v.pads[j]
  return !!p.creature && t >= Math.max(r.started + 30, v.lockUntil, p.placedAt + 30)
}
export function context(r: RoomState, av: AvatarState[], i: number, t: number, floor = 0) {
  const a = av[i],
    pos = xy(a),
    base = r.bases[i],
    full = a.carrying >= rules.carryCap(base.upgrades[1])
  const thief = thiefOf(av, i)
  if (thief && rules.within(pos, xy(thief), MAP.tagRadius))
    return { cmd: 'tag', label: 'Tag', id: thief.seat }
  if (a.carrying && rules.atBase(pos, i)) {
    if (base.pads.slice(0, rules.padCap(base.upgrades[2])).every((p) => p.creature))
      return { cmd: '', label: 'Base full' }
    return { cmd: 'place', label: 'Place' }
  }
  if (full) return { cmd: '', label: 'Go home' }
  const slot = MAP.slots.findIndex(
    (pt, j) => !!r.street[j].creature && rules.within(pos, pt, MAP.grabRadius),
  )
  if (slot >= 0) {
    if (slot === MAP.vaultSlot && t >= r.vaultOpenUntil) return { cmd: '', label: 'Vault shut' }
    return { cmd: 'grab', label: 'Grab', id: slot }
  }
  const victim = MAP.bases.findIndex((_, j) => j !== i && rules.atBase(pos, j))
  if (victim >= 0) {
    const b = r.bases[victim]
    const pad = b.pads
      .map((p, j) => ({ j, v: rules.sellValue(p.creature) }))
      .filter((o) => eligible(r, victim, o.j, t) && Math.abs(floor - rules.floorOf(o.j)) < 0.05)
      .sort((a, b) => b.v - a.v)[0]
    if (pad) return { cmd: 'yoink', label: 'Hold · Yoink', id: victim, pad: pad.j }
    return {
      cmd: '',
      label: b.pads.some((_, j) => eligible(r, victim, j, t))
        ? 'Use stairs'
        : t < b.lockUntil
          ? 'Locked'
          : b.pads.some((p) => p.creature)
            ? 'Shielded'
            : 'Empty',
    }
  }
  return { cmd: '', label: a.carrying ? 'Go home' : 'Grab' }
}
