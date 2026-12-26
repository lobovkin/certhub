import { describe, expect, test } from 'vitest'
import { isBot, newestHuman } from '../../src/activity/bots.ts'
import { collectGitea } from '../../src/activity/gitea.ts'
import { collectGithub } from '../../src/activity/github.ts'
import { collectGitlab } from '../../src/activity/gitlab.ts'
import type { Fetch } from '../../src/activity/http.ts'
import { entry } from '../fixtures/data.ts'

/** A forge that answers from a list of [URL or body pattern, response]. Unmatched requests fail the test. */
function forge(routes: [RegExp, () => Response | Promise<Response>][]) {
  const requests: string[] = []
  const fetch: Fetch = async (input, init) => {
    const text = `${String(input)} ${typeof init?.body === 'string' ? init.body : ''}`
    requests.push(text)
    const route = routes.find(([pattern]) => pattern.test(text))
    if (!route) throw new Error('Unexpected request: ' + text)
    return route[1]()
  }
  return { fetch, requests }
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('isBot', () => {
  test.each([
    [{ name: 'dependabot[bot]', login: null }, true],
    [{ name: 'Renovate', login: 'renovate[bot]' }, true],
    [{ name: 'LSIO', login: 'linuxserver-ci' }, true],
    [{ name: 'Chai Bot', login: null }, true],
    [{ name: 'Abbott', login: 'abbott' }, false],
    [{ name: null, login: null }, false],
  ])('%j → %s', (author, expected) => expect(isBot(author, ['LinuxServer-CI', 'Chai Bot'])).toBe(expected))
})

describe('newestHuman', () => {
  test('a commit dated in the future does not hide the real one', () => {
    const authors = [{ name: 'Ann' }]
    expect(newestHuman([{ date: '2099-01-01T00:00:00Z', authors }, { date: '2026-06-01T00:00:00Z', authors }], [])).toBe('2026-06-01')
  })
})

describe('collectGithub', () => {
  const commit = (committedDate: string, login: string | null, name = login) => ({ committedDate, author: { name, user: login ? { login } : null } })
  const repo = (nodes: unknown[], over = {}, hasNextPage = false) => ({
    nameWithOwner: 'demo/demo', isArchived: false, stargazerCount: 7,
    releases: { nodes: [{ publishedAt: '2026-11-02T10:00:00Z', isDraft: false }] },
    defaultBranchRef: { target: { history: { pageInfo: { hasNextPage, endCursor: 'next' }, nodes } } }, ...over,
  })
  const run = (body: unknown, entries = [entry()], status = 200) => collectGithub(entries, [], 'token', forge([[/graphql/, () => json(body, status)]]).fetch)

  test('takes the newest commit made by a person', async () => {
    const got = await run({ data: { r0: repo([commit('2026-12-20T00:00:00Z', null, 'dependabot[bot]'), commit('2026-10-01T23:30:00Z', 'ann')]) } })
    expect(got.get('demo')).toEqual({ kind: 'ok', data: { archived: false, lastHumanCommit: '2026-10-01', lastRelease: '2026-11-02', stars: 7 } })
  })
  test('reads further pages when a whole page is bots', async () => {
    const f = forge([
      [/after: ?\\?"next/, () => json({ data: { r0: repo([commit('2025-01-05T00:00:00Z', 'ann')]) } })],
      [/graphql/, () => json({ data: { r0: repo([commit('2026-12-20T00:00:00Z', null, 'x[bot]')], {}, true) } })],
    ])
    expect((await collectGithub([entry()], [], 'token', f.fetch)).get('demo')).toMatchObject({ data: { lastHumanCommit: '2025-01-05' } })
    expect(f.requests).toHaveLength(2)
  })
  test('follows a renamed repository', async () => {
    const got = await run({ data: { r0: repo([commit('2026-12-20T00:00:00Z', 'ann')], { nameWithOwner: 'new/home' }) } })
    expect(got.get('demo')).toMatchObject({ kind: 'ok', data: { movedTo: 'new/home' } })
  })
  test('a change of letter case is not a move', async () => {
    const got = await run({ data: { r0: repo([commit('2026-12-20T00:00:00Z', 'ann')], { nameWithOwner: 'Demo/DEMO' }) } })
    expect(got.get('demo')).not.toHaveProperty('data.movedTo')
  })
  test('one missing repository does not affect the others', async () => {
    const got = await run(
      { data: { r0: null, r1: repo([commit('2026-12-20T00:00:00Z', 'ann')], { nameWithOwner: 'demo/b' }) }, errors: [{ type: 'NOT_FOUND', path: ['r0'], message: 'Could not resolve' }] },
      [entry(), entry({ slug: 'b' })],
    )
    expect(got.get('demo')).toEqual({ kind: 'not-found' })
    expect(got.get('b')).toMatchObject({ kind: 'ok' })
  })
  test('an error inside one repository is an error, not a missing repository', async () => {
    const got = await run({ data: { r0: repo([], { defaultBranchRef: null }) }, errors: [{ type: 'INTERNAL', path: ['r0', 'defaultBranchRef'], message: 'timeout' }] })
    expect(got.get('demo')).toMatchObject({ kind: 'error' })
  })
  test.each([
    ['rate limit', { errors: [{ type: 'RATE_LIMITED', message: 'limit' }] }, 200],
    ['bad gateway', {}, 502],
    ['bad token', { message: 'Bad credentials' }, 401],
  ])('%s is an error for every project', async (_name, body, status) => {
    const got = await run(body, [entry(), entry({ slug: 'b' })], status)
    expect([...got.values()].map(g => g.kind)).toEqual(['error', 'error'])
  })
  test('a broken connection is tried again once', async () => {
    let calls = 0
    const f = forge([[/graphql/, () => { if (++calls === 1) throw new TypeError('fetch failed'); return json({ data: { r0: repo([commit('2026-12-20T00:00:00Z', 'ann')]) } }) }]])
    expect((await collectGithub([entry()], [], 'token', f.fetch)).get('demo')).toMatchObject({ kind: 'ok' })
  })
  test('activityPath limits the history, and a path without commits is an error', async () => {
    const f = forge([[/graphql/, () => json({ data: { r0: repo([]) } })]])
    const got = await collectGithub([entry({ activityPath: 'modules/md' })], [], 'token', f.fetch)
    expect(f.requests[0]).toContain('modules/md')
    expect(got.get('demo')).toMatchObject({ kind: 'error', message: expect.stringMatching(/modules\/md/) })
  })
  test('an ACME path that no longer exists is an error, although its history does', async () => {
    const old = [commit('2025-06-01T00:00:00Z', 'ann')]
    const e = entry({ activityPath: 'modules/md' })
    expect((await run({ data: { r0: repo(old, { code: null }) } }, [e])).get('demo')).toMatchObject({ kind: 'error', message: expect.stringMatching(/modules\/md/) })
    expect((await run({ data: { r0: repo(old, { code: { __typename: 'Tree' } }) } }, [e])).get('demo')).toMatchObject({ kind: 'ok' })
  })
  test('asks for at most 20 repositories at a time', async () => {
    const f = forge([[/graphql/, () => json({ data: {} })]])
    const got = await collectGithub(Array.from({ length: 45 }, (_, i) => entry({ slug: `p${i}` })), [], 'token', f.fetch)
    expect(f.requests).toHaveLength(3)
    expect(got.size).toBe(45)
  })
  test('sends no personal data in the User-Agent', async () => {
    let agent: string | null = null
    await collectGithub([entry()], [], 'token', async (_u, init) => { agent = new Headers(init?.headers).get('user-agent'); return json({ data: {} }) })
    expect(agent).toBe('acme-catalog')
  })
})

describe('collectGitlab', () => {
  const e = entry({ repo: { host: 'gitlab', origin: 'https://gitlab.com', path: 'group/sub/demo' } })
  const project = { path_with_namespace: 'group/sub/demo', archived: false, star_count: 3 }
  test('collects commits, releases and stars', async () => {
    const f = forge([
      [/repository\/commits/, () => json([{ committed_date: '2024-07-17T01:08:33.000+02:00', author_name: 'Ann' }])],
      [/releases/, () => json([{ released_at: '2024-01-02T00:00:00Z' }])],
      [/projects\/group%2Fsub%2Fdemo /, () => json(project)],
    ])
    expect(await collectGitlab(e, [], f.fetch)).toEqual({ kind: 'ok', data: { archived: false, lastHumanCommit: '2024-07-16', lastRelease: '2024-01-02', stars: 3 } })
  })
  test('404 is not-found, 500 is an error', async () => {
    expect(await collectGitlab(e, [], forge([[/./, () => json({}, 404)]]).fetch)).toEqual({ kind: 'not-found' })
    expect(await collectGitlab(e, [], forge([[/./, () => json({}, 500)]]).fetch)).toMatchObject({ kind: 'error' })
  })
  test('a failing commit list is an error, not an inactive project', async () => {
    const f = forge([[/commits/, () => json({}, 404)], [/releases/, () => json([])], [/projects/, () => json(project)]])
    expect(await collectGitlab(e, [], f.fetch)).toMatchObject({ kind: 'error' })
  })
  test.each([
    ['a directory', 200, 404, 'ok'],
    ['a file', 404, 200, 'ok'],
    ['gone', 404, 404, 'error'],
  ])('an ACME path that is %s', async (_name, tree, file, kind) => {
    const f = forge([
      [/repository\/tree\?.*path=lib%2Facme/, () => json([], tree)],
      [/repository\/files\/lib%2Facme/, () => json({}, file)],
      [/commits.*path=lib%2Facme/, () => json([{ committed_date: '2026-01-02T00:00:00Z', author_name: 'Ann' }])],
      [/releases/, () => json([])], [/projects/, () => json(project)],
    ])
    expect(await collectGitlab({ ...e, activityPath: 'lib/acme' }, [], f.fetch)).toMatchObject({ kind })
  })
  test('a path without commits is an error', async () => {
    const f = forge([[/tree|commits|releases/, () => json([])], [/projects/, () => json(project)]])
    expect(await collectGitlab({ ...e, activityPath: 'lib/acme' }, [], f.fetch)).toMatchObject({ kind: 'error' })
  })
})

describe('collectGitea', () => {
  const e = entry({ repo: { host: 'gitea', origin: 'https://codeberg.org', path: 'small/demo' } })
  test('collects commits, releases and stars, skipping drafts and bots', async () => {
    const f = forge([
      [/\/commits/, () => json([
        { commit: { author: { name: 'x[bot]' }, committer: { date: '2026-12-23T00:00:00Z' } }, author: null },
        { commit: { author: { name: 'Ann' }, committer: { date: '2026-12-22T12:24:43Z' } }, author: { login: 'ann' } },
      ])],
      [/\/releases/, () => json([{ draft: true, published_at: '2026-12-24T00:00:00Z' }, { draft: false, published_at: '2026-05-01T00:00:00Z' }])],
      [/repos\/small\/demo /, () => json({ full_name: 'small/demo', archived: true, stars_count: 7 })],
    ])
    expect(await collectGitea(e, [], f.fetch)).toEqual({ kind: 'ok', data: { archived: true, lastHumanCommit: '2026-12-22', lastRelease: '2026-05-01', stars: 7 } })
  })
  test('404 is not-found, 500 is an error', async () => {
    expect(await collectGitea(e, [], forge([[/./, () => json({}, 404)]]).fetch)).toEqual({ kind: 'not-found' })
    expect(await collectGitea(e, [], forge([[/./, () => json({}, 500)]]).fetch)).toMatchObject({ kind: 'error' })
  })
  test('an ACME path that no longer exists is an error', async () => {
    const commits = [{ commit: { author: { name: 'Ann' }, committer: { date: '2026-12-22T12:24:43Z' } }, author: null }]
    const answer = (code: number) => forge([
      [/\/contents\/lib\/acme/, () => json({}, code)], [/\/commits/, () => json(commits)], [/\/releases/, () => json([])], [/repos/, () => json({ full_name: 'small/demo', archived: false })],
    ]).fetch
    expect(await collectGitea({ ...e, activityPath: 'lib/acme' }, [], answer(404))).toMatchObject({ kind: 'error', message: expect.stringMatching(/lib\/acme/) })
    expect(await collectGitea({ ...e, activityPath: 'lib/acme' }, [], answer(200))).toMatchObject({ kind: 'ok' })
  })
})
