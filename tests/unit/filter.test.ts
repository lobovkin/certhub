import { describe, expect, test } from 'vitest'
import { matches, parseState, toSearch, type FilterState } from '../../src/client/filter-state.ts'

const empty: FilterState = { q: '', platform: '', kind: '', language: '', challenge: '', sort: 'stars' }

describe('filter state in the address', () => {
  test('survives a round trip', () => {
    const state: FilterState = { q: 'dns & <x>', platform: 'Windows', kind: 'server', language: 'C++', challenge: 'dns-01', sort: 'name' }
    expect(parseState(toSearch(state))).toEqual(state)
  })
  test('leaves empty fields and the default order out', () => {
    expect(toSearch(empty)).toBe('')
    expect(toSearch({ ...empty, kind: 'client' })).toBe('?kind=client')
    expect(toSearch({ ...empty, sort: 'name' })).toBe('?sort=name')
  })
  test('falls back to the default for an unknown order', () => {
    expect(parseState('?sort=evil')).toEqual(empty)
    expect(parseState('?utm_source=x')).toEqual(empty)
  })
})

describe('matching', () => {
  const row = { text: 'posh-acme powershell module for windows', platform: ['Windows', 'Linux'], kind: 'client', language: 'PowerShell', challenge: ['http-01', 'dns-01'] }
  test('every word has to occur, in any order and letter case', () => {
    expect(matches(row, { ...empty, q: ' Module  POSH ' })).toBe(true)
    expect(matches(row, { ...empty, q: 'posh nginx' })).toBe(false)
  })
  test('all chosen filters apply together', () => {
    expect(matches(row, { ...empty, platform: 'Linux', challenge: 'dns-01' })).toBe(true)
    expect(matches(row, { ...empty, platform: 'Linux', challenge: 'tls-alpn-01' })).toBe(false)
  })
})
