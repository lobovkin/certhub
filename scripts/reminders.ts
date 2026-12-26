/** Lists facts that a person checked more than six months ago: node scripts/reminders.ts */
import { RECHECK_MONTHS } from '../src/activity/status.ts'
import { loadDataset } from '../src/data/load.ts'
import { monthsBefore } from '../src/shared/dates.ts'
import type { Dataset } from '../src/shared/types.ts'

export function dueReminders(d: Dataset, today: string): string[] {
  const limit = monthsBefore(today, RECHECK_MONTHS)
  const projects = d.entries
    .filter(e => e.manual && e.manual.checkedAt < limit)
    .map(e => `${e.name} (\`data/clients/${e.slug}.json\`), checked ${e.manual!.checkedAt}: ${e.manual!.evidence}`)
  const authorities = d.authorities.flatMap(a => {
    const newest = a.sources.map(s => s.checkedAt).sort().at(-1)!
    return newest < limit ? [`${a.name} (\`data/authorities.json\`), checked ${newest}: ${a.website}`] : []
  })
  return [...projects, ...authorities]
}

if (import.meta.main) {
  const due = dueReminders(loadDataset(), new Date().toISOString().slice(0, 10))
  if (due.length) console.log(`### Check again by hand\n\n${due.map(line => `- [ ] ${line}\n`).join('')}`)
}
