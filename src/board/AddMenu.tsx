import { useEffect, useMemo, useRef, useState } from 'react'
import { Frame, StickyNote, Type } from 'lucide-react'
import { ENTITY_TYPES, RELATION_KINDS, entityType } from '../../shared/entityTypes.ts'
import type { ItemKind } from '../../shared/types.ts'
import { TypeIcon, useDismiss } from '../ui/parts.tsx'

/** Keeps a popup inside the window. */
export function usePlaced(x: number, y: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: x, top: y })
  useEffect(() => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ left: Math.max(8, Math.min(x, innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, innerHeight - r.height - 8)) })
  }, [x, y])
  return { ref, style: { position: 'fixed' as const, ...pos } }
}
function arrows(e: React.KeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('input, button')]
  all[(all.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
}

export function AddMenu({ x, y, parentType, onPick, onItem, onDocument, onClose }: {
  x: number; y: number; parentType: string
  onPick: (type: string) => void
  /** Leave out to offer entities only. */
  onItem?: (kind: ItemKind) => void
  onDocument?: () => void
  onClose: () => void
}) {
  const { ref, style } = usePlaced(x, y)
  const [q, setQ] = useState('')
  useDismiss(ref, onClose)
  const usual = entityType(parentType).inside
  const list = useMemo(() => {
    const all = ENTITY_TYPES.filter((t) => t.key !== 'world')
    const s = q.trim().toLowerCase()
    if (s) return [{ head: '', types: all.filter((t) => (t.label + ' ' + t.group).toLowerCase().includes(s)) }]
    return [
      { head: 'Often added here', types: usual.map((k) => entityType(k)) },
      { head: 'Everything else', types: all.filter((t) => !usual.includes(t.key)) },
    ]
  }, [q, usual])
  const first = list.find((g) => g.types.length)?.types[0]
  const doc = onDocument && 'document'.startsWith(q.trim().toLowerCase()) ? onDocument : undefined
  return (
    <div ref={ref} style={{ ...style, width: 230 }} className="menu" role="dialog" aria-label="Add to this board" onKeyDown={arrows}>
      <input className="input" autoFocus placeholder="Add…" aria-label="Filter types" value={q} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key !== 'Enter') return; if (q.trim() && doc) doc(); else if (first) onPick(first.key) }} />
      {doc && <button type="button" onClick={doc}><TypeIcon type="chapter" /> Document</button>}
      {onItem && !q && <>
        <button type="button" onClick={() => onItem('note')}><StickyNote size={16} /> Sticky note</button>
        <button type="button" onClick={() => onItem('text')}><Type size={16} /> Label</button>
        <button type="button" onClick={() => onItem('frame')}><Frame size={16} /> Frame</button>
      </>}
      {list.map((g) => g.types.length > 0 && (
        <div key={g.head}>
          {g.head && <div className="menu-head">{g.head}</div>}
          {g.types.map((t) => <button type="button" key={t.key} onClick={() => onPick(t.key)}><TypeIcon type={t.key} /> {t.label}</button>)}
        </div>
      ))}
      {!first && !doc && <div className="menu-head">No type matches. Use a page instead.</div>}
    </div>
  )
}

export function RelationMenu({ x, y, a, b, onPick, onClose }: { x: number; y: number; a: string; b: string; onPick: (kind: string) => void; onClose: () => void }) {
  const { ref, style } = usePlaced(x, y)
  const [q, setQ] = useState('')
  useDismiss(ref, onClose)
  const s = q.trim().toLowerCase()
  const list = RELATION_KINDS.filter((k) => !s || k.label.includes(s) || k.key.includes(s))
  return (
    <div ref={ref} style={{ ...style, width: 250 }} className="menu" role="dialog" aria-label={`How is ${a} connected to ${b}?`} onKeyDown={arrows}>
      <div className="menu-head">{a} … {b}</div>
      <input className="input" autoFocus placeholder="Pick one, or type your own" aria-label="Connection" value={q} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') onPick(s ? (list.find((k) => k.label === s) ?? (list.length === 1 ? list[0] : undefined))?.key ?? q.trim() : 'related') }} />
      {list.map((k) => <button type="button" key={k.key} onClick={() => onPick(k.key)}><span className="swatch" style={{ background: k.color }} />{k.label}</button>)}
      {s && !list.length && <button type="button" onClick={() => onPick(q.trim())}><span className="swatch" />{q.trim()}</button>}
    </div>
  )
}
