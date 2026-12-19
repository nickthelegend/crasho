import { SponsorLimit } from './sponsor'

// A fresh queue ticket can create a second billable room. Only retry a failed
// launch after checking the existing seat. Never replay gameplay actions.
export const delays = [2000, 5000, 10000]
export const attempts = delays.length + 1
export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
export function transient(error: unknown) {
  if (SponsorLimit.from(error)) return false
  const text = error instanceof Error ? error.message : String(error)
  if (
    /setup required|mismatch|wrong room|one sponsored session|wallet|invalid session|changed networks|unauthorized|forbidden/i.test(
      text,
    )
  )
    return false
  return /timeout|timed out|not confirmed|aborted|fetch|network|offline|websocket|connection|socket|block\s*hash|block height|expired|429|50[0234]|already queued|delegat|immutable|not ready|rollup rejected|avatar .*not found|homebusy|home is already|rpc error/i.test(
    text,
  )
}
export async function deadline<T>(task: Promise<T>, ms: number, label: string) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error(label + ' timed out.')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export type RoomRecord = {
  id: number
  room: string
  players: string[]
  mode: 'bots' | 'pvp'
  status: string
  error?: string
  winner?: number
  points?: number[]
  settledBy?: string
}
export function receipt(rows: RoomRecord[], id: number, room: string, seat: number, owner: string) {
  const row = rows.find((r) => r.id === id && r.room === room && r.players[seat] === owner)
  if (
    !row ||
    row.error ||
    row.status !== 'closed' ||
    !['magic action', 'by hand'].includes(row.settledBy ?? '')
  )
    return
  return { roomId: id, winner: row.winner, points: row.points, settledBy: row.settledBy }
}

// The failed room can still be labelled "delegated" in the host history.
// Only a failed opening matching the Home's actual binding warrants waiting.
export function failedOpening(history: RoomRecord[], binding: string, owner: string) {
  return history.find(
    (r) => r.room === binding && r.players.includes(owner) && r.status === 'delegated' && !!r.error,
  )
}
