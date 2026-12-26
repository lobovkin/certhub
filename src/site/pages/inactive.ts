import type { ListedInactive } from '../../shared/types.ts'
import { html } from '../html.ts'
import { SITE_NAME, type Page, type Row } from '../layout.ts'
import { byName, isMaintained, time } from '../parts.ts'

export function inactivePage(all: Row[], listed: ListedInactive[]): Page {
  const old = all.filter(r => !isMaintained(r)).sort(byName)
  const names = new Map(all.filter(isMaintained).map(r => [r.entry.slug, r.entry.name]))
  const small = [...listed].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
  return {
    path: '/inactive/',
    title: `ACME clients without updates for two years | ${SITE_NAME}`,
    description: 'ACME clients and libraries that are archived or have had no commit and no release for more than 24 months, with maintained projects to use instead.',
    index: old.length + small.length > 0,
    body: html`<div class="lead">
<h1>Projects no longer maintained</h1>
<p class="summary">Archived, or without a commit and a release for more than 24 months. They may still work, but nobody seems to be fixing them. If a project is updated again, it returns to the main list by itself.</p>
</div>
${old.length ? html`<section>
<h2>Better-known projects and what to use instead</h2>
<ul class="similar">${old.map(r => {
    const instead = r.entry.alternatives.filter(s => names.has(s))
    return html`<li><a href="/clients/${r.entry.slug}/">${r.entry.name}</a><span>${r.info.lastActivity ? html`Last update ${time(r.info.lastActivity)}` : 'No dated activity'}${r.activity?.archived ? ', archived' : null}${instead.length ? html`. Instead: ${instead.map((s, i) => html`${i ? ', ' : null}<a href="/clients/${s}/">${names.get(s)}</a>`)}` : null}</span></li>`
  })}</ul>
</section>` : null}
${small.length ? html`<section>
<h2>Smaller projects</h2>
<ul class="similar">${small.map(l => html`<li><a href="${l.url}">${l.name}</a><span>Last update ${time(l.lastActivity)}</span></li>`)}</ul>
</section>` : null}`,
  }
}
