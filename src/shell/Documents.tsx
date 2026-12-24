/** Everything written, in reading order: books, sections, chapters and subchapters. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { BookMarked, BookPlus, ChevronRight, Ellipsis, FilePlus2, FolderPlus, LibraryBig, MapPin, Pencil, Plus, Rows3, Trash2 } from 'lucide-react'
import { onShelfUnder, shelfTree } from '../../shared/shelf.ts'
import type { ShelfNode } from '../../shared/shelf.ts'
import { usePlaced } from '../board/AddMenu.tsx'
import { change, getState, openEntity, reveal, setState, toast, undo, useStore, useWorld } from '../store.ts'
import { TypeIcon, useDismiss } from '../ui/parts.tsx'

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

export function Documents() {
  const w = useWorld()
  const openId = useStore((s) => (s.mode === 'document' ? s.openId : null))
  const docked = useStore((s) => s.docked)
  const memory = `polistar.shut.${w.id}`
  const [shut, setShut] = useState<Set<string>>(() => { try { return new Set(JSON.parse(localStorage.getItem(memory) ?? '[]')) } catch { return new Set() } })
  const [drag, setDrag] = useState<string | null>(null)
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
  const place = (id: string, parentId: string | null, before: string | null) => {
    const name = w.folders[id]?.name ?? w.entities[id]?.name
    change([{ op: 'shelf.place', id, parentId, before }], `Moved ${name}`)
  }
  /** Up or down among its neighbours, for the keyboard and the menu. */
  const shift = (r: Row, by: -1 | 1) => {
    const i = r.siblings.indexOf(r.n), to = i + by
    if (to < 0 || to >= r.siblings.length) return
    place(r.n.id, r.parent, by < 0 ? r.siblings[to].id : r.siblings[to + 1]?.id ?? null)
  }
  const fits = (into: string | null) => !!drag && !onShelfUnder(w, into, drag) && !(w.folders[drag] && into && !w.folders[into])
  const land = () => {
    if (drag && drop) {
      if (drop.id === null) place(drag, null, null)
      else {
        const r = rows.find((x) => x.n.id === drop.id)
        if (r && drop.where === 'inside') { if (fits(r.n.id)) { place(drag, r.n.id, null); toggle(r.n.id, true) } }
        else if (r && fits(r.parent)) {
          const rest = r.siblings.filter((x) => x.id !== drag)
          place(drag, r.parent, rest[rest.indexOf(r.n) + (drop.where === 'after' ? 1 : 0)]?.id ?? null)
        }
      }
    }
    setDrag(null); setDrop(null)
  }

  const onKey = (ev: React.KeyboardEvent<HTMLElement>, r: Row) => {
    if (ev.target !== ev.currentTarget) return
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
      <div key={n.id} role="treeitem" aria-level={depth + 1} aria-label={label} aria-expanded={n.children.length ? !shut.has(n.id) : undefined} aria-selected={n.id === openId}
        tabIndex={0} className={`row doc-row${n.id === openId ? ' on' : n.id === docked ? ' beside' : ''}${n.folder ? ' folder' : ''}${drop?.id === n.id ? ' drop-' + drop.where : ''}`}
        style={{ paddingLeft: 4 + depth * 15 }} draggable={renaming !== n.id}
        title={n.folder ? undefined : `${KIND[n.kind]}. Right-click to jump to it on the map.`}
        onDragStart={(ev) => { ev.dataTransfer.effectAllowed = 'copyMove'; ev.dataTransfer.setData(n.folder ? 'polistar/folder' : 'polistar/entity', n.id); setDrag(n.id) }}
        onDragOver={(ev) => {
          if (!drag || drag === n.id) return
          const box = ev.currentTarget.getBoundingClientRect(), y = (ev.clientY - box.top) / box.height
          let where: 'before' | 'inside' | 'after' = y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'inside'
          if (where === 'inside' && !fits(n.id)) where = y < 0.5 ? 'before' : 'after'
          if (where !== 'inside' && !fits(r.parent)) { setDrop(null); return }
          ev.preventDefault()
          if (drop?.id !== n.id || drop.where !== where) setDrop({ id: n.id, where })
        }}
        onDrop={(ev) => { ev.preventDefault(); land() }}
        onClick={() => (n.folder ? toggle(n.id) : open(n.id))}
        onContextMenu={(ev) => {
          ev.preventDefault()
          if (n.folder) setMenu({ row: r, x: ev.clientX, y: ev.clientY })
          else reveal(n.id)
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
      <div className="outline" role="tree" aria-label="Documents" onDragEnd={() => { setDrag(null); setDrop(null) }}>
        {rows.slice(0, looseAt).map(row)}
        {!books.length && <p className="documents-hint">Make a book, then drag documents into it. A chapter can be in a book here and still live on a planet's board.</p>}
        {(loose.length > 0 || drag) && (
          <div className={'documents-head' + (drop && drop.id === null ? ' drop-inside' : '')} role="none"
            onDragOver={(ev) => { if (drag && !w.folders[drag]) { ev.preventDefault(); if (drop?.id !== null) setDrop({ id: null, where: 'inside' }) } }}
            onDrop={(ev) => { ev.preventDefault(); land() }}>
            <button type="button" aria-expanded={!shut.has('loose')} onClick={() => toggle('loose')}><span className={'twist' + (shut.has('loose') ? '' : ' open')}><ChevronRight size={14} /></span>Not in a book <span className="muted">{loose.length}</span></button>
          </div>
        )}
        {rows.slice(looseAt).map(row)}
      </div>
      {menu?.row && <RowMenu row={menu.row} x={menu.x} y={menu.y} close={() => setMenu(null)} act={{ addIn, addFolder, shift, remove, setRenaming, takeOut: (id) => place(id, null, null) }} />}
    </div>
  )
}

function NameBox({ name, done }: { name: string; done: (v: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const over = useRef(false)
  const end = (v: string | null) => { if (!over.current) { over.current = true; done(v) } }
  useEffect(() => { ref.current?.focus(); ref.current?.select() }, [])
  return <input ref={ref} className="row-edit" aria-label="Name" defaultValue={name} maxLength={200} onClick={(ev) => ev.stopPropagation()}
    onBlur={(ev) => end(ev.target.value)}
    onKeyDown={(ev) => { ev.stopPropagation(); if (ev.key === 'Enter') end(ev.currentTarget.value); else if (ev.key === 'Escape') end(null) }} />
}

function RowMenu({ row, x, y, close, act }: {
  row: Row; x: number; y: number; close: () => void
  act: {
    addIn: (id: string) => void; addFolder: (kind: 'section', id: string) => void; shift: (r: Row, by: -1 | 1) => void
    remove: (n: ShelfNode) => void; setRenaming: (id: string) => void; takeOut: (id: string) => void
  }
}) {
  const { ref, style } = usePlaced(x, y)
  useDismiss(ref, close)
  const { n } = row
  const i = row.siblings.indexOf(n)
  const item = (Icon: typeof Plus | null, label: string, run: () => void) => <button type="button" onClick={() => { close(); run() }}>{Icon ? <Icon size={15} /> : <span style={{ width: 15 }} />}{label}</button>
  return (
    <div ref={ref} style={style} className="menu" role="menu" aria-label={n.name}>
      {!n.folder && item(MapPin, 'Show on the map', () => reveal(n.id))}
      {item(FilePlus2, n.folder ? 'Add a chapter' : 'Add a subchapter', () => act.addIn(n.id))}
      {n.folder && item(FolderPlus, 'Add a section', () => act.addFolder('section', n.id))}
      <hr />
      {item(Pencil, 'Rename', () => act.setRenaming(n.id))}
      {i > 0 && item(null, 'Move up', () => act.shift(row, -1))}
      {i < row.siblings.length - 1 && item(null, 'Move down', () => act.shift(row, 1))}
      {!n.folder && row.parent && item(LibraryBig, 'Take out of the book', () => act.takeOut(n.id))}
      <hr />
      {item(Trash2, n.folder ? `Remove this ${n.kind}, keep its documents` : 'Move to the trash', () => act.remove(n))}
    </div>
  )
}
