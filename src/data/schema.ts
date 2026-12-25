/** Checks everything people edit by hand in data/. Returns messages that name the file and the field. */
import { isDate } from '../shared/dates.ts'
import { CHALLENGES, KINDS, REPO_HOSTS, STATUSES, type Dataset, type Entry } from '../shared/types.ts'

type Obj = Record<string, unknown>
type Report = (field: string, message: string) => void

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const REPO_PATH = /^[\w.-]+(\/[\w.-]+)+$/

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isTri = (v: unknown) => v === null || typeof v === 'boolean'

function isUrl(v: unknown, allowHttp = false): boolean {
  if (typeof v !== 'string' || !URL.canParse(v)) return false
  const { protocol } = new URL(v)
  return protocol === 'https:' || (allowHttp && protocol === 'http:')
}

function fields(value: unknown, required: string[], optional: string[], at: string, report: Report): value is Obj {
  if (!isObj(value)) {
    report(at || 'file', 'must be an object')
    return false
  }
  const prefix = at ? at + '.' : ''
  for (const key of required) if (value[key] === undefined) report(prefix + key, 'is missing')
  for (const key of Object.keys(value)) {
    if (value[key] !== undefined && !required.includes(key) && !optional.includes(key)) report(at || 'file', `has unknown field ${key}`)
  }
  return true
}

function text(o: Obj, key: string, report: Report, optional = false): void {
  if (o[key] === undefined && optional) return
  if (!isText(o[key])) report(key, 'must be a non-empty string')
}

function textOrNull(o: Obj, key: string, report: Report): void {
  if (o[key] !== null && !isText(o[key])) report(key, 'must be a non-empty string or null')
}

function list(o: Obj, key: string, report: Report, check: (v: unknown) => boolean, what: string): void {
  const v = o[key]
  if (!Array.isArray(v)) return report(key, 'must be a list')
  for (const item of v) if (!check(item)) report(key, `${JSON.stringify(item)} is not ${what}`)
  if (new Set(v.map(item => JSON.stringify(item))).size !== v.length) report(key, 'has duplicates')
}

function sources(o: Obj, report: Report): void {
  if (!Array.isArray(o.sources) || o.sources.length === 0) return report('sources', 'needs at least one source')
  o.sources.forEach((s, i) => {
    const at = `sources[${i}]`
    if (!fields(s, ['url', 'checkedAt'], [], at, report)) return
    if (!isUrl(s.url, true)) report(`${at}.url`, 'must be a URL')
    if (!isDate(s.checkedAt)) report(`${at}.checkedAt`, 'must be a date YYYY-MM-DD')
  })
}

function checkEntry(e: unknown, slugs: Set<string>, topics: Set<string>, report: Report): void {
  const required = ['slug', 'name', 'kind', 'summary', 'website', 'platforms', 'language', 'license', 'challenges', 'features', 'topics', 'alternatives', 'sources']
  const optional = ['httpOnly', 'repo', 'docs', 'packages', 'wraps', 'goodFor', 'limits', 'ownedByUs', 'ignoreReleases', 'activityPath', 'manual', 'override']
  if (!fields(e, required, optional, '', report)) return

  if (typeof e.slug !== 'string' || !SLUG.test(e.slug)) report('slug', 'must be lowercase words joined by hyphens')
  for (const key of ['name', 'summary']) text(e, key, report)
  for (const key of ['wraps', 'goodFor', 'limits', 'activityPath']) text(e, key, report, true)
  for (const key of ['language', 'license']) textOrNull(e, key, report)
  for (const key of ['httpOnly', 'ownedByUs', 'ignoreReleases']) if (e[key] !== undefined && e[key] !== true) report(key, 'must be true or absent')
  if (!KINDS.includes(e.kind as never)) report('kind', `must be one of ${KINDS.join(', ')}`)
  if (!isUrl(e.website, e.httpOnly === true)) report('website', 'must be an https URL (or http with httpOnly)')
  if (e.docs !== undefined && !isUrl(e.docs, e.httpOnly === true)) report('docs', 'must be an https URL')

  list(e, 'platforms', report, isText, 'a platform name')
  list(e, 'topics', report, v => topics.has(v as string), 'a known topic')
  list(e, 'alternatives', report, v => v !== e.slug && slugs.has(v as string), 'another known slug')
  if (e.challenges !== null) {
    list(e, 'challenges', report, v => CHALLENGES.includes(v as never), 'a known challenge')
    if (Array.isArray(e.challenges) && e.challenges.length === 0) report('challenges', 'must be null when unknown, not an empty list')
  }
  if (fields(e.features, ['wildcard', 'eab', 'ari'], [], 'features', report)) {
    for (const key of ['wildcard', 'eab', 'ari']) if (!isTri(e.features[key])) report(`features.${key}`, 'must be true, false or null')
  }

  if (e.packages !== undefined) {
    if (!Array.isArray(e.packages)) report('packages', 'must be a list')
    else e.packages.forEach((p, i) => {
      if (!fields(p, ['label', 'url'], [], `packages[${i}]`, report)) return
      if (!isText(p.label)) report(`packages[${i}].label`, 'must be a non-empty string')
      if (!isUrl(p.url)) report(`packages[${i}].url`, 'must be an https URL')
    })
  }

  if (e.repo === undefined && e.manual === undefined) report('file', 'needs repo or manual')
  if (e.repo !== undefined && fields(e.repo, ['host', 'origin', 'path'], [], 'repo', report)) {
    if (!REPO_HOSTS.includes(e.repo.host as never)) report('repo.host', `must be one of ${REPO_HOSTS.join(', ')}`)
    if (!isUrl(e.repo.origin) || new URL(e.repo.origin as string).origin !== e.repo.origin) report('repo.origin', 'must be an https origin without a path')
    if (typeof e.repo.path !== 'string' || !REPO_PATH.test(e.repo.path)) report('repo.path', 'must look like owner/name')
  }
  if (e.manual !== undefined && fields(e.manual, ['lastActivity', 'evidence', 'checkedAt'], [], 'manual', report)) {
    if (!isDate(e.manual.lastActivity)) report('manual.lastActivity', 'must be a date YYYY-MM-DD')
    if (!isDate(e.manual.checkedAt)) report('manual.checkedAt', 'must be a date YYYY-MM-DD')
    if (!isUrl(e.manual.evidence, true)) report('manual.evidence', 'must be a URL')
  }
  if (e.override !== undefined && fields(e.override, ['status', 'reason', 'date'], [], 'override', report)) {
    if (!STATUSES.includes(e.override.status as never)) report('override.status', `must be one of ${STATUSES.join(', ')}`)
    if (!isText(e.override.reason)) report('override.reason', 'must be a non-empty string')
    if (!isDate(e.override.date)) report('override.date', 'must be a date YYYY-MM-DD')
  }
  sources(e, report)
}

function checkAuthority(a: unknown, report: Report): void {
  if (!fields(a, ['slug', 'name', 'website', 'directories', 'eab', 'free', 'wildcard', 'validityDays', 'notes', 'sources'], [], '', report)) return
  if (typeof a.slug !== 'string' || !SLUG.test(a.slug)) report('slug', 'must be lowercase words joined by hyphens')
  text(a, 'name', report)
  if (!isUrl(a.website)) report('website', 'must be an https URL')
  if (typeof a.notes !== 'string') report('notes', 'must be a string')
  for (const key of ['eab', 'free', 'wildcard']) if (!isTri(a[key])) report(key, 'must be true, false or null')
  if (a.validityDays !== null && !(Number.isInteger(a.validityDays) && (a.validityDays as number) > 0)) report('validityDays', 'must be a positive whole number or null')
  if (!Array.isArray(a.directories) || a.directories.length === 0) report('directories', 'needs at least one ACME directory')
  else a.directories.forEach((d, i) => {
    if (!fields(d, ['label', 'url'], [], `directories[${i}]`, report)) return
    if (!isText(d.label)) report(`directories[${i}].label`, 'must be a non-empty string')
    if (!isUrl(d.url)) report(`directories[${i}].url`, 'must be an https URL')
  })
  sources(a, report)
}

export function validateDataset(d: Dataset): string[] {
  const errors: string[] = []
  const reporter = (where: string): Report => (field, message) => void errors.push(`${where}: ${field} ${message}`)
  const slugs = new Set(d.entries.map(e => e.slug))
  const topics = new Set(d.topics.map(t => t.slug))

  const seen = new Set<string>()
  const repos = new Map<string, string>()
  for (const e of d.entries) {
    const report = reporter(`clients/${e.slug}.json`)
    checkEntry(e, slugs, topics, report)
    if (seen.has(e.slug)) report('slug', `is a duplicate slug: ${e.slug}`)
    seen.add(e.slug)
    if (isObj(e.repo)) {
      const key = `${e.repo.origin}/${e.repo.path}#${(e as Entry).activityPath ?? ''}`.toLowerCase()
      const other = repos.get(key)
      if (other !== undefined && other !== e.slug) report('repo', `is the same repo as ${other}`)
      repos.set(key, e.slug)
    }
  }

  const seenTopics = new Set<string>()
  for (const t of d.topics) {
    const report = reporter(`topics.json: ${t.slug}`)
    if (!fields(t, ['slug', 'title', 'intro'], [], '', report)) continue
    if (!SLUG.test(t.slug)) report('slug', 'must be lowercase words joined by hyphens')
    text(t, 'title', report)
    text(t, 'intro', report)
    if (seenTopics.has(t.slug)) report('slug', 'is a duplicate')
    seenTopics.add(t.slug)
  }

  const seenAuthorities = new Set<string>()
  for (const a of d.authorities) {
    const report = reporter(`authorities.json: ${a.slug}`)
    checkAuthority(a, report)
    if (seenAuthorities.has(a.slug)) report('slug', 'is a duplicate')
    seenAuthorities.add(a.slug)
  }

  for (const l of d.listedInactive) {
    const report = reporter(`listed-inactive.json: ${l.name}`)
    if (!fields(l, ['name', 'url', 'lastActivity'], [], '', report)) continue
    text(l, 'name', report)
    if (!isUrl(l.url, true)) report('url', 'must be a URL')
    if (!isDate(l.lastActivity)) report('lastActivity', 'must be a date YYYY-MM-DD')
  }
  if (!d.bots.every(isText)) errors.push('bots.json: every item must be a login or an author name')
  return errors
}
