import { describe, expect, test } from 'vitest'
import { statusOf } from '../../src/activity/status.ts'
import { monthsBefore } from '../../src/shared/dates.ts'
import type { Activity, Entry } from '../../src/shared/types.ts'
import { activity, entry } from '../fixtures/data.ts'

const today = '2026-12-25'
const of = (a: Partial<Activity>, e: Partial<Entry> = {}) => statusOf(entry(e), activity({ lastHumanCommit: null, ...a }), today)

describe('statusOf', () => {
  test.each([
    ['2025-12-25', 'active'],
    ['2025-12-24', 'quiet'],
    ['2024-12-25', 'quiet'],
    ['2024-12-24', 'inactive'],
  ])('a last commit on %s is %s', (lastHumanCommit, status) => {
    expect(of({ lastHumanCommit })).toMatchObject({ status, lastActivity: lastHumanCommit, basis: 'commit' })
  })

  test('a newer release counts', () => {
    expect(of({ lastHumanCommit: '2023-01-01', lastRelease: '2026-12-01' })).toMatchObject({ status: 'active', basis: 'release', lastActivity: '2026-12-01' })
  })
  test('ignoreReleases leaves only commits', () => {
    expect(of({ lastHumanCommit: '2023-01-01', lastRelease: '2026-12-01' }, { ignoreReleases: true })).toMatchObject({ status: 'inactive', basis: 'commit' })
  })
  test('an archived repository is inactive but keeps its date', () => {
    expect(of({ archived: true, lastHumanCommit: '2026-12-24' })).toMatchObject({ status: 'inactive', lastActivity: '2026-12-24' })
  })
  test('a date in the future is ignored', () => {
    expect(of({ lastHumanCommit: '2031-01-01', lastRelease: '2024-01-01' })).toMatchObject({ status: 'inactive', lastActivity: '2024-01-01' })
  })
  test('tomorrow is accepted: clocks and time zones differ', () => {
    expect(of({ lastHumanCommit: '2026-12-26' })).toMatchObject({ status: 'active' })
  })
  test('an override wins over an archive', () => {
    const override = { status: 'active' as const, reason: 'Moved to another forge', date: '2026-12-01' }
    expect(of({ archived: true, lastHumanCommit: '2020-01-01' }, { override })).toMatchObject({ status: 'active', basis: 'override', lastActivity: '2020-01-01' })
  })
  test('no dates at all means inactive', () => {
    expect(of({})).toMatchObject({ status: 'inactive', lastActivity: null, basis: 'none' })
  })
  test('manual data works without a repository', () => {
    const e = entry({ repo: undefined, manual: { lastActivity: '2026-06-01', evidence: 'https://x.dev/', checkedAt: '2026-06-25' } })
    expect(statusOf(e, undefined, today)).toEqual({ status: 'active', lastActivity: '2026-06-01', basis: 'manual', checkedAt: '2026-06-25', needsRecheck: false })
  })
  test('manual data older than six months needs a recheck', () => {
    const e = entry({ repo: undefined, manual: { lastActivity: '2026-06-01', evidence: 'https://x.dev/', checkedAt: '2026-06-24' } })
    expect(statusOf(e, undefined, today)).toMatchObject({ status: 'active', needsRecheck: true })
  })
  test('collected data does not need a recheck', () => {
    expect(of({ lastHumanCommit: '2026-12-01', checkedAt: '2026-12-24' })).toMatchObject({ checkedAt: '2026-12-24', needsRecheck: false })
  })
  test('an entry nobody has checked is an error', () => expect(() => statusOf(entry(), undefined, today)).toThrow(/demo/))
})

describe('monthsBefore', () => {
  test.each([
    ['2026-12-25', 12, '2025-12-25'],
    ['2028-02-29', 12, '2027-02-28'],
    ['2026-03-31', 1, '2026-02-28'],
    ['2026-01-15', 6, '2025-07-15'],
  ])('%s minus %i months is %s', (date, months, expected) => expect(monthsBefore(date, months)).toBe(expected))
})
