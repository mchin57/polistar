/**
 * Every change to a world is a list of ops, applied by `applyOps`. The browser,
 * the server and the command line all use this one function, so whatever the
 * person can do, Claude can do, and one undo covers both.
 *
 * `prepareOps` runs once where the change starts: it fills in ids and resolves
 * "$ref" names, so replaying the same ops always gives the same result.
 */
import { entityType, defaultArt } from './entityTypes.ts'
import { DEFAULT_SIZE, findSpot } from './layout.ts'
import { onShelfUnder, shelfParent, shelfSiblings } from './shelf.ts'
import type {
  Art, Board, BoardBackground, BoardItem, BoardLink, Entity, EntityView, Folder, Relation, Status, World,
} from './types.ts'

export type EntityPatch = Partial<Pick<Entity, 'type' | 'name' | 'summary' | 'status' | 'tags' | 'order'>> & {
  /** Merged into existing fields; null removes a field. */
  fields?: Record<string, string | null>
  art?: Art | null
  image?: string | null
  start?: number | null
  end?: number | null
}

export type Op =
  | {
      op: 'entity.create'; id?: string; parentId: string; type: string; name: string
      summary?: string; status?: Status; fields?: Record<string, string>; tags?: string[]
      art?: Art; image?: string; start?: number; end?: number; doc?: string
      /** Where on the parent's board. Left out: placed in a free spot. */
      x?: number; y?: number; view?: EntityView
      /** Id for the card placed on the parent's board. */
      itemId?: string
    }
  | { op: 'entity.update'; id: string; patch: EntityPatch }
  /** Also moves its card to the new parent's board. `order` may be fractional. */
  | { op: 'entity.move'; id: string; parentId: string; order?: number; x?: number; y?: number }
  /** Moves the entity and everything inside it to the trash. */
  | { op: 'entity.delete'; id: string }
  | { op: 'entity.restore'; id: string }
  /** Permanently removes something already in the trash. */
  | { op: 'entity.purge'; id: string }
  | { op: 'doc.set'; id: string; markdown: string }
  | { op: 'doc.append'; id: string; markdown: string }
  | { op: 'item.create'; boardId: string; item: Partial<BoardItem> & Pick<BoardItem, 'kind'> }
  | { op: 'item.update'; boardId: string; id: string; patch: Partial<Omit<BoardItem, 'id' | 'kind' | 'entityId'>> }
  /** For a child entity's own card use entity.delete; this removes notes, frames, images and shortcuts. */
  | { op: 'item.delete'; boardId: string; id: string }
  | { op: 'link.create'; id?: string; boardId: string; from: string; to: string; label?: string }
  | { op: 'link.update'; boardId: string; id: string; label: string }
  | { op: 'link.delete'; boardId: string; id: string }
  | { op: 'relation.create'; id?: string; from: string; to: string; kind: string; note?: string; start?: number; end?: number }
  | { op: 'relation.update'; id: string; patch: { kind?: string; note?: string; start?: number | null; end?: number | null; from?: string; to?: string } }
  | { op: 'relation.delete'; id: string }
  | { op: 'board.update'; boardId: string; background?: BoardBackground; image?: string | null; imageWidth?: number }
  /** A book or section for ordering documents. It is not a place in the world. */
  | { op: 'folder.create'; id?: string; kind: Folder['kind']; name: string; parentId?: string | null }
  | { op: 'folder.update'; id: string; name?: string; kind?: Folder['kind'] }
  /** What was in it moves up to where it was. No document is deleted. */
  | { op: 'folder.delete'; id: string }
  /**
   * Puts a document or folder in reading order: in a folder, in another document (a subchapter),
   * or with null in no book. Goes last unless `before` names one already there. Does not move it on the map.
   */
  | { op: 'shelf.place'; id: string; parentId: string | null; before?: string | null }
  | { op: 'world.update'; name?: string; calendar?: { suffix?: string; now?: number | null } }

export class OpError extends Error {}

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const ASSET = /^[a-z0-9-]+\.(png|jpg|webp|gif)$/

export function newId(prefix = 'e'): string {
  return prefix + '-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12)
}

/** An op as people and Claude may write it: creates can carry `ref`, ids can be "$ref". */
export type LooseOp = Op & { ref?: string }

export function prepareOps(input: LooseOp[]): Op[] {
  const refs = new Map<string, string>()
  const resolve = (v: unknown): unknown => {
    if (typeof v !== 'string' || !v.startsWith('$')) return v
    const id = refs.get(v.slice(1))
    if (!id) throw new OpError(`Unknown reference ${v}. Give an earlier create op "ref": "${v.slice(1)}".`)
    return id
  }
  /** Lets documents written in the same batch link to things created in it. */
  const inText = (s: string) => s.replace(/\(world:\$([\w-]+)\)/g, (_, r) => `(world:${resolve('$' + r)})`)

  // Ids are handed out first so an op can point at something created later in the batch.
  const ops = input.map((raw) => {
    const op = structuredClone(raw) as any
    if (op.op === 'entity.create') { op.id ??= newId('e'); op.itemId ??= newId('i') }
    if (op.op === 'item.create') { op.item = { ...op.item, id: op.item?.id ?? newId('i') } }
    if (op.op === 'relation.create') op.id ??= newId('r')
    if (op.op === 'link.create') op.id ??= newId('l')
    if (op.op === 'folder.create') op.id ??= newId('f')
    if (op.ref) {
      if (refs.has(op.ref)) throw new OpError(`Reference "${op.ref}" is used twice.`)
      refs.set(op.ref, op.op === 'item.create' ? op.item.id : op.id)
      delete op.ref
    }
    return op
  })
  for (const op of ops) {
    for (const k of ['id', 'parentId', 'boardId', 'from', 'to', 'before']) if (k in op) op[k] = resolve(op[k])
    if (op.item?.entityId) op.item.entityId = resolve(op.item.entityId)
    if (op.patch?.from) op.patch.from = resolve(op.patch.from)
    if (op.patch?.to) op.patch.to = resolve(op.patch.to)
    if (typeof op.markdown === 'string') op.markdown = inText(op.markdown)
    if (typeof op.doc === 'string') op.doc = inText(op.doc)
  }
  return ops
}

/** Makes a thing of every era of an older world, with the same name and years. True when there were any. */
export function convertEras(w: World, at: string): boolean {
  const old = w.calendar.eras
  if (!old.length) return false
  applyOps(w, prepareOps(old.map((x) => ({
    op: 'entity.create', parentId: w.rootId, type: 'era', name: x.name.trim() || 'Era', start: x.start, ...(x.end !== undefined && { end: x.end }),
  }))), at)
  w.calendar.eras = []
  return true
}

export function emptyBoard(background: BoardBackground = 'stars'): Board {
  return { background, items: {}, links: {} }
}

export function blankWorld(id: string, name: string, at: string): World {
  const rootId = 'root'
  return {
    id, name, rev: 0, rootId, createdAt: at,
    calendar: { suffix: '', eras: [] },
    entities: {
      [rootId]: {
        id: rootId, parentId: null, type: 'world', name, summary: '', status: 'canon', fields: {}, tags: [],
        order: 0, doc: '', docRev: 0, createdAt: at, updatedAt: at,
      },
    },
    boards: { [rootId]: emptyBoard() },
    relations: {},
    folders: {},
  }
}

// ---------- reading helpers shared by everyone ----------

/** True if the entity or anything above it is in the trash. */
export function isTrashed(w: World, id: string): boolean {
  for (let e: Entity | undefined = w.entities[id]; e; e = e.parentId ? w.entities[e.parentId] : undefined) {
    if (e.trashedAt) return true
  }
  return !w.entities[id]
}

export function childrenOf(w: World, id: string): Entity[] {
  return Object.values(w.entities)
    .filter((e) => e.parentId === id && !e.trashedAt)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
}

/** Root first, the entity itself last. */
export function pathOf(w: World, id: string): Entity[] {
  const out: Entity[] = []
  for (let e: Entity | undefined = w.entities[id]; e; e = e.parentId ? w.entities[e.parentId] : undefined) out.unshift(e)
  return out
}

export function subtreeIds(w: World, id: string): string[] {
  const kids = new Map<string, string[]>()
  for (const e of Object.values(w.entities)) if (e.parentId) kids.set(e.parentId, [...(kids.get(e.parentId) ?? []), e.id])
  const out: string[] = []
  const stack = [id]
  while (stack.length) { const x = stack.pop()!; out.push(x); stack.push(...(kids.get(x) ?? [])) }
  return out
}

/** The card that stands for a child on its parent's board. */
export function homeItem(w: World, id: string): BoardItem | undefined {
  const p = w.entities[id]?.parentId
  return p ? Object.values(w.boards[p]?.items ?? {}).find((i) => i.entityId === id) : undefined
}

// ---------- the reducer ----------

function text(v: unknown, what: string, max = 2000): string {
  if (typeof v !== 'string') throw new OpError(`${what} must be text.`)
  if (v.length > max) throw new OpError(`${what} is longer than ${max} characters.`)
  return v
}
function num(v: unknown, what: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new OpError(`${what} must be a number.`)
  return v
}
function freshId(id: string | undefined, taken: object): string {
  if (!id || !ID.test(id)) throw new OpError(`"${id}" is not a valid id (use a-z, 0-9 and dashes).`)
  if (Object.hasOwn(taken, id)) throw new OpError(`The id "${id}" is already used.`)
  return id
}
function entity(w: World, id: string): Entity {
  const e = Object.hasOwn(w.entities, id) ? w.entities[id] : undefined
  if (!e) throw new OpError(`There is no entity with id "${id}".`)
  return e
}
function liveEntity(w: World, id: string): Entity {
  const e = entity(w, id)
  if (isTrashed(w, id)) throw new OpError(`"${e.name}" is in the trash. Restore it first.`)
  return e
}
function board(w: World, id: string): Board {
  liveEntity(w, id)
  return (w.boards[id] ??= emptyBoard())
}
function item(b: Board, id: string): BoardItem {
  const i = Object.hasOwn(b.items, id) ? b.items[id] : undefined
  if (!i) throw new OpError(`That board has no item with id "${id}".`)
  return i
}
const STATUSES = ['idea', 'draft', 'canon']
const VIEWS = ['card', 'token', 'page']
const COLORS = ['yellow', 'coral', 'green', 'blue', 'violet', 'white']
const KINDS = ['entity', 'note', 'text', 'frame', 'image']
const BACKGROUNDS = ['stars', 'plain', 'grid', 'image']
const ART_KINDS = ['planet', 'star', 'galaxy', 'nebula', 'blackhole', 'system', 'belt', 'emblem', 'ship', 'station', 'glyph']

function oneOf<T extends string>(v: T, list: string[], what: string): T {
  if (!list.includes(v)) throw new OpError(`${what} must be one of: ${list.join(', ')}.`)
  return v
}
function cleanTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) throw new OpError('tags must be a list.')
  return [...new Set(tags.map((t) => text(t, 'Tag', 60).trim()).filter(Boolean))]
}
function checkArt(a: Art): Art {
  oneOf(a.kind, ART_KINDS, 'art.kind')
  num(a.seed, 'art.seed')
  if (a.color !== undefined && !/^#[0-9a-f]{6}$/i.test(a.color)) throw new OpError('art.color must look like #aabbcc.')
  if (a.variant !== undefined) text(a.variant, 'art.variant', 40)
  return { kind: a.kind, seed: a.seed, ...(a.variant && { variant: a.variant }), ...(a.color && { color: a.color }) }
}
function asset(v: string): string {
  if (!ASSET.test(v)) throw new OpError(`"${v}" is not an uploaded picture. Upload the file first and use the name you get back.`)
  return v
}

function placeCard(b: Board, id: string, entityId: string, view: EntityView, x?: number, y?: number): void {
  const { w, h } = DEFAULT_SIZE[view]
  const spot = x !== undefined && y !== undefined ? { x: num(x, 'x'), y: num(y, 'y') } : findSpot(b, w, h)
  b.items[id] = { id, kind: 'entity', entityId, view, ...spot, w, h, z: topZ(b) }
}
const topZ = (b: Board) => Math.max(0, ...Object.values(b.items).map((i) => i.z)) + 1

function removeItem(b: Board, id: string): void {
  delete b.items[id]
  for (const l of Object.values(b.links)) if (l.from === id || l.to === id) delete b.links[l.id]
}

function folder(w: World, id: string): Folder {
  const f = Object.hasOwn(w.folders, id) ? w.folders[id] : undefined
  if (!f) throw new OpError(`There is no book or section with id "${id}".`)
  return f
}
/** Gives the folders and documents under one parent the places 1, 2, 3… */
function lineUp(w: World, parentId: string | null, ids: string[]): void {
  ids.forEach((id, n) => {
    const f = w.folders[id]
    if (f) { f.parentId = parentId; f.order = n + 1; return }
    // A subchapter whose chapter is in the trash still belongs to it, for when it comes back.
    const e = w.entities[id]
    e.shelf = { parentId: e.shelf && shelfParent(w, e) === parentId ? e.shelf.parentId : parentId, order: n + 1 }
  })
}

function rename(w: World, id: string, name: string): void {
  const e = w.entities[id]
  const clean = text(name, 'Name', 200).trim()
  if (!clean) throw new OpError('A name cannot be empty.')
  e.name = clean
  if (id === w.rootId) w.name = clean
}

function applyOne(w: World, o: Op, at: string): void {
  switch (o.op) {
    case 'entity.create': {
      liveEntity(w, o.parentId)
      const id = freshId(o.id, w.entities)
      if (Object.hasOwn(w.folders, id)) throw new OpError(`The id "${id}" is already used.`)
      if (o.type === 'world') throw new OpError('Only the top of the tree can have type "world".')
      const name = text(o.name, 'Name', 200).trim()
      if (!name) throw new OpError('A name cannot be empty.')
      const type = text(o.type, 'Type', 40)
      const siblings = childrenOf(w, o.parentId)
      const e: Entity = {
        id, parentId: o.parentId, type, name,
        summary: text(o.summary ?? '', 'Summary'),
        status: oneOf(o.status ?? 'idea', STATUSES, 'status'),
        fields: {}, tags: cleanTags(o.tags ?? []),
        order: (siblings.at(-1)?.order ?? 0) + 1,
        doc: text(o.doc ?? '', 'Document', 2_000_000), docRev: 0, createdAt: at, updatedAt: at,
      }
      for (const [k, v] of Object.entries(o.fields ?? {})) e.fields[text(k, 'Field name', 80)] = text(v, `Field "${k}"`, 5000)
      e.art = o.art ? checkArt(o.art) : defaultArt(type, id)
      if (o.image) e.image = asset(o.image)
      if (o.start !== undefined) e.start = num(o.start, 'start')
      if (o.end !== undefined) e.end = num(o.end, 'end')
      w.entities[id] = e
      w.boards[id] = emptyBoard(entityType(type).background)
      const b = board(w, o.parentId)
      placeCard(b, freshId(o.itemId, b.items), id, oneOf(o.view ?? entityType(type).view, VIEWS, 'view'), o.x, o.y)
      return
    }
    case 'entity.update': {
      const e = liveEntity(w, o.id)
      const p = o.patch ?? {}
      if (p.name !== undefined) rename(w, o.id, p.name)
      if (p.type !== undefined) {
        if ((p.type === 'world') !== (o.id === w.rootId)) throw new OpError('The top of the tree must keep type "world".')
        e.type = text(p.type, 'Type', 40)
      }
      if (p.summary !== undefined) e.summary = text(p.summary, 'Summary')
      if (p.status !== undefined) e.status = oneOf(p.status, STATUSES, 'status')
      if (p.tags !== undefined) e.tags = cleanTags(p.tags)
      if (p.order !== undefined) e.order = num(p.order, 'order')
      for (const [k, v] of Object.entries(p.fields ?? {})) {
        if (v === null) delete e.fields[k]
        else e.fields[text(k, 'Field name', 80)] = text(v, `Field "${k}"`, 5000)
      }
      if (p.art === null) delete e.art
      else if (p.art) e.art = checkArt(p.art)
      if (p.image === null) delete e.image
      else if (p.image) e.image = asset(p.image)
      for (const k of ['start', 'end'] as const) {
        if (p[k] === null) delete e[k]
        else if (p[k] !== undefined) e[k] = num(p[k], k)
      }
      e.updatedAt = at
      return
    }
    case 'entity.move': {
      const e = liveEntity(w, o.id)
      if (o.id === w.rootId) throw new OpError('The world itself cannot be moved.')
      liveEntity(w, o.parentId)
      if (subtreeIds(w, o.id).includes(o.parentId)) throw new OpError(`"${e.name}" cannot be moved inside itself.`)
      const from = w.boards[e.parentId!]
      const card = homeItem(w, o.id)
      if (e.parentId !== o.parentId) {
        const to = board(w, o.parentId)
        // A shortcut that already sits on the new parent's board becomes the real card.
        const existing = Object.values(to.items).find((i) => i.entityId === o.id)
        if (card) removeItem(from, card.id)
        if (!existing) placeCard(to, card && !to.items[card.id] ? card.id : `i-${o.id}`.slice(0, 64), o.id, card?.view ?? 'card', o.x, o.y)
        e.parentId = o.parentId
        e.order = o.order ?? (childrenOf(w, o.parentId).filter((c) => c.id !== o.id).at(-1)?.order ?? 0) + 1
      } else if (o.order !== undefined) e.order = num(o.order, 'order')
      e.updatedAt = at
      return
    }
    case 'entity.delete': {
      const e = liveEntity(w, o.id)
      if (o.id === w.rootId) throw new OpError('The world itself cannot be deleted here.')
      e.trashedAt = at
      return
    }
    case 'entity.restore': {
      const e = entity(w, o.id)
      if (!e.trashedAt) throw new OpError(`"${e.name}" is not in the trash.`)
      delete e.trashedAt
      // Its old home may be gone or still in the trash: bring it back at the top level.
      if (isTrashed(w, o.id)) {
        const old = w.boards[e.parentId!]
        const card = old && Object.values(old.items).find((i) => i.entityId === o.id)
        if (card) removeItem(old, card.id)
        e.parentId = w.rootId
        placeCard(w.boards[w.rootId], `i-${o.id}`.slice(0, 64), o.id, card?.view ?? 'card')
      }
      return
    }
    case 'entity.purge': {
      const e = entity(w, o.id)
      if (!e.trashedAt) throw new OpError(`"${e.name}" must be in the trash before it can be removed for good.`)
      const gone = new Set(subtreeIds(w, o.id))
      for (const id of gone) { delete w.entities[id]; delete w.boards[id] }
      for (const b of Object.values(w.boards)) for (const i of Object.values(b.items)) if (i.entityId && gone.has(i.entityId)) removeItem(b, i.id)
      for (const r of Object.values(w.relations)) if (gone.has(r.from) || gone.has(r.to)) delete w.relations[r.id]
      return
    }
    case 'doc.set':
    case 'doc.append': {
      const e = liveEntity(w, o.id)
      const md = text(o.markdown, 'Document', 2_000_000)
      const next = o.op === 'doc.set' ? md : e.doc.trimEnd() + (e.doc.trim() ? '\n\n' : '') + md
      if (next === e.doc) return
      e.doc = next
      e.docRev++
      e.updatedAt = at
      return
    }
    case 'item.create': {
      const b = board(w, o.boardId)
      const i = o.item
      const kind = oneOf(i.kind, KINDS, 'item.kind')
      const id = freshId(i.id, b.items)
      if (kind === 'entity') {
        const e = liveEntity(w, i.entityId ?? '')
        if (e.id === o.boardId) throw new OpError('A board cannot show its own card.')
        if (Object.values(b.items).some((x) => x.entityId === e.id)) throw new OpError(`"${e.name}" is already on that board.`)
        placeCard(b, id, e.id, oneOf(i.view ?? 'card', VIEWS, 'view'), i.x, i.y)
        return
      }
      const size = DEFAULT_SIZE[kind]
      const w0 = num(i.w ?? size.w, 'w'), h0 = num(i.h ?? size.h, 'h')
      const spot = i.x !== undefined && i.y !== undefined ? { x: num(i.x, 'x'), y: num(i.y, 'y') } : findSpot(b, w0, h0)
      const made: BoardItem = { id, kind, ...spot, w: w0, h: h0, z: kind === 'frame' ? 0 : topZ(b), text: text(i.text ?? '', 'Text', 20000) }
      if (kind === 'note' || kind === 'frame') made.color = oneOf(i.color ?? (kind === 'note' ? 'yellow' : 'white'), COLORS, 'color')
      if (kind === 'image') made.image = asset(i.image ?? '')
      b.items[id] = made
      return
    }
    case 'item.update': {
      const b = board(w, o.boardId)
      const i = item(b, o.id)
      const p = o.patch
      for (const k of ['x', 'y', 'z'] as const) if (p[k] !== undefined) i[k] = num(p[k], k)
      for (const k of ['w', 'h'] as const) if (p[k] !== undefined) i[k] = Math.max(24, num(p[k], k))
      if (p.text !== undefined) i.text = text(p.text, 'Text', 20000)
      if (p.color !== undefined) i.color = oneOf(p.color, COLORS, 'color')
      if (p.image !== undefined) i.image = asset(p.image)
      if (p.view !== undefined && i.kind === 'entity') {
        i.view = oneOf(p.view, VIEWS, 'view')
        if (p.w === undefined && p.h === undefined) Object.assign(i, DEFAULT_SIZE[i.view])
      }
      return
    }
    case 'item.delete': {
      const b = board(w, o.boardId)
      const i = item(b, o.id)
      if (i.entityId && w.entities[i.entityId]?.parentId === o.boardId) {
        throw new OpError(`"${w.entities[i.entityId].name}" lives on this board. Use entity.delete to put it in the trash.`)
      }
      removeItem(b, o.id)
      return
    }
    case 'link.create': {
      const b = board(w, o.boardId)
      const id = freshId(o.id, b.links)
      const from = item(b, o.from), to = item(b, o.to)
      if (from.id === to.id) throw new OpError('A line needs two different ends.')
      if (from.entityId && to.entityId) throw new OpError('To connect two entities use relation.create.')
      const l: BoardLink = { id, from: from.id, to: to.id, label: text(o.label ?? '', 'Label', 200) }
      b.links[id] = l
      return
    }
    case 'link.update':
    case 'link.delete': {
      const b = board(w, o.boardId)
      if (!Object.hasOwn(b.links, o.id)) throw new OpError(`That board has no line with id "${o.id}".`)
      if (o.op === 'link.delete') delete b.links[o.id]
      else b.links[o.id].label = text(o.label, 'Label', 200)
      return
    }
    case 'relation.create': {
      const id = freshId(o.id, w.relations)
      liveEntity(w, o.from); liveEntity(w, o.to)
      if (o.from === o.to) throw new OpError('A connection needs two different entities.')
      const r: Relation = { id, from: o.from, to: o.to, kind: text(o.kind, 'Kind', 60).trim() || 'related', note: text(o.note ?? '', 'Note') }
      if (Object.values(w.relations).some((x) => x.from === r.from && x.to === r.to && x.kind === r.kind)) {
        throw new OpError(`"${w.entities[r.from].name}" and "${w.entities[r.to].name}" already have the connection "${r.kind}".`)
      }
      if (o.start !== undefined) r.start = num(o.start, 'start')
      if (o.end !== undefined) r.end = num(o.end, 'end')
      w.relations[id] = r
      return
    }
    case 'relation.update':
    case 'relation.delete': {
      const r = Object.hasOwn(w.relations, o.id) ? w.relations[o.id] : undefined
      if (!r) throw new OpError(`There is no connection with id "${o.id}".`)
      if (o.op === 'relation.delete') { delete w.relations[o.id]; return }
      const p = o.patch
      if (p.kind !== undefined) r.kind = text(p.kind, 'Kind', 60).trim() || 'related'
      if (p.note !== undefined) r.note = text(p.note, 'Note')
      if (p.from !== undefined) r.from = liveEntity(w, p.from).id
      if (p.to !== undefined) r.to = liveEntity(w, p.to).id
      if (r.from === r.to) throw new OpError('A connection needs two different entities.')
      for (const k of ['start', 'end'] as const) {
        if (p[k] === null) delete r[k]
        else if (p[k] !== undefined) r[k] = num(p[k], k)
      }
      return
    }
    case 'board.update': {
      const b = board(w, o.boardId)
      if (o.image === null) { delete b.image; if (b.background === 'image') b.background = 'plain' }
      else if (o.image) { b.image = asset(o.image); b.background = 'image'; b.imageWidth ??= 1600 }
      if (o.imageWidth !== undefined) b.imageWidth = Math.max(100, num(o.imageWidth, 'imageWidth'))
      if (o.background !== undefined) {
        oneOf(o.background, BACKGROUNDS, 'background')
        if (o.background === 'image' && !b.image) throw new OpError('Set an image first.')
        b.background = o.background
      }
      return
    }
    case 'folder.create': {
      const id = freshId(o.id, w.folders)
      if (Object.hasOwn(w.entities, id)) throw new OpError(`The id "${id}" is already used.`)
      const name = text(o.name, 'Name', 200).trim()
      if (!name) throw new OpError('A name cannot be empty.')
      const parentId = o.parentId ? folder(w, o.parentId).id : null
      const others = shelfSiblings(w, parentId)
      if (!parentId) others.sort((a, b) => Number(!w.folders[a]) - Number(!w.folders[b]))
      w.folders[id] = { id, kind: oneOf(o.kind, ['book', 'section'], 'kind'), name, parentId, order: 0 }
      // At the top, books come before the documents that are in none.
      const last = parentId ? others.length : others.filter((x) => w.folders[x]).length
      lineUp(w, parentId, [...others.slice(0, last), id, ...others.slice(last)].filter((x) => parentId || w.folders[x] || w.entities[x].shelf))
      return
    }
    case 'folder.update': {
      const f = folder(w, o.id)
      if (o.name !== undefined) {
        f.name = text(o.name, 'Name', 200).trim() || f.name
      }
      if (o.kind !== undefined) f.kind = oneOf(o.kind, ['book', 'section'], 'kind')
      return
    }
    case 'folder.delete': {
      const f = folder(w, o.id)
      const parentId = f.parentId
      const order = shelfSiblings(w, parentId).flatMap((x) => (x === o.id ? shelfSiblings(w, o.id) : [x]))
      // Also documents in the trash, so that they come back to the right place.
      for (const e of Object.values(w.entities)) if (e.shelf?.parentId === o.id) e.shelf.parentId = parentId
      delete w.folders[o.id]
      lineUp(w, parentId, order)
      return
    }
    case 'shelf.place': {
      const isFolder = Object.hasOwn(w.folders, o.id)
      if (!isFolder) liveEntity(w, o.id)
      if (o.parentId && !Object.hasOwn(w.folders, o.parentId)) {
        liveEntity(w, o.parentId)
        if (isFolder) throw new OpError('A book or section cannot go inside a document.')
      }
      if (onShelfUnder(w, o.parentId, o.id)) throw new OpError('It cannot be moved inside itself.')
      const order = shelfSiblings(w, o.parentId).filter((x) => x !== o.id)
      const at = o.before ? order.indexOf(o.before) : order.length
      if (at < 0) throw new OpError(`"${o.before}" is not in that place, so nothing can go before it.`)
      order.splice(at, 0, o.id)
      if (!isFolder) w.entities[o.id].shelf = { parentId: o.parentId, order: 0 }
      lineUp(w, o.parentId, order)
      return
    }
    case 'world.update': {
      if (o.name !== undefined) rename(w, w.rootId, o.name)
      const c = o.calendar
      if (c) {
        if (c.suffix !== undefined) w.calendar.suffix = text(c.suffix, 'Suffix', 20)
        if (c.now === null) delete w.calendar.now
        else if (c.now !== undefined) w.calendar.now = num(c.now, 'now')
        if ('eras' in c) throw new OpError('An era is a thing of its own now: use entity.create with type "era", start and end.')
      }
      return
    }
    default:
      throw new OpError(`Unknown op "${(o as { op?: unknown }).op}".`)
  }
}

/** Changes `w` in place (call it on an immer draft). Throws OpError, naming the op that failed. */
export function applyOps(w: World, ops: Op[], at: string): void {
  if (!Array.isArray(ops)) throw new OpError('ops must be a list.')
  ops.forEach((o, n) => {
    try {
      applyOne(w, o, at)
    } catch (err) {
      if (err instanceof OpError) throw ops.length > 1 ? new OpError(`Op ${n + 1} (${o?.op}): ${err.message}`) : err
      throw err instanceof TypeError ? new OpError(`Op ${n + 1} (${o?.op}) is missing something: ${err.message}`) : err
    }
  })
}
