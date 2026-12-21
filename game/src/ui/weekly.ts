import { Buffer } from 'buffer'
import { PROGRAM_ID } from '@crasho/sdk'
import type { AccountInfo } from '@solana/web3.js'
import idl from '../../../backend/sdk/src/idl/crasho.json'

export const boardWeek = (week: number, solo: boolean) => week + (solo ? 1_000_000_000 : 0)
export function ownerWeek(account: Pick<AccountInfo<Buffer>, 'owner' | 'data'> | null) {
  if (!account) return
  const { owner, data } = account
  if (
    !owner.equals(PROGRAM_ID) ||
    data.length !== 24 ||
    !data
      .subarray(0, 8)
      .equals(Buffer.from(idl.accounts.find((a) => a.name === 'OwnerWeek')!.discriminator))
  )
    return
  const settled = data.readUInt32LE(16),
    submitted = data.readUInt32LE(20)
  if (submitted > settled) return
  return { total: data.readBigUInt64LE(8), settled, submitted }
}
// The current server publishes the Solo rule as prose. An unknown policy must
// not silently inherit today's caps.
export function soloLimits(rule: unknown) {
  if (typeof rule !== 'string') return
  const m = rule.match(/^First (three|\d+) .*?up to (\d+) points each, no WEN$/i)
  if (m) return { games: m[1].toLowerCase() === 'three' ? 3 : Number(m[1]), cap: Number(m[2]) }
}
export function awardComplete(row: { solo: boolean; ranked: string; units: number; paid: string }) {
  return (row.solo || !!row.ranked) && (!row.units || !!row.paid)
}

type BoardEntry = { owner: unknown; points: number }
export type Submission = { owner: string; submitted?: number; settled?: number }
// Neither leaderboard is a full ledger. Absence from a top list is not zero.
export function compareBoards(
  top: BoardEntry[],
  soar: BoardEntry[],
  checks: Submission[],
  legacy: boolean,
) {
  const scores = new Map(soar.map((r) => [String(r.owner), r.points]))
  const weeks = new Map(top.map((r) => [String(r.owner), r.points]))
  const counts = new Map(checks.map((r) => [r.owner, r]))
  return [...new Set([...weeks.keys(), ...scores.keys()])].map((owner) => {
    const week = weeks.get(owner),
      score = scores.get(owner)
    const { submitted, settled } = counts.get(owner) ?? {}
    const status =
      submitted != null && settled != null && submitted < settled
        ? 'pending'
        : week !== undefined && week === score && submitted != null && submitted === settled
          ? 'matched'
          : legacy
            ? 'partial'
            : 'unknown'
    return { owner, week, score, status } as const
  })
}

/** The Week account keeps each owner in a fixed slot, so rank by points before showing it. */
export const ranked = <T extends { points: number }>(top: readonly T[]) =>
  [...top].sort((a, b) => b.points - a.points)
