import { describe, expect, test } from 'vitest'
import { dueReminders } from '../../scripts/reminders.ts'
import type { Authority } from '../../src/shared/types.ts'
import { dataset, entry } from '../fixtures/data.ts'

const manual = (slug: string, checkedAt: string) => entry({ slug, name: slug.toUpperCase(), repo: undefined, manual: { lastActivity: '2026-05-01', evidence: 'https://example.com/news', checkedAt } })
const ca = (slug: string, ...dates: string[]): Authority => ({ slug, name: slug, website: 'https://ca.example', directories: [{ label: 'x', url: 'https://ca.example/d' }], eab: null, free: null, wildcard: null, validityDays: null, notes: '', sources: dates.map(checkedAt => ({ url: 'https://ca.example/docs', checkedAt })) })

describe('dueReminders', () => {
  test('asks for a new check after six months, not on the day itself', () => {
    const due = dueReminders(dataset([manual('late', '2026-06-24'), manual('edge', '2026-06-25'), entry({ slug: 'auto' })]), '2026-12-25')
    expect(due).toHaveLength(1)
    expect(due[0]).toMatch(/LATE.*2026-06-24.*https:\/\/example\.com\/news/)
  })
  test('an authority counts from its newest source', () => {
    const due = dueReminders(dataset([], { authorities: [ca('old', '2026-01-01', '2026-06-24'), ca('new', '2026-01-01', '2026-06-25')] }), '2026-12-25')
    expect(due).toHaveLength(1)
    expect(due[0]).toContain('old')
  })
})
