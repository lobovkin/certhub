import type { Activity } from '../shared/types.ts'

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>

export type Collected =
  | { kind: 'ok'; data: Omit<Activity, 'checkedAt' | 'notFoundStreak'> }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string }

export class HttpError extends Error {
  readonly status: number
  constructor(status: number, url: string) {
    super(`HTTP ${status} from ${new URL(url).host}`)
    this.status = status
  }
}

const TIMEOUT_MS = 20_000
const RETRY_AFTER_MS = 500

/** One JSON request; a broken connection or a 5xx answer is tried once more. */
export async function requestJson(f: Fetch, url: string, init: RequestInit = {}): Promise<unknown> {
  const headers = { 'User-Agent': 'acme-catalog', Accept: 'application/json', ...(init.headers as Record<string, string>) }
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await f(url, { ...init, headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (!response.ok) throw new HttpError(response.status, url)
      return await response.json()
    } catch (error) {
      const permanent = error instanceof HttpError && error.status < 500
      if (permanent || attempt === 2) throw error
      await new Promise(done => setTimeout(done, RETRY_AFTER_MS))
    }
  }
}

export function failure(error: unknown): Collected {
  return { kind: 'error', message: error instanceof Error ? error.message : String(error) }
}

/** The history of a removed path stays readable, so without this the project would slowly turn inactive. */
export function pathGone(path: string): Collected {
  return { kind: 'error', message: `${path} is not on the main branch or has no commits: update activityPath` }
}

/** Whether a URL answers; only a 404 means no. */
export async function exists(f: Fetch, url: string): Promise<boolean> {
  try {
    await requestJson(f, url)
    return true
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return false
    throw error
  }
}

/** Set only when the repository really lives elsewhere: forges ignore letter case. */
export function moved(expected: string, actual: string): { movedTo?: string } {
  return expected.toLowerCase() === actual.toLowerCase() ? {} : { movedTo: actual }
}

/** Runs tasks a few at a time, so no forge sees a burst. */
export async function pool<T, R>(items: T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await run(items[i]!)
    }
  }))
  return results
}
