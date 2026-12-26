import { describe, expect, test } from 'vitest'
import { statusOf } from '../../src/activity/status.ts'
import type { Activity, Entry } from '../../src/shared/types.ts'
import { html } from '../../src/site/html.ts'
import { renderPage, type Row, type SiteConfig } from '../../src/site/layout.ts'
import { clientPage } from '../../src/site/pages/client.ts'
import { homePage } from '../../src/site/pages/home.ts'
import { activity, entry } from '../fixtures/data.ts'

const config: SiteConfig = { siteUrl: 'https://catalog.example', indexable: true, today: '2026-12-25' }
function row(e: Partial<Entry> = {}, a: Partial<Activity> | null = {}): Row {
  const full = entry(e)
  const act = a === null ? undefined : activity(a)
  return { entry: full, activity: act, info: statusOf(full, act, config.today) }
}
const client = (r: Row, all: Row[] = [r]) => renderPage(clientPage(r, all, config), config)
const home = (rows: Row[]) => renderPage(homePage(rows, config), config)
/** Visible text only, whitespace collapsed. */
const text = (page: string) => page.replace(/<(style|script|head)[^]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('html', () => {
  test('escapes values in text and attributes', () => {
    expect(html`<a title="${'"><script>'}">${'a & <b>'}</a>`.value).toBe('<a title="&quot;&gt;&lt;script&gt;">a &amp; &lt;b&gt;</a>')
  })
  test('keeps nested templates and lists, drops empty values', () => {
    expect(html`<ul>${['a', '<'].map(x => html`<li>${x}</li>`)}${null}${false}</ul>`.value).toBe('<ul><li>a</li><li>&lt;</li></ul>')
  })
})

describe('client page', () => {
  test('a name with markup characters is shown literally everywhere', () => {
    const page = client(row({ name: 'Crypt::LE <x> & "y"' }))
    expect(page).toContain('<h1>Crypt::LE &lt;x&gt; &amp; &quot;y&quot;</h1>')
    expect(page).not.toContain('<x>')
  })
  test('unknown facts say unknown, confirmed absence says no', () => {
    const t = text(client(row({ challenges: null, language: null, features: { wildcard: null, eab: false, ari: true } })))
    expect(t).toMatch(/Domain validation unknown/)
    expect(t).toMatch(/Wildcard certificates unknown/)
    expect(t).toMatch(/External account binding \(EAB\) no/)
    expect(t).toMatch(/Renewal information \(ARI\) yes/)
  })
  test('an active project shows both dates', () => {
    expect(text(client(row({}, { lastHumanCommit: '2026-12-21', lastRelease: '2026-12-19' })))).toMatch(/Last commit 21 Dec 2026.*Last release 19 Dec 2026/)
  })
  test('a project that only tags versions is not said to have no releases', () => {
    expect(text(client(row({}, { lastRelease: null })))).toMatch(/Last release no release entries in the repository/)
  })
  test('a release older than the scale is not drawn at its edge', () => {
    const page = client(row({}, { lastHumanCommit: '2026-04-30', lastRelease: '2024-05-17' }))
    expect(page).not.toContain('mark-bar')
    expect(text(page)).toContain('Last release 17 May 2024')
  })
  test('a quiet project says since when', () => {
    expect(text(client(row({}, { lastHumanCommit: '2025-03-05' })))).toContain('no updates since 5 Mar 2025')
  })
  test('an inactive project offers maintained alternatives only', () => {
    const dead = row({ slug: 'old', name: 'Old', alternatives: ['live', 'gone'] }, { lastHumanCommit: '2022-01-02' })
    const page = client(dead, [dead, row({ slug: 'live', name: 'Livery' }), row({ slug: 'gone', name: 'Goner' }, { archived: true })])
    expect(text(page)).toMatch(/Not maintained.*2 Jan 2022/)
    expect(page).toContain('href="/clients/live/"')
    expect(page).not.toContain('Goner')
  })
  test('an archived repository is named as the reason', () => {
    expect(text(client(row({}, { archived: true, lastHumanCommit: '2026-12-01' })))).toMatch(/Not maintained.*archived/)
  })
  test('an override shows its reason', () => {
    const r = row({ override: { status: 'inactive', reason: 'The author retired it', date: '2026-11-01' } })
    expect(text(client(r))).toContain('The author retired it')
  })
  test('a server without its own ACME path explains what the dates cover', () => {
    expect(text(client(row({ kind: 'server' })))).toContain('These dates cover the whole product')
    for (const r of [row(), row({ kind: 'plugin' }), row({ kind: 'server', activityPath: 'acme' })]) expect(text(client(r))).not.toContain('These dates cover')
  })
  test('with an ACME path the page says which date covers what', () => {
    const t = text(client(row({ kind: 'server', activityPath: 'acme' }, { lastHumanCommit: '2026-02-12', lastRelease: '2026-12-17' })))
    expect(t).toMatch(/Active , last release of the whole product 17 Dec 2026/)
    expect(t).toMatch(/Last commit to the ACME code 12 Feb 2026.*Last release of the whole product 17 Dec 2026/)
  })
  test.each([
    ['client', 'ACME client'], ['server', 'server with built-in ACME'], ['library', 'ACME library'], ['plugin', 'ACME plugin'], ['service', 'managed ACME service'],
  ] as const)('the title of a %s reads naturally', (kind, words) => {
    expect(client(row({ kind }))).toContain(`<title>Demo: ${words}, status and features | CertHub</title>`)
  })
  test('expired manual data is marked', () => {
    const manual = { lastActivity: '2026-03-01', evidence: 'https://x.dev/changelog', checkedAt: '2026-04-01' }
    expect(text(client(row({ repo: undefined, manual }, null)))).toContain('needs recheck')
  })
  test('the table shows the stars of a project', () => {
    const page = home([row({}, { stars: 4321 })])
    expect(page).toContain('<th scope="col" class="stars">Stars</th>')
    expect(page).toMatch(/<td class="stars" data-label="Stars"><span data-volatile>4,321<\/span><\/td>/)
  })
  test('the table says when there is no star count', () => {
    for (const r of [row({ kind: 'server', activityPath: 'acme' }, { stars: 4321 }), row({}, { stars: null })]) {
      expect(home([r])).toMatch(/<td class="stars none" data-label="Stars"><span aria-hidden="true">–<\/span><span class="visually-hidden">no count<\/span><\/td>/)
    }
  })
  test('stars of a whole product are not shown for its ACME part', () => {
    const part = row({ kind: 'server', activityPath: 'modules/acme' }, { stars: 4321 })
    expect(text(client(row({}, { stars: 4321 })))).toContain('4,321')
    expect(client(part)).not.toContain('4,321')
    expect(home([part])).toContain('data-stars=""')
  })
  test('a release date we do not count is not shown', () => {
    const t = text(client(row({ ignoreReleases: true }, { lastRelease: '2019-04-15' })))
    expect(t).not.toMatch(/2019|release entries/)
  })
  test('our own product is labelled', () => expect(text(client(row({ ownedByUs: true })))).toContain('made by us'))
  test('links to the repository under its new name', () => {
    expect(client(row({}, { movedTo: 'new/home' }))).toContain('href="https://github.com/new/home"')
  })
})

describe('home page', () => {
  const rows = [
    row({ slug: 'zed', name: 'zed' }), row({ slug: 'alpha', name: 'Alpha' }), row({ slug: 'beta', name: 'beta', kind: 'server' }, { lastHumanCommit: '2025-03-05' }),
    row({ slug: 'lib', name: 'Somelib', kind: 'library' }), row({ slug: 'old', name: 'Oldie' }, { archived: true }),
  ]
  const names = (list: Row[]) => [...home(list).matchAll(/<tr [^>]*data-name="([^"]*)"/g)].map(m => m[1])
  test('lists maintained projects without libraries and inactive ones, equal stars by name', () => {
    expect(names(rows)).toEqual(['alpha', 'beta', 'zed'])
  })
  test('starts with the most stars and ends with projects without a count', () => {
    const list = [['none', null], ['zero', 0], ['few', 9], ['many', 1200]] as const
    expect(names(list.map(([name, stars]) => row({ slug: name, name }, { stars })))).toEqual(['many', 'few', 'zero', 'none'])
  })
  test('states how many projects there are and when they were checked', () => {
    expect(text(home(rows))).toMatch(/3 projects.*checked 24 Dec 2026/i)
  })
  test('has a plain heading and says in the title that the list is checked', () => {
    expect(home(rows)).toContain('<h1>ACME clients</h1>')
    expect(home(rows)).toContain('<title>ACME client list, checked daily | CertHub</title>')
  })
  test('marks quiet projects in words', () => expect(text(home(rows))).toContain('No updates since 5 Mar 2025'))
  test('labels our own product', () => expect(text(home([row({ ownedByUs: true })]))).toContain('made by us'))
})

describe('renderPage', () => {
  test('has one h1, a canonical link and a description', () => {
    const page = client(row())
    expect(page.match(/<h1/g)).toHaveLength(1)
    expect(page).toContain('<link rel="canonical" href="https://catalog.example/clients/demo/">')
    expect(page).toMatch(/<meta name="description" content="[^"]{50,}">/)
  })
  test('is closed to search engines unless the site is indexable', () => {
    const page = clientPage(row(), [row()], config)
    expect(renderPage(page, config)).not.toContain('noindex')
    expect(renderPage(page, { ...config, indexable: false })).toContain('<meta name="robots" content="noindex">')
    expect(renderPage({ ...page, index: false }, config)).toContain('noindex')
  })
  test('has no inline styles or scripts, which the security policy forbids', () => {
    expect(home([row()])).not.toMatch(/ style=|<style|<script(?! (src|type="application\/ld\+json"))| on\w+=/)
  })
})
