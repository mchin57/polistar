/** Checks a world that came from outside (an imported zip) before it is trusted. */
import { ENTITY_TYPES } from '../shared/entityTypes.ts'
import type { World } from '../shared/types.ts'
import { ASSET, ID, StoreError } from './files.ts'

const fail = (why: string): never => { throw new StoreError(422, `This is not a valid Polistar world: ${why}.`) }
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const optNum = (v: unknown) => v === undefined || isNum(v)
const optAsset = (v: unknown) => v === undefined || (isStr(v) && ASSET.test(v))
const need = (ok: unknown, why: string) => { if (!ok) fail(why) }
const table = (v: unknown, what: string): [string, Record<string, any>][] => {
  if (!isObj(v)) fail(`${what} is missing`)
  return Object.entries(v as Record<string, unknown>).map(([k, x]) => {
    need(ID.test(k), `${what} has a bad id "${k.slice(0, 40)}"`)
    if (!isObj(x)) fail(`${what} "${k}" is not an object`)
    return [k, x as Record<string, any>]
  })
}

export function validateWorld(input: unknown): World {
  if (!isObj(input)) fail('world.json does not hold a world')
  const w = input as Record<string, any>
  need(isStr(w.name) && w.name.trim() && w.name.length <= 200, 'it has no name')
  need(isStr(w.rootId) && ID.test(w.rootId), 'it has no root')
  need(isNum(w.rev), 'it has no revision number')
  need(isStr(w.createdAt), 'createdAt is missing')
  need(isObj(w.calendar) && isStr(w.calendar.suffix) && optNum(w.calendar.now) && Array.isArray(w.calendar.eras), 'the calendar is damaged')
  need(w.calendar.eras.every((e: any) => isObj(e) && isStr(e.id) && isStr(e.name) && isNum(e.start) && optNum(e.end)), 'an era is damaged')

  const entities = table(w.entities, 'entities')
  const has = (o: unknown, k: unknown) => isStr(k) && Object.hasOwn(o as object, k)
  need(has(w.entities, w.rootId), 'the root entity does not exist')
  need(w.entities[w.rootId].parentId === null && w.entities[w.rootId].type === 'world', 'the root entity is not the top of the tree')
  for (const [id, e] of entities) {
    const at = `entity "${id}"`
    need(e.id === id, `${at} has a different id inside`)
    need(isStr(e.name) && isStr(e.type) && isStr(e.summary) && isStr(e.doc), `${at} is missing text`)
    need(['idea', 'draft', 'canon'].includes(e.status), `${at} has an unknown status`)
    need(isObj(e.fields) && Object.values(e.fields).every(isStr), `${at} has damaged fields`)
    need(Array.isArray(e.tags) && e.tags.every(isStr), `${at} has damaged tags`)
    need(isNum(e.order) && isNum(e.docRev) && optNum(e.start) && optNum(e.end), `${at} has a damaged number`)
    need(isStr(e.createdAt) && isStr(e.updatedAt) && (e.trashedAt === undefined || isStr(e.trashedAt)), `${at} has a damaged date`)
    need(optAsset(e.image), `${at} names a bad picture`)
    need(e.art === undefined || (isObj(e.art) && isStr(e.art.kind) && isNum(e.art.seed)), `${at} has damaged art`)
    if (id !== w.rootId) {
      need(e.type !== 'world', `${at} has type "world" below the top`)
      need(has(w.entities, e.parentId), `${at} has a parent that does not exist`)
    }
  }
  const safe = new Set<string>([w.rootId])
  for (const [id] of entities) {
    const seen = new Set<string>()
    for (let x: string = id; !safe.has(x); x = w.entities[x].parentId) {
      need(!seen.has(x), `"${x}" is inside itself`)
      seen.add(x)
    }
    for (const x of seen) safe.add(x)
  }

  const boards = table(w.boards, 'boards')
  for (const [id] of entities) need(has(w.boards, id), `entity "${id}" has no board`)
  for (const [id, b] of boards) {
    const at = `the board of "${id}"`
    need(has(w.entities, id), `${at} belongs to nothing`)
    need(['stars', 'plain', 'grid', 'image'].includes(b.background) && optAsset(b.image) && optNum(b.imageWidth), `${at} is damaged`)
    for (const [k, i] of table(b.items, 'board items')) {
      need(i.id === k && ['entity', 'note', 'text', 'frame', 'image'].includes(i.kind), `${at} has a damaged item`)
      need([i.x, i.y, i.w, i.h, i.z].every(isNum), `${at} has an item without a position`)
      need(i.text === undefined || isStr(i.text), `${at} has damaged text`)
      need(optAsset(i.image), `${at} names a bad picture`)
      if (i.kind === 'entity') need(has(w.entities, i.entityId), `${at} shows something that does not exist`)
      else need(i.entityId === undefined, `${at} has a damaged item`)
    }
    for (const [k, l] of table(b.links, 'board lines')) {
      need(l.id === k && has(b.items, l.from) && has(b.items, l.to) && isStr(l.label), `${at} has a damaged line`)
    }
  }
  for (const [id, r] of table(w.relations, 'connections')) {
    need(r.id === id && has(w.entities, r.from) && has(w.entities, r.to), `connection "${id}" points at nothing`)
    need(isStr(r.kind) && isStr(r.note) && optNum(r.start) && optNum(r.end), `connection "${id}" is damaged`)
  }
  w.folders ??= {}
  const folders = table(w.folders, 'books')
  for (const [id, f] of folders) {
    need(f.id === id && !has(w.entities, id) && ['book', 'section'].includes(f.kind) && isStr(f.name) && isNum(f.order), `book "${id}" is damaged`)
    need(f.parentId === null || has(w.folders, f.parentId), `book "${id}" is inside something that does not exist`)
  }
  for (const [id, e] of entities) {
    if (e.shelf === undefined) continue
    need(isObj(e.shelf) && isNum(e.shelf.order), `entity "${id}" has a damaged place among the documents`)
    const p = e.shelf.parentId
    need(p === null || has(w.folders, p) || (isStr(p) && ID.test(p)), `entity "${id}" has a damaged place among the documents`)
  }
  for (const id of [...folders, ...entities].map(([k]) => k)) {
    const seen = new Set<string>()
    for (let x: string | null | undefined = id; x; x = w.folders[x]?.parentId ?? w.entities[x]?.shelf?.parentId) {
      need(!seen.has(x), `"${x}" is inside itself among the documents`)
      seen.add(x)
    }
  }
  return w as World
}

export const typeLabel = (key: string): string => ENTITY_TYPES.find((t) => t.key === key)?.label ?? key
