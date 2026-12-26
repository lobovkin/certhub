/** Files next to the pages: sitemap, feed, open data, robots.txt and response headers. */
import { createHash } from 'node:crypto'
import type { CatalogEvent } from '../activity/update.ts'
import type { Entry } from '../shared/types.ts'
import { escapeHtml as esc } from './html.ts'
import { SITE_NAME, type Page, type Row, type SiteConfig } from './layout.ts'

export type Lastmod = Record<string, { hash: string; lastmod: string }>

/** The activity scale, anything marked data-volatile and the order by stars change without news for the reader. */
function fingerprint(p: Page): string {
  const stable = p.body.value
    .replace(/<svg class="scale"[^]*?<\/svg>/g, '')
    .replace(/<(\w+) data-volatile>[^]*?<\/\1>/g, '')
    .replace(/ data-stars="\d*"/g, '')
  const row = /<tr[ >][^]*?<\/tr>/g
  const rows = (stable.match(row) ?? []).sort()
  return createHash('sha256').update([p.title, stable.replace(row, ''), ...rows].join('\n')).digest('hex').slice(0, 16)
}

export function updateLastmod(prev: Lastmod, pages: Page[], today: string): Lastmod {
  return Object.fromEntries([...pages].sort((a, b) => (a.path < b.path ? -1 : 1)).map(p => {
    const hash = fingerprint(p), old = prev[p.path]
    return [p.path, old?.hash === hash ? old : { hash, lastmod: today }]
  }))
}

export function sitemap(pages: Page[], lastmod: Record<string, { lastmod: string }>, c: SiteConfig): string {
  const urls = pages.filter(p => p.index).map(p => `<url><loc>${esc(c.siteUrl + p.path)}</loc><lastmod>${lastmod[p.path]!.lastmod}</lastmod></url>\n`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('')}</urlset>\n`
}

const EVENT_TEXT: Record<CatalogEvent['type'], string> = {
  added: 'was added to the list',
  inactive: 'has had no updates for 24 months, or was archived',
  revived: 'is being updated again',
}

/** Atom, the newest 50 events. */
export function feed(events: CatalogEvent[], entries: Entry[], c: SiteConfig): string {
  const names = new Map(entries.map(e => [e.slug, e.name]))
  const newest = events.filter(e => names.has(e.slug)).sort((a, b) => (a.date === b.date ? (a.slug < b.slug ? -1 : 1) : a.date < b.date ? 1 : -1)).slice(0, 50)
  const items = newest.map(e => {
    const url = `${c.siteUrl}/clients/${e.slug}/`
    return `<entry><id>${esc(`${url}#${e.type}-${e.date}`)}</id><title>${esc(`${names.get(e.slug)} ${EVENT_TEXT[e.type]}`)}</title><link href="${esc(url)}"/><updated>${e.date}T00:00:00Z</updated></entry>\n`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n<id>${esc(c.siteUrl)}/feed.xml</id>\n<title>${SITE_NAME}: changes in the list of ACME clients</title>\n<author><name>${SITE_NAME}</name></author>\n<link rel="self" href="${esc(c.siteUrl)}/feed.xml"/>\n<link href="${esc(c.siteUrl)}/"/>\n<updated>${newest[0]?.date ?? c.today}T00:00:00Z</updated>\n${items.join('')}</feed>\n`
}

export function clientsJson(rows: Row[], c: SiteConfig): string {
  const clients = rows.map(({ entry, activity, info }) => ({
    ...entry,
    page: `${c.siteUrl}/clients/${entry.slug}/`,
    status: info.status,
    lastActivity: info.lastActivity,
    checkedAt: info.checkedAt,
    stars: activity?.stars ?? null,
  }))
  return JSON.stringify({ generatedAt: c.today, clients }, null, 1) + '\n'
}

export function robots(c: SiteConfig): string {
  // A closed site stays crawlable: a crawler has to fetch a page to see its noindex.
  return 'User-agent: *\nDisallow:\n' + (c.indexable ? `\nSitemap: ${c.siteUrl}/sitemap.xml\n` : '')
}

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

export function headersFile(c: SiteConfig): string {
  const all = [
    `Content-Security-Policy: ${CSP}`,
    'Referrer-Policy: strict-origin-when-cross-origin',
    'X-Content-Type-Options: nosniff',
    ...(c.indexable ? [] : ['X-Robots-Tag: noindex']),
  ]
  const preview = c.indexable ? '\nhttps://:project.pages.dev/*\n  X-Robots-Tag: noindex\n\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n' : ''
  return `/*\n${all.map(h => `  ${h}\n`).join('')}\n/clients.json\n  Access-Control-Allow-Origin: *\n${preview}`
}
