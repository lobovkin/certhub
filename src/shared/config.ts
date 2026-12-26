import type { SiteConfig } from '../site/layout.ts'
import { isDate } from './dates.ts'

/** SITE_URL, INDEXABLE, BUILD_DATE and REPO_URL from the environment. */
export function loadConfig(env: Record<string, string | undefined>): SiteConfig {
  const given = env.SITE_URL || 'http://localhost:8080'
  if (!URL.canParse(given)) throw new Error('SITE_URL is not a URL')
  const url = new URL(given)
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') throw new Error('SITE_URL must use https')
  if (url.pathname !== '/' || url.search || url.hash) throw new Error('SITE_URL must be an address without a path')
  const indexable = env.INDEXABLE === 'true'
  if (indexable && url.hostname.endsWith('.pages.dev')) throw new Error('INDEXABLE=true is not allowed on pages.dev, a preview must stay out of search engines')
  const today = env.BUILD_DATE || new Date().toISOString().slice(0, 10)
  if (!isDate(today)) throw new Error('BUILD_DATE must be a date YYYY-MM-DD')
  return { siteUrl: url.origin, indexable, today, ...(env.REPO_URL ? { repoUrl: env.REPO_URL } : {}) }
}
