/** GitHub through GraphQL: one request covers 20 repositories, so the daily run stays far from the API limits. */
import type { Entry } from '../shared/types.ts'
import { newestHuman, utcDate, type Author } from './bots.ts'
import { failure, moved, pathGone, pool, requestJson, type Collected, type Fetch } from './http.ts'

const ENDPOINT = 'https://api.github.com/graphql'
const BATCH = 20
const PARALLEL = 4
const MAX_PAGES = 5

interface RepoNode {
  nameWithOwner: string
  /** The ACME directory or file on the main branch; asked for only with activityPath. */
  code?: { __typename: string } | null
  isArchived: boolean
  stargazerCount: number
  releases: { nodes: { publishedAt: string | null; isDraft: boolean }[] }
  defaultBranchRef: { target: { history?: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: { committedDate: string; author: { name: string | null; user: { login: string } | null } | null }[] } } } | null
}
interface Answer {
  data?: Record<string, RepoNode | null> | null
  errors?: { type?: string; path?: (string | number)[]; message: string }[]
}

function repoQuery(alias: string, e: Entry, after?: string): string {
  const [owner, name] = e.repo!.path.split('/')
  const args = ['first: 50', e.activityPath && `path: ${JSON.stringify(e.activityPath)}`, after && `after: ${JSON.stringify(after)}`].filter(Boolean).join(', ')
  return `${alias}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
    nameWithOwner isArchived stargazerCount${e.activityPath ? ` code: object(expression: ${JSON.stringify('HEAD:' + e.activityPath)}) { __typename }` : ''}
    releases(first: 5, orderBy: {field: CREATED_AT, direction: DESC}) { nodes { publishedAt isDraft } }
    defaultBranchRef { target { ... on Commit { history(${args}) {
      pageInfo { hasNextPage endCursor } nodes { committedDate author { name user { login } } }
    } } } }
  }`
}

export async function collectGithub(entries: Entry[], bots: string[], token: string, f: Fetch = fetch): Promise<Map<string, Collected>> {
  const ask = async (queries: string[]) => await requestJson(f, ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: `query { ${queries.join('\n')} }` }),
  }) as Answer

  const read = async (e: Entry, alias: string, first: Answer): Promise<Collected> => {
    let answer = first
    for (let page = 1; ; page++) {
      const node = answer.data?.[alias]
      const error = answer.errors?.find(x => x.path?.[0] === alias) ?? answer.errors?.find(x => !x.path)
      if (error?.type === 'NOT_FOUND' && error.path?.length === 1) return { kind: 'not-found' }
      if (error || !node) return { kind: 'error', message: error?.message ?? 'GitHub sent no answer for this repository' }

      const history = node.defaultBranchRef?.target.history
      if (e.activityPath && page === 1 && (node.code === null || !history?.nodes.length)) return pathGone(e.activityPath)
      const authors = (c: { author: { name: string | null; user: { login: string } | null } | null }): Author[] => [{ name: c.author?.name, login: c.author?.user?.login }]
      const lastHumanCommit = newestHuman((history?.nodes ?? []).map(c => ({ date: c.committedDate, authors: authors(c) })), bots)
      if (lastHumanCommit === null && history?.pageInfo.hasNextPage && page < MAX_PAGES) {
        answer = await ask([repoQuery(alias, e, history.pageInfo.endCursor)])
        continue
      }
      const release = node.releases.nodes.find(r => !r.isDraft && r.publishedAt)
      return {
        kind: 'ok',
        data: { archived: node.isArchived, lastHumanCommit, lastRelease: release ? utcDate(release.publishedAt!) : null, stars: node.stargazerCount, ...moved(e.repo!.path, node.nameWithOwner) },
      }
    }
  }

  const batches = Array.from({ length: Math.ceil(entries.length / BATCH) }, (_, i) => entries.slice(i * BATCH, (i + 1) * BATCH))
  const results = await pool(batches, PARALLEL, async batch => {
    try {
      const answer = await ask(batch.map((e, i) => repoQuery(`r${i}`, e)))
      return await Promise.all(batch.map((e, i) => read(e, `r${i}`, answer).catch(failure)))
    } catch (error) {
      return batch.map(() => failure(error))
    }
  })
  return new Map(entries.map((e, i) => [e.slug, results[Math.floor(i / BATCH)]![i % BATCH]!]))
}
