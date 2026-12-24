import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Handle, NodeResizer, Position } from '@xyflow/react'
import type { Node, NodeProps } from '@xyflow/react'
import { FileText, Link2 } from 'lucide-react'
import { entityType } from '../../shared/entityTypes.ts'
import { childrenOf } from '../../shared/ops.ts'
import { plain } from '../../shared/text.ts'
import type { Board, BoardItem, World } from '../../shared/types.ts'
import { assetUrl } from '../api.ts'
import { ArtView } from '../art/Art.tsx'
import { change, openEntity, setState, useStore, useWorld } from '../store.ts'
import { STATUS_LABEL, TypeIcon } from '../ui/parts.tsx'

export type ItemNode = Node<{ item: BoardItem; boardId: string; view?: string }, BoardItem['kind']>
type P = NodeProps<ItemNode>

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left]
/** Drag from an edge dot to another card to connect them. */
const Dots = () => <>{SIDES.map((p) => <Handle key={p} id={p} type="source" position={p} title="Drag to connect" />)}</>

function resize(p: P, box: { x: number; y: number; width: number; height: number }) {
  change([{ op: 'item.update', boardId: p.data.boardId, id: p.id, patch: { x: box.x, y: box.y, w: box.width, h: box.height } }], 'Resized something on the board')
}
const Resizer = ({ p, minWidth = 90, minHeight = 60, ratio }: { p: P; minWidth?: number; minHeight?: number; ratio?: boolean }) => (
  <NodeResizer isVisible={!!p.selected} minWidth={minWidth} minHeight={minHeight} keepAspectRatio={ratio} onResizeEnd={(_, b) => resize(p, b)} />
)

/** A tiny picture of what is on a board. */
export function MiniBoard({ board, world, w, h }: { board: Board; world: World; w: number; h: number }) {
  const items = Object.values(board.items).filter((i) => !i.entityId || (world.entities[i.entityId] && !world.entities[i.entityId].trashedAt))
  if (!items.length) return null
  const x0 = Math.min(...items.map((i) => i.x)), y0 = Math.min(...items.map((i) => i.y))
  const x1 = Math.max(...items.map((i) => i.x + i.w)), y1 = Math.max(...items.map((i) => i.y + i.h))
  const k = Math.min((w - 8) / (x1 - x0), (h - 8) / (y1 - y0), 0.16)
  const ox = (w - (x1 - x0) * k) / 2, oy = (h - (y1 - y0) * k) / 2
  return (
    <svg className="mini" width={w} height={h} aria-hidden>
      {items.sort((a, b) => a.z - b.z).map((i) => {
        const x = ox + (i.x - x0) * k, y = oy + (i.y - y0) * k, iw = Math.max(3, i.w * k), ih = Math.max(3, i.h * k)
        if (i.kind === 'frame') return <rect key={i.id} x={x} y={y} width={iw} height={ih} rx="2" fill="none" stroke="var(--line-strong)" />
        const fill = i.entityId ? entityType(world.entities[i.entityId].type).color : i.kind === 'note' ? `var(--note-${i.color ?? 'yellow'})` : 'var(--text-3)'
        return i.view === 'token'
          ? <circle key={i.id} cx={x + iw / 2} cy={y + iw / 2} r={Math.max(2.5, iw * 0.38)} fill={fill} />
          : <rect key={i.id} x={x} y={y} width={iw} height={i.kind === 'text' ? 2 : ih} rx="1.5" fill={fill} opacity={i.kind === 'text' ? 0.6 : 0.85} />
      })}
    </svg>
  )
}

function NameEdit({ p, id, name }: { p: P; id: string; name: string }) {
  const [v, setV] = useState(name)
  const done = useRef(false)
  const finish = (save: boolean) => {
    if (done.current) return
    done.current = true
    setState({ editing: null })
    if (save && v.trim() && v.trim() !== name) change([{ op: 'entity.update', id, patch: { name: v } }], `Renamed ${name} to ${v.trim()}`)
  }
  return (
    <input className="name-edit nodrag nopan" aria-label="Name" value={v} autoFocus onFocus={(e) => e.target.select()} key={p.id}
      onChange={(e) => setV(e.target.value)} onBlur={() => finish(true)}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false) }} />
  )
}

const EntityNode = memo(function EntityNode(p: P) {
  const w = useWorld()
  const { item, boardId } = p.data
  const e = w.entities[item.entityId!]
  const editing = useStore((s) => s.editing === p.id)
  const touched = useStore((s) => s.touched[item.entityId!] ?? 0)
  if (!e) return null
  const kids = childrenOf(w, e.id).length
  const away = e.parentId !== boardId
  const fresh = Date.now() - touched < 6000
  const view = item.view ?? 'card'
  const cls = `ent ent-${view} st-${e.status}${fresh ? ' touched' : ''}`
  const name = editing ? <NameEdit p={p} id={e.id} name={e.name} /> : <span className="ent-name">{e.name}</span>
  const page = (
    <button type="button" className="ent-page nodrag" title="Open its page" aria-label={`Open the page for ${e.name}`} onClick={(ev) => { ev.stopPropagation(); openEntity(e.id, 'document') }}>
      <FileText size={15} />
    </button>
  )
  const from = away && <span className="ent-away" title="A shortcut: this lives somewhere else"><Link2 size={13} /></span>

  if (view === 'token') {
    return (
      <div className={cls} key={touched} title={e.summary || undefined}>
        <Dots />
        <ArtView entity={e} size={item.w - 16} worldId={w.id} />
        <div className="ent-label">{name}{from}{kids > 0 && <span className="ent-count" title={`${kids} inside`}>{kids}</span>}</div>
        {page}
      </div>
    )
  }
  if (view === 'page') {
    const text = plain(e.doc)
    return (
      <div className={cls} key={touched}>
        <Resizer p={p} minWidth={200} minHeight={160} />
        <Dots />
        <header><TypeIcon type={e.type} />{name}{from}</header>
        <div className="ent-text">{e.summary && <p className="ent-lead">{e.summary}</p>}{text ? text.split('\n').map((l, i) => <p key={i}>{l}</p>) : !e.summary && <p className="muted">Nothing written yet</p>}</div>
        {page}
      </div>
    )
  }
  const board = w.boards[e.id]
  return (
    <div className={cls} key={touched}>
      <Dots />
      <div className="ent-art" style={{ ['--tint' as string]: e.art?.color ?? entityType(e.type).color }}>
        <ArtView entity={e} size={item.h > 200 ? 104 : 72} worldId={w.id} />
        {board && Object.keys(board.items).length > 0 && <span className="ent-inside" title="What is inside"><MiniBoard board={board} world={w} w={74} h={50} /></span>}
      </div>
      <div className="ent-body">
        <div className="ent-title">{name}{from}</div>
        <p>{e.summary || <span className="muted">{entityType(e.type).label}</span>}</p>
        <footer><span className="type-tag"><TypeIcon type={e.type} size={14} />{entityType(e.type).label}</span><span className="ent-status">{STATUS_LABEL[e.status]}</span></footer>
      </div>
      {page}
    </div>
  )
})

/** Text typed on the board itself: notes, labels, frame titles, captions. */
function useTextEdit(p: P, grow: boolean) {
  const { item, boardId } = p.data
  const editing = useStore((s) => s.editing === p.id)
  const [v, setV] = useState(item.text ?? '')
  const ref = useRef<HTMLTextAreaElement>(null)
  const latest = useRef(v)
  latest.current = v
  useEffect(() => { if (!editing) setV(item.text ?? '') }, [item.text, editing])
  const saveRef = useRef(() => {})
  saveRef.current = () => {
    const el = ref.current
    const need = grow && el ? Math.max(item.h, Math.min(900, el.scrollHeight + 26)) : item.h
    if (latest.current !== (item.text ?? '') || need !== item.h) {
      change([{ op: 'item.update', boardId, id: p.id, patch: { text: latest.current, ...(need !== item.h && { h: need }) } }], item.kind === 'note' ? 'Edited a note' : 'Edited text on the board')
    }
  }
  useLayoutEffect(() => {
    if (!editing) return
    const t = setTimeout(() => { ref.current?.focus(); ref.current?.setSelectionRange(9e6, 9e6) }, 0)
    return () => { clearTimeout(t); saveRef.current() }
  }, [editing])
  const field = (label: string) => (
    <textarea ref={ref} className="nodrag nopan nowheel" aria-label={label} value={v} onChange={(e) => setV(e.target.value)}
      onBlur={() => setState({ editing: null })}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || !grow))) { e.preventDefault(); e.currentTarget.blur() } }} />
  )
  return { editing, field, text: item.text ?? '' }
}

const NoteNode = memo(function NoteNode(p: P) {
  const t = useTextEdit(p, true)
  return (
    <div className={`note note-${p.data.item.color ?? 'yellow'}`}>
      <Resizer p={p} /><Dots />
      {t.editing ? t.field('Note') : <div className="note-text">{t.text || <span className="note-hint">Double-click to write</span>}</div>}
    </div>
  )
})
const TextNode = memo(function TextNode(p: P) {
  const t = useTextEdit(p, true)
  return <div className="label-item" style={{ fontSize: Math.max(14, Math.min(72, p.data.item.h * 0.5)) }}><Resizer p={p} minHeight={28} /><Dots />{t.editing ? t.field('Label') : <span>{t.text || 'Label'}</span>}</div>
})
const FrameNode = memo(function FrameNode(p: P) {
  const t = useTextEdit(p, false)
  return <div className={`frame frame-${p.data.item.color ?? 'white'}`}><Resizer p={p} minWidth={160} minHeight={120} /><div className="frame-title">{t.editing ? t.field('Frame title') : t.text || 'Frame'}</div></div>
})
const ImageNode = memo(function ImageNode(p: P) {
  const w = useWorld()
  const t = useTextEdit(p, false)
  return (
    <figure className="pic"><Resizer p={p} ratio /><Dots />
      <img src={assetUrl(w.id, p.data.item.image!)} alt={t.text} draggable={false} />
      {(t.text || t.editing) && <figcaption>{t.editing ? t.field('Caption') : t.text}</figcaption>}
    </figure>
  )
})

export const nodeTypes = { entity: EntityNode, note: NoteNode, text: TextNode, frame: FrameNode, image: ImageNode }
