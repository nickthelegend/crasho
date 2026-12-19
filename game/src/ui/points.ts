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
  const lane = document.getElementById('scoreLines')
  if (!lane) return
  const item = document.createElement('div')
  item.textContent = line
  lane.prepend(item)
  setTimeout(() => item.remove(), 2600)
}
