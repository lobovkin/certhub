/** Pieces shared by several pages: dates, status wording and the 24-month activity scale. */
import { ACTIVE_MONTHS, QUIET_MONTHS } from '../activity/status.ts'
import { monthsBefore } from '../shared/dates.ts'
import type { Challenge, Kind, Topic, Tri } from '../shared/types.ts'
import { html, type Html } from './html.ts'
import type { Row } from './layout.ts'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const KIND_LABELS: Record<Kind, string> = { client: 'Client', server: 'Server with ACME', library: 'Library', plugin: 'Plugin', service: 'Managed service' }
export const CHALLENGE_LABELS: Record<Challenge, string> = { 'http-01': 'HTTP', 'dns-01': 'DNS', 'tls-alpn-01': 'TLS-ALPN' }

export function day(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return `${d} ${MONTHS[m - 1]} ${y}`
}

export function time(date: string): Html {
  return html`<time datetime="${date}">${day(date)}</time>`
}

export function tri(value: Tri): Html {
  return value === null ? html`<span class="unknown">unknown</span>` : html`${value ? 'yes' : 'no'}`
}

export function orUnknown(values: readonly string[] | string | null): Html {
  const text = values === null ? '' : typeof values === 'string' ? values : values.join(', ')
  return text ? html`${text}` : tri(null)
}

export function challenges(values: readonly Challenge[] | null): Html {
  return values === null ? tri(null) : html`${values.map((v, i) => html`${i ? ', ' : null}<span class="nowrap">${CHALLENGE_LABELS[v]}</span>`)}`
}

export function byName(a: Row, b: Row): number {
  return a.entry.name.localeCompare(b.entry.name, 'en', { sensitivity: 'base' }) || (a.entry.slug < b.entry.slug ? -1 : 1)
}

export const isMaintained = (r: Row) => r.info.status !== 'inactive'

/** Stars belong to the whole repository, so they say nothing about an ACME part inside it. */
export const stars = (r: Row) => (r.entry.activityPath ? null : r.activity?.stars ?? null)

/** Projects without a count come last, by name. */
export function byStars(a: Row, b: Row): number {
  return (stars(b) ?? -1) - (stars(a) ?? -1) || byName(a, b)
}

/** A topic page is published while it lists at least this many maintained projects. */
const MIN_TOPIC_PROJECTS = 3
export function topicRows(t: Topic, all: Row[]): Row[] {
  return all.filter(r => r.entry.topics.includes(t.slug) && isMaintained(r))
}
export const isPublished = (t: Topic, all: Row[]) => topicRows(t, all).length >= MIN_TOPIC_PROJECTS

/** Where a date falls on the scale: 0 is 24 months ago, 100 is today. */
export function position(date: string, today: string): number {
  const start = Date.parse(monthsBefore(today, QUIET_MONTHS))
  const share = (Date.parse(date) - start) / (Date.parse(today) - start)
  return Math.round(Math.min(1, Math.max(0, share)) * 1000) / 10
}

/** The scale repeats what the text next to it says, so assistive technology skips it. */
export function scale(marks: { date: string; shape: 'dot' | 'ring' | 'bar' }[], today: string): Html {
  // Keep marks whole at both ends of the track.
  const x = (date: string) => `${Math.round((2 + position(date, today) * 0.96) * 10) / 10}%`
  const middle = x(monthsBefore(today, ACTIVE_MONTHS))
  return html`<svg class="scale" height="14" aria-hidden="true" focusable="false"><line class="track-quiet" x1="2%" x2="${middle}" y1="7" y2="7"/><line class="track-active" x1="${middle}" x2="98%" y1="7" y2="7"/><line class="tick" x1="${middle}" x2="${middle}" y1="2" y2="12"/>${marks.filter(m => m.date >= monthsBefore(today, QUIET_MONTHS)).map(m =>
    m.shape === 'bar'
      ? html`<line class="mark-bar" x1="${x(m.date)}" x2="${x(m.date)}" y1="1" y2="13"/>`
      : html`<circle class="mark-${m.shape}" cx="${x(m.date)}" cy="7" r="${m.shape === 'dot' ? '5' : '4'}"/>`)}</svg>`
}

export function ourLabel(r: Row): Html | null {
  return r.entry.ownedByUs ? html` <span class="ours">made by us</span>` : null
}
