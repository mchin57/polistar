/** The user's own library: anything from a world, with all that is inside it, kept to use again. */
import { childrenOf, isTrashed, newId, subtreeIds } from './ops.ts'
import type { LooseOp } from './ops.ts'
import { shelfParent, shelfSiblings } from './shelf.ts'
import type { Board, Entity, EntityView, Relation, World } from './types.ts'

export interface MyAsset {
  /** Always starts with "my-", so it is never mistaken for a built-in asset. */
  id: string
  name: string
  savedAt: string
  /** Set when removed; kept so that removing can be undone. */
  removedAt?: string
  rootId: string
  entities: Record<string, Entity>
  boards: Record<string, Board>
  relations: Relation[]
}

/** The top thing of an asset, for showing it. */
export const topOf = (a: MyAsset): Entity => a.entities[a.rootId]
export const sizeOf = (a: MyAsset): number => Object.keys(a.entities).length

export function pictures(a: Pick<MyAsset, 'entities' | 'boards'>): string[] {
  const out = new Set<string>()
  for (const e of Object.values(a.entities)) if (e.image) out.add(e.image)
  for (const b of Object.values(a.boards)) {
    if (b.image) out.add(b.image)
    for (const i of Object.values(b.items)) if (i.image) out.add(i.image)
  }
  for (const e of Object.values(a.entities)) for (const m of e.doc.matchAll(/\(asset:([a-z0-9-]+\.(?:png|jpg|webp|gif))\)/g)) out.add(m[1])
  return [...out]
}

/** Copies a thing out of a world. Connections come along when both ends do. */
export function takePiece(w: World, id: string): Pick<MyAsset, 'rootId' | 'entities' | 'boards' | 'relations'> {
  const ids = new Set(subtreeIds(w, id).filter((x) => !isTrashed(w, x)))
  const entities: MyAsset['entities'] = {}
  const boards: MyAsset['boards'] = {}
  for (const x of ids) {
    // Its place in a book belongs to that world, not to the asset.
    const { shelf: _shelf, ...e } = w.entities[x]
    entities[x] = { ...e, parentId: x === id ? null : e.parentId }
    const b = w.boards[x]
    const items = Object.fromEntries(Object.entries(b.items).filter(([, i]) => !i.entityId || ids.has(i.entityId)))
    boards[x] = { ...b, items, links: Object.fromEntries(Object.entries(b.links).filter(([, l]) => items[l.from] && items[l.to])) }
  }
  return { rootId: id, entities, boards, relations: Object.values(w.relations).filter((r) => ids.has(r.from) && ids.has(r.to)) }
}

/** The ops that put it into world `w`. Its pictures must already be there. */
export function pieceOps(a: MyAsset, w: World, parentId: string, opts: { name?: string; x?: number; y?: number; ref?: string } = {}): LooseOp[] {
  const ref = (id: string) => (id === a.rootId && opts.ref) || id
  const items = new Map<string, string>()
  const itemId = (board: string, id: string) => {
    const k = `${board}/${id}`
    if (!items.has(k)) items.set(k, newId('i'))
    return items.get(k)!
  }
  // Links to things that did not come along stay only where those things exist.
  const doc = (md: string) => md.replace(/\[((?:\\.|[^\]\\])*)\]\(world:([a-z0-9][a-z0-9-]*)\)/g,
    (m, text, id) => (a.entities[id] ? `[${text}](world:$${ref(id)})` : w.entities[id] ? m : text))
  const make: LooseOp[] = []
  const fill: LooseOp[] = []
  const walk = (id: string, into: string, card: { itemId?: string; x?: number; y?: number; view?: EntityView }) => {
    const e = a.entities[id]
    const b = a.boards[id]
    const boardId = '$' + ref(id)
    make.push({
      op: 'entity.create', ref: ref(id), parentId: into, type: e.type, name: (id === a.rootId && opts.name) || (id === a.rootId ? a.name : e.name),
      summary: e.summary, status: e.status, fields: e.fields, tags: e.tags, art: e.art, image: e.image, start: e.start, end: e.end, doc: doc(e.doc), ...card,
    })
    fill.push({ op: 'board.update', boardId, background: b.background === 'image' ? undefined : b.background, image: b.image, imageWidth: b.image ? b.imageWidth : undefined })
    const home = new Map(Object.values(b.items).filter((i) => i.entityId && a.entities[i.entityId]?.parentId === id).map((i) => [i.entityId!, i]))
    for (const i of Object.values(b.items).sort((p, q) => p.z - q.z)) {
      if (i.entityId && home.has(i.entityId)) {
        fill.push({ op: 'item.update', boardId, id: itemId(id, i.id), patch: { w: i.w, h: i.h } })
      } else {
        const { z: _z, entityId, ...rest } = i
        fill.push({ op: 'item.create', boardId, item: { ...rest, id: itemId(id, i.id), ...(entityId && { entityId: '$' + ref(entityId) }) } })
      }
    }
    for (const l of Object.values(b.links)) fill.push({ op: 'link.create', boardId, from: itemId(id, l.from), to: itemId(id, l.to), label: l.label })
    for (const c of Object.values(a.entities).filter((x) => x.parentId === id).sort((p, q) => p.order - q.order)) {
      const i = home.get(c.id)
      walk(c.id, boardId, i ? { itemId: itemId(id, i.id), x: i.x, y: i.y, view: i.view } : {})
    }
  }
  walk(a.rootId, parentId, { x: opts.x, y: opts.y })
  for (const r of a.relations) fill.push({ op: 'relation.create', from: '$' + ref(r.from), to: '$' + ref(r.to), kind: r.kind, note: r.note, start: r.start, end: r.end })
  return [...make, ...fill]
}

/** A thing taken out of a world to be put back into the same world. */
export type Copy = ReturnType<typeof takePiece> & { name: string }
export const copyOf = (w: World, id: string): Copy => ({ ...takePiece(w, id), name: w.entities[id].name })

const freeName = (taken: Set<string>, name: string): string => {
  const base = name.slice(0, 180)
  let out = name
  for (let n = 1; taken.has(out.toLowerCase()); n++) out = n === 1 ? `${base} copy` : `${base} copy ${n}`
  taken.add(out.toLowerCase())
  return out
}
const asAsset = (c: Copy): MyAsset => ({ ...c, id: 'copy', savedAt: '' })

/** Puts copies inside something. One that would share its name with a neighbour is called "… copy". */
export function pasteOps(w: World, copies: Copy[], parentId: string): LooseOp[] {
  const taken = new Set(childrenOf(w, parentId).map((e) => e.name.toLowerCase()))
  return copies.flatMap((c) => pieceOps(asAsset(c), w, parentId, { name: freeName(taken, c.name) }))
}

/** A copy of each, right after the original: on the map, and in its book. */
export function duplicateOps(w: World, ids: string[]): LooseOp[] {
  const names = new Map<string, Set<string>>()
  return ids.flatMap((id) => {
    const parentId = w.entities[id].parentId!
    const sibs = childrenOf(w, parentId)
    if (!names.has(parentId)) names.set(parentId, new Set(sibs.map((e) => e.name.toLowerCase())))
    const at = sibs.findIndex((e) => e.id === id), next = sibs[at + 1]
    const out: LooseOp[] = pieceOps(asAsset(copyOf(w, id)), w, parentId, { name: freeName(names.get(parentId)!, w.entities[id].name) })
    if (next) out.push({ op: 'entity.move', id: '$' + id, parentId, order: (sibs[at].order + next.order) / 2 })
    const book = shelfParent(w, w.entities[id])
    if (book) { const l = shelfSiblings(w, book); out.push({ op: 'shelf.place', id: '$' + id, parentId: book, before: l[l.indexOf(id) + 1] ?? null }) }
    return out
  })
}

/** An asset made from nothing but a picture. */
export function pictureAsset(id: string, name: string, type: string, image: string, at: string): MyAsset {
  const e: Entity = {
    id: 'e-top', parentId: null, type, name, summary: '', status: 'idea', image, fields: {}, tags: [], order: 0,
    doc: '', docRev: 0, createdAt: at, updatedAt: at,
  }
  return { id, name, savedAt: at, rootId: e.id, entities: { [e.id]: e }, boards: { [e.id]: { background: 'stars', items: {}, links: {} } }, relations: [] }
}
