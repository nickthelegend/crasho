import { announce } from './lane'
import type { RoomState } from '@crasho/sdk'

// Ordered as game::Source. Only show credits covered by the observed total.
// A longer disconnect can outlast the journal, so report its remainder once.
const sources = [
  '',
  'grab',
  'delivery',
  'heist',
  'steal banked',
  'tag',
  'lock',
  'collected Wen',
  'sale',
  'Moonswap',
  'collection',
  'welcome draw',
  'insurance',
  'Cold Wallet',
  'Cycle',
  'rescue',
  'upgrade',
  'Send It',
  'rode the Crash',
  'Crash income',
  'rain',
  'vault opened',
  'revenge',
  'bounty',
  'robbed #1',
]
export function scoreLines(delta: number, credits: NonNullable<RoomState['credits']>[number] = []) {
  const lines: string[] = []
  for (const { points, source } of credits) {
    if (!points || points > delta || !sources[source]) break
    lines.push('+' + points + ' · ' + sources[source])
    delta -= points
  }
  if (delta > 0) lines.push('+' + delta + ' · match points')
  return lines
}
export function rankGain(before: number[], after: number[], seat: number, names: string[]) {
  const rank = after.indexOf(seat)
  const previous = before.indexOf(seat)
  if (rank < 0 || previous <= rank) return
  const passed = before.slice(0, previous).find((i) => after.indexOf(i) > rank)
  if (passed !== undefined) return 'You passed ' + names[passed] + ' → #' + (rank + 1)
}

// Score immediately. Only the feedback for passive collections waits.
export function pointLane(emit: (line: string) => void) {
  let amount = 0,
    until = 0
  return (now: number, onStripe: boolean, line = '') => {
    const match = /^\+(\d+) · collected Wen$/.exec(line)
    if (match) {
      if (!amount) until = now + 5000
      amount += Number(match[1])
    } else if (line) emit(line)
    if (amount && (!onStripe || now >= until)) {
      emit('+' + amount + ' · collected Wen')
      amount = 0
    }
  }
}
export function bankMessage(bonus: unknown) {
  return 'Yoink banked!' + (Number(bonus) > 0 ? ' +' + bonus + ' Wen bonus' : '')
}

export function pointToast(line: string) {
  announce(line.replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
}

// The program writes newest first. A bank terminates a heist and discovery
// precedes it. An unmatched or truncated journal stays itemized.
export function heistDelta(lines: string[], banks: number) {
  if (banks !== 1 || !/^\+25 · steal banked$/.test(lines[0])) return
  const names = lines.map((l) => l.split(' · ')[1])
  if (!/^steal banked,(bounty,)?(revenge,)?(robbed #1,)?heist(,collection)?$/.test(names.join(',')))
    return
  return lines.reduce((n, l) => n + Number(l.split(' · ')[0]), 0)
}

export const pointRules: Record<string, string> = {
  grab: '5 per pickup',
  delivery: '20 / 45 / 80 / 115 / 150 by tier',
  heist: '220–400 by tier + rate ÷ 10 (max 300 bonus)',
  'steal banked': '25 per bank',
  tag: '80 per tag',
  lock: '20 per lock',
  'collected Wen': '1 per 5,000 Wen',
  sale: '10 per sale',
  Moonswap: '60 per swap',
  collection: '100 per discovery · 1,000 completion',
  'welcome draw': '15 per draw',
  insurance: '10 first cover',
  'Cold Wallet': '10 first deposit',
  Cycle: '1,000 × cycle',
  rescue: '25 per rescue',
  upgrade: '30 speed · 75 carry · 200 floor · 40 lock',
  'Send It': '40 on survival',
  'rode the Crash': '35 + 15 per rider + 50 Mega',
  'Crash income': 'Production ÷ 100 · max 100',
  rain: '1 per coin',
  'vault opened': '20 per opening',
  revenge: '60 per revenge',
  bounty: '40 per bounty',
  'robbed #1': '100 for raiding first',
}
