import { KINDS, CHALLENGES, type Topic } from '../../shared/types.ts'
import { html, type Html } from '../html.ts'
import { SITE_NAME, type Page, type Row, type SiteConfig } from '../layout.ts'
import { byStars, CHALLENGE_LABELS, challenges, day, isMaintained, isPublished, KIND_LABELS, orUnknown, ourLabel, scale, stars, time } from '../parts.ts'

/** The catalogue table; topic and library pages reuse it. */
export function table(rows: Row[], c: SiteConfig, caption: string, groups?: readonly (readonly [string, Row[]])[]): Html {
  return html`<table class="catalog">
<caption class="visually-hidden">${caption}</caption>
<thead><tr>
<th scope="col">Project</th><th scope="col">Runs on</th><th scope="col">Validation</th><th scope="col" class="stars">Stars</th>
<th scope="col" class="activity-head">Last activity<span class="axis" aria-hidden="true"><span>24 months ago</span><span>12</span><span>today</span></span></th>
</tr></thead>
${(groups ?? [[null, rows] as const]).map(([name, members]) => html`<tbody>${name ? html`<tr class="group"><th scope="rowgroup" colspan="5">${name}</th></tr>` : null}${[...members].sort(byStars).map(r => tableRow(r, c))}</tbody>`)}
</table>`
}

function tableRow(r: Row, c: SiteConfig): Html {
  const { entry: e, info } = r
  const last = info.lastActivity
  const quiet = info.status === 'quiet'
  return html`
<tr data-name="${e.name.toLowerCase()}" data-kind="${e.kind}" data-platform="${e.platforms.join('|')}" data-language="${e.language ?? ''}" data-challenge="${(e.challenges ?? []).join('|')}" data-activity="${last ?? ''}" data-stars="${stars(r) ?? ''}">
<th scope="row"><a href="/clients/${e.slug}/">${e.name}</a>${ourLabel(r)}<p>${e.summary}</p></th>
<td data-label="Runs on">${orUnknown(e.platforms)}</td>
<td data-label="Validation">${challenges(e.challenges)}</td>
${starsCell(stars(r))}
<td class="activity" data-label="Last activity">${last ? html`${scale([{ date: last, shape: quiet ? 'ring' : 'dot' }], c.today)}<span class="when">${quiet ? 'No updates since ' : null}${time(last)}</span>` : orUnknown(null)}</td>
</tr>`
}

function starsCell(count: number | null): Html {
  if (count === null) return html`<td class="stars none" data-label="Stars"><span aria-hidden="true">–</span><span class="visually-hidden">no count</span></td>`
  return html`<td class="stars" data-label="Stars"><span data-volatile>${count.toLocaleString('en')}</span></td>`
}

function select(name: string, label: string, options: (readonly [string, string])[]): Html {
  return html`<label>${label}<select name="${name}"><option value="">Any</option>${options.map(([value, text]) => html`<option value="${value}">${text}</option>`)}</select></label>`
}

/** Shown by the script: without JavaScript the full list is the page. */
export function filters(rows: Row[]): Html {
  const distinct = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, 'en')).map(v => [v, v] as const)
  return html`<form class="filters" hidden role="search" aria-label="Filter projects">
<label class="query">Name or description<input type="search" name="q" autocomplete="off" spellcheck="false"></label>
${select('platform', 'Runs on', distinct(rows.flatMap(r => r.entry.platforms)))}
${select('kind', 'Type', KINDS.filter(k => rows.some(r => r.entry.kind === k)).map(k => [k, KIND_LABELS[k]] as const))}
${select('language', 'Written in', distinct(rows.flatMap(r => r.entry.language ?? [])))}
${select('challenge', 'Validation', CHALLENGES.map(x => [x, CHALLENGE_LABELS[x]] as const))}
<label>Sort by<select name="sort"><option value="stars">Stars</option><option value="name">Name</option><option value="activity">Last activity</option></select></label>
<p class="result"><span class="count" role="status" aria-live="polite"></span> <button type="button" hidden>Clear filters</button></p>
</form>`
}

/** The day of the newest check, not of the build: a failed run must not look like a fresh one. */
function lastCheck(rows: Row[], c: SiteConfig): string {
  return rows.map(r => r.activity?.checkedAt ?? '').sort().at(-1) || c.today
}

export function homePage(all: Row[], c: SiteConfig, topics: Topic[] = []): Page {
  const rows = all.filter(r => isMaintained(r) && r.entry.kind !== 'library')
  const checked = lastCheck(rows, c)
  const published = topics.filter(t => isPublished(t, all))
  return {
    path: '/',
    title: `ACME client list, checked daily | ${SITE_NAME}`,
    description: `${rows.length} ACME clients, servers and plugins with a commit or a release in the last 24 months, checked every day. Last check: ${day(checked)}.`,
    index: true,
    script: '/assets/filter.js',
    body: html`<div class="intro">
<h1>ACME clients</h1>
<p>${rows.length} projects, checked <span data-volatile>${time(checked)}</span>. A project stays on this list while it has had a commit or a release in the last 24 months. <a href="/methodology/">How we check</a></p>
</div>
${filters(rows)}
${table(rows, c, 'Maintained ACME clients')}
${published.length ? html`<section>
<h2>Clients for one system</h2>
<ul class="topics">${published.map(t => html`<li><a href="/for/${t.slug}/">${t.title}</a></li>`)}</ul>
</section>` : null}`,
  }
}
