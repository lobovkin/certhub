import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { Dataset, Entry } from '../shared/types.ts'
import { validateDataset } from './schema.ts'

/** Reads and checks data/. Throws one Error that lists every problem. */
export function loadDataset(dir = 'data'): Dataset {
  const errors: string[] = []
  const read = <T>(file: string, fallback: T): T => {
    try {
      return JSON.parse(readFileSync(join(dir, file), 'utf8')) as T
    } catch (error) {
      errors.push(`${file}: ${(error as Error).message}`)
      return fallback
    }
  }

  const entries: Entry[] = []
  for (const name of readdirSync(join(dir, 'clients')).filter(f => f.endsWith('.json')).sort()) {
    const file = `clients/${name}`
    const e = read<Entry | null>(file, null)
    if (e === null) continue
    if (e.slug !== basename(name, '.json')) errors.push(`${file}: slug must match the file name`)
    entries.push(e)
  }
  const dataset: Dataset = {
    entries: entries.sort((a, b) => (a.slug < b.slug ? -1 : 1)),
    topics: read('topics.json', []),
    authorities: read('authorities.json', []),
    activity: read('activity.json', {}),
    bots: read('bots.json', []),
    listedInactive: read('listed-inactive.json', []),
  }
  errors.push(...validateDataset(dataset))
  if (errors.length) throw new Error('Data errors:\n' + errors.join('\n'))
  return dataset
}
