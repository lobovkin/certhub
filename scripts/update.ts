/**
 * Daily update: node scripts/update.ts [--confirm]
 * Reads the forges and rewrites data/activity.json and data/events.json.
 * Exit code 3: the answers look faulty, nothing was written. Alerts go to update-report.md.
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { collectGitea } from '../src/activity/gitea.ts'
import { collectGithub } from '../src/activity/github.ts'
import { collectGitlab } from '../src/activity/gitlab.ts'
import { pool, type Collected } from '../src/activity/http.ts'
import { applyUpdate, type CatalogEvent } from '../src/activity/update.ts'
import { loadDataset } from '../src/data/load.ts'

const token = process.env.GITHUB_TOKEN
if (!token) {
  console.error('GITHUB_TOKEN is required')
  process.exit(1)
}

const REPORT = 'update-report.md'
const today = new Date().toISOString().slice(0, 10)
const dataset = loadDataset()
const past = JSON.parse(readFileSync('data/events.json', 'utf8')) as CatalogEvent[]
const on = (host: string) => dataset.entries.filter(e => e.repo?.host === host)

const [github, others] = await Promise.all([
  collectGithub(on('github'), dataset.bots, token),
  pool([...on('gitlab'), ...on('gitea')], 4, async (e): Promise<[string, Collected]> =>
    [e.slug, await (e.repo!.host === 'gitlab' ? collectGitlab : collectGitea)(e, dataset.bots)]),
])
const result = applyUpdate(dataset, new Map([...github, ...others]), past, today, { confirm: process.argv.includes('--confirm') })

rmSync(REPORT, { force: true })
if (result.alerts.length) {
  writeFileSync(REPORT, result.alerts.map(a => `- ${a}\n`).join(''))
  console.warn(result.alerts.join('\n'))
}
if (result.blocked) {
  console.error('Stopped: the answers look faulty, nothing was written. Run with --confirm if the change is real.')
  process.exit(3)
}

const sorted = Object.fromEntries(Object.entries(result.activity).sort(([a], [b]) => (a < b ? -1 : 1)))
writeFileSync('data/activity.json', JSON.stringify(sorted, null, 2) + '\n')
writeFileSync('data/events.json', JSON.stringify(result.events, null, 2) + '\n')
console.log(`Checked ${github.size + others.length} projects, ${result.changed.length} changed status`)
