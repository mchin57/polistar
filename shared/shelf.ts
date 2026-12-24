/**
 * The shelf: documents in reading order, grouped into books and sections.
 * It is separate from the world's tree, so a chapter can live on a planet's
 * board and still be chapter three of a book.
 */
import { isTrashed } from './ops.ts'
import type { Entity, Folder, World } from './types.ts'

export type ShelfKind = 'book' | 'section' | 'chapter' | 'subchapter' | 'page'

export interface ShelfNode {
  id: string
  name: string
  /** Where a document sits decides what it is: in a book a chapter, in a document a subchapter. */
  kind: ShelfKind
  folder?: Folder
  entity?: Entity
  children: ShelfNode[]
}

/** Something with writing in it, or that was given a place among the documents. */
export const isDocument = (e: Entity) => e.type === 'chapter' || !!e.shelf?.parentId || !!e.doc.trim()

/** The folder or document that holds it. A holder in the trash is skipped, so nothing disappears with it. */
export function shelfParent(w: World, e: Entity): string | null {
  const seen = new Set<string>()
  for (let p = e.shelf?.parentId ?? null; p && !seen.has(p); p = w.entities[p]?.shelf?.parentId ?? null) {
    if (Object.hasOwn(w.folders, p) || (Object.hasOwn(w.entities, p) && !isTrashed(w, p))) return p
    seen.add(p)
  }
  return null
}

interface Sibling { id: string; name: string; order: number }
const inOrder = (a: Sibling, b: Sibling) => a.order - b.order || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)

function groups(w: World): Map<string | null, Sibling[]> {
  const docs = new Map<string, Entity>()
  const take = (e: Entity) => {
    if (docs.has(e.id)) return
    docs.set(e.id, e)
    const p = shelfParent(w, e)
    if (p && w.entities[p]) take(w.entities[p])
  }
  for (const e of Object.values(w.entities)) if (isDocument(e) && !isTrashed(w, e.id)) take(e)
  const out = new Map<string | null, Sibling[]>()
  const put = (parent: string | null, s: Sibling) => { const l = out.get(parent); if (l) l.push(s); else out.set(parent, [s]) }
  for (const f of Object.values(w.folders)) put(f.parentId && w.folders[f.parentId] ? f.parentId : null, f)
  // Never placed by hand: after everything that was.
  for (const e of docs.values()) put(shelfParent(w, e), { id: e.id, name: e.name, order: e.shelf?.order ?? 1e9 })
  for (const l of out.values()) l.sort(inOrder)
  return out
}

export const shelfSiblings = (w: World, parentId: string | null): string[] => (groups(w).get(parentId) ?? []).map((s) => s.id)

/** Top level: books and sections, then documents that are in no book. */
export function shelfTree(w: World): ShelfNode[] {
  const g = groups(w)
  const build = (parent: string | null): ShelfNode[] => (g.get(parent) ?? []).map(({ id }) => {
    const folder = w.folders[id]
    if (folder) return { id, name: folder.name, kind: folder.kind, folder, children: build(id) }
    const e = w.entities[id]
    return { id, name: e.name, kind: parent === null ? 'page' : w.folders[parent] ? 'chapter' : 'subchapter', entity: e, children: build(id) }
  })
  const top = build(null)
  return [...top.filter((n) => n.folder), ...top.filter((n) => !n.folder)]
}

/** True if `id` is `inside`, or anywhere below it. */
export function onShelfUnder(w: World, id: string | null, inside: string): boolean {
  const seen = new Set<string>()
  for (let p = id; p && !seen.has(p); p = w.folders[p]?.parentId ?? w.entities[p]?.shelf?.parentId ?? null) {
    if (p === inside) return true
    seen.add(p)
  }
  return false
}

/** Folder first, down to the document itself: "Book One / Part two / Chapter 3". */
export function shelfPath(w: World, id: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (let p: string | null = id; p && !seen.has(p);) {
    seen.add(p)
    const f: Folder | undefined = w.folders[p]
    const e: Entity | undefined = w.entities[p]
    if (f) { out.unshift(f.name); p = f.parentId } else if (e) { out.unshift(e.name); p = shelfParent(w, e) } else break
  }
  return out
}
