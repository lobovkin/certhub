/** Rules for texts and facts. Not part of `check`: one stale project must not stop the daily update. */
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import type { Candidate } from '../../scripts/seed.ts'
import { statusOf } from '../../src/activity/status.ts'
import { loadDataset } from '../../src/data/load.ts'
import { monthsBefore } from '../../src/shared/dates.ts'
import { KNOWN_INCOMPLETE } from './known-incomplete.ts'

const d = loadDataset()
const candidates = JSON.parse(readFileSync('data/candidates.json', 'utf8')) as Candidate[]
const today = new Date().toISOString().slice(0, 10)
const slugs = new Set(d.entries.map(e => e.slug))
const status = new Map(d.entries.map(e => [e.slug, statusOf(e, d.activity[e.slug], today).status]))
const maintained = (slug: string) => status.get(slug) !== undefined && status.get(slug) !== 'inactive'

describe('candidates', () => {
  test('every one has a decision and a reason', () => {
    expect(candidates.filter(c => !c.decision || !c.reason.trim()).map(c => c.name)).toEqual([])
  })
  test('every included one has an entry of its own, and every entry a candidate', () => {
    const included = candidates.filter(c => c.decision === 'include').map(c => c.slug)
    expect(included.filter(s => !s || !slugs.has(s))).toEqual([])
    expect(included.filter((s, i) => included.indexOf(s) !== i)).toEqual([])
    expect([...slugs].filter(s => !included.includes(s))).toEqual([])
  })
})

describe('entries', () => {
  test('summaries have 80 to 300 characters and do not repeat', () => {
    expect(d.entries.filter(e => e.summary.length < 80 || e.summary.length > 300).map(e => e.slug)).toEqual([])
    expect(new Set(d.entries.map(e => e.summary)).size).toBe(d.entries.length)
  })
  test('maintained projects name platforms and validation methods, or say why not', () => {
    const open = d.entries.filter(e => maintained(e.slug) && (!e.platforms.length || e.challenges === null)).map(e => e.slug)
    expect(open.filter(s => !KNOWN_INCOMPLETE[s])).toEqual([])
    expect(Object.keys(KNOWN_INCOMPLETE).filter(s => !open.includes(s)), 'no longer needed').toEqual([])
  })
  test('inactive projects name a maintained alternative', () => {
    expect(d.entries.filter(e => !maintained(e.slug) && !e.alternatives.some(maintained)).map(e => e.slug)).toEqual([])
  })
  test('listed inactive projects are old or archived', () => {
    const archived = new Set(candidates.filter(c => /archived/i.test(c.reason)).map(c => c.url))
    expect(d.listedInactive.filter(l => l.lastActivity >= monthsBefore(today, 24) && !archived.has(l.url)).map(l => l.name)).toEqual([])
  })
})

test('every topic has at least three maintained projects', () => {
  for (const t of d.topics) expect(d.entries.filter(e => e.topics.includes(t.slug) && maintained(e.slug)).length, t.slug).toBeGreaterThanOrEqual(3)
})
