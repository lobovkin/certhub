import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { loadDataset } from '../../src/data/load.ts'
import { validateDataset } from '../../src/data/schema.ts'
import type { Authority, Entry } from '../../src/shared/types.ts'
import { dataset, entry } from '../fixtures/data.ts'

const errs = (over: object) => validateDataset(dataset([entry(over as Partial<Entry>)])).join('\n')

describe('validateDataset: entries', () => {
  test('accepts a valid entry', () => expect(validateDataset(dataset([entry()]))).toEqual([]))
  test('accepts markup characters and colons in a name', () => expect(errs({ name: 'Crypt::LE <x> & "y"' })).toBe(''))

  test.each([
    ['slug with a dot', { slug: 'acme.sh' }, /slug/],
    ['http website', { website: 'http://x.dev' }, /website/],
    ['script URL in docs', { docs: 'javascript:alert(1)' }, /docs/],
    ['unknown alternative', { alternatives: ['nope'] }, /alternatives.*nope/],
    ['itself as an alternative', { alternatives: ['demo'] }, /alternatives.*demo/],
    ['unknown topic', { topics: ['nope'] }, /topics.*nope/],
    ['no sources', { sources: [] }, /sources/],
    ['impossible date', { sources: [{ url: 'https://a.dev', checkedAt: '2026-02-30' }] }, /checkedAt/],
    ['neither repo nor manual', { repo: undefined }, /repo or manual/],
    ['unknown field', { surprise: 1 }, /unknown field surprise/],
    ['unknown kind', { kind: 'thing' }, /kind/],
    ['unknown challenge', { challenges: ['dns'] }, /challenges/],
    ['empty challenge list instead of null', { challenges: [] }, /challenges/],
    ['repo path with a URL', { repo: { host: 'github', origin: 'https://github.com', path: 'https://github.com/a/b' } }, /repo\.path/],
    ['feature that is not a tri-state', { features: { wildcard: 'yes', eab: null, ari: null } }, /features\.wildcard/],
  ])('rejects %s', (_name, over, message) => expect(errs(over)).toMatch(message))

  test('names the entry in the message', () => expect(errs({ kind: 'thing' })).toMatch(/^clients\/demo\.json: /))
  test('accepts http with httpOnly', () => expect(errs({ website: 'http://x.dev/', httpOnly: true })).toBe(''))
  test('accepts manual data without a repo', () => {
    expect(errs({ repo: undefined, manual: { lastActivity: '2026-01-02', evidence: 'https://x.dev/changelog', checkedAt: '2026-12-01' } })).toBe('')
  })
  test('rejects duplicate slugs', () => expect(validateDataset(dataset([entry(), entry()])).join('\n')).toMatch(/duplicate slug/))
  test('rejects the same repository twice, whatever the case', () => {
    const repo = { host: 'github' as const, origin: 'https://github.com', path: 'Demo/DEMO' }
    expect(validateDataset(dataset([entry(), entry({ slug: 'b', repo })])).join('\n')).toMatch(/same repo/)
  })
  test('allows the same repository when the paths differ', () => {
    const a = entry({ activityPath: 'a' })
    expect(validateDataset(dataset([a, entry({ slug: 'b', repo: a.repo, activityPath: 'b' })]))).toEqual([])
  })
})

describe('validateDataset: other files', () => {
  const ca = (over: Partial<Authority> = {}): Authority => ({
    slug: 'ca', name: 'CA', website: 'https://ca.example/', directories: [{ label: 'Production', url: 'https://ca.example/directory' }],
    eab: false, free: true, wildcard: null, validityDays: 90, notes: '', sources: [{ url: 'https://ca.example/docs', checkedAt: '2026-12-01' }], ...over,
  })
  test('accepts a valid authority', () => expect(validateDataset(dataset([], { authorities: [ca()] }))).toEqual([]))
  test('rejects an authority without a directory', () => {
    expect(validateDataset(dataset([], { authorities: [ca({ directories: [] })] })).join()).toMatch(/authorities\.json: ca: directories/)
  })
  test('rejects a topic without an intro', () => {
    expect(validateDataset(dataset([], { topics: [{ slug: 'nginx', title: 'nginx', intro: '' }] })).join()).toMatch(/topics\.json: nginx: intro/)
  })
  test('rejects a listed inactive project with a bad date', () => {
    expect(validateDataset(dataset([], { listedInactive: [{ name: 'Old', url: 'https://old.dev', lastActivity: '2020' }] })).join()).toMatch(/lastActivity/)
  })
})

describe('loadDataset', () => {
  function dir(files: Record<string, unknown>): string {
    const root = mkdtempSync(join(tmpdir(), 'catalog-'))
    mkdirSync(join(root, 'clients'))
    const base = { 'topics.json': [], 'authorities.json': [], 'activity.json': {}, 'bots.json': [], 'listed-inactive.json': [] }
    for (const [name, value] of Object.entries({ ...base, ...files })) {
      writeFileSync(join(root, name), typeof value === 'string' ? value : JSON.stringify(value))
    }
    return root
  }
  test('loads entries sorted by slug', () => {
    const d = loadDataset(dir({ 'clients/b.json': entry({ slug: 'b' }), 'clients/a.json': entry({ slug: 'a' }) }))
    expect(d.entries.map(e => e.slug)).toEqual(['a', 'b'])
  })
  test('rejects a file whose name is not its slug', () => {
    expect(() => loadDataset(dir({ 'clients/other.json': entry() }))).toThrow(/clients\/other\.json.*slug/)
  })
  test('reports every error at once', () => {
    const root = dir({ 'clients/a.json': entry({ slug: 'a', sources: [] }), 'clients/b.json': entry({ slug: 'b', topics: ['x'] }) })
    expect(() => loadDataset(root)).toThrow(/a\.json[^]*b\.json/)
  })
  test('names the file when JSON is broken', () => expect(() => loadDataset(dir({ 'clients/a.json': '{' }))).toThrow(/clients\/a\.json/))
  test('loads the real data', () => expect(loadDataset('data').entries.length).toBeGreaterThan(0))
})
