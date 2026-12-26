import { expect, test } from 'vitest'
import { merge, type Candidate } from '../../scripts/seed.ts'

test('keeps decisions, joins duplicates by address and by name', () => {
  const known: Candidate[] = [{ name: 'GetSSL', url: 'https://github.com/srvrco/getssl', from: ['acmeclients'], decision: 'include', reason: 'fits', slug: 'getssl' }]
  const all = merge(known, [
    { name: 'getssl script', url: 'http://www.github.com/srvrco/getssl/', from: 'letsencrypt' },
    { name: 'Lego', url: 'https://github.com/go-acme/lego', from: 'acmeclients' },
    { name: 'lego (Go)', url: 'https://go-acme.github.io/lego/', from: 'letsencrypt' },
  ])
  expect(all).toEqual([
    { ...known[0], from: ['acmeclients', 'letsencrypt'] },
    { name: 'Lego', url: 'https://github.com/go-acme/lego', from: ['acmeclients', 'letsencrypt'], decision: null, reason: '' },
  ])
})
