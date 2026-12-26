import { html } from '../html.ts'
import { SITE_NAME, type Page, type SiteConfig } from '../layout.ts'

export function aboutPage(c: SiteConfig): Page {
  return {
    path: '/about/',
    title: `About ${SITE_NAME}`,
    description: `What ${SITE_NAME} is, how projects get their place in the list, and how to reuse the catalogue data in JSON or as a feed.`,
    index: true,
    body: html`<div class="intro">
<h1>About ${SITE_NAME}</h1>
<p>A catalogue of software that obtains TLS certificates over ACME, checked every day.</p>
</div>
<section>
<h2>How projects are listed</h2>
<p>Every project is listed by the same rules and in the same order. Projects cannot buy a place or a better position here. <a href="/methodology/">How we check</a></p>
<p>The site has no ads, no analytics and no cookies.</p>
</section>
<section>
<h2>Use the data</h2>
<p>The whole catalogue is available as <a href="/clients.json">one JSON file</a>. The <a href="/feed.xml">Atom feed</a> reports projects that were added, went inactive or came back.${c.repoUrl ? html` The source code and the data are <a href="${c.repoUrl}">on GitHub</a>.` : null}</p>
</section>`,
  }
}
