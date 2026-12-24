import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Plus, Search } from 'lucide-react'
import { entityType } from '../../shared/entityTypes.ts'
import { isTrashed, pathOf } from '../../shared/ops.ts'
import { search } from '../../shared/text.ts'
import type { Hit } from '../../shared/text.ts'
import type { Entity, World } from '../../shared/types.ts'
import { change, openEntity, reveal, useStore, useWorld } from '../store.ts'
import { Dialog, TypeIcon } from '../ui/parts.tsx'
import { closeDialog } from './DialogHead.tsx'
import './search.css'

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Splits "type:planet #old red" into filters and plain words. */
function parse(q: string) {
  const types: string[] = [], tags: string[] = [], words: string[] = []
  for (const part of q.trim().split(/\s+/).filter(Boolean)) {
    if (/^type:/i.test(part)) { if (part.length > 5) types.push(fold(part.slice(5))) }
    else if (part.startsWith('#')) { if (part.length > 1) tags.push(fold(part.slice(1))) }
    else words.push(part)
  }
  return { types, tags, text: words.join(' ') }
}

function results(w: World, q: string): Hit[] {
  const { types, tags, text } = parse(q)
  const passes = (e: Entity) => {
    const t = entityType(e.type)
    const names = [e.type, t.label, t.plural].map((s) => fold(s).replace(/\s+/g, '-'))
    return types.every((x) => names.some((n) => n.startsWith(x))) && tags.every((x) => e.tags.some((g) => fold(g).startsWith(x)))
  }
  if (text) return search(w, text, types.length || tags.length ? Infinity : 30).filter((h) => passes(h.entity)).slice(0, 30)
  return Object.values(w.entities)
    .filter((e) => e.id !== w.rootId && !isTrashed(w, e.id) && passes(e))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, types.length || tags.length ? 30 : 8)
    .map((entity) => ({ entity, path: pathOf(w, entity.id).slice(0, -1).map((p) => p.name).join(' / '), snippet: entity.summary, score: 0 }))
}

/** Marks the parts of a name that match the typed words, ignoring accents. */
function marked(name: string, text: string): ReactNode {
  const chars = [...name]
  let folded = ''
  const from: number[] = [] // folded position -> character index
  chars.forEach((c, i) => { const f = fold(c); folded += f; for (let n = 0; n < f.length; n++) from.push(i) })
  const hit = new Set<number>()
  for (const word of fold(text).split(/\s+/).filter(Boolean)) {
    for (let at = folded.indexOf(word); at >= 0; at = folded.indexOf(word, at + word.length)) {
      for (let n = at; n < at + word.length; n++) hit.add(from[n])
    }
  }
  if (!hit.size) return name
  const out: ReactNode[] = []
  for (let i = 0; i < chars.length;) {
    let j = i
    while (j < chars.length && hit.has(j) === hit.has(i)) j++
    const piece = chars.slice(i, j).join('')
    out.push(hit.has(i) ? <mark key={i}>{piece}</mark> : piece)
    i = j
  }
  return out
}

export function SearchDialog() {
  const world = useWorld()
  const openId = useStore((s) => s.openId)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const hits = useMemo(() => results(world, q), [world, q])
  const { text } = parse(q)
  const parent = world.entities[openId] ?? world.entities[world.rootId]
  const count = hits.length + (text ? 1 : 0)
  const current = Math.min(active, Math.max(0, count - 1))

  useEffect(() => { input.current?.focus() }, [])
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [current, q])

  function choose(i: number, asPage: boolean) {
    const hit = hits[i]
    if (hit) {
      if (asPage) openEntity(hit.entity.id, 'document')
      else reveal(hit.entity.id)
      return
    }
    if (!text) return
    const made = change([{ op: 'entity.create', parentId: parent.id, type: 'note', name: text }], `Created “${text}”`)
    const op = made?.ops[0]
    if (op?.op === 'entity.create' && op.id) {
      if (asPage) openEntity(op.id, 'document')
      else reveal(op.id)
    }
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (count) setActive((current + (e.key === 'ArrowDown' ? 1 : count - 1)) % count)
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      choose(current, e.ctrlKey || e.metaKey)
    } else if (e.key === 'Escape') { e.preventDefault(); closeDialog() }
  }

  return (
    <Dialog title="Search" onClose={closeDialog} width={620}>
      <div className="search-top">
        <Search size={17} aria-hidden />
        <input
          ref={input} value={q} onChange={(e) => { setQ(e.target.value); setActive(0) }} onKeyDown={key}
          placeholder="Find anything, or type:planet, #tag" aria-label="Search this world"
          role="combobox" aria-expanded aria-controls="search-results" aria-activedescendant={count ? `search-${current}` : undefined}
          spellCheck={false} autoComplete="off"
        />
      </div>
      {!q.trim() && hits.length > 0 && <p className="search-head">Recently edited</p>}
      <ul id="search-results" className="search-list" role="listbox" aria-label="Results" ref={list}>
        {hits.map((h, i) => (
          <li key={h.entity.id} id={`search-${i}`} role="option" aria-selected={i === current}
            onPointerMove={() => setActive(i)} onClick={(e) => choose(i, e.ctrlKey || e.metaKey)}>
            <TypeIcon type={h.entity.type} />
            <div>
              <div className="search-line">
                <span className="search-name">{marked(h.entity.name, text)}</span>
                <span className="search-path">{h.path}</span>
              </div>
              {h.snippet && <div className="search-snippet">{h.snippet}</div>}
            </div>
          </li>
        ))}
        {text && (
          <li id={`search-${hits.length}`} role="option" aria-selected={current === hits.length}
            onPointerMove={() => setActive(hits.length)} onClick={(e) => choose(hits.length, e.ctrlKey || e.metaKey)}>
            <Plus size={16} aria-hidden />
            <div>
              <div className="search-line">
                <span className="search-name">Create “{text}” here</span>
                <span className="search-path">a page in {parent.name}</span>
              </div>
            </div>
          </li>
        )}
      </ul>
      {!count && <p className="search-none muted">{q.trim() ? 'Nothing matches.' : 'This world is empty. Type a name to create the first thing.'}</p>}
      <p className="search-foot muted"><kbd>Enter</kbd> show <kbd>Ctrl Enter</kbd> open its page <kbd>Esc</kbd> close</p>
    </Dialog>
  )
}
