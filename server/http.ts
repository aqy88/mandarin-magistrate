import { readFileSync, readdirSync } from 'node:fs'
import type { RequestListener } from 'node:http'
import { extname } from 'node:path'

const types = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.woff2', 'font/woff2'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
])

// The client build is small. Load one consistent copy at startup so a request
// can only look up a public URL, never open an arbitrary filesystem path.
export function clientHandler(): RequestListener {
  const build = new URL('../dist/', import.meta.url)
  const index = readFileSync(new URL('index.html', build))
  const assets = new Map<string, { type: string; body: Buffer }>()
  // Home Screen files have stable URLs. Only hashed build assets are immutable.
  for (const file of ['manifest.webmanifest', 'magistrate-180.png', 'magistrate-192.png', 'magistrate-512.png']) {
    const type = file.endsWith('.png') ? 'image/png' : 'application/manifest+json'
    assets.set('/' + file, { type, body: readFileSync(new URL(file, build)) })
  }
  for (const entry of readdirSync(new URL('assets/', build), { withFileTypes: true })) {
    const type = types.get(extname(entry.name))
    if (!entry.isFile() || !type) continue
    const path = 'assets/' + entry.name
    assets.set('/' + path, { type, body: readFileSync(new URL(path, build)) })
  }
  for (const [, path] of index.toString().matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
    if (!assets.has(path)) throw new Error('Missing build asset ' + path)
  }

  return (req, res) => {
    const path = req.url?.split('?', 1)[0] ?? ''
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    if (path === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}')
      return
    }
    if (path === '/' || path === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': index.length }).end(index)
      return
    }
    const asset = assets.get(path)
    if (!asset) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
      return
    }
    res.writeHead(200, {
      'Content-Type': asset.type,
      'Content-Length': asset.body.length,
      'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    }).end(asset.body)
  }
}
