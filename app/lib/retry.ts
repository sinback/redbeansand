import GLib from "gi://GLib"

/**
 * Retry with exponential backoff and "full jitter": before retry n
 * (0-based) wait a random time in [0, min(maxMs, baseMs * 2^n)].
 *
 * Full jitter spreads out retries from processes that failed at the same
 * moment, e.g. several khal runs that all found the DB locked.
 * https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
 */

export interface RetryOptions {
  /** Retries after the first attempt (so up to retries + 1 attempts). */
  retries: number
  baseMs: number
  maxMs: number
  /** Return false to fail immediately (e.g. for non-transient errors). */
  shouldRetry?: (error: unknown, attempt: number) => boolean
  /** Called before each wait; handy for logging. */
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void
  /** Injectable for tests. Defaults to a GLib timeout. */
  sleep?: (ms: number) => Promise<void>
  /** Injectable for tests. Defaults to Math.random. */
  random?: () => number
}

/** Upper bound of the wait before retry `attempt` (0-based). */
export function backoffCeiling(attempt: number, baseMs: number, maxMs: number): number {
  return Math.min(maxMs, baseMs * 2 ** attempt)
}

/** Jittered wait before retry `attempt` (0-based), in [0, ceiling]. */
export function backoffDelay(
  attempt: number,
  baseMs: number,
  maxMs: number,
  random: () => number = Math.random,
): number {
  return Math.round(random() * backoffCeiling(attempt, baseMs, maxMs))
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) =>
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
      resolve()
      return GLib.SOURCE_REMOVE
    }),
  )
}

export async function retry<T>(fn: () => Promise<T>, opts: RetryOptions): Promise<T> {
  const wait = opts.sleep ?? sleep
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn()
    } catch (error) {
      if (attempt >= opts.retries || !(opts.shouldRetry?.(error, attempt) ?? true)) throw error
      const delay = backoffDelay(attempt, opts.baseMs, opts.maxMs, opts.random)
      opts.onRetry?.(error, attempt, delay)
      await wait(delay)
    }
  }
}
