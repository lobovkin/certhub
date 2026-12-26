/** Gitea and Forgejo, including Codeberg. */
import type { Entry } from '../shared/types.ts'
import { newestHuman, utcDate } from './bots.ts'
import { hideNotFound } from './gitlab.ts'
import { exists, failure, HttpError, moved, pathGone, requestJson, type Collected, type Fetch } from './http.ts'

interface Commit { commit: { author: { name: string }; committer: { date: string } }; author: { login: string } | null }

export async function collectGitea(e: Entry, bots: string[], f: Fetch = fetch): Promise<Collected> {
  const { origin, path } = e.repo!
  const api = `${origin}/api/v1/repos/${path}`
  try {
    const repo = await requestJson(f, api) as { full_name: string; archived: boolean; stars_count?: number }
    const limit = e.activityPath ? `&path=${encodeURIComponent(e.activityPath)}` : ''
    const commits = await requestJson(f, `${api}/commits?limit=50&stat=false&verification=false&files=false${limit}`).catch(hideNotFound) as Commit[]
    if (e.activityPath && (!commits.length || !await exists(f, `${api}/contents/${encodeURI(e.activityPath)}`))) return pathGone(e.activityPath)
    const releases = await requestJson(f, `${api}/releases?limit=5`).catch(hideNotFound) as { draft: boolean; published_at: string }[]
    const release = releases.find(r => !r.draft)
    return {
      kind: 'ok',
      data: {
        archived: repo.archived,
        lastHumanCommit: newestHuman(commits.map(c => ({ date: c.commit.committer.date, authors: [{ name: c.commit.author.name, login: c.author?.login }] })), bots),
        lastRelease: release ? utcDate(release.published_at) : null,
        stars: repo.stars_count ?? null,
        ...moved(path, repo.full_name),
      },
    }
  } catch (error) {
    return error instanceof HttpError && error.status === 404 ? { kind: 'not-found' } : failure(error)
  }
}
