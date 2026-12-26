/** Looks for ACME projects we have not decided on, and for listed ones that came back: node scripts/discover.ts */
import { readFileSync } from 'node:fs'
import { pool, requestJson } from '../src/activity/http.ts'
import { QUIET_MONTHS } from '../src/activity/status.ts'
import { loadDataset } from '../src/data/load.ts'
import { monthsBefore } from '../src/shared/dates.ts'

const TOPICS = ['acme', 'acme-client', 'acme-protocol', 'letsencrypt']
const MIN_STARS = 20
const PAGES = 3

const key = (url: string) => url.toLowerCase().replace(/\/+$/, '')

export function newCandidates(found: { url: string; stars: number }[], known: string[]): string[] {
  const seen = new Set(known.map(key))
  return [...found].sort((a, b) => b.stars - a.stars).filter(f => {
    if (f.stars < MIN_STARS || seen.has(key(f.url))) return false
    seen.add(key(f.url))
    return true
  }).map(f => f.url)
}

if (import.meta.main) {
  const token = process.env.GITHUB_TOKEN
  if (!token) {
    console.error('GITHUB_TOKEN is required')
    process.exit(1)
  }
  const get = (path: string) => requestJson(fetch, `https://api.github.com/${path}`, { headers: { Authorization: `Bearer ${token}` } })
  const since = monthsBefore(new Date().toISOString().slice(0, 10), QUIET_MONTHS)
  const d = loadDataset()

  const searches = TOPICS.flatMap(topic => Array.from({ length: PAGES }, (_, i) =>
    `search/repositories?q=${encodeURIComponent(`topic:${topic} stars:>=${MIN_STARS} archived:false pushed:>=${since}`)}&sort=stars&per_page=100&page=${i + 1}`))
  const answers = await pool(searches, 2, get) as { items: { html_url: string; stargazers_count: number }[] }[]
  const decided = JSON.parse(readFileSync('data/candidates.json', 'utf8')) as { url: string }[]
  const known = [
    ...decided.map(c => c.url), ...d.listedInactive.map(l => l.url),
    ...d.entries.flatMap(e => e.repo ? [`${e.repo.origin}/${e.repo.path}`, `${e.repo.origin}/${d.activity[e.slug]?.movedTo ?? e.repo.path}`] : []),
  ]
  const fresh = newCandidates(answers.flatMap(a => a.items.map(i => ({ url: i.html_url, stars: i.stargazers_count }))), known)

  const repos = d.listedInactive.flatMap(l => l.url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)/)?.slice(1, 2) ?? [])
  const states = await pool(repos, 4, async path => {
    try {
      return await get(`repos/${path}`) as { html_url: string; archived: boolean; pushed_at: string }
    } catch {
      return null
    }
  })
  const back = states.filter(s => s && !s.archived && s.pushed_at.slice(0, 10) >= since).map(s => s!.html_url)

  if (fresh.length) console.log(`### New repositories to decide on\n\n${fresh.map(u => `- [ ] ${u}\n`).join('')}`)
  if (back.length) console.log(`### Listed as inactive, but with new commits\n\n${back.map(u => `- [ ] ${u}\n`).join('')}`)
}
