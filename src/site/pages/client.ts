import type { Kind, Topic } from '../../shared/types.ts'
import { html, type Html } from '../html.ts'
import { SITE_NAME, type Page, type Row, type SiteConfig } from '../layout.ts'
import { byName, challenges, isMaintained, KIND_LABELS, orUnknown, ourLabel, scale, stars, time, tri } from '../parts.ts'

const TITLE_KINDS: Record<Kind, string> = { client: 'ACME client', server: 'server with built-in ACME', library: 'ACME library', plugin: 'ACME plugin', service: 'managed ACME service' }

function repoUrl(r: Row): string | null {
  const repo = r.entry.repo
  return repo ? `${repo.origin}/${r.activity?.movedTo ?? repo.path}` : null
}

function verdict(r: Row): Html {
  const { status, lastActivity, basis } = r.info
  const since = lastActivity ? html`no updates since ${time(lastActivity)}` : html`no dated activity found`
  if (basis === 'override') return html`<strong>${status === 'inactive' ? 'Not maintained' : 'Maintained'}</strong>, set by hand: ${r.entry.override!.reason}`
  if (status === 'inactive') return html`<strong>Not maintained</strong>, ${since}${r.activity?.archived ? '; the repository is archived' : null}`
  if (status === 'quiet') return html`<strong>Quiet</strong>, ${since}`
  if (basis === 'release' && r.entry.activityPath) return html`<strong>Active</strong>, last release of the whole product ${time(lastActivity!)}`
  return html`<strong>Active</strong>, last updated ${time(lastActivity!)}`
}

function activityBlock(r: Row, c: SiteConfig): Html {
  const { entry: e, activity: a, info } = r
  const commit = a?.lastHumanCommit ?? null
  const release = e.ignoreReleases ? null : a?.lastRelease ?? null
  const manual = a ? null : e.manual ?? null
  const main = info.status === 'quiet' ? 'ring' as const : 'dot' as const
  const marks = [
    ...(release ? [{ date: release, shape: 'bar' as const }] : []),
    ...(commit ?? manual ? [{ date: commit ?? manual!.lastActivity, shape: main }] : []),
  ]
  return html`<section class="record ${info.status}" aria-label="Maintenance">
<p class="verdict">${verdict(r)}</p>
${info.status === 'inactive' ? null : html`${scale(marks, c.today)}<p class="axis" aria-hidden="true"><span>24 months ago</span><span>12 months</span><span>today</span></p>`}
<dl class="dates">
${a ? html`<div class="commit"><dt>Last commit${e.activityPath ? ' to the ACME code' : null}</dt><dd>${commit ? time(commit) : tri(null)}</dd></div>${e.ignoreReleases ? null : html`
<div class="release"><dt>Last release${e.activityPath ? ' of the whole product' : null}</dt><dd>${release ? time(release) : 'no release entries in the repository'}</dd></div>`}` : null}
${manual ? html`<div class="commit"><dt>Last update</dt><dd>${time(manual.lastActivity)}, <a href="${manual.evidence}">evidence</a></dd></div>` : null}
<div><dt>Checked</dt><dd><span data-volatile>${time(info.checkedAt)}</span>${info.needsRecheck ? html` <span class="recheck">needs recheck</span>` : null}</dd></div>
</dl>
${e.kind === 'server' && !e.activityPath && a ? html`<p class="scope">These dates cover the whole product, not only its ACME part.</p>` : null}
</section>`
}

const MIN_SUMMARY = 80

/** Search engines get a page only when it says something of its own. */
export function isIndexable(r: Row, all: Row[]): boolean {
  const { entry: e, info } = r
  const complete = e.summary.length >= MIN_SUMMARY && e.platforms.length > 0 && e.challenges !== null
  return complete && (info.status !== 'inactive' || all.some(x => e.alternatives.includes(x.entry.slug) && isMaintained(x)))
}

export function clientPage(r: Row, all: Row[], c: SiteConfig, topics: Topic[] = []): Page {
  const e = r.entry
  const source = repoUrl(r)
  const similar = all.filter(x => e.alternatives.includes(x.entry.slug) && isMaintained(x)).sort(byName)
  const listed = topics.filter(t => e.topics.includes(t.slug))
  const fact = (term: string, value: Html) => html`<div><dt>${term}</dt><dd>${value}</dd></div>`
  return {
    path: `/clients/${e.slug}/`,
    title: `${e.name}: ${TITLE_KINDS[e.kind]}, status and features | ${SITE_NAME}`,
    description: e.summary,
    index: isIndexable(r, all),
    crumbs: [e.kind === 'library' ? { name: 'Libraries', path: '/libraries/' } : { name: 'Clients', path: '/' }, { name: e.name, path: `/clients/${e.slug}/` }],
    body: html`<div class="lead">
<h1>${e.name}</h1>${ourLabel(r)}
<p class="summary">${e.summary}</p>
<p class="links"><a class="button" href="${e.website}">Website</a>${source && source !== e.website ? html`<a href="${source}">Source code</a>` : null}${e.docs && e.docs !== e.website ? html`<a href="${e.docs}">Documentation</a>` : null}${e.packages?.map(p => html`<a href="${p.url}">${p.label}</a>`)}</p>
</div>
${activityBlock(r, c)}
<section>
<h2>Features</h2>
<dl class="facts">
${fact('Type', html`${KIND_LABELS[e.kind]}`)}
${fact('Runs on', orUnknown(e.platforms))}
${fact('Domain validation', challenges(e.challenges))}
${fact('Wildcard certificates', tri(e.features.wildcard))}
${fact('External account binding (EAB)', tri(e.features.eab))}
${fact('Renewal information (ARI)', tri(e.features.ari))}
${fact('Written in', orUnknown(e.language))}
${fact('Licence', orUnknown(e.license))}
${e.wraps ? fact('ACME client inside', html`${e.wraps}`) : null}
${stars(r) !== null ? fact('Stars', html`<span data-volatile>${stars(r)!.toLocaleString('en')}</span>`) : null}
</dl>
${e.goodFor ? html`<p><strong>Good for:</strong> ${e.goodFor}</p>` : null}
${e.limits ? html`<p><strong>Limits:</strong> ${e.limits}</p>` : null}
</section>
${listed.length ? html`<p>Listed under ${listed.map((t, i) => html`${i ? ', ' : null}<a href="/for/${t.slug}/">${t.title}</a>`)}.</p>` : null}
${similar.length ? html`<section>
<h2>${r.info.status === 'inactive' ? 'Maintained alternatives' : 'Similar projects'}</h2>
<ul class="similar">${similar.map(x => html`<li><a href="/clients/${x.entry.slug}/">${x.entry.name}</a><span>${x.entry.summary}</span></li>`)}</ul>
</section>` : null}
<section class="sources">
<h2>Sources</h2>
<ul>${e.sources.map(s => html`<li><a href="${s.url}">${s.url.replace(/^https?:\/\//, '')}</a>, read ${time(s.checkedAt)}</li>`)}</ul>
</section>`,
  }
}
