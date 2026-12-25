import { addDays } from '../shared/dates.ts'

export interface Author { login?: string | null; name?: string | null }

/** Bots either carry the forge's [bot] suffix or run under an ordinary account listed in data/bots.json. */
export function isBot(author: Author, bots: string[]): boolean {
  const listed = new Set(bots.map(b => b.toLowerCase()))
  return [author.login, author.name].some(n => typeof n === 'string' && (n.toLowerCase().endsWith('[bot]') || listed.has(n.toLowerCase())))
}

/** Commits come newest first. Returns the UTC date of the first one a person made, skipping dates from a broken clock. */
export function newestHuman(commits: { date: string; authors: Author[] }[], bots: string[]): string | null {
  const latest = addDays(utcDate(new Date().toISOString()), 1)
  const commit = commits.find(c => utcDate(c.date) <= latest && !c.authors.some(a => isBot(a, bots)))
  return commit ? utcDate(commit.date) : null
}

export function utcDate(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10)
}
