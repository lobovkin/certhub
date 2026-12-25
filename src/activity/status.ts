/** The catalogue's rule for "maintained": see /methodology/ and the design document. */
import { addDays, monthsBefore } from '../shared/dates.ts'
import type { Activity, Entry, Status } from '../shared/types.ts'

export const ACTIVE_MONTHS = 12
export const QUIET_MONTHS = 24
export const RECHECK_MONTHS = 6

export interface StatusInfo {
  status: Status
  lastActivity: string | null
  basis: 'commit' | 'release' | 'manual' | 'override' | 'none'
  checkedAt: string
  /** Hand-checked data older than six months. */
  needsRecheck: boolean
}

export function statusOf(e: Entry, a: Activity | undefined, today: string): StatusInfo {
  const checkedAt = a?.checkedAt ?? e.manual?.checkedAt ?? e.override?.date
  if (checkedAt === undefined) throw new Error(`${e.slug}: no activity data yet, run the update first`)

  // A commit date is whatever the author's clock said, so dates past tomorrow are not evidence.
  const latest = addDays(today, 1)
  const found = ([
    ['commit', a?.lastHumanCommit],
    ['release', e.ignoreReleases ? null : a?.lastRelease],
    ['manual', e.manual?.lastActivity],
  ] as const).filter((f): f is readonly [typeof f[0], string] => typeof f[1] === 'string' && f[1] <= latest)
  found.sort((x, y) => (x[1] < y[1] ? 1 : x[1] > y[1] ? -1 : 0))
  const [basis, lastActivity] = found[0] ?? (['none', null] as const)

  const info = { lastActivity, checkedAt, needsRecheck: a === undefined && checkedAt < monthsBefore(today, RECHECK_MONTHS) }
  if (e.override) return { status: e.override.status, basis: 'override', ...info }
  if (a?.archived || lastActivity === null) return { status: 'inactive', basis, ...info }
  const status = lastActivity >= monthsBefore(today, ACTIVE_MONTHS) ? 'active' : lastActivity >= monthsBefore(today, QUIET_MONTHS) ? 'quiet' : 'inactive'
  return { status, basis, ...info }
}
