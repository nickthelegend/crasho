import { MAP } from '@crasho/sdk'

// Impact is relative to the runner's street coordinate. The back edge,
// including the last occupied simulation tick, determines when to descend.
export function crashClock(impact: number | null, sheltered: boolean, next?: number) {
  if (impact === null) return { phase: 'Next' as const, seconds: next }
  const tail = impact + MAP.crash.tailMs / 1000
  if (tail <= 0) return { phase: 'Clear' as const, seconds: undefined }
  if (sheltered) return { phase: 'Stay' as const, seconds: tail }
  return { phase: 'Impact' as const, seconds: Math.max(0, impact) }
}
