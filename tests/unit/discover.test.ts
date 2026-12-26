import { expect, test } from 'vitest'
import { newCandidates } from '../../scripts/discover.ts'

test('proposes repositories from 20 stars that we have not decided on', () => {
  const found = [
    { url: 'https://github.com/a/twenty', stars: 20 },
    { url: 'https://github.com/a/nineteen', stars: 19 },
    { url: 'https://github.com/Known/Repo', stars: 500 },
    { url: 'https://github.com/a/twenty', stars: 20 },
    { url: 'https://github.com/a/popular', stars: 900 },
  ]
  expect(newCandidates(found, ['https://github.com/known/repo/'])).toEqual(['https://github.com/a/popular', 'https://github.com/a/twenty'])
})
