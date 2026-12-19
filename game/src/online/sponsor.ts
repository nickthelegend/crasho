import { quotaError } from '../../../backend/sdk/src/quota'

export type Quota = {
  available: boolean
  ipRemaining: number
  dayRemaining: number
  roomLamports: number
  resetSeconds: number
}

// Older servers send the same reason for both caps, sometimes nested in a room failure.
export class SponsorLimit extends Error {
  readonly name = 'SponsorLimit'
  constructor(readonly detail: string) {
    super('Free devnet rooms used up')
  }
  static from(error: unknown) {
    if (error instanceof SponsorLimit) return error
    const message = error instanceof Error ? error.message : String(error)
    if (quotaError(message)) return new SponsorLimit(message)
  }
}

export function sponsorCopy(q?: Quota) {
  const seconds = q?.resetSeconds ?? (86400000 - (Date.now() % 86400000)) / 1000
  const minutes = Math.ceil(seconds / 60)
  const wait = Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' m'
  const scope =
    q && q.dayRemaining < q.roomLamports
      ? 'for everyone'
      : q && q.ipRemaining < q.roomLamports
        ? 'on this network'
        : ''
  const title = 'Free online rooms used up' + (scope ? ' ' + scope : '')
  return {
    title: title + ' · back in ' + wait,
    mode: 'Used up · back in ' + wait,
    card: title + '. They reset at 00:00 UTC, in ' + wait + '.',
  }
}

export async function readQuota(server: string): Promise<Quota | undefined> {
  try {
    const response = await fetch(server + '/quota', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (response.ok) return await response.json()
  } catch {
    // Keep the last known title state when the budget service is unreachable.
  }
}
