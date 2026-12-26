import type { StatusInfo } from '../activity/status.ts'
import type { Activity, Entry } from '../shared/types.ts'
import { Html, html } from './html.ts'

export interface Row { entry: Entry; info: StatusInfo; activity?: Activity }
export interface SiteConfig {
  siteUrl: string
  indexable: boolean
  today: string
  /** The public repository, once there is one: corrections go there. */
  repoUrl?: string
}
export interface Crumb { name: string; path: string }
export interface Page {
  /** Starts and ends with a slash; only the 404 page is a file. */
  path: string
  title: string
  description: string
  index: boolean
  /** The way here from a main page, this page included. */
  crumbs?: Crumb[]
  /** Address of a script this page needs. */
  script?: string
  body: Html
}

export const SITE_NAME = 'CertHub'

const NAV = [['/', 'Clients'], ['/libraries/', 'Libraries'], ['/certificate-authorities/', 'Certificate authorities'], ['/methodology/', 'Methodology']] as const

function breadcrumbs(crumbs: Crumb[], c: SiteConfig): Html {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: c.siteUrl + x.path })),
  }
  // Inside a script element only "<" could end the data early.
  const json = new Html(JSON.stringify(data).replaceAll('<', '\\u003c'))
  return html`<nav class="crumbs" aria-label="Breadcrumb">${crumbs.slice(0, -1).map(x => html`<a href="${x.path}">${x.name}</a> / `)}<span aria-current="page">${crumbs.at(-1)!.name}</span></nav>
<script type="application/ld+json">${json}</script>
`
}

/** `versions` holds a content hash for each script and style file: browsers keep these files for hours. */
export function renderPage(p: Page, c: SiteConfig, versions: Record<string, string> = {}): string {
  const asset = (path: string) => versions[path] ? `${path}?v=${versions[path]}` : path
  const url = c.siteUrl + p.path
  return '<!doctype html>\n' + html`<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title}</title>
<meta name="description" content="${p.description}">
${p.index && c.indexable ? null : html`<meta name="robots" content="noindex">`}
<link rel="canonical" href="${url}">
<meta property="og:title" content="${p.title}">
<meta property="og:description" content="${p.description}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<link rel="preload" href="/assets/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('/assets/styles.css')}">
${p.script ? html`<script src="${asset(p.script)}" type="module"></script>
` : null}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<a class="wordmark" href="/">${SITE_NAME}</a>
<nav aria-label="Main">${NAV.map(([href, label]) => html`<a href="${href}"${p.path === href ? html` aria-current="page"` : null}>${label}</a>`)}</nav>
</header>
<main id="main">
${p.crumbs ? breadcrumbs(p.crumbs, c) : null}${p.body}
</main>
<footer class="site-footer">
<a href="/about/">About</a>
<a href="/about/#former-certhub">Looking for the former Certhub project?</a>
<a href="/inactive/">Projects no longer maintained</a>
<a href="/clients.json">Data as JSON</a>
<a href="/feed.xml">Feed of changes</a>
</footer>
</body>
</html>
`.value
}
