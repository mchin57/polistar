/** Finding entities by a few typed letters, shared by the pickers and the "@" menu. */
import { isTrashed, pathOf } from '../../shared/ops.ts'
import type { Entity, World } from '../../shared/types.ts'

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Higher is better; 0 means no match. Letters may be skipped, in order. */
function score(name: string, q: string): number {
  if (!q) return 1
  if (name === q) return 1000
  if (name.startsWith(q)) return 800 - name.length
  const at = name.indexOf(q)
  if (at >= 0) return (name[at - 1] === ' ' ? 700 : 500) - name.length
  if (q.includes(' ')) return q.split(/\s+/).every((word) => name.includes(word)) ? 300 - name.length / 10 : 0
  let i = 0, gaps = 0, last = -1
  for (const ch of q) {
    i = name.indexOf(ch, last + 1)
    if (i < 0) return 0
    if (last >= 0) gaps += i - last - 1
    last = i
  }
  return gaps > q.length * 3 ? 0 : 200 - gaps - name.length / 10
}

export function matchEntities(w: World, query: string, exclude?: ReadonlySet<string>, limit = 8): Entity[] {
  const q = fold(query.trim())
  return Object.values(w.entities)
    .filter((e) => !exclude?.has(e.id) && !isTrashed(w, e.id))
    .map((e) => ({ e, s: score(fold(e.name), q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || (q ? 0 : b.e.updatedAt.localeCompare(a.e.updatedAt)) || a.e.name.localeCompare(b.e.name))
    .slice(0, limit)
    .map((x) => x.e)
}

/** Where it lives, without its own name. */
export const parentPath = (w: World, id: string) => pathOf(w, id).slice(0, -1).map((p) => p.name).join(' / ')
