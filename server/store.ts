/**
 * Worlds on disk. The store is the only writer: it keeps each open world in
 * memory, applies ops to it, and saves shortly afterwards.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { applyPatches, enablePatches, produce, produceWithPatches, setAutoFreeze } from 'immer'
import type { Patch } from 'immer'
import { applyOps, blankWorld, convertEras, isTrashed, OpError, prepareOps } from '../shared/ops.ts'
import type { LooseOp, Op } from '../shared/ops.ts'
import type { Actor, HistoryEntry, World, WorldInfo } from '../shared/types.ts'
import { ASSET, imageType, MAX_ASSET, readJson, retry, slug, StoreError, validId, writeAtomic } from './files.ts'
import { books, pages } from './pages.ts'
import { validateWorld } from './validate.ts'

export { StoreError } from './files.ts'

enablePatches()
setAutoFreeze(true)

const SAVE_DELAY = 150
const HISTORY_MAX = 200
const HISTORY_BYTES = 40 * 1024 * 1024
const BACKUPS_MAX = 20
const HOUR = 60 * 60 * 1000
const UNZIPPED_MAX = 500 * 1024 * 1024
const ENTRIES_MAX = 20000

/** The name a picture is kept under; the same picture always gets the same one. */
export function hashName(data: Uint8Array): string {
  if (data.length > MAX_ASSET) throw new StoreError(413, 'That picture is larger than 25 MB.')
  const ext = imageType(data)
  if (!ext) throw new StoreError(415, 'Only PNG, JPG, WEBP and GIF pictures can be used.')
  return `${createHash('sha256').update(data).digest('hex').slice(0, 24)}.${ext}`
}

export interface Change {
  rev: number
  patches: Patch[]
  actor: Actor
  label: string
  clientId?: string
  changeId?: string
}

export interface ApplyRequest {
  ops: LooseOp[]
  actor: Actor
  label?: string
  clientId?: string
  changeId?: string
  expectDocRev?: Record<string, number>
}

interface Stored extends HistoryEntry {
  patches: Patch[]
  inverse: Patch[]
  size: number
  /** Set on a change that only typed in one document, so that more typing can join it. */
  typing?: { id: string; since: string }
}

// The time of change is left out: two changes in the same millisecond do not differ in it.
const paths = (list: Patch[]) => list.filter((p) => p.path.at(-1) !== 'updatedAt').map((p) => p.path.join('/')).sort().join('|')
/** Typing goes on in the same undo step until a pause of 2 minutes, or for 10 minutes at most. */
function sameTyping(last: Stored | undefined, id: string, actor: Actor, at: string, patches: Patch[]): boolean {
  return !!last?.typing && !last.undone && last.actor === actor && last.typing.id === id
    && Date.parse(at) - Date.parse(last.at) < 2 * 60_000 && Date.parse(at) - Date.parse(last.typing.since) < 10 * 60_000
    && patches.every((p) => p.op === 'replace') && paths(patches) === paths(last.patches)
}

interface Loaded {
  world: World
  history: Stored[]
  updatedAt: string
  /** What each docs/<id>.md holds right now, so only changed ones are written. */
  docs: Map<string, string>
  dirty: boolean
  timer?: NodeJS.Timeout
  lastBackup: number
}

export class WorldStore {
  readonly dataDir: string
  private cache = new Map<string, Loaded>()

  constructor(dataDir: string) {
    this.dataDir = path.resolve(dataDir)
    fs.mkdirSync(path.join(this.dataDir, 'worlds'), { recursive: true })
  }

  private dir(id: string): string {
    if (!validId(id)) throw new StoreError(404, `There is no world called "${id}".`)
    return path.join(this.dataDir, 'worlds', id)
  }

  private load(id: string): Loaded {
    const cached = this.cache.get(id)
    if (cached) return cached
    const dir = this.dir(id)
    const file = path.join(dir, 'world.json')
    if (!fs.existsSync(file)) throw new StoreError(404, `There is no world called "${id}".`)
    let world: World
    let updatedAt: string
    const docs = new Map<string, string>()
    try {
      const { updatedAt: saved, ...raw } = readJson(file) as World & { updatedAt?: string }
      world = raw
      world.id = id
      world.folders ??= {} // worlds saved before there were books
      updatedAt = saved ?? fs.statSync(file).mtime.toISOString()
      if (!world.entities[world.rootId] || !world.boards || !world.relations || !world.calendar) throw new Error('parts are missing')
      for (const e of Object.values(world.entities)) {
        e.doc = ''
        try {
          e.doc = retry(() => fs.readFileSync(path.join(dir, 'docs', `${e.id}.md`), 'utf8'))
          docs.set(e.id, e.doc)
        } catch { /* missing or unreadable: an empty page, and the file is left alone until it is written */ }
      }
    } catch (err) {
      throw new StoreError(500, `The world "${id}" could not be read (${(err as Error).message}). Its backups are in ${path.join(dir, 'backups')}.`)
    }
    let history: Stored[] = []
    try {
      const h = readJson(path.join(dir, 'history.json'))
      if (Array.isArray(h)) history = h as Stored[]
    } catch { /* no history yet, or a damaged one: start over */ }
    let lastBackup = 0
    try {
      for (const f of fs.readdirSync(path.join(dir, 'backups'))) {
        lastBackup = Math.max(lastBackup, fs.statSync(path.join(dir, 'backups', f)).mtimeMs)
      }
    } catch { /* none yet */ }
    const converted = convertEras(world, updatedAt)
    if (converted) {
      world.rev++
      // Undoing an old change must not bring back an era in the old form.
      const keep = (list: Patch[]) => list.filter((p) => !(p.path[0] === 'calendar' && p.path[1] === 'eras'))
      history = history.map((h) => ({ ...h, patches: keep(h.patches), inverse: keep(h.inverse) })).filter((h) => h.patches.length || h.inverse.length)
      lastBackup = 0 // keep a copy of the world as it was
    }
    const loaded: Loaded = { world: produce(world, () => {}), history, updatedAt, docs, dirty: converted, lastBackup }
    this.cache.set(id, loaded)
    if (converted) this.schedule(id, loaded, SAVE_DELAY)
    return loaded
  }

  private info(l: Loaded): WorldInfo {
    const w = l.world
    const entities = Object.keys(w.entities).filter((id) => id !== w.rootId && !isTrashed(w, id)).length
    return { id: w.id, name: w.name, entities, updatedAt: l.updatedAt }
  }

  list(): WorldInfo[] {
    const out: WorldInfo[] = []
    for (const d of fs.readdirSync(path.join(this.dataDir, 'worlds'), { withFileTypes: true })) {
      if (!d.isDirectory() || !validId(d.name)) continue
      try { out.push(this.info(this.load(d.name))) } catch (err) { console.error((err as Error).message) }
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name))
  }

  get(id: string): World {
    return this.load(id).world
  }

  private freeId(want: string): string {
    let id = want
    for (let n = 2; fs.existsSync(this.dir(id)); n++) id = `${want}-${n}`
    return id
  }

  private adopt(world: World): WorldInfo {
    const l: Loaded = { world: produce(world, () => {}), history: [], updatedAt: new Date().toISOString(), docs: new Map(), dirty: true, lastBackup: Date.now() - HOUR }
    this.cache.set(world.id, l)
    this.save(world.id)
    return this.info(l)
  }

  async create(name: string, template: 'blank' | 'example' = 'blank'): Promise<WorldInfo> {
    let example: { exampleOps(): LooseOp[]; EXAMPLE_NAME: string } | undefined
    if (template === 'example') {
      try {
        example = await import(new URL('../shared/library/example.ts', import.meta.url).href)
      } catch (err) {
        console.warn(`The example world could not be loaded: ${(err as Error).message}`)
      }
    }
    const clean = (name ?? '').trim() || example?.EXAMPLE_NAME || 'Untitled world'
    if (clean.length > 200) throw new StoreError(422, 'That name is too long.')
    const at = new Date().toISOString()
    let world = blankWorld(this.freeId(slug(clean)), clean, at)
    if (example) {
      const ops = prepareOps(example.exampleOps())
      world = produce(world, (d) => {
        applyOps(d, ops, at)
        d.name = clean
        d.entities[d.rootId].name = clean
      })
    }
    return this.adopt(world)
  }

  /** Makes a new world from ops. `fill` is given a way to add pictures to it. */
  build(name: string, fill: (save: (picture: Uint8Array) => string) => LooseOp[]): WorldInfo {
    if (name.length > 200) throw new StoreError(422, 'That name is too long.')
    const id = this.freeId(slug(name))
    const dir = this.dir(id)
    try {
      const ops = prepareOps(fill((data) => {
        const file = hashName(data)
        const to = path.join(dir, 'assets', file)
        if (!fs.existsSync(to)) writeAtomic(to, data)
        return file
      }))
      const at = new Date().toISOString()
      const world = blankWorld(id, name, at)
      applyOps(world, ops, at)
      return this.adopt(world)
    } catch (err) {
      // The folder is new, so it holds nothing but this unfinished world.
      this.cache.delete(id)
      fs.rmSync(dir, { recursive: true, force: true })
      throw err
    }
  }

  /** Applies ops as one change set. Every accepted request bumps rev, so the sender always hears back. */
  apply(id: string, req: ApplyRequest): { rev: number; ids: Record<string, string>; change: Change } {
    const l = this.load(id)
    if (!Array.isArray(req.ops) || !req.ops.every((o) => o && typeof o === 'object')) throw new OpError('ops must be a list of ops.')
    if (req.actor !== 'you' && req.actor !== 'claude') throw new OpError('actor must be "you" or "claude".')
    for (const [entityId, want] of Object.entries(req.expectDocRev ?? {})) {
      const e = Object.hasOwn(l.world.entities, entityId) ? l.world.entities[entityId] : undefined
      if (e && e.docRev !== want) {
        throw new StoreError(409, `The page for "${e.name}" has changed since it was read.`, { docRev: e.docRev })
      }
    }
    let prepared: Op[]
    try {
      prepared = prepareOps(req.ops)
    } catch (err) {
      throw err instanceof OpError ? err : new OpError(`Those ops could not be read: ${(err as Error).message}`)
    }
    // Automatic placement only searches rows 1100 wide, so a wider item would never find a spot.
    for (const o of prepared) {
      if (o.op === 'item.create' && o.item?.kind !== 'entity' && (o.item?.w ?? 0) > 1000 && (o.item.x === undefined || o.item.y === undefined)) {
        throw new OpError('Give x and y for something wider than 1000.')
      }
    }
    const ids: Record<string, string> = {}
    req.ops.forEach((raw, n) => {
      const o = prepared[n]
      const made = o.op === 'item.create' ? o.item.id : o.op === 'entity.create' || o.op === 'relation.create' || o.op === 'link.create' || o.op === 'folder.create' ? o.id : undefined
      if (!made) return
      ids[String(n)] = made
      if (raw.ref) ids[raw.ref] = made
    })
    const at = new Date().toISOString()
    const [next, patches, inverse] = produceWithPatches(l.world, (d) => applyOps(d, prepared, at))
    const rev = l.world.rev + 1
    const label = (typeof req.label === 'string' && req.label.trim() ? req.label.trim() : 'Change').slice(0, 200)
    l.world = produce(next, (d) => { d.rev = rev })
    if (patches.length) {
      // A new change means anything undone can no longer be redone.
      l.history = l.history.filter((h) => !h.undone)
      const typed = req.actor === 'you' && prepared.length === 1 && prepared[0].op === 'doc.set' ? prepared[0].id : undefined
      const last = l.history.at(-1)
      if (last && typed && sameTyping(last, typed, req.actor, at, patches)) {
        // A long chapter would otherwise fill the history with a full copy for every pause.
        Object.assign(last, { rev, at, patches, size: JSON.stringify([patches, last.inverse]).length })
      } else {
        const size = JSON.stringify([patches, inverse]).length
        l.history.push({ rev, actor: req.actor, label, at, undone: false, patches, inverse, size, ...(typed && { typing: { id: typed, since: at } }) })
      }
      let total = l.history.reduce((s, h) => s + h.size, 0)
      while (l.history.length > 1 && (l.history.length > HISTORY_MAX || total > HISTORY_BYTES)) total -= l.history.shift()!.size
    }
    this.touch(id, l, at)
    const change: Change = {
      rev, actor: req.actor, label, clientId: req.clientId, changeId: req.changeId,
      patches: [...patches, { op: 'replace', path: ['rev'], value: rev }],
    }
    return { rev, ids, change }
  }

  undo(id: string, actor: Actor): { rev: number; label: string; change: Change } {
    return this.step(id, actor, 'undo')
  }

  redo(id: string, actor: Actor): { rev: number; label: string; change: Change } {
    return this.step(id, actor, 'redo')
  }

  private step(id: string, actor: Actor, kind: 'undo' | 'redo'): { rev: number; label: string; change: Change } {
    const l = this.load(id)
    const entry = kind === 'undo' ? l.history.findLast((h) => !h.undone) : l.history.find((h) => h.undone)
    if (!entry) throw new StoreError(409, `There is nothing to ${kind}.`)
    const before = l.world
    let moved: World
    try {
      moved = applyPatches(before, kind === 'undo' ? entry.inverse : entry.patches)
    } catch {
      throw new StoreError(409, `"${entry.label}" can no longer be ${kind}ne; the history does not match the world.`)
    }
    const rev = before.rev + 1
    const extra: Patch[] = [{ op: 'replace', path: ['rev'], value: rev }]
    // docRev only ever goes up, so a page read before an undo cannot be written over unnoticed.
    for (const e of Object.values(moved.entities)) {
      const old = before.entities[e.id]
      if (old && old.doc !== e.doc) extra.push({ op: 'replace', path: ['entities', e.id, 'docRev'], value: old.docRev + 1 })
    }
    l.world = applyPatches(moved, extra)
    entry.undone = kind === 'undo'
    // More typing after this starts a step of its own.
    delete entry.typing
    this.touch(id, l, new Date().toISOString())
    const patches = [...(kind === 'undo' ? entry.inverse : entry.patches), ...extra]
    return { rev, label: entry.label, change: { rev, patches, actor, label: `${kind === 'undo' ? 'Undid' : 'Redid'}: ${entry.label}` } }
  }

  history(id: string): HistoryEntry[] {
    return this.load(id).history.map(({ rev, actor, label, at, undone }) => ({ rev, actor, label, at, undone })).reverse()
  }

  private touch(id: string, l: Loaded, at: string): void {
    l.updatedAt = at
    l.dirty = true
    this.schedule(id, l, SAVE_DELAY)
  }

  private schedule(id: string, l: Loaded, delay: number): void {
    if (l.timer) return
    l.timer = setTimeout(() => {
      l.timer = undefined
      try {
        this.save(id)
      } catch (err) {
        console.error(`Could not save "${id}", will try again: ${(err as Error).message}`)
        this.schedule(id, l, 2000)
      }
    }, delay)
  }

  private save(id: string): void {
    const l = this.cache.get(id)
    if (!l?.dirty) return
    const dir = this.dir(id)
    this.backup(dir, l)
    const docDir = path.join(dir, 'docs')
    fs.mkdirSync(docDir, { recursive: true })
    const entities: Record<string, unknown> = {}
    for (const e of Object.values(l.world.entities)) {
      if (e.doc !== (l.docs.get(e.id) ?? '')) {
        writeAtomic(path.join(docDir, `${e.id}.md`), e.doc)
        l.docs.set(e.id, e.doc)
      }
      entities[e.id] = { ...e, doc: '' }
    }
    writeAtomic(path.join(dir, 'world.json'), JSON.stringify({ ...l.world, entities, updatedAt: l.updatedAt }, null, 1))
    writeAtomic(path.join(dir, 'history.json'), JSON.stringify(l.history))
    for (const entityId of l.docs.keys()) {
      if (l.world.entities[entityId]) continue
      retry(() => fs.rmSync(path.join(docDir, `${entityId}.md`), { force: true }))
      l.docs.delete(entityId)
    }
    l.dirty = false
  }

  /** At most once an hour, keep a copy of what is on disk before writing over it. */
  private backup(dir: string, l: Loaded): void {
    if (Date.now() - l.lastBackup < HOUR) return
    try {
      const files: Record<string, Uint8Array> = { 'world.json': fs.readFileSync(path.join(dir, 'world.json')) }
      const docDir = path.join(dir, 'docs')
      if (fs.existsSync(docDir)) {
        for (const f of fs.readdirSync(docDir)) if (f.endsWith('.md')) files[`docs/${f}`] = fs.readFileSync(path.join(docDir, f))
      }
      const backups = path.join(dir, 'backups')
      writeAtomic(path.join(backups, `${new Date().toISOString().replace(/[:.]/g, '-')}.zip`), zipSync(files))
      l.lastBackup = Date.now()
      const all = fs.readdirSync(backups).filter((f) => f.endsWith('.zip')).sort()
      for (const f of all.slice(0, Math.max(0, all.length - BACKUPS_MAX))) fs.rmSync(path.join(backups, f), { force: true })
    } catch (err) {
      // A new world has nothing to back up yet.
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`Backup failed: ${(err as Error).message}`)
    }
  }

  /** Writes everything still waiting. Call before exiting. */
  flush(): void {
    for (const [id, l] of this.cache) {
      clearTimeout(l.timer)
      l.timer = undefined
      try { this.save(id) } catch (err) { console.error(`Could not save "${id}": ${(err as Error).message}`) }
    }
  }

  /** Moves a world into data/trash. */
  remove(id: string): void {
    const dir = this.dir(id)
    if (!fs.existsSync(dir)) throw new StoreError(404, `There is no world called "${id}".`)
    const l = this.cache.get(id)
    if (l) {
      clearTimeout(l.timer)
      l.timer = undefined
      try { this.save(id) } catch (err) { console.error((err as Error).message) }
    }
    const trash = path.join(this.dataDir, 'trash')
    fs.mkdirSync(trash, { recursive: true })
    retry(() => fs.renameSync(dir, path.join(trash, `${id}-${Date.now()}`)))
    this.cache.delete(id)
  }

  saveAsset(id: string, data: Uint8Array): { name: string } {
    this.load(id)
    const name = hashName(data)
    const file = path.join(this.dir(id), 'assets', name)
    if (!fs.existsSync(file)) writeAtomic(file, data)
    return { name }
  }

  assetPath(id: string, name: string): string {
    this.load(id)
    const file = path.join(this.dir(id), 'assets', name)
    if (!ASSET.test(name) || !fs.existsSync(file)) throw new StoreError(404, 'There is no such picture.')
    return file
  }

  export(id: string): Uint8Array {
    const w = this.load(id).world
    const files: Record<string, Uint8Array> = { 'world.json': strToU8(JSON.stringify(w, null, 1)) }
    const assets = path.join(this.dir(id), 'assets')
    if (fs.existsSync(assets)) {
      for (const f of fs.readdirSync(assets)) if (ASSET.test(f)) files[`assets/${f}`] = fs.readFileSync(path.join(assets, f))
    }
    for (const [file, md] of pages(w)) files[`pages/${file}`] = strToU8(md)
    for (const [file, md] of books(w)) files[`books/${file}`] = strToU8(md)
    return zipSync(files)
  }

  import(zip: Uint8Array): WorldInfo {
    let total = 0
    let count = 0
    let files: Record<string, Uint8Array>
    try {
      files = unzipSync(zip, {
        filter: (f) => {
          const parts = f.name.split('/')
          if (f.name.includes('\\') || f.name.includes('\0') || /^([a-z]:|\/)/i.test(f.name) || parts.includes('..')) {
            throw new StoreError(422, `This zip has an unsafe file name: ${f.name.slice(0, 80)}`)
          }
          total += Math.max(f.originalSize, f.compression === 0 ? f.size : 0)
          if (++count > ENTRIES_MAX || total > UNZIPPED_MAX) throw new StoreError(413, 'This zip is too large to import.')
          return f.name === 'world.json' || (parts.length === 2 && parts[0] === 'assets' && ASSET.test(parts[1]))
        },
      })
    } catch (err) {
      if (err instanceof StoreError) throw err
      throw new StoreError(422, 'That file is not a readable zip.')
    }
    if (!files['world.json']) throw new StoreError(422, 'This zip has no world.json, so it is not a Polistar export.')
    let raw: unknown
    try { raw = JSON.parse(strFromU8(files['world.json'])) } catch { throw new StoreError(422, 'world.json in this zip is damaged.') }
    const world = validateWorld(raw)
    convertEras(world, new Date().toISOString())
    delete (world as World & { updatedAt?: string }).updatedAt
    const assets = Object.entries(files).filter(([n]) => n.startsWith('assets/'))
    for (const [name, data] of assets) {
      const ext = imageType(data)
      if (!ext || !name.endsWith(`.${ext}`) || data.length > MAX_ASSET) throw new StoreError(422, `${name} in this zip is not a picture Polistar accepts.`)
    }
    world.id = this.freeId(typeof world.id === 'string' && validId(world.id) ? world.id : slug(world.name))
    for (const [name, data] of assets) writeAtomic(path.join(this.dir(world.id), name), data)
    return this.adopt(world)
  }
}
