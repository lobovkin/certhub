import type { Topic } from '../../shared/types.ts'
import { html } from '../html.ts'
import { SITE_NAME, type Page, type Row, type SiteConfig } from '../layout.ts'
import { isPublished, topicRows } from '../parts.ts'
import { table } from './home.ts'

export function topicPage(t: Topic, all: Row[], c: SiteConfig): Page {
  const rows = topicRows(t, all)
  return {
    path: `/for/${t.slug}/`,
    title: `${t.title} | ${SITE_NAME}`,
    description: `${t.intro} ${rows.length} projects with an update in the last 24 months.`,
    index: isPublished(t, all),
    crumbs: [{ name: 'Clients', path: '/' }, { name: t.title, path: `/for/${t.slug}/` }],
    body: html`<div class="lead">
<h1>${t.title}</h1>
<p class="summary">${t.intro}</p>
</div>
${table(rows, c, t.title)}`,
  }
}
