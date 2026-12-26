import { html } from '../html.ts'
import { SITE_NAME, type Page, type SiteConfig } from '../layout.ts'

export function aboutPage(c: SiteConfig): Page {
  return {
    path: '/about/',
    title: `About ${SITE_NAME}`,
    description: `Who runs ${SITE_NAME}, how the site is paid for, how to reuse its data, and what happened to the former Certhub project at this address.`,
    index: true,
    body: html`<div class="lead">
<h1>About ${SITE_NAME}</h1>
<p class="summary">A catalogue of software that obtains TLS certificates over ACME, checked every day.</p>
</div>
<section>
<h2>How projects are listed</h2>
<p>Every project is listed by the same rules and in the same order. Projects cannot buy a place or a better position here. <a href="/methodology/">How we check</a></p>
<p>The site has no ads, no analytics and no cookies.</p>
</section>
<section>
<h2>Use the data</h2>
<p>The whole catalogue is available as <a href="/clients.json">one JSON file</a>. The <a href="/feed.xml">Atom feed</a> reports projects that were added, went inactive or came back.${c.repoUrl ? html` The source code and the data are <a href="${c.repoUrl}">on GitHub</a>.` : null}</p>
</section>
<section id="former-certhub">
<h2>The former Certhub project</h2>
<p>Until 2026 this address belonged to Certhub, an open source tool for managing certificates in a Git repository. That project is archived. We are not connected with it or its authors, and we do not maintain it.</p>
<p>Its code is still at <a href="https://github.com/certhub/certhub">github.com/certhub/certhub</a> and its documentation at <a href="https://certhub.readthedocs.io/">certhub.readthedocs.io</a>.</p>
</section>`,
  }
}
