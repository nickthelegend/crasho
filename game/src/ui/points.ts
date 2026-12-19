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
export function pointToast(line: string) {
  const lane = document.getElementById('scoreLines')
  if (!lane) return
  const item = document.createElement('div')
  item.textContent = line
  lane.prepend(item)
  setTimeout(() => item.remove(), 2600)
}
