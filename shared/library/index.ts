import type { LooseOp } from '../ops.ts'
import { hash } from '../entityTypes.ts'
import type { Asset, AssetCategory, AssetNode } from './types.ts'
import { planets } from './planets.ts'
import { space } from './space.ts'
import { powers } from './powers.ts'
import { life } from './life.ts'
import { things } from './things.ts'
import { story } from './story.ts'

export const LIBRARY: Asset[] = [...planets, ...space, ...powers, ...life, ...things, ...story]

export const CATEGORIES: AssetCategory[] = [
  'Planets', 'Stars and systems', 'Deep space', 'Empires', 'Factions', 'Species',
  'Characters', 'Ships', 'Stations and places', 'Technology', 'Events and stories',
]

export function countNodes(n: AssetNode): number {
  return 1 + (n.children ?? []).reduce((s, c) => s + countNodes(c), 0)
}

/**
 * The ops that put a library asset (with everything nested in it) into a world.
 * `salt` makes refs unique and re-rolls the art, so two ice worlds never look alike.
 */
export function assetOps(asset: Asset, parentId: string, opts: { name?: string; x?: number; y?: number; salt?: string; ref?: string } = {}): LooseOp[] {
  const salt = opts.salt ?? crypto.randomUUID().slice(0, 8)
  const ops: LooseOp[] = []
  let n = 0
  const scoped = (key: string) => `${salt}-${key}`
  const walk = (node: AssetNode, parent: string, top: boolean) => {
    const ref = top && opts.ref ? opts.ref : scoped(node.key ?? `n${n}`)
    n++
    if (node.key) keyToRef.set(node.key, ref)
    ops.push({
      op: 'entity.create', ref, parentId: parent, type: node.type, name: (top && opts.name) || node.name,
      summary: node.summary, status: 'idea', fields: node.fields, tags: node.tags, doc: node.doc, view: node.view,
      start: node.start, end: node.end,
      art: node.art && { ...node.art, seed: (node.art.seed + hash(salt)) % 100000 },
      x: top ? opts.x : node.x, y: top ? opts.y : node.y,
    })
    for (const c of node.children ?? []) walk(c, '$' + ref, false)
    for (const note of node.notes ?? []) {
      ops.push({ op: 'item.create', boardId: '$' + ref, item: { kind: 'note', text: note.text, color: note.color ?? 'yellow', x: note.x, y: note.y } })
    }
  }
  const keyToRef = new Map<string, string>()
  walk(asset.node, parentId, true)
  for (const r of asset.relations ?? []) {
    ops.push({ op: 'relation.create', from: '$' + keyToRef.get(r.from), to: '$' + keyToRef.get(r.to), kind: r.kind, note: r.note })
  }
  // Documents name keys; point them at this copy's refs.
  for (const o of ops) {
    if (o.op === 'entity.create' && o.doc) {
      o.doc = o.doc.replace(/\(world:\$([\w-]+)\)/g, (m, k) => (keyToRef.has(k) ? `(world:$${keyToRef.get(k)})` : m))
    }
  }
  return ops
}
