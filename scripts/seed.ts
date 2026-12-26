/**
 * Adds new candidates from the Let's Encrypt list: node scripts/seed.ts <clients.json>
 * Decisions already made in data/candidates.json are kept.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

export type Origin = 'letsencrypt' | 'acmeclients' | 'manual'
export interface Candidate {
  name: string
  url: string
  from: Origin[]
  decision: 'include' | 'exclude' | 'listed-inactive' | null
  reason: string
  slug?: string
}
interface Listed { name: string; url?: string; library_url?: string }

const FILE = 'data/candidates.json'
const ACMECLIENTS: [string, string][] = [
  ['acme.sh', 'https://github.com/acmesh-official/acme.sh'], ['Caddy', 'https://github.com/caddyserver/caddy'], ['cert-manager', 'https://github.com/cert-manager/cert-manager'],
  ['Certbot', 'https://github.com/certbot/certbot'], ['Certify The Web (Windows)', 'https://certifytheweb.com'], ['CertSage', 'https://certsage.com'], ['GetSSL', 'https://github.com/srvrco/getssl'],
  ['Lego', 'https://github.com/go-acme/lego'], ['Posh-ACME', 'https://github.com/rmbolger/Posh-ACME'], ['Step CLI', 'https://smallstep.com/cli/'], ['Traefik', 'https://github.com/traefik/traefik'], ['simple-acme', 'https://github.com/simple-acme/simple-acme'],
]

const urlKey = (url: string) => url.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '')
const nameKey = (name: string) => name.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '')

export function merge(known: Candidate[], found: { name: string; url: string; from: Origin }[]): Candidate[] {
  const all = known.map(c => ({ ...c, from: [...c.from] }))
  for (const f of found) {
    const same = all.find(c => urlKey(c.url) === urlKey(f.url) || nameKey(c.name) === nameKey(f.name))
    if (!same) all.push({ name: f.name, url: f.url, from: [f.from], decision: null, reason: '' })
    else if (!same.from.includes(f.from)) same.from.push(f.from)
  }
  return all.sort((a, b) => (nameKey(a.name) < nameKey(b.name) ? -1 : 1))
}

if (import.meta.main) {
  const source = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as { list: Listed[]; projects: Listed[] }
  const known = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) as Candidate[] : []
  const merged = merge(known, [
    ...ACMECLIENTS.map(([name, url]) => ({ name, url, from: 'acmeclients' as const })),
    ...[...source.list, ...source.projects].map(x => ({ name: x.name, url: (x.url ?? x.library_url)!, from: 'letsencrypt' as const })),
  ])
  writeFileSync(FILE, JSON.stringify(merged, null, 2) + '\n')
  console.log(`${merged.length} candidates, ${merged.filter(c => !c.decision).length} without a decision`)
}
