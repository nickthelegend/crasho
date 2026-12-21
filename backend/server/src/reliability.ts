import { setTimeout as sleep } from 'node:timers/promises';

// Preserve multiline simulation diagnostics, but never expose a TEE bearer token.
export function diagnostic(error: unknown): string {
  return (error instanceof Error ? error.message : String(error))
    .replace(/([?&]token=)[^&\s]+/gi, '$1[redacted]');
}

export function transportFailure(error: unknown): boolean {
  return /fetch failed|failed to fetch|aborted due to timeout|ECONNREFUSED|ECONNRESET|ETIMEDOUT|socket hang up|UND_ERR_SOCKET/i.test(diagnostic(error));
}

export function transientOpening(error: unknown): boolean {
  const msg = diagnostic(error);
  return transportFailure(error) || /account is immutable|blockhash[\s_-]*not[\s_-]*found|vrf[\s_-]*(?:pending|inflight)|VRF request is already in flight|SecretNotReady|(?:error number: |"Custom":\s*)6026\b|custom program error: 0x178a\b/i.test(msg);
}

export type Retry = { at: number; phase: string; attempt: number; delayMs: number; error: string };
export type Observer = (retry: Retry) => void;
const pauses = [750, 1500, 3000, 5500, 8500];

// Each attempt must read the authoritative state before writing. The SDK
// caches blockhashes for two seconds, so wait out that cache on expiry.
export async function retryPhase<T>(
  id: number, phase: string, run: (attempt: number) => Promise<T>, observe?: Observer,
  retryable: (error: unknown) => boolean = transientOpening,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run(attempt);
    } catch (e) {
      const error = diagnostic(e);
      const delayMs = attempt <= pauses.length && retryable(e)
        ? Math.max(pauses[attempt - 1], /blockhash/i.test(error) ? 2100 : 0) : 0;
      const at = Date.now();
      console.error(new Date(at).toISOString(), 'room', id, phase, 'attempt', attempt,
        delayMs ? 'retry in ' + delayMs + ' ms' : 'FAILED', error);
      if (!delayMs) throw new Error(`room ${id} ${phase} failed on attempt ${attempt}: ${error}`, { cause: e });
      observe?.({ at, phase, attempt, delayMs, error });
      await sleep(delayMs);
    }
  }
}

/**
 * One Solana step that must land exactly once, retrying dropped RPC calls. `done` re-reads chain state before every
 * attempt, so a transaction that landed while its confirmation was lost is never sent again.
 */
export function landOnce(
  id: number, phase: string, done: () => Promise<boolean>, send: () => Promise<unknown>, observe?: Observer,
): Promise<void> {
  return retryPhase(id, phase, async () => {
    if (await done()) return;
    await send();
  }, observe);
}
