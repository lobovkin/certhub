/**
 * Serves the built site with the headers from its _headers file: node scripts/serve.ts
 * DIR (dist), PORT (8080) and HOST come from the environment; by default only this computer can connect.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const DIR = process.env.DIR ?? 'dist'
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
}
/** Only the block for every page; Cloudflare handles the rest. */
function headers(): Record<string, string> {
  const block = readFileSync(join(DIR, '_headers'), 'utf8').split('\n\n')[0]!
  return Object.fromEntries(block.split('\n').slice(1).filter(Boolean).map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] }))
}

const port = Number(process.env.PORT ?? 8080), host = process.env.HOST ?? 'localhost'
createServer((request, response) => {
  const send = (status: number, file: string) => {
    response.writeHead(status, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', ...headers() })
    if (request.method === 'HEAD') response.end()
    else createReadStream(file).pipe(response)
  }
  let path: string
  try {
    path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname))
  } catch {
    response.writeHead(400).end()
    return
  }
  const file = join(DIR, path.endsWith('/') ? path + 'index.html' : path)
  if (existsSync(file) && statSync(file).isFile() && path !== '/_headers') send(200, file)
  else if (existsSync(join(file, 'index.html'))) response.writeHead(308, { Location: path + '/' }).end()
  else send(404, join(DIR, '404.html'))
}).listen(port, host, () => console.log(`http://${host}:${port}`))
