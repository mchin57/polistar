/** Everything written, in reading order: books, sections, chapters and subchapters. */
import { useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { ArrowDown, ArrowRightLeft, ArrowUp, BookMarked, BookPlus, ChevronRight, CopyPlus, Ellipsis, FilePlus2, FolderPlus, LibraryBig, MapPin, Pencil, Plus, Rows3, Trash2 } from 'lucide-react'
import { onShelfUnder, shelfTree } from '../../shared/shelf.ts'
import type { ShelfNode } from '../../shared/shelf.ts'
import { change, getState, openEntity, reveal, setState, toast, undo, useStore, useWorld } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'
import { outermost, PickBar, usePicks } from './picks.tsx'
import { duplicate, NameBox, RowMenu } from './RowMenu.tsx'
import type { SpaceMenu } from './RowMenu.tsx'

type Drop = { id: string | null; where: 'before' | 'inside' | 'after' } | null
interface Row { n: ShelfNode; depth: number; parent: string | null; siblings: ShelfNode[] }

const KIND = { book: 'Book', section: 'Section', chapter: 'Chapter', subchapter: 'Subchapter', page: 'Document' } as const

/** The level new writing is put on: where you are, but not inside another piece of writing. */
function level(): string {
  const w = getState().world!
  let id = getState().openId
  while (w.entities[id]?.type === 'chapter' && w.entities[id].parentId) id = w.entities[id].parentId!
  return id
}

const all = (list: ShelfNode[]): ShelfNode[] => list.flatMap((n) => [n, ...all(n.children)])

export function addDocument(parentId: string | null): void {
  const w = getState().world!
  const tree = shelfTree(w)
  const into = parentId ? all(tree).find((n) => n.id === parentId) : undefined
  let name = 'Untitled document'
  if (into?.folder) {
    // Chapters are numbered through the whole book, whatever section they are in.
    const book = tree.find((t) => t.id === parentId || all(t.children).some((n) => n.id === parentId)) ?? into
    name = `Chapter ${all(book.children).filter((n) => n.kind === 'chapter').length + 1}`
  } else if (into) name = `Subchapter ${into.children.length + 1}`
  const made = change([
    { op: 'entity.create', ref: 'doc', parentId: into?.entity?.parentId ?? level(), type: 'chapter', name },
    { op: 'shelf.place', id: '$doc', parentId },
  ], `Added ${name}`)
  const op = made?.ops[0]
  if (op?.op !== 'entity.create') return
  setState({ naming: op.id! })
  openEntity(op.id!, 'document')
}

export function Documents({ spaceMenu }: { spaceMenu: SpaceMenu }) {
  const w = useWorld()
  const openId = useStore((s) => (s.mode === 'document' ? s.openId : null))
  const docked = useStore((s) => s.docked)
  const memory = `polistar.shut.${w.id}`
  const [shut, setShut] = useState<Set<string>>(() => { try { return new Set(JSON.parse(localStorage.getItem(memory) ?? '[]')) } catch { return new Set() } })
  const [drag, setDrag] = useState<string[] | null>(null)
  const [drop, setDrop] = useState<Drop>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ row: Row | null; x: number; y: number } | null>(null)
  useEffect(() => { try { localStorage.setItem(memory, JSON.stringify([...shut])) } catch { /* storage full */ } }, [memory, shut])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tree = useMemo(() => shelfTree(w), [w.entities, w.folders])
  const books = tree.filter((n) => n.folder), loose = tree.filter((n) => !n.folder)
  const rows: Row[] = []
  const walk = (list: ShelfNode[], parent: string | null, depth: number) => {
    for (const n of list) { rows.push({ n, depth, parent, siblings: list }); if (!shut.has(n.id)) walk(n.children, n.id, depth + 1) }
  }
  walk(books, null, 0)
  const looseAt = rows.length
  if (!shut.has('loose')) walk(loose, null, 0)

  const picks = usePicks(rows.map((r) => r.n.id).filter((id) => id !== w.rootId), openId)
  /** Without what already moves along with the piece it belongs to. */
  const heads = (ids: string[]) => ids.filter((id) => !ids.some((x) => x !== id && onShelfUnder(w, id, x)))

  const toggle = (id: string, open?: boolean) => setShut((s) => { const next = new Set(s); (open ?? next.has(id)) ? next.delete(id) : next.add(id); return next })
  const open = (id: string) => openEntity(id, 'document')

  const addFolder = (kind: 'book' | 'section', parentId: string | null) => {
    const made = change([{ op: 'folder.create', kind, name: `New ${kind}`, parentId }], `Added a ${kind}`)
    const op = made?.ops[0]
    if (op?.op !== 'folder.create') return
    if (parentId) toggle(parentId, true)
    setRenaming(op.id!)
  }
  const addIn = (id: string | null) => { if (id) toggle(id, true); addDocument(id) }
  const rename = (n: ShelfNode, name: string) => {
    setRenaming(null)
    const clean = name.trim()
    if (!clean || clean === n.name) return
    change([n.folder ? { op: 'folder.update', id: n.id, name: clean } : { op: 'entity.update', id: n.id, patch: { name: clean } }], `Renamed ${n.name}`)
  }
  const remove = (n: ShelfNode) => {
    const label = n.folder ? `Removed ${n.name}. What was in it is still here.` : `Moved ${n.name} to the trash`
    if (change([n.folder ? { op: 'folder.delete', id: n.id } : { op: 'entity.delete', id: n.id }], n.folder ? `Removed ${n.name}` : label)) toast(label, 'info', { label: 'Undo', run: () => void undo() })
  }
  const removePicked = () => {
    if (picks.list.length === 1) { const only = rows.find((r) => r.n.id === picks.list[0]); picks.clear(); if (only) remove(only.n); return }
    const folders = picks.list.filter((id) => w.folders[id]), docs = outermost(w, picks.list.filter((id) => !w.folders[id]))
    const label = folders.length ? `Removed ${folders.length + docs.length} things` : `Moved ${docs.length} documents to the trash`
    const made = change([...docs.map((id) => ({ op: 'entity.delete' as const, id })), ...folders.map((id) => ({ op: 'folder.delete' as const, id }))], label)
    if (made) toast(folders.length ? `${label}. Other documents that were in the books are still here.` : label, 'info', { label: 'Undo', run: () => void undo() })
    picks.clear()
  }
  const bookOfPicked = () => {
    const docs = heads(picks.list.filter((id) => !w.folders[id]))
    const made = change([{ op: 'folder.create', ref: 'book', kind: 'book', name: 'New book' }, ...docs.map((id) => ({ op: 'shelf.place' as const, id, parentId: '$book' }))], `Put ${docs.length} documents in a new book`)
    const op = made?.ops[0]
    picks.clear()
    if (op?.op === 'folder.create') setRenaming(op.id!)
  }
  const placeAll = (ids: string[], parentId: string | null, before: string | null) => {
    const name = ids.length === 1 ? w.folders[ids[0]]?.name ?? w.entities[ids[0]]?.name : `${ids.length} things`
    change(ids.map((id) => ({ op: 'shelf.place', id, parentId, before })), `Moved ${name}`)
  }
  const place = (id: string, parentId: string | null, before: string | null) => placeAll([id], parentId, before)
  /** Up or down among its neighbours, for the keyboard and the menu. */
  const shift = (r: Row, by: -1 | 1) => {
    const i = r.siblings.indexOf(r.n), to = i + by
    if (to < 0 || to >= r.siblings.length) return
    place(r.n.id, r.parent, by < 0 ? r.siblings[to].id : r.siblings[to + 1]?.id ?? null)
  }
  const fits = (into: string | null) => !!drag && drag.every((id) => !onShelfUnder(w, into, id) && !(w.folders[id] && into && !w.folders[into]))
  const land = () => {
    if (drag && drop) {
      if (drop.id === null) placeAll(drag, null, null)
      else {
        const r = rows.find((x) => x.n.id === drop.id)
        if (r && drop.where === 'inside') { if (fits(r.n.id)) { placeAll(drag, r.n.id, null); toggle(r.n.id, true) } }
        else if (r && fits(r.parent)) {
          const rest = r.siblings.filter((x) => !drag.includes(x.id))
          placeAll(drag, r.parent, rest[rest.indexOf(r.n) + (drop.where === 'after' ? 1 : 0)]?.id ?? null)
        }
      }
    }
    setDrag(null); setDrop(null)
  }

  /** Every place these could go: each book and section, and out of all of them. */
  const MoveInto = ({ ids }: { ids: string[] }) => {
    const go = (into: string | null) => { setMenu(null); placeAll(ids, into, null); if (into) toggle(into, true); picks.clear() }
    const places = (list: ShelfNode[], depth: number): { n: ShelfNode; depth: number }[] => list.filter((n) => n.folder).flatMap((n) => [{ n, depth }, ...places(n.children, depth + 1)])
    return (
      <>
        <div className="menu-head">Move to the end of…</div>
        {places(tree, 0).filter(({ n }) => ids.every((id) => !onShelfUnder(w, n.id, id))).map(({ n, depth }) => (
          <button key={n.id} type="button" style={{ paddingLeft: 9 + depth * 15 }} onClick={() => go(n.id)}>{n.kind === 'book' ? <BookMarked size={15} /> : <Rows3 size={15} />}{n.name}</button>
        ))}
        {ids.every((id) => !w.folders[id]) && <button type="button" onClick={() => go(null)}><LibraryBig size={15} />Not in a book</button>}
      </>
    )
  }
  const menuItems = (r: Row) => {
    const { n } = r, i = r.siblings.indexOf(n)
    if (picks.set.has(n.id) && picks.list.length > 1) {
      const ids = heads(picks.list), docs = ids.filter((id) => !w.folders[id]), count = picks.list.length
      return [
        { icon: <ArrowRightLeft size={15} />, label: 'Move to…', panel: <MoveInto ids={ids} /> },
        docs.length > 0 && { icon: <BookPlus size={15} />, label: 'Put the documents in a new book', run: bookOfPicked },
        docs.length > 0 && { icon: <CopyPlus size={15} />, label: 'Duplicate the documents', run: () => { duplicate(w, outermost(w, docs)) } },
        null,
        { icon: <Trash2 size={15} />, label: ids.some((id) => w.folders[id]) ? `Remove these ${count}` : `Move these ${count} to the trash`, run: removePicked },
      ]
    }
    return [
      !n.folder && { icon: <MapPin size={15} />, label: 'Show on the map', run: () => reveal(n.id) },
      { icon: <FilePlus2 size={15} />, label: n.folder ? 'Add a chapter' : 'Add a subchapter', run: () => addIn(n.id) },
      !!n.folder && { icon: <FolderPlus size={15} />, label: 'Add a section', run: () => addFolder('section', n.id) },
      null,
      { icon: <Pencil size={15} />, label: 'Rename', keys: 'F2', run: () => setRenaming(n.id) },
      { icon: <ArrowRightLeft size={15} />, label: 'Move to…', panel: <MoveInto ids={[n.id]} /> },
      i > 0 && { icon: <ArrowUp size={15} />, label: 'Move up', keys: 'Alt ↑', run: () => shift(r, -1) },
      i < r.siblings.length - 1 && { icon: <ArrowDown size={15} />, label: 'Move down', keys: 'Alt ↓', run: () => shift(r, 1) },
      !n.folder && !!r.parent && { icon: <LibraryBig size={15} />, label: 'Take out of the book', run: () => place(n.id, null, null) },
      !n.folder && n.id !== w.rootId && { icon: <CopyPlus size={15} />, label: 'Duplicate', run: () => { duplicate(w, [n.id]) } },
      null,
      { icon: <Trash2 size={15} />, label: n.folder ? `Remove this ${n.kind}, keep its documents` : 'Move to the trash', keys: 'Del', run: () => remove(n) },
    ]
  }

  const openMenu = (row: Row | null, x: number, y: number) => { if (!row || !picks.set.has(row.n.id)) picks.clear(); setMenu({ row, x, y }) }
  // Empty space goes on from the last row, so it belongs to the book or section that row is in. Outside the books, it adds things.
  useImperativeHandle(spaceMenu, () => (x, y, world) => {
    let r = world || loose.length ? undefined : rows[rows.length - 1]
    while (r && !r.n.folder) { const up: string | null = r.parent; r = rows.find((o) => o.n.id === up) }
    openMenu(r ?? null, x, y)
  })
  const spaceItems = [
    { icon: <BookPlus size={15} />, label: 'New book', run: () => addFolder('book', null) },
    { icon: <FilePlus2 size={15} />, label: 'New document', run: () => addIn(null) },
  ]

  const onKey = (ev: React.KeyboardEvent<HTMLElement>, r: Row) => {
    if (ev.target !== ev.currentTarget || picks.key(ev, r.n.id, removePicked)) return
    const list = [...(ev.currentTarget.closest('[role=tree]')?.querySelectorAll<HTMLElement>('[role=treeitem]') ?? [])]
    const i = list.indexOf(ev.currentTarget)
    if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) shift(r, ev.key === 'ArrowUp' ? -1 : 1)
    else if (ev.altKey) return
    else if (ev.key === 'ArrowDown') list[i + 1]?.focus()
    else if (ev.key === 'ArrowUp') list[i - 1]?.focus()
    else if (ev.key === 'ArrowRight') toggle(r.n.id, true)
    else if (ev.key === 'ArrowLeft') toggle(r.n.id, false)
    else if (ev.key === 'Enter') r.n.folder ? toggle(r.n.id) : open(r.n.id)
    else if (ev.key === 'F2') setRenaming(r.n.id)
    else if (ev.key === 'Delete') remove(r.n)
    else return
    ev.preventDefault()
    ev.stopPropagation()
  }

  const row = (r: Row) => {
    const { n, depth } = r
    const label = `${KIND[n.kind]}: ${n.name}`
    return (
      <div key={n.id} role="treeitem" aria-level={depth + 1} aria-label={label} aria-expanded={n.children.length ? !shut.has(n.id) : undefined} aria-selected={picks.list.length ? picks.set.has(n.id) : n.id === openId} data-id={n.id}
        tabIndex={0} className={`row doc-row${picks.set.has(n.id) ? ' picked' : n.id === openId ? ' on' : n.id === docked ? ' beside' : ''}${n.folder ? ' folder' : ''}${menu?.row?.n.id === n.id ? ' aimed' : ''}${drop?.id === n.id ? ' drop-' + drop.where : ''}`}
        style={{ paddingLeft: 4 + depth * 15 }} draggable={renaming !== n.id}
        title={n.folder ? undefined : KIND[n.kind]}
        onDragStart={(ev) => {
          const ids = picks.carry(n.id), docs = ids.filter((id) => !w.folders[id])
          ev.dataTransfer.effectAllowed = 'copyMove'
          ev.dataTransfer.setData(docs.length ? 'polistar/entity' : 'polistar/folder', (docs.length ? docs : ids).join())
          setDrag(heads(ids))
        }}
        onDragOver={(ev) => {
          if (!drag || drag.includes(n.id)) { if (drop) setDrop(null); return }
          const box = ev.currentTarget.getBoundingClientRect(), y = (ev.clientY - box.top) / box.height
          let where: 'before' | 'inside' | 'after' = y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'inside'
          if (where === 'inside' && !fits(n.id)) where = y < 0.5 ? 'before' : 'after'
          if (where !== 'inside' && !fits(r.parent)) { setDrop(null); return }
          ev.preventDefault()
          if (drop?.id !== n.id || drop.where !== where) setDrop({ id: n.id, where })
        }}
        onDrop={(ev) => { ev.preventDefault(); land() }}
        onClick={(ev) => { if (!picks.click(ev, n.id)) n.folder ? toggle(n.id) : open(n.id) }}
        onContextMenu={(ev) => {
          if (renaming === n.id) return
          ev.preventDefault()
          openMenu(r, ev.clientX, ev.clientY)
        }}
        onKeyDown={(ev) => onKey(ev, r)}>
        <span className={'twist' + (shut.has(n.id) ? '' : ' open')} style={{ visibility: n.children.length ? 'visible' : 'hidden' }} onClick={(ev) => { ev.stopPropagation(); toggle(n.id) }}><ChevronRight size={14} /></span>
        {n.kind === 'book' ? <BookMarked size={15} aria-hidden /> : n.kind === 'section' ? <Rows3 size={15} aria-hidden /> : <TypeIcon type={n.entity!.type} size={15} />}
        {renaming === n.id ? <NameBox name={n.name} done={(v) => (v === null ? setRenaming(null) : rename(n, v))} /> : <span className="row-name">{n.name}</span>}
        <button type="button" className="row-add" tabIndex={-1} aria-label={`More for ${n.name}`} title="More" onClick={(ev) => { ev.stopPropagation(); setMenu({ row: r, x: ev.clientX, y: ev.clientY + 8 }) }}><Ellipsis size={15} /></button>
        <button type="button" className="row-add" tabIndex={-1} aria-label={n.folder ? `Add a chapter to ${n.name}` : `Add a subchapter to ${n.name}`} title={n.folder ? 'Add a chapter' : 'Add a subchapter'} onClick={(ev) => { ev.stopPropagation(); addIn(n.id) }}><Plus size={14} /></button>
      </div>
    )
  }

  return (
    <div className="documents">
      <div className="documents-add">
        <button type="button" className="btn" onClick={() => addFolder('book', null)}><BookPlus size={15} /> New book</button>
        <button type="button" className="btn" onClick={() => addIn(null)}><FilePlus2 size={15} /> New document</button>
      </div>
      <div className={'outline' + (picks.list.length ? ' picking' : '')} role="tree" aria-multiselectable aria-label="Documents"
        onClick={(ev) => { if (ev.target === ev.currentTarget) picks.clear() }} onDragEnd={() => { setDrag(null); setDrop(null) }}>
        {rows.slice(0, looseAt).map(row)}
        {!books.length && <p className="documents-hint">Make a book, then drag documents into it. A chapter can be in a book here and still live on a planet's board.</p>}
        {(loose.length > 0 || drag) && (
          <div className={'documents-head' + (drop && drop.id === null ? ' drop-inside' : '')} role="none"
            onDragOver={(ev) => { if (drag && !drag.some((id) => w.folders[id])) { ev.preventDefault(); if (drop?.id !== null) setDrop({ id: null, where: 'inside' }) } }}
            onDrop={(ev) => { ev.preventDefault(); land() }}>
            <button type="button" aria-expanded={!shut.has('loose')} onClick={() => toggle('loose')}><span className={'twist' + (shut.has('loose') ? '' : ' open')}><ChevronRight size={14} /></span>Not in a book <span className="muted">{loose.length}</span></button>
          </div>
        )}
        {rows.slice(looseAt).map(row)}
      </div>
      <PickBar n={picks.list.length} trash={removePicked} clear={picks.clear} />
      {menu && <RowMenu label={menu.row?.n.name ?? 'Documents'} x={menu.x} y={menu.y} close={() => setMenu(null)} items={menu.row ? menuItems(menu.row) : spaceItems} />}
    </div>
  )
}
