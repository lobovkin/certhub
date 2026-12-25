import type { Activity, Dataset, Entry } from '../../src/shared/types.ts'

export function entry(over: Partial<Entry> = {}): Entry {
  const slug = over.slug ?? 'demo'
  return {
    slug,
    name: 'Demo',
    kind: 'client',
    summary: 'A small command-line client that gets certificates and renews them from a daily cron job.',
    website: `https://${slug}.example.com/`,
    repo: { host: 'github', origin: 'https://github.com', path: `demo/${slug}` },
    platforms: ['Linux'],
    language: 'Go',
    license: 'MIT',
    challenges: ['http-01'],
    features: { wildcard: null, eab: null, ari: null },
    topics: [],
    alternatives: [],
    sources: [{ url: 'https://demo.example.com/docs', checkedAt: '2026-12-20' }],
    ...over,
  }
}

export function activity(over: Partial<Activity> = {}): Activity {
  return { archived: false, lastHumanCommit: '2026-12-01', lastRelease: null, stars: 10, checkedAt: '2026-12-24', notFoundStreak: 0, ...over }
}

export function dataset(entries: Entry[], over: Partial<Dataset> = {}): Dataset {
  return { entries, topics: [], authorities: [], activity: {}, bots: [], listedInactive: [], ...over }
}
