import { html } from '../html.ts'
import { SITE_NAME, type Page, type Row, type SiteConfig } from '../layout.ts'
import { isMaintained } from '../parts.ts'
import { table } from './home.ts'

export function librariesPage(all: Row[], c: SiteConfig): Page {
  const rows = all.filter(r => r.entry.kind === 'library' && isMaintained(r))
  const languages = [...new Set(rows.map(r => r.entry.language ?? 'Language not confirmed'))].sort((a, b) => a.localeCompare(b, 'en'))
  return {
    path: '/libraries/',
    title: `ACME client libraries by programming language | ${SITE_NAME}`,
    description: `${rows.length} ACME libraries for ${languages.slice(0, 6).join(', ')} and other languages, with supported validation methods and the date of the last update.`,
    index: rows.length > 0,
    body: html`<div class="lead">
<h1>ACME libraries</h1>
<p class="summary">For programs that request certificates themselves. A library stays on this list while it has had a commit or a release in the last 24 months.</p>
</div>
${table(rows, c, 'ACME libraries by language', languages.map(l => [l, rows.filter(r => (r.entry.language ?? 'Language not confirmed') === l)] as const))}`,
  }
}
