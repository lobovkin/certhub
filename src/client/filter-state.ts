/** What the filters hold and how it is written in the address. No DOM here. */
export const FIELDS = ['platform', 'kind', 'language', 'challenge'] as const
/** The first one is the default: the page is built in this order, and the address leaves it out. */
export const SORTS = ['stars', 'name', 'activity'] as const
export const DEFAULT_SORT = SORTS[0]

export type Field = (typeof FIELDS)[number]
export type FilterState = Record<Field, string> & { q: string; sort: (typeof SORTS)[number] }

export interface RowFacts { text: string; platform: string[]; kind: string; language: string; challenge: string[] }

export function parseState(search: string): FilterState {
  const p = new URLSearchParams(search)
  const get = (key: string) => p.get(key) ?? ''
  return { q: get('q'), platform: get('platform'), kind: get('kind'), language: get('language'), challenge: get('challenge'), sort: SORTS.find(s => s === get('sort')) ?? DEFAULT_SORT }
}

export function toSearch(s: FilterState): string {
  const p = new URLSearchParams()
  for (const key of ['q', ...FIELDS] as const) if (s[key]) p.set(key, s[key])
  if (s.sort !== DEFAULT_SORT) p.set('sort', s.sort)
  const text = p.toString()
  return text && '?' + text
}

export function matches(row: RowFacts, s: FilterState): boolean {
  return s.q.toLowerCase().split(/\s+/).every(word => row.text.includes(word))
    && (!s.platform || row.platform.includes(s.platform))
    && (!s.kind || row.kind === s.kind)
    && (!s.language || row.language === s.language)
    && (!s.challenge || row.challenge.includes(s.challenge))
}
