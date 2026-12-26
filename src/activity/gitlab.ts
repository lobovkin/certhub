import type { Entry } from '../shared/types.ts'
import { newestHuman, utcDate } from './bots.ts'
import { exists, failure, HttpError, moved, pathGone, requestJson, type Collected, type Fetch } from './http.ts'

export async function collectGitlab(e: Entry, bots: string[], f: Fetch = fetch): Promise<Collected> {
  const { origin, path } = e.repo!
  const api = `${origin}/api/v4/projects/${encodeURIComponent(path)}`
  try {
    const project = await requestJson(f, api) as { path_with_namespace: string; archived: boolean; star_count?: number }
    const limit = e.activityPath ? `&path=${encodeURIComponent(e.activityPath)}` : ''
    const commits = await requestJson(f, `${api}/repository/commits?per_page=100${limit}`).catch(hideNotFound) as { committed_date: string; author_name: string }[]
    if (e.activityPath) {
      const code = encodeURIComponent(e.activityPath)
      const present = await exists(f, `${api}/repository/tree?per_page=1&path=${code}`) || await exists(f, `${api}/repository/files/${code}?ref=HEAD`)
      if (!present || !commits.length) return pathGone(e.activityPath)
    }
    const releases = await requestJson(f, `${api}/releases?per_page=1`).catch(hideNotFound) as { released_at: string }[]
    return {
      kind: 'ok',
      data: {
        archived: project.archived,
        lastHumanCommit: newestHuman(commits.map(c => ({ date: c.committed_date, authors: [{ name: c.author_name }] })), bots),
        lastRelease: releases[0] ? utcDate(releases[0].released_at) : null,
        stars: project.star_count ?? null,
        ...moved(path, project.path_with_namespace),
      },
    }
  } catch (error) {
    return error instanceof HttpError && error.status === 404 ? { kind: 'not-found' } : failure(error)
  }
}

/** The project exists, so a 404 further down is a fault, not a missing project. */
export function hideNotFound(error: unknown): never {
  throw error instanceof HttpError ? new Error(error.message) : error
}
