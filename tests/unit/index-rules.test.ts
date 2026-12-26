import { describe, expect, test } from 'vitest'
import { statusOf } from '../../src/activity/status.ts'
import { loadConfig } from '../../src/shared/config.ts'
import type { Activity, Entry } from '../../src/shared/types.ts'
import { html } from '../../src/site/html.ts'
import type { Page, Row, SiteConfig } from '../../src/site/layout.ts'
import { feed, headersFile, robots, sitemap, updateLastmod } from '../../src/site/outputs.ts'
import { clientPage, isIndexable } from '../../src/site/pages/client.ts'
import { homePage } from '../../src/site/pages/home.ts'
import { topicPage } from '../../src/site/pages/topic.ts'
import { activity, entry } from '../fixtures/data.ts'

const config: SiteConfig = { siteUrl: 'https://catalog.example', indexable: true, today: '2026-12-25' }
function row(e: Partial<Entry> = {}, a: Partial<Activity> = {}, today = config.today): Row {
  const full = entry(e), act = activity(a)
  return { entry: full, activity: act, info: statusOf(full, act, today) }
}

describe('isIndexable', () => {
  const ok = (r: Row, all: Row[] = [r]) => isIndexable(r, all)
  test('needs a description, a platform and known validation methods', () => {
    expect(ok(row())).toBe(true)
    expect(ok(row({ summary: 'x'.repeat(79) }))).toBe(false)
    expect(ok(row({ summary: 'x'.repeat(80) }))).toBe(true)
    expect(ok(row({ platforms: [] }))).toBe(false)
    expect(ok(row({ challenges: null }))).toBe(false)
  })
  test('an inactive project also needs a maintained alternative', () => {
    const old = row({ slug: 'old', alternatives: ['new'] }, { archived: true })
    expect(ok(old)).toBe(false)
    expect(ok(old, [old, row({ slug: 'new' }, { archived: true })])).toBe(false)
    expect(ok(old, [old, row({ slug: 'new' })])).toBe(true)
    expect(clientPage(old, [old], config).index).toBe(false)
  })
})

describe('topic page', () => {
  const topic = { slug: 'nginx', title: 'ACME clients for nginx', intro: 'These projects configure nginx themselves.' }
  const rows = (n: number) => Array.from({ length: n }, (_, i) => row({ slug: `p${i}`, topics: ['nginx'] }))
  test('is indexed from three maintained projects', () => {
    expect(topicPage(topic, rows(3), config).index).toBe(true)
    expect(topicPage(topic, rows(2), config)).toMatchObject({ index: false, path: '/for/nginx/' })
    expect(topicPage(topic, [...rows(2), row({ slug: 'gone', topics: ['nginx'] }, { archived: true })], config).index).toBe(false)
  })
})

describe('updateLastmod', () => {
  const at = (checkedAt: string, today: string, summary?: string) => {
    const r = row(summary ? { summary } : {}, { checkedAt }, today)
    return [clientPage(r, [r], { ...config, today }), homePage([r], { ...config, today })]
  }
  const first = updateLastmod({}, at('2026-12-24', '2026-12-24'), '2026-12-24')
  test('a new check alone does not move the date', () => {
    expect(updateLastmod(first, at('2026-12-25', '2026-12-25'), '2026-12-25')).toEqual(first)
  })
  test('a changed description does', () => {
    const next = updateLastmod(first, at('2026-12-25', '2026-12-25', 'Another description that is long enough to be a real one, with more than eighty characters.'), '2026-12-25')
    expect(next['/clients/demo/']!.lastmod).toBe('2026-12-25')
  })
  test('star counts do not count as content', () => {
    const page = (stars: number) => { const r = row({}, { stars }); return [clientPage(r, [r], config), homePage([r], config)] }
    expect(updateLastmod(updateLastmod({}, page(10), '2026-12-24'), page(11), '2026-12-25')['/']!.lastmod).toBe('2026-12-24')
  })
  test('two projects changing places by stars is not new content', () => {
    const page = (a: number, b: number) => [homePage([row({ slug: 'a', name: 'A' }, { stars: a }), row({ slug: 'b', name: 'B' }, { stars: b })], config)]
    expect(updateLastmod(updateLastmod({}, page(1, 2), '2026-12-24'), page(3, 2), '2026-12-25')['/']!.lastmod).toBe('2026-12-24')
  })
  test('forgets pages that no longer exist', () => {
    expect(Object.keys(updateLastmod(first, [], '2026-12-25'))).toEqual([])
  })
})

describe('loadConfig', () => {
  test('refuses to open a preview address to search engines', () => {
    expect(() => loadConfig({ SITE_URL: 'https://certhub.pages.dev', INDEXABLE: 'true' })).toThrow(/pages\.dev/)
    expect(loadConfig({ SITE_URL: 'https://certhub.pages.dev' }).indexable).toBe(false)
  })
  test('needs https and an address without a path', () => {
    expect(() => loadConfig({ SITE_URL: 'http://certhub.io' })).toThrow(/https/)
    expect(() => loadConfig({ SITE_URL: 'https://certhub.io/x' })).toThrow(/SITE_URL/)
    expect(loadConfig({ SITE_URL: 'https://certhub.io/' }).siteUrl).toBe('https://certhub.io')
    expect(loadConfig({}).siteUrl).toBe('http://localhost:8080')
  })
  test('refuses a broken build date', () => expect(() => loadConfig({ BUILD_DATE: 'soon' })).toThrow(/BUILD_DATE/))
})

describe('files for robots', () => {
  const page = (path: string, index: boolean): Page => ({ path, title: path, description: '', index, body: html`` })
  const closed = { ...config, indexable: false }
  test('a closed site says so in headers and lists no sitemap, but stays crawlable', () => {
    expect(headersFile(closed)).toMatch(/^\/\*\n(?: {2}.*\n)* {2}X-Robots-Tag: noindex$/m)
    expect(robots(closed)).not.toMatch(/Sitemap:|Disallow: \//)
    expect(robots(config)).toContain('Sitemap: https://catalog.example/sitemap.xml')
  })
  test('an open site stays closed on pages.dev', () => {
    const [own, preview] = headersFile(config).split('https://:project.pages.dev/*')
    expect(own).not.toContain('X-Robots-Tag')
    expect(preview).toContain('X-Robots-Tag: noindex')
  })
  test('sends a strict content policy', () => {
    expect(headersFile(config)).toContain("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
  })
  test('the sitemap lists indexed pages only', () => {
    const xml = sitemap([page('/', true), page('/x/', false)], { '/': { lastmod: '2026-12-01' } }, config)
    expect(xml).toContain('<loc>https://catalog.example/</loc><lastmod>2026-12-01</lastmod>')
    expect(xml).not.toContain('/x/')
  })
})

describe('feed', () => {
  test('shows the newest 50 events, escaped, and skips removed projects', () => {
    const events = [...Array.from({ length: 60 }, (_, i) => ({ date: `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}`, slug: 'demo', type: 'added' as const })), { date: '2026-12-25', slug: 'gone', type: 'added' as const }]
    const xml = feed(events, [entry({ name: 'A & <B>' })], config)
    expect(xml.match(/<entry>/g)).toHaveLength(50)
    expect(xml).toContain('A &amp; &lt;B&gt;')
    expect(xml).not.toContain('gone')
    expect(xml.indexOf('2026-03-04')).toBeGreaterThan(-1)
    expect(xml).not.toContain('2026-01-01')
  })
})
