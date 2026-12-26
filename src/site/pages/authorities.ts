import type { Authority, Tri } from '../../shared/types.ts'
import { html, type Html } from '../html.ts'
import { SITE_NAME, type Page } from '../layout.ts'
import { time, tri } from '../parts.ts'

const fact = (term: string, value: Html) => html`<div><dt>${term}</dt><dd>${value}</dd></div>`
const required = (v: Tri) => (v === null ? tri(null) : html`${v ? 'required' : 'not required'}`)

function block(a: Authority): Html {
  const checked = a.sources.map(s => s.checkedAt).sort().at(-1)!
  return html`<section id="${a.slug}" class="authority">
<h2><a href="${a.website}">${a.name}</a></h2>
${a.notes ? html`<p>${a.notes}</p>` : null}
<dl class="facts">
${a.directories.map(d => fact(a.directories.length > 1 ? `Directory URL, ${d.label}` : 'Directory URL', html`<code>${d.url}</code>`))}
${fact('External account binding (EAB)', required(a.eab))}
${fact('Free of charge', tri(a.free))}
${fact('Wildcard certificates', tri(a.wildcard))}
${fact('Certificate lifetime', a.validityDays === null ? tri(null) : html`${a.validityDays} days`)}
</dl>
<p class="checked">Checked ${time(checked)} against ${a.sources.map((s, i) => html`${i ? ', ' : null}<a href="${s.url}">${new URL(s.url).host.replace(/^www\./, '')}</a>`)}</p>
</section>`
}

export function authoritiesPage(list: Authority[]): Page {
  const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name, 'en'))
  return {
    path: '/certificate-authorities/',
    title: `Certificate authorities with ACME: directory URLs and EAB | ${SITE_NAME}`,
    description: 'Public certificate authorities that issue over ACME: directory URLs to put into a client, whether an external account binding is required, price and certificate lifetime.',
    index: sorted.length > 0,
    body: html`<div class="lead">
<h1>Certificate authorities with ACME</h1>
<p class="summary">An ACME client works with any of these authorities once you give it the directory URL. We requested every URL below and got an ACME directory back.</p>
</div>
${sorted.map(block)}`,
  }
}
