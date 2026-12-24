import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import { applyPatches, enablePatches } from 'immer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from '../server/http.ts'
import { WorldStore } from '../server/store.ts'
import { add, clean, PNG, tmp } from './helpers.ts'

enablePatches()
let dir: string, store: WorldStore, server: http.Server, base: string, port: number

beforeAll(async () => {
  dir = tmp()
  store = new WorldStore(path.join(dir, 'data'))
  server = createServer(store, { distDir: path.join(dir, 'dist') })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  port = (server.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}`
})
afterAll(() => {
  server.closeAllConnections()
  server.close()
  store.flush()
  clean(dir)
})

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
const newWorld = async () => (await (await post('/api/worlds', { name: 'H', template: 'blank' })).json()).id as string
const getWorld = async (id: string) => (await fetch(`${base}/api/worlds/${id}`)).json()

/** fetch will not let a test forge Host, so go lower. */
const raw = (headers: Record<string, string>, method = 'GET') => new Promise<number>((resolve) => {
  http.request({ host: '127.0.0.1', port, path: '/api/worlds', method, headers }, (res) => { res.resume(); resolve(res.statusCode!) }).end()
})

describe('http', () => {
  it('only answers local hosts and local origins', async () => {
    expect(await raw({ Host: 'evil.example' })).toBe(403)
    expect(await raw({ Host: `localhost.evil.example:${port}` })).toBe(403)
    expect(await raw({ Host: `localhost:${port}` })).toBe(200)
    expect((await post('/api/worlds', { name: 'x' }, { Origin: 'https://evil.example' })).status).toBe(403)
    expect((await post('/api/worlds', { name: 'x' }, { Origin: 'null' })).status).toBe(403)
    expect((await post('/api/worlds', { name: 'ok' }, { Origin: 'http://localhost:5201' })).status).toBe(200)
  })

  it('answers errors with a sentence and changes nothing on failure', async () => {
    const id = await newWorld()
    const res = await post(`/api/worlds/${id}/ops`, { actor: 'you', ops: [add('a', 'A'), add('b', 'B', 'ghost')] })
    expect(res.status).toBe(422)
    expect((await res.json()).error).toMatch(/no entity/)
    expect((await getWorld(id)).rev).toBe(0)
    expect((await post(`/api/worlds/${id}/undo`, { actor: 'you' })).status).toBe(409)
    expect((await fetch(`${base}/api/worlds/nope`)).status).toBe(404)
    expect((await fetch(`${base}/api/worlds/..%2F..%2Fx`)).status).toBe(404)
    expect((await fetch(`${base}/api/worlds/${id}/assets/..%2Fworld.json`)).status).toBe(404)
    expect((await fetch(`${base}/api/worlds/${id}/ops`, { method: 'POST', body: '{' })).status).toBe(400)
    expect((await post(`/api/worlds/${id}/ops`, { actor: 'you', ops: 'x'.repeat(21 * 1024 * 1024) })).status).toBe(413)
  })

  it('returns ids and refuses to write over a page that moved on', async () => {
    const id = await newWorld()
    const r = await (await post(`/api/worlds/${id}/ops`, { actor: 'claude', ops: [{ ...add('a', 'A'), ref: 'first' }] })).json()
    expect(r).toEqual({ rev: 1, ids: { '0': 'a', first: 'a' } })
    const set = (rev: number, markdown: string) =>
      post(`/api/worlds/${id}/ops`, { actor: 'claude', ops: [{ op: 'doc.set', id: 'a', markdown }], expectDocRev: { a: rev } })
    expect((await set(0, 'one')).status).toBe(200)
    const clash = await set(0, 'two')
    expect(clash.status).toBe(409)
    expect((await clash.json()).docRev).toBe(1)
    expect((await getWorld(id)).entities.a.doc).toBe('one')
  })

  it('sends patches over SSE that reproduce the server state', async () => {
    const id = await newWorld()
    let mine = await getWorld(id)
    const abort = new AbortController()
    const res = await fetch(`${base}/api/worlds/${id}/events`, { signal: abort.signal })
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    const next = async (): Promise<{ event: string; data: any }> => {
      for (;;) {
        const end = buffer.indexOf('\n\n')
        if (end >= 0) {
          const block = buffer.slice(0, end)
          buffer = buffer.slice(end + 2)
          const m = /^event: (\w+)\ndata: (.*)$/.exec(block)
          if (m) return { event: m[1], data: JSON.parse(m[2]) }
          continue
        }
        buffer += (await reader.read()).value
      }
    }
    await post(`/api/worlds/${id}/ops`, { actor: 'you', label: 'one', clientId: 'c', changeId: 'd', ops: [add('a', 'A', 'root', { doc: 'x' }), add('b', 'B', 'a')] })
    await post(`/api/worlds/${id}/ops`, { actor: 'claude', ops: [{ op: 'entity.delete', id: 'a' }, { op: 'entity.purge', id: 'a' }] })
    await post(`/api/worlds/${id}/undo`, { actor: 'you' })
    await post(`/api/worlds/${id}/redo`, { actor: 'you' })
    await post(`/api/worlds/${id}/undo`, { actor: 'you' })
    for (let n = 0; n < 5; n++) {
      const { data } = await next()
      if (n === 0) expect(data).toMatchObject({ actor: 'you', label: 'one', clientId: 'c', changeId: 'd', rev: 1 })
      expect(data.rev).toBe(mine.rev + 1)
      mine = applyPatches(mine, data.patches)
    }
    expect(mine).toEqual(await getWorld(id))
    await post(`/api/worlds/${id}/goto`, { entityId: 'a', mode: 'document' })
    expect(await next()).toEqual({ event: 'goto', data: { entityId: 'a', mode: 'document' } })
    abort.abort()
  })

  it('stores the view, pictures and exports', async () => {
    const id = await newWorld()
    await fetch(`${base}/api/view`, { method: 'PUT', body: JSON.stringify({ worldId: id, entityId: 'root', mode: 'board', selection: ['root'] }) })
    expect(await (await fetch(`${base}/api/view`)).json()).toMatchObject({ worldId: id, selection: ['root'] })
    const up = (body: Uint8Array) => fetch(`${base}/api/worlds/${id}/assets`, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: new Uint8Array(body) })
    const { name } = await (await up(PNG)).json()
    expect((await up(new TextEncoder().encode('<svg/>'))).status).toBe(415)
    const got = await fetch(`${base}/api/worlds/${id}/assets/${name}`)
    expect(got.headers.get('cache-control')).toContain('immutable')
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(PNG)
    const zip = await (await fetch(`${base}/api/worlds/${id}/export`)).arrayBuffer()
    const imported = await fetch(`${base}/api/import`, { method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: zip })
    expect(imported.status).toBe(200)
    expect((await fetch(`${base}/api/worlds/${id}`, { method: 'DELETE' })).status).toBe(200)
    expect((await fetch(`${base}/api/worlds/${id}`)).status).toBe(404)
  })

  it('serves the app, or says how to build it', async () => {
    expect(await (await fetch(base + '/')).text()).toContain('npm run build')
    const dist = path.join(dir, 'dist')
    fs.mkdirSync(dist)
    fs.writeFileSync(path.join(dist, 'index.html'), 'APP')
    fs.writeFileSync(path.join(dir, 'secret.txt'), 'SECRET')
    expect(await (await fetch(base + '/some/page')).text()).toBe('APP')
    expect(await (await fetch(base + '/..%2Fsecret.txt')).text()).toBe('APP')
  })
})
