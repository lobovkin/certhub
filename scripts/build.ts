/**
 * Static build into dist/: node scripts/build.ts [--save-lastmod]
 * SITE_URL, INDEXABLE, BUILD_DATE and REPO_URL come from the environment.
 * --save-lastmod keeps the page dates in data/lastmod.json; only the daily job uses it.
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { statusOf } from '../src/activity/status.ts'
import type { CatalogEvent } from '../src/activity/update.ts'
import { loadDataset } from '../src/data/load.ts'
import { loadConfig } from '../src/shared/config.ts'
import type { Dataset } from '../src/shared/types.ts'
import { renderPage, type Page, type Row, type SiteConfig } from '../src/site/layout.ts'
import { clientsJson, feed, headersFile, robots, sitemap, updateLastmod, type Lastmod } from '../src/site/outputs.ts'
import { aboutPage } from '../src/site/pages/about.ts'
import { authoritiesPage } from '../src/site/pages/authorities.ts'
import { clientPage } from '../src/site/pages/client.ts'
import { homePage } from '../src/site/pages/home.ts'
import { inactivePage } from '../src/site/pages/inactive.ts'
import { librariesPage } from '../src/site/pages/libraries.ts'
import { methodologyPage } from '../src/site/pages/methodology.ts'
import { notFoundPage } from '../src/site/pages/not-found.ts'
import { topicPage } from '../src/site/pages/topic.ts'

const FONT = '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2'

/** A pull request may add projects the daily job has not read yet; more than this means that activity.json is damaged. */
const MAX_UNREAD = 10

interface History { events: CatalogEvent[]; lastmod: Lastmod }

export async function buildSite(out: string, c: SiteConfig, d: Dataset, past: History = { events: [], lastmod: {} }): Promise<{ pages: Page[]; lastmod: Lastmod }> {
  const unread = d.entries.filter(e => !d.activity[e.slug] && !e.manual && !e.override)
  if (unread.length > MAX_UNREAD) throw new Error(`${unread.length} projects have no activity data, run the update first`)
  if (unread.length) console.warn(`Left out until the next update: ${unread.map(e => e.slug).join(', ')}`)
  const rows: Row[] = d.entries.filter(e => !unread.includes(e)).map(entry => ({ entry, activity: d.activity[entry.slug], info: statusOf(entry, d.activity[entry.slug], c.today) }))
  const pages = [
    homePage(rows, c, d.topics), librariesPage(rows, c), authoritiesPage(d.authorities), inactivePage(rows, d.listedInactive), methodologyPage(c), aboutPage(c),
    ...d.topics.map(t => topicPage(t, rows, c)), ...rows.map(r => clientPage(r, rows, c, d.topics)),
  ]
  const lastmod = updateLastmod(past.lastmod, pages, c.today)

  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'assets'), { recursive: true })
  await build({ entryPoints: ['src/site/styles.css'], outfile: join(out, 'assets/styles.css'), bundle: true, minify: true, external: ['/assets/*'], logLevel: 'warning' })
  await build({ entryPoints: ['src/client/filter.ts'], outfile: join(out, 'assets/filter.js'), bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning' })
  copyFileSync(fileURLToPath(import.meta.resolve(FONT)), join(out, 'assets/archivo.woff2'))
  const versions = Object.fromEntries(['/assets/styles.css', '/assets/filter.js'].map(path => [path, createHash('sha256').update(readFileSync(join(out, path))).digest('hex').slice(0, 10)]))
  for (const page of [...pages, notFoundPage]) {
    const file = join(out, page.path.endsWith('/') ? page.path + 'index.html' : page.path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, renderPage(page, c, versions))
  }
  const files = { 'clients.json': clientsJson(rows, c), 'feed.xml': feed(past.events, d.entries, c), 'robots.txt': robots(c), _headers: headersFile(c), ...(c.indexable ? { 'sitemap.xml': sitemap(pages, lastmod, c) } : {}) }
  for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text)
  return { pages, lastmod }
}

if (import.meta.main) {
  const LASTMOD = 'data/lastmod.json'
  const read = (file: string, empty: unknown) => existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as unknown : empty
  const past: History = { events: read('data/events.json', []) as CatalogEvent[], lastmod: read(LASTMOD, {}) as Lastmod }
  const { pages, lastmod } = await buildSite('dist', loadConfig(process.env), loadDataset(), past)
  if (process.argv.includes('--save-lastmod')) writeFileSync(LASTMOD, JSON.stringify(lastmod, null, 1) + '\n')
  console.log(`Built ${pages.length} pages in dist/`)
}
