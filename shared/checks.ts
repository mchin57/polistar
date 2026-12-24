/** Finds things that contradict each other or were left unfinished. Suggestions, never blockers. */
import { childrenOf, isTrashed, pathOf } from './ops.ts'
import { linkedIds, plain } from './text.ts'
import { relationKind } from './entityTypes.ts'
import type { Entity, World } from './types.ts'

export type CheckKind = 'contradiction' | 'broken' | 'link' | 'unfinished'

export interface Finding {
  /** Stable across runs. */
  id: string
  kind: CheckKind
  text: string
  /** What it is about; first is where to go. */
  entityIds: string[]
}

export function yearText(w: World, y: number): string {
  return w.calendar.suffix ? `${y} ${w.calendar.suffix}` : String(y)
}

export function runChecks(w: World): Finding[] {
  const out: Finding[] = []
  const live = Object.values(w.entities).filter((e) => !isTrashed(w, e.id))
  const ok = (id: string) => !!w.entities[id] && !isTrashed(w, id)
  const add = (kind: CheckKind, id: string, text: string, ...entityIds: string[]) => out.push({ id, kind, text, entityIds })
  const y = (n: number) => yearText(w, n)

  for (const e of live) {
    if (e.start !== undefined && e.end !== undefined && e.end < e.start) {
      add('contradiction', `span:${e.id}`, `${e.name} ends in ${y(e.end)}, before it begins in ${y(e.start)}.`, e.id)
    }
    const p = e.parentId ? w.entities[e.parentId] : undefined
    if (p && e.type === 'event' && e.start !== undefined && p.type !== 'world') {
      if (p.start !== undefined && e.start < p.start) add('contradiction', `early:${e.id}`, `${e.name} happens in ${y(e.start)}, but ${p.name} only begins in ${y(p.start)}.`, e.id, p.id)
      if (p.end !== undefined && e.start > p.end) add('contradiction', `late:${e.id}`, `${e.name} happens in ${y(e.start)}, after ${p.name} ended in ${y(p.end)}.`, e.id, p.id)
    }
    for (const id of linkedIds(e.doc)) {
      if (!ok(id)) add('broken', `link:${e.id}:${id}`, `The page for ${e.name} links to something that ${w.entities[id] ? `is in the trash (${w.entities[id].name})` : 'no longer exists'}.`, e.id)
    }
  }

  for (const r of Object.values(w.relations)) {
    if (!ok(r.from) || !ok(r.to)) continue
    const a = w.entities[r.from], b = w.entities[r.to]
    const label = relationKind(r.kind).label
    if (r.start !== undefined && r.end !== undefined && r.end < r.start) {
      add('contradiction', `rspan:${r.id}`, `"${a.name} ${label} ${b.name}" ends before it starts.`, a.id, b.id)
    }
    // An event's own date must fall within the life of whoever took part.
    if (r.kind === 'involves' && a.type === 'event' && a.start !== undefined) {
      if (b.start !== undefined && a.start < b.start) add('contradiction', `inv:${r.id}`, `${b.name} takes part in ${a.name} in ${y(a.start)}, but only begins in ${y(b.start)}.`, a.id, b.id)
      if (b.end !== undefined && a.start > b.end) add('contradiction', `inv:${r.id}`, `${b.name} takes part in ${a.name} in ${y(a.start)}, after ending in ${y(b.end)}.`, a.id, b.id)
    } else if (['allied', 'war', 'trades', 'rules', 'loves', 'member', 'leads'].includes(r.kind)) {
      for (const [m, n] of [[a, b], [b, a]]) {
        if (m.end !== undefined && n.start !== undefined && m.end < n.start) {
          add('contradiction', `never:${r.id}`, `"${a.name} ${label} ${b.name}", but ${m.name} ended in ${y(m.end)} and ${n.name} began in ${y(n.start)}.`, a.id, b.id)
        }
      }
    }
    if (r.kind === 'causes' && a.start !== undefined && b.start !== undefined && b.start < a.start) {
      add('contradiction', `cause:${r.id}`, `${a.name} leads to ${b.name}, but ${b.name} happens first.`, a.id, b.id)
    }
    if (r.kind === 'parent' && a.start !== undefined && b.start !== undefined && b.start <= a.start) {
      add('contradiction', `parent:${r.id}`, `${a.name} is a parent of ${b.name}, but is not older.`, a.id, b.id)
    }
  }
  for (const r of Object.values(w.relations)) {
    if (r.kind !== 'war' || !ok(r.from) || !ok(r.to)) continue
    const both = Object.values(w.relations).find((x) => x.kind === 'allied' && ((x.from === r.from && x.to === r.to) || (x.from === r.to && x.to === r.from)))
    if (!both) continue
    const apart = (r.end !== undefined && both.start !== undefined && r.end <= both.start) || (both.end !== undefined && r.start !== undefined && both.end <= r.start)
    if (!apart) add('contradiction', `warally:${r.id}`, `${w.entities[r.from].name} and ${w.entities[r.to].name} are both allied and at war. Add years if one came first.`, r.from, r.to)
  }

  // Names that appear in a document without being linked.
  const names = live.filter((e) => e.name.length >= 4 && e.id !== w.rootId)
  const dupes = new Map<string, Entity[]>()
  for (const e of names) dupes.set(e.name.toLowerCase(), [...(dupes.get(e.name.toLowerCase()) ?? []), e])
  for (const e of live) {
    if (!e.doc) continue
    const linked = new Set(linkedIds(e.doc))
    const body = plain(e.doc.replace(/\[(?:\\.|[^\]\\])*\]\([^)]*\)/g, ' '))
    for (const n of names) {
      if (n.id === e.id || linked.has(n.id) || dupes.get(n.name.toLowerCase())!.length > 1 || !body.includes(n.name)) continue
      if (new RegExp(`(?<![\\p{L}\\p{N}])${n.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(body)) {
        add('link', `mention:${e.id}:${n.id}`, `The page for ${e.name} mentions ${n.name} without a link.`, e.id, n.id)
      }
    }
  }
  for (const [, same] of dupes) {
    if (same.length > 1 && new Set(same.map((e) => e.type)).size < same.length) {
      add('unfinished', `same:${same.map((e) => e.id).sort().join(':')}`, `${same.length} things are called ${same[0].name}: ${same.map((e) => pathOf(w, e.id).slice(-2, -1)[0]?.name).join(', ')}.`, ...same.map((e) => e.id))
    }
  }
  for (const e of live) {
    if (e.id === w.rootId) continue
    const empty = !e.summary && !e.doc.trim() && !Object.values(e.fields).some(Boolean) && !childrenOf(w, e.id).length && !Object.keys(w.boards[e.id]?.items ?? {}).length
    if (empty) add('unfinished', `empty:${e.id}`, `${e.name} is only a name so far.`, e.id)
  }
  return out
}
