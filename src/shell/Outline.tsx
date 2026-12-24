import { useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { ArrowRightLeft, BookmarkPlus, ChevronRight, ClipboardPaste, Copy, CopyPlus, FileText, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { childrenOf, pathOf, subtreeIds } from '../../shared/ops.ts'
import { entityType } from '../../shared/entityTypes.ts'
import type { Entity, World } from '../../shared/types.ts'
import { AddMenu } from '../board/AddMenu.tsx'
import { change, openEntity, reveal, setState, useStore, useWorld } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'
import { saveMine } from './mine.ts'
import { outermost, PickBar, usePicks } from './picks.tsx'
import { canPaste, copyThings, duplicate, MovePanel, NameBox, pasteThings, RowMenu, trashThings } from './RowMenu.tsx'
import type { SpaceMenu } from './RowMenu.tsx'

type Drop = { id: string; where: 'before' | 'inside' | 'after' } | null

export function Outline({ spaceMenu }: { spaceMenu: SpaceMenu }) {
  const w = useWorld()
  const openId = useStore((s) => s.openId)
  const local = useStore((s) => s.mode === 'board' || s.mode === 'document')
  const [open, setOpen] = useState<Set<string>>(() => new Set([w.rootId]))
  const [drop, setDrop] = useState<Drop>(null)
  const [drag, setDrag] = useState<string[] | null>(null)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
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
  const fits = (id: string) => !!drag && !drag.some((d) => w.entities[d] && subtreeIds(w, d).includes(id))
  const land = () => {
    if (drag && drop && fits(drop.id)) move(w, drag, drop)
    setDrag(null); setDrop(null)
  }

  const rows: { e: Entity; depth: number }[] = []
  const walk = (e: Entity, depth: number) => { rows.push({ e, depth }); if (open.has(e.id)) for (const c of kids.get(e.id) ?? []) walk(c, depth + 1) }
  walk(w.entities[w.rootId], 0)

  const picks = usePicks(rows.slice(1).map((r) => r.e.id), openId, (a, b) => pathOf(w, b).some((e) => e.id === a))
  const trash = () => {
    trashThings(w, outermost(w, picks.list))
    picks.clear()
  }
  const rename = (e: Entity, name: string | null) => {
    setRenaming(null)
    const clean = name?.trim()
    if (clean && clean !== e.name) change([{ op: 'entity.update', id: e.id, patch: { name: clean } }], `Renamed ${e.name}`)
  }
  const paste = (id: string) => { if (pasteThings(id)) toggle(id, true) }
  const menuItems = (e: Entity) => {
    const close = () => setMenu(null)
    const ids = picks.set.has(e.id) ? outermost(w, picks.list) : [e.id]
    const root = e.id === w.rootId, many = picks.set.has(e.id) && picks.list.length > 1
    return [
      !many && !root && { icon: <MapPin size={15} />, label: 'Show on the map', run: () => reveal(e.id) },
      !many && { icon: <FileText size={15} />, label: 'Open its page', run: () => openEntity(e.id, 'document') },
      !many && { icon: <Plus size={15} />, label: 'Add inside…', run: () => setAdd({ id: e.id, x: menu!.x, y: menu!.y }) },
      !many && canPaste(w) && { icon: <ClipboardPaste size={15} />, label: 'Paste inside', keys: 'Ctrl V', run: () => paste(e.id) },
      !many && null,
      !many && { icon: <Pencil size={15} />, label: 'Rename', keys: 'F2', run: () => setRenaming(e.id) },
      !root && { icon: <ArrowRightLeft size={15} />, label: 'Move to…', panel: <MovePanel w={w} ids={ids} close={() => { close(); picks.clear() }} /> },
      !root && { icon: <Copy size={15} />, label: 'Copy', keys: 'Ctrl C', run: () => copyThings(w, ids) },
      !root && { icon: <CopyPlus size={15} />, label: 'Duplicate', run: () => { duplicate(w, ids) } },
      !many && !root && { icon: <BookmarkPlus size={15} />, label: 'Save to Library', run: () => void saveMine(e.id) },
      !root && null,
      !root && { icon: <Trash2 size={15} />, label: many ? `Move these ${picks.list.length} to the trash` : 'Move to the trash', run: () => { trashThings(w, ids); picks.clear() } },
    ]
  }

  const openMenu = (id: string, x: number, y: number) => { if (!picks.set.has(id)) picks.clear(); setMenu({ id, x, y }) }
  // Empty space goes on from the last row: it belongs to that row if it is a folder, or else to the one it is in.
  useImperativeHandle(spaceMenu, () => (x, y, world) => {
    const last = rows[rows.length - 1].e
    openMenu(world ? w.rootId : last.type === 'collection' || kids.get(last.id)?.length ? last.id : last.parentId ?? w.rootId, x, y)
  })

  const onKey = (ev: React.KeyboardEvent<HTMLElement>, e: Entity) => {
    if (ev.target !== ev.currentTarget || picks.key(ev, e.id, trash)) return
    const rowsEl = [...(ev.currentTarget.closest('[role=tree]')?.querySelectorAll<HTMLElement>('[role=treeitem]') ?? [])]
    const i = rowsEl.indexOf(ev.currentTarget as HTMLElement)
    const has = !!kids.get(e.id)?.length
    if (ev.key === 'ArrowDown') rowsEl[i + 1]?.focus()
    else if (ev.key === 'ArrowUp') rowsEl[i - 1]?.focus()
    else if (ev.key === 'ArrowRight' && has) toggle(e.id, true)
    else if (ev.key === 'ArrowLeft') open.has(e.id) && has ? toggle(e.id, false) : (rowsEl.slice(0, i).reverse().find((r) => Number(r.ariaLevel) < Number((ev.currentTarget as HTMLElement).ariaLevel)))?.focus()
    else if (ev.key === 'Enter') openEntity(e.id)
    else if (ev.key === 'F2') setRenaming(e.id)
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'c' && e.id !== w.rootId) copyThings(w, picks.list.length ? outermost(w, picks.list) : [e.id])
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'v' && canPaste(w)) paste(e.id)
    else return
    ev.preventDefault()
    ev.stopPropagation()
  }

  return (<>
    <div className={'outline' + (picks.list.length ? ' picking' : '')} role="tree" aria-multiselectable aria-label="Everything in this world"
      onClick={(ev) => { if (ev.target === ev.currentTarget) picks.clear() }} onDragEnd={() => { setDrag(null); setDrop(null) }}>
      {rows.map(({ e, depth }) => {
        const n = kids.get(e.id)?.length ?? 0
        return (
          <div key={e.id} role="treeitem" aria-level={depth + 1} aria-expanded={n ? open.has(e.id) : undefined} aria-selected={picks.list.length ? picks.set.has(e.id) : e.id === openId} data-id={e.id} tabIndex={e.id === openId ? 0 : -1}
            className={`row${picks.set.has(e.id) ? ' picked' : local && e.id === openId ? ' on' : ''}${menu?.id === e.id ? ' aimed' : ''}${drop?.id === e.id ? ' drop-' + drop.where : ''}`} style={{ paddingLeft: 4 + depth * 15 }}
            draggable={e.id !== w.rootId && renaming !== e.id}
            onDragStart={(ev) => { const ids = outermost(w, picks.carry(e.id)); ev.dataTransfer.setData('polistar/entity', ids.join()); ev.dataTransfer.effectAllowed = 'copyMove'; setDrag(ids) }}
            onDragOver={(ev) => {
              if (!fits(e.id)) { if (drop) setDrop(null); return }
              ev.preventDefault()
              const r = ev.currentTarget.getBoundingClientRect(), y = (ev.clientY - r.top) / r.height
              const where = e.id === w.rootId ? 'inside' : y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'inside'
              if (drop?.id !== e.id || drop.where !== where) setDrop({ id: e.id, where })
            }}
            onDrop={(ev) => { ev.preventDefault(); land() }}
            onClick={(ev) => { if (!picks.click(ev, e.id)) openEntity(e.id) }}
            onContextMenu={(ev) => { if (renaming === e.id) return; ev.preventDefault(); openMenu(e.id, ev.clientX, ev.clientY) }} onKeyDown={(ev) => onKey(ev, e)}>
            <span className={'twist' + (open.has(e.id) ? ' open' : '')} style={{ visibility: n ? 'visible' : 'hidden' }} onClick={(ev) => { ev.stopPropagation(); toggle(e.id) }}><ChevronRight size={14} /></span>
            <TypeIcon type={e.type} size={15} />
            {renaming === e.id ? <NameBox name={e.name} done={(v) => rename(e, v)} /> : <span className="row-name" title={e.name}>{e.name}</span>}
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
    <PickBar n={picks.list.length} trash={trash} clear={picks.clear} />
    {menu && w.entities[menu.id] && <RowMenu label={w.entities[menu.id].name} x={menu.x} y={menu.y} close={() => setMenu(null)} items={menuItems(w.entities[menu.id])} />}
  </>)
}

function move(w: World, dragged: string[], drop: NonNullable<Drop>) {
  const ids = dragged.filter((id) => w.entities[id])
  if (!ids.length) return
  const target = w.entities[drop.id], name = ids.length === 1 ? w.entities[ids[0]].name : `${ids.length} things`
  if (drop.where === 'inside') {
    change(ids.filter((id) => w.entities[id].parentId !== target.id).map((id) => ({ op: 'entity.move', id, parentId: target.id })), `Moved ${name} into ${target.name}`)
    return
  }
  const parentId = target.parentId!
  const sibs = childrenOf(w, parentId).filter((e) => !ids.includes(e.id))
  const i = sibs.findIndex((e) => e.id === target.id) + (drop.where === 'after' ? 1 : 0)
  const a = sibs[i - 1]?.order, b = sibs[i]?.order
  const order = (n: number) => (a === undefined ? (b ?? 1) - ids.length + n : b === undefined ? a + 1 + n : a + ((b - a) * (n + 1)) / (ids.length + 1))
  change(ids.map((id, n) => ({ op: 'entity.move', id, parentId, order: order(n) })), ids.every((id) => w.entities[id].parentId === parentId) ? `Reordered ${name}` : `Moved ${name} into ${w.entities[parentId].name}`)
}
