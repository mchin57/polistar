/** The readable half of an export: the tree as folders of Markdown pages. */
import { yearText } from '../shared/checks.ts'
import { relationKind, entityType } from '../shared/entityTypes.ts'
import { childrenOf, isTrashed, pathOf } from '../shared/ops.ts'
import { shelfTree } from '../shared/shelf.ts'
import type { ShelfNode } from '../shared/shelf.ts'
import type { Entity, World } from '../shared/types.ts'
import { RESERVED } from './files.ts'

/** A file or folder name Windows accepts. */
export function safeName(name: string): string {
  let s = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim()
  s = [...s].slice(0, 60).join('').replace(/[. ]+$/, '')
  if (!s || /^\.+$/.test(s)) return 'Untitled'
  return RESERVED.test(s) ? `_${s}` : s
}

/** entity id -> path below pages/, such as "Meridian/Meridian.md". */
export function pagePaths(w: World): Map<string, string> {
  const out = new Map<string, string>()
  const unique = (taken: Set<string>, want: string) => {
    let name = want
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${want} (${n})`
    taken.add(name.toLowerCase())
    return name
  }
  const walk = (parent: string, dir: string, taken: Set<string>) => {
    for (const e of childrenOf(w, parent)) {
      const name = unique(taken, safeName(e.name))
      if (!childrenOf(w, e.id).length) out.set(e.id, `${dir}${name}.md`)
      else {
        out.set(e.id, `${dir}${name}/${name}.md`)
        walk(e.id, `${dir}${name}/`, new Set([name.toLowerCase()]))
      }
    }
  }
  const root = safeName(w.name)
  out.set(w.rootId, `${root}.md`)
  walk(w.rootId, '', new Set([root.toLowerCase()]))
  return out
}

function relative(from: string, to: string): string {
  const a = from.split('/').slice(0, -1), b = to.split('/')
  while (a.length && b.length > 1 && a[0] === b[0]) { a.shift(); b.shift() }
  return [...a.map(() => '..'), ...b].map((s) => encodeURIComponent(s).replace(/\(/g, '%28').replace(/\)/g, '%29')).join('/')
}

export function pages(w: World): Map<string, string> {
  const paths = pagePaths(w)
  const out = new Map<string, string>()
  for (const [id, file] of paths) {
    const e = w.entities[id]
    const rewrite = (md: string) => md.replace(/\(world:([a-z0-9-]+)\)/g, (m, target) => {
      const to = paths.get(target)
      return to ? `(${relative(file, to)})` : m
    })
    const link = (x: Entity) => `[${x.name.replace(/[[\]\\]/g, '\\$&')}](${relative(file, paths.get(x.id)!)})`
    const lines = [`# ${e.name}`, '', `*${entityType(e.type).label} · ${e.status} · ${pathOf(w, id).map((p) => p.name).join(' / ')}*`]
    if (e.summary) lines.push('', e.summary)
    const fields = Object.entries(e.fields).filter(([, v]) => v)
    if (fields.length) {
      const label = (k: string) => entityType(e.type).fields.find((f) => f.key === k)?.label ?? k
      lines.push('', '## Details', '', ...fields.map(([k, v]) => `- **${label(k)}:** ${v.replace(/\n/g, ' ')}`))
    }
    if (e.start !== undefined || e.end !== undefined) {
      lines.push('', '## Dates', '')
      if (e.start !== undefined) lines.push(`- Begins: ${yearText(w, e.start)}`)
      if (e.end !== undefined) lines.push(`- Ends: ${yearText(w, e.end)}`)
    }
    if (e.tags.length) lines.push('', `Tags: ${e.tags.join(', ')}`)
    const connections: string[] = []
    for (const r of Object.values(w.relations)) {
      if ((r.from !== id && r.to !== id) || isTrashed(w, r.from) || isTrashed(w, r.to)) continue
      const kind = relationKind(r.kind)
      const other = w.entities[r.from === id ? r.to : r.from]
      const years = r.start !== undefined || r.end !== undefined
        ? ` (${r.start !== undefined ? yearText(w, r.start) : '?'} to ${r.end !== undefined ? yearText(w, r.end) : 'now'})` : ''
      connections.push(`- ${r.from === id ? kind.label : kind.reverse} ${link(other)}${years}${r.note ? `: ${r.note}` : ''}`)
    }
    if (connections.length) lines.push('', '## Connections', '', ...connections)
    if (e.doc.trim()) lines.push('', '## Document', '', rewrite(e.doc.trim()))
    const notes = Object.values(w.boards[id]?.items ?? {}).filter((i) => i.kind !== 'entity' && i.text?.trim())
      .sort((a, b) => a.y - b.y || a.x - b.x)
    if (notes.length) lines.push('', '## Board notes', '', ...notes.map((i) => `- ${rewrite(i.text!.trim()).replace(/\n/g, '\n  ')}`))
    out.set(file, lines.join('\n') + '\n')
  }
  return out
}

/** Every book as one Markdown file, in reading order. Links become plain words. */
export function books(w: World): Map<string, string> {
  const out = new Map<string, string>()
  const taken = new Set<string>()
  for (const book of shelfTree(w).filter((n) => n.folder)) {
    const parts: string[] = []
    const walk = (n: ShelfNode, depth: number) => {
      parts.push(`${'#'.repeat(Math.min(6, depth))} ${n.name}`)
      const text = n.entity?.doc.trim().replace(/\[((?:\\.|[^\]\\])*)\]\(world:[a-z0-9-]+\)/g, '$1')
      if (text) parts.push(text)
      for (const c of n.children) walk(c, depth + 1)
    }
    walk(book, 1)
    const base = safeName(book.name)
    let name = base
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${base} (${i})`
    taken.add(name.toLowerCase())
    out.set(`${name}.md`, parts.join('\n\n') + '\n')
  }
  return out
}
