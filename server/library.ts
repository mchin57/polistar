/** "My assets": data/library/<id>.json, with their pictures in data/library/pictures. Shared by all worlds. */
import fs from 'node:fs'
import path from 'node:path'
import { pictureAsset, pictures, takePiece } from '../shared/piece.ts'
import type { MyAsset } from '../shared/piece.ts'
import { ASSET, readJson, retry, slug, StoreError, validId, writeAtomic } from './files.ts'
import { hashName } from './store.ts'
import type { WorldStore } from './store.ts'

export class MyLibrary {
  private readonly dir: string
  private readonly store: WorldStore
  private assets = new Map<string, MyAsset>()

  constructor(store: WorldStore) {
    this.store = store
    this.dir = path.join(store.dataDir, 'library')
    if (!fs.existsSync(this.dir)) return
    for (const f of fs.readdirSync(this.dir)) {
      if (!f.endsWith('.json')) continue
      try {
        const a = readJson(path.join(this.dir, f)) as MyAsset
        if (a.id !== f.slice(0, -5) || !a.entities[a.rootId] || !a.boards[a.rootId] || !Array.isArray(a.relations)) throw new Error('parts are missing')
        this.assets.set(a.id, a)
      } catch (err) { console.error(`My assets: ${f} could not be read: ${(err as Error).message}`) }
    }
  }

  list(): MyAsset[] {
    return [...this.assets.values()].filter((a) => !a.removedAt).sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  }

  private get(id: string): MyAsset {
    const a = this.assets.get(id)
    if (!a) throw new StoreError(404, `There is no asset of yours with id "${id}".`)
    return a
  }
  private keep(a: MyAsset): MyAsset {
    writeAtomic(path.join(this.dir, `${a.id}.json`), JSON.stringify(a, null, 1))
    this.assets.set(a.id, a)
    return a
  }
  private freeId(name: string): string {
    const base = `my-${slug(name)}`
    let id = base
    for (let n = 2; this.assets.has(id) || !validId(id); n++) id = `${base}-${n}`
    return id
  }
  private name(v: unknown, or: string): string {
    const s = typeof v === 'string' && v.trim() ? v.trim() : or
    if (s.length > 200) throw new StoreError(422, 'That name is too long.')
    return s
  }

  /** Saves something from a world, with everything inside it. */
  save(worldId: string, entityId: unknown, name?: unknown): MyAsset {
    const w = this.store.get(worldId)
    const e = typeof entityId === 'string' && Object.hasOwn(w.entities, entityId) ? w.entities[entityId] : undefined
    if (!e) throw new StoreError(422, 'There is no such thing in this world.')
    if (e.id === w.rootId) throw new StoreError(422, 'A whole world cannot be an asset. Use Export instead.')
    const piece = takePiece(w, e.id)
    if (!piece.entities[e.id]) throw new StoreError(422, `"${e.name}" is in the trash.`)
    for (const p of pictures(piece)) this.copy(this.store.assetPath(worldId, p), this.picturePath(p))
    const clean = this.name(name, e.name)
    return this.keep({ id: this.freeId(clean), name: clean, savedAt: new Date().toISOString(), ...piece })
  }

  /** Makes an asset from a picture file alone. */
  fromPicture(data: Uint8Array, name: unknown, type: unknown): MyAsset {
    const file = hashName(data)
    const target = this.picturePath(file)
    if (!fs.existsSync(target)) writeAtomic(target, data)
    const clean = this.name(name, 'My picture')
    const kind = typeof type === 'string' && type.trim() && type !== 'world' ? type.trim().slice(0, 40) : 'note'
    return this.keep(pictureAsset(this.freeId(clean), clean, kind, file, new Date().toISOString()))
  }

  update(id: string, patch: { name?: unknown; removed?: unknown }): MyAsset {
    const a = { ...this.get(id) }
    if (patch.name !== undefined) a.name = this.name(patch.name, a.name)
    if (patch.removed === true) a.removedAt = new Date().toISOString()
    if (patch.removed === false) delete a.removedAt
    return this.keep(a)
  }

  /** Puts an asset's pictures into a world, ready for the ops that use them. */
  lend(id: string, worldId: string): MyAsset {
    const a = this.get(id)
    for (const p of pictures(a)) {
      const from = this.picturePath(p)
      if (fs.existsSync(from)) this.store.saveAsset(worldId, retry(() => fs.readFileSync(from)))
    }
    return a
  }

  picturePath(name: string): string {
    if (!ASSET.test(name)) throw new StoreError(404, 'There is no such picture.')
    return path.join(this.dir, 'pictures', name)
  }
  private copy(from: string, to: string): void {
    if (!fs.existsSync(to)) writeAtomic(to, retry(() => fs.readFileSync(from)))
  }
}
