import type { Activity, Dataset, Entry, Status } from '../shared/types.ts'
import type { Collected } from './http.ts'
import { statusOf } from './status.ts'

export interface CatalogEvent { date: string; slug: string; type: 'added' | 'inactive' | 'revived' }

export interface UpdateResult {
  activity: Record<string, Activity>
  events: CatalogEvent[]
  /** Slugs whose status the new answers changed; time passing alone does not count. */
  changed: string[]
  /** The answers look like a fault at the source: write nothing. */
  blocked: boolean
  alerts: string[]
}

const NOT_FOUND_ALERT = 3
const MAX_CHANGED_SHARE = 0.1
/** One or two changes are ordinary news even in a small catalogue. */
const MIN_CHANGED_TO_BLOCK = 3
const MAX_ERROR_SHARE = 0.5

export function applyUpdate(d: Dataset, got: Map<string, Collected>, past: CatalogEvent[], today: string, opts: { confirm: boolean }): UpdateResult {
  const activity: Record<string, Activity> = {}
  const alerts: string[] = []
  const changed: string[] = []
  const events = [...past]
  let known = 0
  let errors = 0

  for (const e of d.entries) {
    const before = d.activity[e.slug]
    const answer = got.get(e.slug)
    const after = merge(e, before, answer, today, alerts)
    if (after) activity[e.slug] = after
    if (answer?.kind === 'error') errors++

    const now = status(e, after, today)
    if (now === null) continue
    if (before) {
      known++
      if (status(e, before, today) !== now) changed.push(e.slug)
    }
    const event = news(e.slug, now, past)
    if (event) events.push({ date: today, slug: e.slug, type: event })
  }

  const manyChanges = changed.length >= MIN_CHANGED_TO_BLOCK && changed.length > known * MAX_CHANGED_SHARE
  const mostlyErrors = errors > got.size * MAX_ERROR_SHARE
  if (manyChanges) alerts.push(`${changed.length} of ${known} projects changed status in one run: ${changed.join(', ')}`)
  if (mostlyErrors) alerts.push(`${errors} of ${got.size} projects could not be read`)
  return { activity, events, changed, blocked: mostlyErrors || (manyChanges && !opts.confirm), alerts }
}

function merge(e: Entry, before: Activity | undefined, answer: Collected | undefined, today: string, alerts: string[]): Activity | undefined {
  if (answer === undefined) return before
  if (answer.kind === 'ok') {
    if (answer.data.movedTo) alerts.push(`${e.slug}: the repository moved to ${answer.data.movedTo}, update repo.path`)
    const known = before?.lastHumanCommit
    if (known && answer.data.lastHumanCommit === null) {
      alerts.push(`${e.slug}: no commit by a person among the latest ones, kept the date ${known}`)
      return { ...answer.data, lastHumanCommit: known, checkedAt: today, notFoundStreak: 0 }
    }
    return { ...answer.data, checkedAt: today, notFoundStreak: 0 }
  }
  const reason = answer.kind === 'error' ? answer.message : 'HTTP 404'
  if (!before) {
    alerts.push(`${e.slug}: no data yet (${reason})`)
    return undefined
  }
  if (answer.kind === 'error') {
    alerts.push(`${e.slug}: kept the data from ${before.checkedAt} (${reason})`)
    return before
  }
  const notFoundStreak = before.notFoundStreak + 1
  if (notFoundStreak >= NOT_FOUND_ALERT) alerts.push(`${e.slug}: the repository answered 404 in ${notFoundStreak} runs in a row`)
  return { ...before, notFoundStreak }
}

function status(e: Entry, a: Activity | undefined, today: string): Status | null {
  return a || e.manual || e.override ? statusOf(e, a, today).status : null
}

function news(slug: string, now: Status, past: CatalogEvent[]): CatalogEvent['type'] | null {
  const last = past.findLast(p => p.slug === slug)?.type
  if (now === 'inactive') return last === 'inactive' ? null : 'inactive'
  if (last === undefined) return 'added'
  return last === 'inactive' ? 'revived' : null
}
