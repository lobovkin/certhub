import { html } from '../html.ts'
import { SITE_NAME, type Page } from '../layout.ts'

/** Written to /404.html, the file Cloudflare Pages serves for unknown addresses. */
export const notFoundPage: Page = {
  path: '/404.html',
  title: `Page not found | ${SITE_NAME}`,
  description: 'There is no page at this address.',
  index: false,
  body: html`<div class="lead">
<h1>Page not found</h1>
<p class="summary">There is no page at this address. The former Certhub project has moved out: <a href="/about/#former-certhub">where to find it</a>.</p>
<p class="links"><a class="button" href="/">All ACME clients</a></p>
</div>`,
}
