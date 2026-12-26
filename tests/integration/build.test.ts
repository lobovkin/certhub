import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { brokenLinks, htmlFiles } from '../../scripts/check-links.ts'
import { buildSite } from '../../scripts/build.ts'
import type { SiteConfig } from '../../src/site/layout.ts'
import { activity, dataset, entry } from '../fixtures/data.ts'

const config: SiteConfig = { siteUrl: 'https://catalog.example', indexable: true, today: '2026-12-25' }
const entries = [
  entry({ slug: 'ours', name: 'Ours', ownedByUs: true, topics: ['nginx'] }),
  entry({ slug: 'two', name: 'Two', topics: ['nginx'], alternatives: ['ours'] }),
  entry({ slug: 'three', name: 'Three', topics: ['nginx'] }),
  entry({ slug: 'lib', name: 'Libby', kind: 'library', language: 'Rust' }),
  entry({ slug: 'old', name: 'Oldie', alternatives: ['two'] }),
]
const data = dataset(entries, {
  topics: [{ slug: 'nginx', title: 'ACME clients for nginx', intro: 'These projects configure nginx themselves.' }],
  activity: { ...Object.fromEntries(entries.map(e => [e.slug, activity()])), old: activity({ lastHumanCommit: '2020-02-03' }) },
  authorities: [{ slug: 'le', name: "Let's Encrypt", website: 'https://letsencrypt.org/', directories: [{ label: 'Production', url: 'https://acme-v02.api.letsencrypt.org/directory' }], eab: false, free: true, wildcard: true, validityDays: 90, notes: '', sources: [{ url: 'https://letsencrypt.org/docs/', checkedAt: '2026-12-20' }] }],
  listedInactive: [{ name: 'Tiny & dead', url: 'https://example.com/tiny', lastActivity: '2019-01-01' }],
})

const dir = mkdtempSync(join(tmpdir(), 'catalog-'))
const open = join(dir, 'open'), closed = join(dir, 'closed')
const read = (path: string, root = open) => readFileSync(join(root, path), 'utf8')
beforeAll(async () => {
  await buildSite(open, config, data)
  await buildSite(closed, { ...config, indexable: false }, data)
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('the built site', () => {
  test('every page has its own title and canonical address and one h1', () => {
    const pages = htmlFiles(open).map(f => read(f))
    expect(pages.length).toBeGreaterThan(10)
    const pick = (re: RegExp) => pages.map(p => p.match(re)?.[1])
    for (const values of [pick(/<title>(.*?)<\/title>/), pick(/rel="canonical" href="(.*?)"/)]) {
      expect(values).not.toContain(undefined)
      expect(new Set(values).size).toBe(pages.length)
    }
    for (const p of pages) expect(p.match(/<h1/g)).toHaveLength(1)
  })
  test('a new project without collected data is left out until the daily job reads it', async () => {
    const out = join(dir, 'new')
    await buildSite(out, config, { ...data, entries: [...entries, entry({ slug: 'fresh', name: 'Fresh' })] })
    expect(existsSync(join(out, 'clients/fresh/index.html'))).toBe(false)
    expect(read('index.html', out)).not.toContain('Fresh')
    expect(existsSync(join(out, 'clients/two/index.html'))).toBe(true)
  })
  test('many projects without data stop the build: the activity file is damaged', async () => {
    const lost = Array.from({ length: 11 }, (_, i) => entry({ slug: `lost${i}` }))
    await expect(buildSite(join(dir, 'damaged'), config, { ...data, entries: [...entries, ...lost] })).rejects.toThrow(/11 projects have no activity data/)
  })
  test('script and style addresses change with their content, so no browser mixes old and new files', () => {
    const page = read('index.html')
    for (const file of ['assets/filter.js', 'assets/styles.css']) {
      expect(page).toContain(`"/${file}?v=${createHash('sha256').update(read(file)).digest('hex').slice(0, 10)}"`)
    }
  })
  test('has no broken internal links', () => expect(brokenLinks(open)).toEqual([]))
  test('names our own product as ours on its page and in the lists', () => {
    for (const page of ['clients/ours/index.html', 'index.html', 'for/nginx/index.html']) expect(read(page)).toContain('made by us')
  })
  test('the inactive page shows catalogued and merely listed projects', () => {
    const page = read('inactive/index.html')
    expect(page).toContain('href="/clients/old/"')
    expect(page).toContain('Tiny &amp; dead')
  })
  test('libraries are grouped by language', () => expect(read('libraries/index.html')).toMatch(/Rust<\/th>[^]*Libby/))
  test('inner pages carry visible and structured breadcrumbs', () => {
    const page = read('clients/two/index.html')
    expect(page).toContain('aria-label="Breadcrumb"')
    const data = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!) as { itemListElement: { name: string }[] }
    expect(data.itemListElement.map(i => i.name)).toEqual(['Clients', 'Two'])
  })
  test('has a 404 page that is never indexed', () => expect(read('404.html')).toContain('noindex'))
  test('publishes the data', () => {
    const json = JSON.parse(read('clients.json')) as { clients: { slug: string; status: string }[] }
    expect(json.clients.find(c => c.slug === 'old')).toMatchObject({ status: 'inactive' })
  })
  test('a closed build is closed on every page', () => {
    for (const f of htmlFiles(closed)) expect(read(f, closed), f).toContain('<meta name="robots" content="noindex">')
    expect(read('_headers', closed)).toContain('X-Robots-Tag: noindex')
    expect(existsSync(join(closed, 'sitemap.xml'))).toBe(false)
  })
})
