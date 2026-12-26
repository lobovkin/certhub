import { describe, expect, test } from 'vitest'
import type { Collected } from '../../src/activity/http.ts'
import { applyUpdate, type CatalogEvent } from '../../src/activity/update.ts'
import type { Activity, Entry } from '../../src/shared/types.ts'
import { activity, dataset, entry } from '../fixtures/data.ts'

const today = '2026-12-25'
const ok = (over: Partial<Activity> = {}): Collected => ({ kind: 'ok', data: { archived: false, lastHumanCommit: '2026-12-20', lastRelease: null, stars: 11, ...over } })

function run(items: { slug: string; before?: Partial<Activity>; got?: Collected; entry?: Partial<Entry> }[], opts: { confirm?: boolean; events?: CatalogEvent[] } = {}) {
  const d = dataset(items.map(i => entry({ slug: i.slug, ...i.entry })), {
    activity: Object.fromEntries(items.filter(i => i.before).map(i => [i.slug, activity(i.before)])),
  })
  const got = new Map(items.filter(i => i.got).map(i => [i.slug, i.got!]))
  return applyUpdate(d, got, opts.events ?? [], today, { confirm: opts.confirm ?? false })
}
/** n projects, the first `changed` of which turn from active to inactive. */
const fleet = (n: number, changed: number) => Array.from({ length: n }, (_, i) => ({ slug: `p${i}`, before: {}, got: ok(i < changed ? { archived: true } : {}) }))

describe('applyUpdate: records', () => {
  test('a good answer replaces the record and resets the 404 counter', () => {
    const r = run([{ slug: 'a', before: { notFoundStreak: 2 }, got: ok({ movedTo: 'new/a' }) }])
    expect(r.activity.a).toEqual({ archived: false, lastHumanCommit: '2026-12-20', lastRelease: null, stars: 11, movedTo: 'new/a', checkedAt: today, notFoundStreak: 0 })
  })
  test('an answer without any commit by a person keeps the known date and raises an alert', () => {
    const r = run([{ slug: 'a', before: { lastHumanCommit: '2026-11-03' }, got: ok({ lastHumanCommit: null }) }])
    expect(r.activity.a).toMatchObject({ lastHumanCommit: '2026-11-03', checkedAt: today })
    expect(r.alerts.join()).toMatch(/a\b.*2026-11-03/)
  })
  test('an error keeps the previous record untouched', () => {
    const before = activity({ notFoundStreak: 1, checkedAt: '2026-12-10' })
    const r = run([{ slug: 'a', before, got: { kind: 'error', message: 'HTTP 502' } }, ...fleet(3, 0)])
    expect(r.activity.a).toEqual(before)
  })
  test('a 404 only raises the counter', () => {
    const before = activity({ checkedAt: '2026-12-10' })
    const r = run([{ slug: 'a', before, got: { kind: 'not-found' } }])
    expect(r.activity.a).toEqual({ ...before, notFoundStreak: 1 })
    expect(r.alerts).toEqual([])
  })
  test('the third 404 in a row raises an alert and leaves the status alone', () => {
    const r = run([{ slug: 'a', before: { notFoundStreak: 2 }, got: { kind: 'not-found' } }])
    expect(r.alerts.join()).toMatch(/a\b.*404.*3/)
    expect(r.changed).toEqual([])
  })
  test('a new project that cannot be read is an alert and gets no record', () => {
    const r = run([{ slug: 'a', got: { kind: 'not-found' } }, ...fleet(3, 0)])
    expect(r.activity).not.toHaveProperty('a')
    expect(r.alerts.join()).toMatch(/a\b.*no data/)
  })
  test('a moved repository is reported', () => {
    expect(run([{ slug: 'a', before: {}, got: ok({ movedTo: 'new/a' }) }]).alerts.join()).toMatch(/a\b.*new\/a/)
  })
  test('records of deleted entries are dropped', () => {
    const d = dataset([entry({ slug: 'a' })], { activity: { a: activity(), gone: activity() } })
    expect(Object.keys(applyUpdate(d, new Map([['a', ok()]]), [], today, { confirm: false }).activity)).toEqual(['a'])
  })
})

describe('applyUpdate: safety stop', () => {
  test('exactly 10% changed statuses pass', () => expect(run(fleet(20, 2))).toMatchObject({ blocked: false, changed: ['p0', 'p1'] }))
  test('more than 10% stop the run', () => expect(run(fleet(20, 3)).blocked).toBe(true))
  test('a person can confirm a large change', () => expect(run(fleet(20, 3), { confirm: true }).blocked).toBe(false))
  test('one change in a small catalogue does not stop the run', () => expect(run(fleet(5, 1)).blocked).toBe(false))
  test('new projects do not count', () => {
    expect(run(Array.from({ length: 5 }, (_, i) => ({ slug: `n${i}`, got: ok() }))).blocked).toBe(false)
  })
  test('time passing alone is not a source fault', () => {
    const aged = { lastHumanCommit: '2024-12-20' }
    expect(run(Array.from({ length: 10 }, (_, i) => ({ slug: `p${i}`, before: aged, got: ok(aged) })))).toMatchObject({ blocked: false, changed: [] })
  })
  test('mostly errors stop the run even when confirmed', () => {
    const r = run([...fleet(4, 0).map(p => ({ ...p, got: { kind: 'error', message: 'x' } as Collected })), { slug: 'z', before: {}, got: ok() }], { confirm: true })
    expect(r.blocked).toBe(true)
  })
})

describe('applyUpdate: events', () => {
  test('a new project is added once', () => {
    expect(run([{ slug: 'a', got: ok() }]).events).toEqual([{ date: today, slug: 'a', type: 'added' }])
    expect(run([{ slug: 'a', before: {}, got: ok() }], { events: [{ date: '2026-12-01', slug: 'a', type: 'added' }] }).events).toHaveLength(1)
  })
  test('a project already inactive when added gets no "added" news, only its state', () => {
    expect(run([{ slug: 'a', got: ok({ archived: true }) }]).events).toEqual([{ date: today, slug: 'a', type: 'inactive' }])
  })
  test('becoming inactive with time is news once', () => {
    const aged = { lastHumanCommit: '2024-12-20' }
    const added: CatalogEvent = { date: '2026-01-01', slug: 'a', type: 'added' }
    const first = run([{ slug: 'a', before: aged, got: ok(aged) }], { events: [added] }).events
    expect(first).toEqual([added, { date: today, slug: 'a', type: 'inactive' }])
    expect(run([{ slug: 'a', before: aged, got: ok(aged) }], { events: first }).events).toEqual(first)
  })
  test('coming back is news', () => {
    const past: CatalogEvent[] = [{ date: '2026-01-01', slug: 'a', type: 'inactive' }]
    expect(run([{ slug: 'a', before: { archived: true }, got: ok() }], { events: past }).events.at(-1)).toEqual({ date: today, slug: 'a', type: 'revived' })
  })
  test('active to quiet is not news', () => {
    const past: CatalogEvent[] = [{ date: '2026-01-01', slug: 'a', type: 'added' }]
    expect(run([{ slug: 'a', before: {}, got: ok({ lastHumanCommit: '2025-06-01' }) }], { events: past }).events).toEqual(past)
  })
  test('manual entries take part without being collected', () => {
    const manual = { lastActivity: '2026-06-01', evidence: 'https://x.dev/', checkedAt: '2026-12-01' }
    expect(run([{ slug: 'a', entry: { repo: undefined, manual } }]).events).toEqual([{ date: today, slug: 'a', type: 'added' }])
  })
})
