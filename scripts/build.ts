/** Static build into dist/. SITE_URL, INDEXABLE and BUILD_DATE come from the environment. */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { statusOf } from '../src/activity/status.ts'
import { loadDataset } from '../src/data/load.ts'
import { renderPage, type Page, type Row, type SiteConfig } from '../src/site/layout.ts'
import { clientPage } from '../src/site/pages/client.ts'
import { homePage } from '../src/site/pages/home.ts'

const FONT = '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2'

export async function buildSite(out: string, c: SiteConfig): Promise<Page[]> {
  const d = loadDataset()
  const rows: Row[] = d.entries.map(entry => ({ entry, activity: d.activity[entry.slug], info: statusOf(entry, d.activity[entry.slug], c.today) }))
  const pages = [homePage(rows, c), ...rows.map(r => clientPage(r, rows, c))]

  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'assets'), { recursive: true })
  for (const page of pages) {
    const file = join(out, page.path, 'index.html')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, renderPage(page, c))
  }
  await build({ entryPoints: ['src/site/styles.css'], outfile: join(out, 'assets/styles.css'), bundle: true, minify: true, external: ['/assets/*'], logLevel: 'warning' })
  copyFileSync(fileURLToPath(import.meta.resolve(FONT)), join(out, 'assets/archivo.woff2'))
  return pages
}

if (import.meta.main) {
  const today = process.env.BUILD_DATE ?? new Date().toISOString().slice(0, 10)
  const pages = await buildSite('dist', { siteUrl: process.env.SITE_URL ?? 'http://localhost:8080', indexable: process.env.INDEXABLE === 'true', today })
  console.log(`Built ${pages.length} pages in dist/`)
}
