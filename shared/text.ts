/** Links between documents, and search. */
import { isTrashed, pathOf } from './ops.ts'
import type { Entity, World } from './types.ts'

const LINK = /\[((?:\\.|[^\]\\])*)\]\(world:([a-z0-9][a-z0-9-]*)\)/g

/** Ids this Markdown links to, in order, without repeats. */
export function linkedIds(md: string): string[] {
  return [...new Set([...md.matchAll(LINK)].map((m) => m[2]))]
}

/** Entities whose document links to `id`. */
export function backlinks(w: World, id: string): Entity[] {
  return Object.values(w.entities).filter((e) => e.id !== id && e.doc.includes(`(world:${id})`) && !isTrashed(w, e.id))
}

/** Markdown reduced to readable words, for previews and search. */
export function plain(md: string): string {
  return md
    .replace(LINK, '$1')
    .replace(/<\/?(?:u|span)\b[^>]*>/gi, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}|>|[-*+]( \[[ xX]\])?|\d+\.)\s+/gm, '')
    .replace(/[*_`~\\]/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export interface Hit { entity: Entity; path: string; snippet: string; score: number }

/** Every word must appear somewhere. Names count most, then fields and tags, then documents and notes. */
export function search(w: World, query: string, limit = 30): Hit[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const hits: Hit[] = []
  for (const e of Object.values(w.entities)) {
    if (isTrashed(w, e.id)) continue
    const name = fold(e.name)
    const meta = fold([e.type, e.summary, ...e.tags, ...Object.values(e.fields)].join(' \n '))
    const notes = Object.values(w.boards[e.id]?.items ?? {}).map((i) => i.text ?? '').filter(Boolean).join('\n')
    const body = plain(e.doc) + '\n' + notes
    const bodyF = fold(body)
    let score = 0
    let ok = true
    for (const q of words) {
      if (name === q) score += 120
      else if (name.startsWith(q)) score += 80
      else if (name.includes(q)) score += 50
      else if (meta.includes(q)) score += 15
      else if (bodyF.includes(q)) score += 5
      else { ok = false; break }
    }
    if (!ok) continue
    let snippet = e.summary
    const inBody = words.map((q) => bodyF.indexOf(q)).filter((i) => i >= 0)
    if (inBody.length && !words.every((q) => name.includes(q) || meta.includes(q))) {
      const at = Math.max(0, Math.min(...inBody) - 40)
      snippet = (at ? '…' : '') + body.slice(at, at + 140).replace(/\s+/g, ' ').trim()
    }
    const path = pathOf(w, e.id).slice(0, -1).map((p) => p.name).join(' / ')
    hits.push({ entity: e, path, snippet, score })
  }
  return hits.sort((a, b) => b.score - a.score || a.entity.name.localeCompare(b.entity.name)).slice(0, limit)
}

/**
 * Finds an entity from what a person would call it: an id, a name, or a path
 * such as "Meridian/Kessra". Throws with the choices when several fit.
 */
export function findEntity(w: World, what: string): Entity {
  if (Object.hasOwn(w.entities, what)) return w.entities[what]
  const parts = what.split('/').map((p) => fold(p.trim())).filter(Boolean)
  const live = Object.values(w.entities).filter((e) => !isTrashed(w, e.id))
  const fits = (test: (name: string, q: string) => boolean) => live.filter((e) => {
    const names = pathOf(w, e.id).map((p) => fold(p.name))
    if (!parts.length || !test(names.pop()!, parts.at(-1)!)) return false
    let i = parts.length - 2
    for (let n = names.length - 1; n >= 0 && i >= 0; n--) if (names[n].includes(parts[i])) i--
    return i < 0
  })
  let found = fits((n, q) => n === q)
  if (!found.length) found = fits((n, q) => n.includes(q))
  if (found.length === 1) return found[0]
  if (!found.length) throw new Error(`Nothing is called "${what}".`)
  const list = found.slice(0, 12).map((e) => `  ${e.id}  ${pathOf(w, e.id).map((p) => p.name).join(' / ')}`).join('\n')
  throw new Error(`"${what}" fits ${found.length} things. Use an id or a longer path:\n${list}`)
}
