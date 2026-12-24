import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { childrenOf, pathOf, subtreeIds } from '../../shared/ops.ts'
import { entityType } from '../../shared/entityTypes.ts'
import type { Entity, World } from '../../shared/types.ts'
import { AddMenu } from '../board/AddMenu.tsx'
import { change, openEntity, reveal, setState, useStore, useWorld } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'

type Drop = { id: string; where: 'before' | 'inside' | 'after' } | null

export function Outline() {
  const w = useWorld()
  const openId = useStore((s) => s.openId)
  const local = useStore((s) => s.mode === 'board' || s.mode === 'document')
  const [open, setOpen] = useState<Set<string>>(() => new Set([w.rootId]))
  const [drop, setDrop] = useState<Drop>(null)
  const [drag, setDrag] = useState<string | null>(null)
  const [add, setAdd] = useState<{ id: string; x: number; y: number } | null>(null)

  // Always show where you are.
  useEffect(() => {
    if (!w.entities[openId]) return
    setOpen((o) => new Set([...o, ...pathOf(w, openId).map((e) => e.id)]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId])

  const kids = useMemo(() => {
    const m = new Map<string, Entity[]>()
    for (const e of Object.values(w.entities)) if (e.parentId && !e.trashedAt) { const l = m.get(e.parentId); if (l) l.push(e); else m.set(e.parentId, [e]) }
    for (const l of m.values()) l.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
    return m
  }, [w.entities])

  const toggle = (id: string, on?: boolean) => setOpen((o) => { const n = new Set(o); (on ?? !n.has(id)) ? n.add(id) : n.delete(id); return n })
  const land = () => {
    if (drag && drop && !subtreeIds(w, drag).includes(drop.id)) move(w, drag, drop)
    setDrag(null); setDrop(null)
  }

  const rows: { e: Entity; depth: number }[] = []
  const walk = (e: Entity, depth: number) => { rows.push({ e, depth }); if (open.has(e.id)) for (const c of kids.get(e.id) ?? []) walk(c, depth + 1) }
  walk(w.entities[w.rootId], 0)

  const onKey = (ev: React.KeyboardEvent, e: Entity) => {
    const rowsEl = [...(ev.currentTarget.closest('[role=tree]')?.querySelectorAll<HTMLElement>('[role=treeitem]') ?? [])]
    const i = rowsEl.indexOf(ev.currentTarget as HTMLElement)
    const has = !!kids.get(e.id)?.length
    if (ev.key === 'ArrowDown') rowsEl[i + 1]?.focus()
    else if (ev.key === 'ArrowUp') rowsEl[i - 1]?.focus()
    else if (ev.key === 'ArrowRight' && has) toggle(e.id, true)
    else if (ev.key === 'ArrowLeft') open.has(e.id) && has ? toggle(e.id, false) : (rowsEl.slice(0, i).reverse().find((r) => Number(r.ariaLevel) < Number((ev.currentTarget as HTMLElement).ariaLevel)))?.focus()
    else if (ev.key === 'Enter' && ev.target === ev.currentTarget) openEntity(e.id)
    else return
    ev.preventDefault()
  }

  return (
    <div className="outline" role="tree" aria-label="Everything in this world" onDragEnd={() => { setDrag(null); setDrop(null) }}>
      {rows.map(({ e, depth }) => {
        const n = kids.get(e.id)?.length ?? 0
        return (
          <div key={e.id} role="treeitem" aria-level={depth + 1} aria-expanded={n ? open.has(e.id) : undefined} aria-selected={e.id === openId} tabIndex={e.id === openId ? 0 : -1}
            className={`row${local && e.id === openId ? ' on' : ''}${drop?.id === e.id ? ' drop-' + drop.where : ''}`} style={{ paddingLeft: 4 + depth * 15 }}
            draggable={e.id !== w.rootId}
            onDragStart={(ev) => { ev.dataTransfer.setData('polistar/entity', e.id); ev.dataTransfer.effectAllowed = 'copyMove'; setDrag(e.id) }}
            onDragOver={(ev) => {
              if (!drag || drag === e.id) return
              ev.preventDefault()
              const r = ev.currentTarget.getBoundingClientRect(), y = (ev.clientY - r.top) / r.height
              const where = e.id === w.rootId ? 'inside' : y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'inside'
              if (drop?.id !== e.id || drop.where !== where) setDrop({ id: e.id, where })
            }}
            onDrop={(ev) => { ev.preventDefault(); land() }}
            onClick={() => openEntity(e.id)} onKeyDown={(ev) => onKey(ev, e)}>
            <span className={'twist' + (open.has(e.id) ? ' open' : '')} style={{ visibility: n ? 'visible' : 'hidden' }} onClick={(ev) => { ev.stopPropagation(); toggle(e.id) }}><ChevronRight size={14} /></span>
            <TypeIcon type={e.type} size={15} />
            <span className="row-name" title={e.name}>{e.name}</span>
            <button type="button" className="row-add" tabIndex={-1} aria-label={`Add inside ${e.name}`} title="Add inside" onClick={(ev) => { ev.stopPropagation(); setAdd({ id: e.id, x: ev.clientX, y: ev.clientY + 8 }) }}><Plus size={14} /></button>
          </div>
        )
      })}
      {add && <AddMenu x={add.x} y={add.y} parentType={w.entities[add.id]?.type ?? 'note'} onClose={() => setAdd(null)} onPick={(type) => {
        const t = entityType(type)
        const made = change([{ op: 'entity.create', parentId: add.id, type, name: `New ${t.label.toLowerCase()}` }], `Added a ${t.label.toLowerCase()}`)
        const op = made?.ops[0]
        setAdd(null); toggle(add.id, true)
        if (op?.op === 'entity.create') { reveal(op.id!); setTimeout(() => setState({ editing: op.itemId! }), 450) }
      }} />}
    </div>
  )
}

function move(w: World, id: string, drop: NonNullable<Drop>) {
  const target = w.entities[drop.id], name = w.entities[id].name
  if (drop.where === 'inside') {
    if (w.entities[id].parentId !== target.id) change([{ op: 'entity.move', id, parentId: target.id }], `Moved ${name} into ${target.name}`)
    return
  }
  const parentId = target.parentId!
  const sibs = childrenOf(w, parentId).filter((e) => e.id !== id)
  const i = sibs.findIndex((e) => e.id === target.id) + (drop.where === 'after' ? 1 : 0)
  const a = sibs[i - 1]?.order, b = sibs[i]?.order
  const order = a === undefined ? (b ?? 1) - 1 : b === undefined ? a + 1 : (a + b) / 2
  change([{ op: 'entity.move', id, parentId, order }], w.entities[id].parentId === parentId ? `Reordered ${name}` : `Moved ${name} into ${w.entities[parentId].name}`)
}
