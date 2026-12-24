/** The HTTP API (docs/DESIGN.md) and the built app. Local only. */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { OpError } from '../shared/ops.ts'
import type { Actor, ViewState } from '../shared/types.ts'
import { MAX_ASSET, readJson, StoreError, validId, writeAtomic } from './files.ts'
import { MyLibrary } from './library.ts'
import type { Change, WorldStore } from './store.ts'
import { importVault, knownVaults, previewVault } from './vault.ts'

const JSON_MAX = 20 * 1024 * 1024
const ZIP_MAX = 500 * 1024 * 1024
const KEEP_ALIVE = 20_000
const LOCAL = new Set(['localhost', '127.0.0.1'])

export const VERSION: string = (readJson(path.join(import.meta.dirname, '..', 'package.json')) as { version: string }).version

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.map': 'application/json',
  '.webmanifest': 'application/manifest+json',
}

const NOT_BUILT = `<!doctype html><meta charset="utf-8"><title>Polistar</title>
<body style="font-family:system-ui;background:#14121c;color:#e8e4f4;padding:3rem">
<h1>The app has not been built yet</h1><p>Run <code>npm run build</code> in the Polistar folder, then reload this page.</p>`

function isLocalHost(host: string | undefined): boolean {
  const m = /^([^:]+)(:\d+)?$/.exec(host ?? '')
  return !!m && LOCAL.has(m[1].toLowerCase())
}
function isLocalOrigin(origin: string): boolean {
  try { return LOCAL.has(new URL(origin).hostname) } catch { return false }
}

function send(res: http.ServerResponse, status: number, body: unknown): void {
  const data = JSON.stringify(body)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end(data)
}

function body(req: http.IncomingMessage, max: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const tooBig = () => {
      req.removeAllListeners('data')
      req.resume()
      reject(new StoreError(413, `That is larger than the ${Math.round(max / 1024 / 1024)} MB limit.`))
    }
    if (Number(req.headers['content-length']) > max) return tooBig()
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > max) tooBig()
      else chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

async function json(req: http.IncomingMessage): Promise<Record<string, any>> {
  const text = (await body(req, JSON_MAX)).toString('utf8')
  let v: unknown
  try { v = text.trim() ? JSON.parse(text) : {} } catch { throw new StoreError(400, 'The request body is not valid JSON.') }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new StoreError(400, 'The request body must be a JSON object.')
  return v as Record<string, any>
}

export function createServer(store: WorldStore, { distDir }: { distDir: string }): http.Server {
  const listeners = new Map<string, Set<http.ServerResponse>>()
  const viewFile = path.join(store.dataDir, 'view.json')
  let view: ViewState = { worldId: null, entityId: null, mode: 'board', selection: [], at: new Date(0).toISOString() }
  try { view = { ...view, ...(readJson(viewFile) as ViewState) } } catch { /* nothing seen yet */ }

  const mine = new MyLibrary(store)
  const emit = (worldId: string, event: 'change' | 'goto', data: unknown) => {
    const text = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
    for (const res of listeners.get(worldId) ?? []) res.write(text)
  }
  const changed = (worldId: string, c: Change) => emit(worldId, 'change', c)
  const actorOf = (v: unknown): Actor => (v === 'claude' ? 'claude' : 'you')

  function events(res: http.ServerResponse, worldId: string): void {
    store.get(worldId)
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' })
    res.write(': connected\n\n')
    const set = listeners.get(worldId) ?? new Set()
    listeners.set(worldId, set.add(res))
    const beat = setInterval(() => res.write(': keep-alive\n\n'), KEEP_ALIVE)
    res.on('close', () => { clearInterval(beat); set.delete(res) })
  }

  async function api(req: http.IncomingMessage, res: http.ServerResponse, parts: string[]): Promise<void> {
    const method = req.method ?? 'GET'
    const [first, id, action, name] = parts
    const route = `${method} ${parts.length}`

    if (first === 'health' && route === 'GET 1') return send(res, 200, { app: 'polistar', version: VERSION, dataDir: store.dataDir })
    if (first === 'view' && parts.length === 1) {
      if (method === 'GET') return send(res, 200, view)
      if (method === 'PUT') {
        const v = await json(req)
        const str = (x: unknown) => (typeof x === 'string' ? x.slice(0, 100) : null)
        view = {
          worldId: str(v.worldId), entityId: str(v.entityId),
          mode: ['board', 'document', 'timeline', 'web', 'checks'].includes(v.mode) ? v.mode : 'board',
          selection: Array.isArray(v.selection) ? v.selection.filter((s: unknown) => typeof s === 'string').slice(0, 500) : [],
          docked: str(v.docked),
          at: new Date().toISOString(),
        }
        writeAtomic(viewFile, JSON.stringify(view))
        return send(res, 200, view)
      }
    }
    if (first === 'import' && route === 'POST 1') return send(res, 200, store.import(await body(req, ZIP_MAX)))
    if (first === 'vaults') {
      if (route === 'GET 1') return send(res, 200, knownVaults())
      if (route === 'POST 2' && id === 'preview') return send(res, 200, previewVault((await json(req)).path))
      if (route === 'POST 2' && id === 'import') {
        const b = await json(req)
        return send(res, 200, importVault(store, b.path, b.name, b.types))
      }
    }
    if (first === 'library') {
      if (route === 'GET 1') return send(res, 200, mine.list())
      if (route === 'POST 1') {
        if (!String(req.headers['content-type']).startsWith('image/')) throw new StoreError(415, 'Send the picture itself, with an image Content-Type.')
        const q = new URL(req.url ?? '/', 'http://localhost').searchParams
        return send(res, 200, mine.fromPicture(await body(req, MAX_ASSET), q.get('name'), q.get('type')))
      }
      if (route === 'POST 2') return send(res, 200, mine.update(id, await json(req)))
      if (route === 'GET 3' && id === 'pictures') return picture(res, mine.picturePath(action))
    }
    if (first === 'worlds') {
      if (route === 'GET 1') return send(res, 200, store.list())
      if (route === 'POST 1') {
        const b = await json(req)
        if (b.name !== undefined && typeof b.name !== 'string') throw new StoreError(422, 'name must be text.')
        return send(res, 200, await store.create(b.name, b.template === 'example' ? 'example' : 'blank'))
      }
      if (id !== undefined && !validId(id)) throw new StoreError(404, `There is no world called "${id}".`)
      if (route === 'GET 2') return send(res, 200, store.get(id))
      if (route === 'DELETE 2') {
        store.remove(id)
        for (const r of listeners.get(id) ?? []) r.end()
        listeners.delete(id)
        return send(res, 200, {})
      }
      if (route === 'POST 3' && action === 'ops') {
        const b = await json(req)
        const out = store.apply(id, {
          ops: b.ops, actor: b.actor, label: b.label, clientId: b.clientId, changeId: b.changeId, expectDocRev: b.expectDocRev,
        })
        changed(id, out.change)
        return send(res, 200, { rev: out.rev, ids: out.ids })
      }
      if (route === 'POST 3' && (action === 'undo' || action === 'redo')) {
        const out = store[action](id, actorOf((await json(req)).actor))
        changed(id, out.change)
        return send(res, 200, { rev: out.rev, label: out.label })
      }
      if (route === 'GET 3' && action === 'history') return send(res, 200, store.history(id))
      if (route === 'GET 3' && action === 'events') return events(res, id)
      if (route === 'POST 3' && action === 'goto') {
        const b = await json(req)
        const w = store.get(id)
        if (typeof b.entityId !== 'string' || !Object.hasOwn(w.entities, b.entityId)) throw new StoreError(422, 'There is no such entity to show.')
        if (b.mode !== undefined && !['board', 'document', 'timeline', 'web', 'checks'].includes(b.mode)) throw new StoreError(422, 'Unknown mode.')
        emit(id, 'goto', { entityId: b.entityId, mode: b.mode })
        return send(res, 200, { listeners: listeners.get(id)?.size ?? 0 })
      }
      if (route === 'POST 3' && action === 'assets') {
        if (!String(req.headers['content-type']).startsWith('image/')) throw new StoreError(415, 'Send the picture itself, with an image Content-Type.')
        return send(res, 200, store.saveAsset(id, await body(req, MAX_ASSET)))
      }
      if (route === 'GET 4' && action === 'assets') return picture(res, store.assetPath(id, name))
      if (route === 'POST 3' && action === 'save-asset') {
        const b = await json(req)
        return send(res, 200, mine.save(id, b.entityId, b.name))
      }
      if (route === 'POST 3' && action === 'lend') return send(res, 200, mine.lend(String((await json(req)).assetId), id))
      if (route === 'GET 3' && action === 'export') {
        const zip = store.export(id)
        res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${id}.zip"`, 'Cache-Control': 'no-store' })
        return void res.end(zip)
      }
    }
    throw new StoreError(404, 'There is no such address in the Polistar API.')
  }

  function picture(res: http.ServerResponse, file: string): void {
    if (!fs.existsSync(file)) throw new StoreError(404, 'There is no such picture.')
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)], 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' })
    res.end(fs.readFileSync(file))
  }

  function serveApp(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): void {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'That is not allowed here.' })
    const root = path.resolve(distDir)
    let file = path.join(root, pathname)
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) file = path.join(root, 'index.html')
    if (!fs.existsSync(file)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return void res.end(NOT_BUILT)
    }
    const hashed = pathname.startsWith('/assets/') && !file.endsWith('index.html')
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(fs.readFileSync(file))
  }

  return http.createServer((req, res) => {
    const handle = async () => {
      if (!isLocalHost(req.headers.host)) throw new StoreError(403, 'Polistar only answers to localhost.')
      const origin = req.headers.origin
      if (req.method !== 'GET' && req.method !== 'HEAD' && origin !== undefined && !isLocalOrigin(origin)) {
        throw new StoreError(403, 'Web pages from elsewhere cannot change Polistar.')
      }
      let pathname: string
      let parts: string[]
      try {
        const raw = new URL(req.url ?? '/', 'http://localhost').pathname
        pathname = decodeURIComponent(raw)
        parts = raw.split('/').filter(Boolean).map(decodeURIComponent)
      } catch { throw new StoreError(400, 'That address is not valid.') }
      if (parts[0] === 'api') return api(req, res, parts.slice(1))
      serveApp(req, res, pathname)
    }
    handle().catch((err: Error) => {
      if (res.headersSent) return void res.end()
      if (err instanceof StoreError) return send(res, err.status, { error: err.message, ...err.extra })
      if (err instanceof OpError) return send(res, 422, { error: err.message })
      console.error(err)
      send(res, 500, { error: `Something went wrong inside Polistar: ${err.message}` })
    })
  })
}
