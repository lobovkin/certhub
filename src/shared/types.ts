export const KINDS = ['client', 'server', 'library', 'plugin', 'service'] as const
export const STATUSES = ['active', 'quiet', 'inactive'] as const
export const CHALLENGES = ['http-01', 'dns-01', 'tls-alpn-01'] as const
export const REPO_HOSTS = ['github', 'gitlab', 'gitea'] as const

export type Kind = (typeof KINDS)[number]
export type Status = (typeof STATUSES)[number]
export type Challenge = (typeof CHALLENGES)[number]
export type RepoHost = (typeof REPO_HOSTS)[number]
/** null means nobody has confirmed the fact yet: shown as "unknown", never as "no". */
export type Tri = boolean | null

/** All dates in the data are YYYY-MM-DD, UTC. */
export interface SourceRef { url: string; checkedAt: string }

export interface Repo {
  host: RepoHost
  /** https origin of the forge, e.g. https://github.com */
  origin: string
  /** owner/name (GitLab: the full group path) */
  path: string
}

export interface Entry {
  slug: string
  name: string
  kind: Kind
  summary: string
  website: string
  /** The project's site has no https. */
  httpOnly?: true
  repo?: Repo
  docs?: string
  packages?: { label: string; url: string }[]
  platforms: string[]
  language: string | null
  license: string | null
  challenges: Challenge[] | null
  features: { wildcard: Tri; eab: Tri; ari: Tri }
  topics: string[]
  /** Slugs of similar projects. */
  alternatives: string[]
  /** The ACME client a third-party wrapper runs inside. */
  wraps?: string
  goodFor?: string
  limits?: string
  ownedByUs?: true
  /** Release entries say nothing about maintenance: they are automated, or the project stopped making them. */
  ignoreReleases?: true
  /** The ACME part of a larger product: only commits under this path count. */
  activityPath?: string
  /** For projects without a forge we can query. */
  manual?: { lastActivity: string; evidence: string; checkedAt: string }
  override?: { status: Status; reason: string; date: string }
  sources: SourceRef[]
}

export interface Activity {
  archived: boolean
  lastHumanCommit: string | null
  lastRelease: string | null
  stars: number | null
  checkedAt: string
  notFoundStreak: number
  /** The repository answered under a new owner/name. */
  movedTo?: string
}

export interface Topic { slug: string; title: string; intro: string }

export interface Authority {
  slug: string
  name: string
  website: string
  directories: { label: string; url: string }[]
  eab: Tri
  free: Tri
  wildcard: Tri
  validityDays: number | null
  notes: string
  sources: SourceRef[]
}

export interface ListedInactive { name: string; url: string; lastActivity: string }

export interface Dataset {
  entries: Entry[]
  topics: Topic[]
  authorities: Authority[]
  activity: Record<string, Activity>
  bots: string[]
  listedInactive: ListedInactive[]
}
