/** Finds links between our own pages that lead nowhere: node scripts/check-links.ts [dir] */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

export function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.html')).sort()
}

export function brokenLinks(dir: string): string[] {
  const pages = new Map(htmlFiles(dir).map(f => [f, readFileSync(join(dir, f), 'utf8')]))
  const broken: string[] = []
  for (const [file, page] of pages) {
    for (const link of new Set([...page.matchAll(/ (?:href|src)="(\/[^"]*|#[^"]*)"/g)].map(m => m[1]!))) {
      const [path, id] = link.split('#') as [string, string?]
      let target = path ? path.slice(1).split('?')[0]! : file
      if (target === '' || target.endsWith('/')) target += 'index.html'
      const exists = existsSync(join(dir, target)) && statSync(join(dir, target)).isFile()
      if (!exists || (id && !pages.get(target)?.includes(` id="${id}"`))) broken.push(`${file}: ${link}`)
    }
  }
  return broken
}

if (import.meta.main) {
  const broken = brokenLinks(process.argv[2] ?? 'dist')
  if (broken.length) {
    console.error(broken.join('\n'))
    process.exit(1)
  }
  console.log('No broken internal links')
}
