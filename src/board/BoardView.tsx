import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Background, BackgroundVariant, ConnectionMode, MiniMap, ReactFlow, ReactFlowProvider, SelectionMode, useReactFlow, ViewportPortal } from '@xyflow/react'
import type { OnConnectEnd, OnNodesChange } from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { Frame, Image as ImageIcon, Maximize, Minus, Mountain, Plus, StickyNote, Trash2, Type } from 'lucide-react'
import { entityType, relationKind } from '../../shared/entityTypes.ts'
import { DEFAULT_SIZE } from '../../shared/layout.ts'
import { assetOps, LIBRARY } from '../../shared/library/index.ts'
import type { LooseOp } from '../../shared/ops.ts'
import type { BoardBackground, BoardItem, EntityView, ItemKind, NoteColor } from '../../shared/types.ts'
import { api, assetUrl } from '../api.ts'
import { change, getState, openEntity, setState, toast, undo, useStore, useWorld } from '../store.ts'
import { useDismiss } from '../ui/parts.tsx'
import { AddMenu, RelationMenu } from './AddMenu.tsx'
import { LineEdgeView } from './edges.tsx'
import type { LineEdge } from './edges.tsx'
import { nodeTypes } from './nodes.tsx'
import type { ItemNode } from './nodes.tsx'
import { starTile } from './stars.ts'
import { placeMine } from '../shell/mine.ts'
import './board.css'

const edgeTypes = { line: LineEdgeView }
const viewports = new Map<string, { x: number; y: number; zoom: number }>()
const FIT = { maxZoom: 1, padding: { top: '64px', bottom: '92px', left: '48px', right: '48px' } } as const
const COLORS: NoteColor[] = ['yellow', 'coral', 'green', 'blue', 'violet', 'white']
const VIEWS: [EntityView, string][] = [['token', 'Picture'], ['card', 'Card'], ['page', 'Page']]

const SYMMETRIC = (kind: string) => { const k = relationKind(kind); return k.label === k.reverse }

export function BoardView({ entityId }: { entityId: string }) {
  return <ReactFlowProvider key={entityId}><BoardInner boardId={entityId} /></ReactFlowProvider>
}

// Without Ctrl here, React Flow ignores a drag on empty space while Ctrl is still down from zooming.
const PAN_KEYS = ['Space', 'Control', 'Meta']

function BoardInner({ boardId }: { boardId: string }) {
  const world = useWorld()
  const board = world.boards[boardId]
  const here = world.entities[boardId]
  const flow = useReactFlow<ItemNode, LineEdge>()
  const wrap = useRef<HTMLDivElement>(null)
  const selectedItems = useStore((s) => s.selectedItems)
  const focus = useStore((s) => s.focus)
  const [edgeSel, setEdgeSel] = useState<string | null>(null)
  const [add, setAdd] = useState<{ sx: number; sy: number; x: number; y: number } | null>(null)
  const [rel, setRel] = useState<{ sx: number; sy: number; from: string; to: string } | null>(null)
  const [editLine, setEditLine] = useState<{ sx: number; sy: number; id: string } | null>(null)
  const [backdrop, setBackdrop] = useState(false)
  const dragging = useRef(false)
  const carried = useRef<{ frame: string; x: number; y: number; items: Map<string, { x: number; y: number }> } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const fileFor = useRef<'item' | 'background'>('item')

  // ---------- nodes ----------
  const wanted = useMemo<ItemNode[]>(() => Object.values(board?.items ?? {})
    .filter((i) => !i.entityId || (world.entities[i.entityId] && !world.entities[i.entityId].trashedAt))
    .map((i) => ({
      id: i.id, type: i.kind, position: { x: i.x, y: i.y }, width: i.w, height: i.h, zIndex: i.kind === 'frame' ? -1000 + i.z : i.z,
      data: { item: i, boardId, view: i.view }, selected: selectedItems.includes(i.id),
      ariaLabel: i.entityId ? world.entities[i.entityId].name : i.text || i.kind,
    })), [board, boardId, world.entities, selectedItems])
  const [nodes, setNodes] = useState(wanted)
  useEffect(() => {
    if (dragging.current) return
    setNodes((old) => {
      const was = new Map(old.map((n) => [n.id, n]))
      return wanted.map((n) => { const o = was.get(n.id); return o ? { ...n, measured: o.measured } : n })
    })
  }, [wanted])

  const onNodesChange = useCallback<OnNodesChange<ItemNode>>((changes) => {
    setNodes((ns) => changes.applyTo(ns))
    const picks = changes.getByType('select')
    if (picks.length) {
      const next = new Set(getState().selectedItems)
      for (const c of picks) c.selected ? next.add(c.id) : next.delete(c.id)
      pick([...next])
    }
  }, [])
  const pick = (ids: string[]) => {
    const s = getState()
    const items = s.world?.boards[s.openId]?.items ?? {}
    const only = ids.length === 1 ? items[ids[0]]?.entityId ?? null : null
    setState({ selectedItems: ids, selectedId: only })
  }

  // ---------- lines ----------
  const edges = useMemo<LineEdge[]>(() => {
    if (!board) return []
    const at = new Map<string, string>()
    for (const i of Object.values(board.items)) if (i.entityId) at.set(i.entityId, i.id)
    const pairs = new Map<string, number>()
    const bend = (a: string, b: string) => {
      const k = [a, b].sort().join(), n = pairs.get(k) ?? 0
      pairs.set(k, n + 1)
      return (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 46 * (a < b ? 1 : -1)
    }
    const out: LineEdge[] = []
    for (const r of Object.values(world.relations)) {
      const a = at.get(r.from), b = at.get(r.to)
      if (!a || !b || world.entities[r.from]?.trashedAt || world.entities[r.to]?.trashedAt) continue
      const k = relationKind(r.kind)
      out.push({ id: r.id, type: 'line', source: a, target: b, selected: edgeSel === r.id, zIndex: 0, data: { label: k.label, color: k.color, arrow: !SYMMETRIC(r.kind), bend: bend(a, b), dashed: r.end !== undefined && world.calendar.now !== undefined && r.end < world.calendar.now } })
    }
    for (const l of Object.values(board.links)) {
      out.push({ id: l.id, type: 'line', source: l.from, target: l.to, selected: edgeSel === l.id, zIndex: 0, data: { label: l.label, color: 'var(--text-3)', arrow: true, bend: bend(l.from, l.to) } })
    }
    return out
  }, [board, world.relations, world.entities, world.calendar.now, edgeSel])

  // ---------- adding ----------
  const middle = () => {
    const r = wrap.current!.getBoundingClientRect()
    return flow.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }
  /** Free place near a point, so new things do not land on top of others. */
  const clear = (p: { x: number; y: number }, w: number, h: number) => {
    const all = Object.values(getState().world!.boards[boardId].items).filter((i) => i.kind !== 'frame')
    let x = p.x - w / 2, y = p.y - h / 2
    for (let n = 0; n < 40 && all.some((i) => x < i.x + i.w && x + w > i.x && y < i.y + i.h && y + h > i.y); n++) { x += 36; if (n % 6 === 5) { x -= 216; y += 44 } }
    return { x: Math.round(x), y: Math.round(y) }
  }
  const addItem = (kind: ItemKind, p = middle(), extra: Partial<BoardItem> = {}) => {
    const size = { ...DEFAULT_SIZE[kind as 'note'], ...extra }
    const made = change([{ op: 'item.create', boardId, item: { kind, ...clear(p, size.w, size.h), ...extra } }], `Added a ${kind === 'text' ? 'label' : kind}`)
    const op = made?.ops[0]
    if (op?.op === 'item.create') setState({ selectedItems: [op.item.id!], selectedId: null, editing: kind === 'image' ? null : op.item.id! })
  }
  const addEntity = (type: string, p = middle(), label = entityType(type).label.toLowerCase()) => {
    const t = entityType(type)
    const size = DEFAULT_SIZE[t.view]
    const made = change([{ op: 'entity.create', parentId: boardId, type, name: `New ${label}`, ...clear(p, size.w, size.h) }], `Added a ${label}`)
    const op = made?.ops[0]
    if (op?.op === 'entity.create') setState({ selectedItems: [op.itemId!], selectedId: op.id!, editing: op.itemId! })
  }
  const upload = async (file: File, p?: { x: number; y: number }) => {
    if (!file.type.startsWith('image/')) { toast('Only pictures can be dropped on a board.', 'error'); return }
    try {
      const { name } = await api.upload(world.id, file)
      const img = await createImageBitmap(file)
      if (fileFor.current === 'background' && !p) { change([{ op: 'board.update', boardId, image: name, imageWidth: Math.max(1200, img.width) }], 'Changed the board background'); return }
      const w = Math.min(420, img.width), h = Math.round((w / img.width) * img.height)
      addItem('image', p, { image: name, w, h })
    } catch (err) { toast(err instanceof Error ? err.message : String(err), 'error') }
  }

  // ---------- removing ----------
  const remove = () => {
    if (edgeSel) {
      const isRel = !!world.relations[edgeSel]
      change([isRel ? { op: 'relation.delete', id: edgeSel } : { op: 'link.delete', boardId, id: edgeSel }], 'Removed a connection')
      setEdgeSel(null)
      return
    }
    const ops: LooseOp[] = []
    const trashed: string[] = []
    for (const id of getState().selectedItems) {
      const i = board.items[id]
      if (!i) continue
      if (i.entityId && world.entities[i.entityId]?.parentId === boardId) { ops.push({ op: 'entity.delete', id: i.entityId }); trashed.push(world.entities[i.entityId].name) }
      else ops.push({ op: 'item.delete', boardId, id })
    }
    if (!ops.length) return
    const label = trashed.length === 1 && ops.length === 1 ? `Moved ${trashed[0]} to the trash` : trashed.length ? `Removed ${ops.length} things` : ops.length === 1 ? 'Removed something from the board' : `Removed ${ops.length} things from the board`
    if (change(ops, label) && trashed.length) toast(label, 'info', { label: 'Undo', run: () => void undo() })
    setState({ selectedItems: [], selectedId: null })
  }

  // ---------- keyboard ----------
  const act = useRef({ remove, addItem, addEntity })
  act.current = { remove, addItem, addEntity }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable="true"], dialog, .menu') || getState().dialog) return
      const one = getState().selectedItems.length === 1 ? getState().selectedItems[0] : null
      const item = one ? getState().world?.boards[boardId]?.items[one] : null
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act.current.remove() }
      else if (e.ctrlKey || e.metaKey || e.altKey) return
      else if (e.key === 'Enter' && item && !t.closest('button')) { e.preventDefault(); item.entityId ? openEntity(item.entityId, 'board') : setState({ editing: item.id }) }
      else if (e.key === 'F2' && item) setState({ editing: item.id })
      else if (e.key === 'n') { e.preventDefault(); act.current.addItem('note') }
      else if (e.key === 'a') {
        e.preventDefault()
        const r = wrap.current!.getBoundingClientRect(), m = flow.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
        setAdd({ sx: r.left + r.width / 2 - 115, sy: r.top + 80, ...m })
      }
    }
    const paste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, [contenteditable="true"]') || getState().dialog) return
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      const text = e.clipboardData?.getData('text/plain').trim()
      if (f) { fileFor.current = 'item'; void upload(f, middle()) }
      else if (text) act.current.addItem('note', undefined, { text: text.slice(0, 20000) })
    }
    document.addEventListener('keydown', key)
    document.addEventListener('paste', paste)
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('paste', paste) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardId])

  // ---------- moving the camera ----------
  useEffect(() => {
    if (!focus) return
    const item = Object.values(getState().world?.boards[boardId]?.items ?? {}).find((i) => i.entityId === focus.entityId)
    if (!item) return
    const t = setTimeout(() => void flow.setCenter(item.x + item.w / 2, item.y + item.h / 2, { zoom: Math.max(0.8, Math.min(1.2, flow.getZoom())), duration: 350 }), 60)
    return () => clearTimeout(t)
  }, [focus, boardId, flow])

  const sky = (v: { x: number; y: number }) => {
    wrap.current?.style.setProperty('--sky-x', `${v.x * 0.25}px`)
    wrap.current?.style.setProperty('--sky-y', `${v.y * 0.25}px`)
  }

  const onConnectEnd: OnConnectEnd = (event, state) => {
    const from = state.fromNode?.id
    const p = 'changedTouches' in event ? event.changedTouches[0] : event
    const to = state.toNode?.id ?? document.elementsFromPoint(p.clientX, p.clientY).map((el) => el.closest<HTMLElement>('.react-flow__node')?.dataset.id).find((id) => id && board.items[id]?.kind !== 'frame')
    if (!from || !to || from === to) return
    const a = board.items[from], b = board.items[to]
    if (!a || !b) return
    if (a.entityId && b.entityId) setRel({ sx: p.clientX, sy: p.clientY, from: a.entityId, to: b.entityId })
    else {
      const made = change([{ op: 'link.create', boardId, from, to }], 'Connected two things')
      const op = made?.ops[0]
      if (op?.op === 'link.create') setEdgeSel(op.id!)
    }
  }

  const drop = (e: React.DragEvent) => {
    e.preventDefault()
    const p = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY })
    const assetId = e.dataTransfer.getData('polistar/asset'), dragged = e.dataTransfer.getData('polistar/entity').split(',').filter((id) => world.entities[id])
    if (assetId) addAsset(assetId, boardId, p)
    else if (dragged.length) {
      const ids = dragged.filter((id) => world.entities[id].parentId !== boardId && id !== boardId)
      if (!ids.length) { toast(dragged.length > 1 ? 'Those are already here.' : 'That is already here.'); return }
      const wide = Math.ceil(Math.sqrt(ids.length))
      change(ids.map((entityId, n) => ({ op: 'item.create', boardId, item: { kind: 'entity', entityId, x: p.x - 120 + (n % wide) * 270, y: p.y - 80 + Math.floor(n / wide) * 262 } })),
        `Put ${ids.length > 1 ? `shortcuts to ${ids.length} things` : `a shortcut to ${world.entities[ids[0]].name}`} on ${here.name}`)
    } else for (const f of e.dataTransfer.files) { fileFor.current = 'item'; void upload(f, p) }
  }

  if (!board) return null
  const first = selectedItems.length ? board.items[selectedItems[0]] : undefined
  const chosen = selectedItems.map((i) => board.items[i]).filter(Boolean)
  const update = (patch: Partial<BoardItem>, label: string, which = chosen) =>
    change(which.map((i) => ({ op: 'item.update', boardId, id: i.id, patch })), label)

  return (
    <div ref={wrap} className={`board bg-${board.background}`} style={board.background === 'stars' ? { ['--sky' as string]: starTile() } : undefined}
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }} onDrop={drop}>
      <ReactFlow<ItemNode, LineEdge>
        nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        connectionMode={ConnectionMode.Loose} connectionRadius={14} onConnectEnd={onConnectEnd}
        minZoom={0.08} maxZoom={2.5} panOnDrag={[0, 1]} panActivationKeyCode={PAN_KEYS} selectionKeyCode="Shift" multiSelectionKeyCode={['Control', 'Meta', 'Shift']} selectionMode={SelectionMode.Partial}
        panOnScroll zoomOnDoubleClick={false} deleteKeyCode={null} elevateNodesOnSelect={false} elevateEdgesOnSelect={false} zIndexMode="manual" onlyRenderVisibleElements
        defaultViewport={viewports.get(boardId)} fitView={!viewports.has(boardId)} fitViewOptions={FIT}
        onInit={() => sky(flow.getViewport())}
        onMove={(_, v) => { sky(v); viewports.set(boardId, v) }}
        onNodeDragStart={(_, node, all) => {
          dragging.current = true
          if (node.type === 'frame' && all.length === 1) {
            const f = board.items[node.id]
            const inside = Object.values(board.items).filter((i) => i.id !== f.id && i.x + i.w / 2 > f.x && i.x + i.w / 2 < f.x + f.w && i.y + i.h / 2 > f.y && i.y + i.h / 2 < f.y + f.h)
            carried.current = { frame: f.id, x: f.x, y: f.y, items: new Map(inside.map((i) => [i.id, { x: i.x, y: i.y }])) }
          }
        }}
        onNodeDrag={(_, node) => {
          const c = carried.current
          if (!c || node.id !== c.frame) return
          const dx = node.position.x - c.x, dy = node.position.y - c.y
          setNodes((ns) => ns.map((n) => { const s = c.items.get(n.id); return s ? { ...n, position: { x: s.x + dx, y: s.y + dy } } : n }))
        }}
        onNodeDragStop={(_, node, all) => {
          dragging.current = false
          const c = carried.current
          carried.current = null
          const ops: LooseOp[] = []
          for (const n of all) {
            const i = board.items[n.id]
            if (i && (i.x !== n.position.x || i.y !== n.position.y)) ops.push({ op: 'item.update', boardId, id: n.id, patch: { x: Math.round(n.position.x), y: Math.round(n.position.y) } })
          }
          if (c) {
            const dx = node.position.x - c.x, dy = node.position.y - c.y
            for (const [id, s] of c.items) ops.push({ op: 'item.update', boardId, id, patch: { x: Math.round(s.x + dx), y: Math.round(s.y + dy) } })
          }
          if (ops.length) change(ops, all.length === 1 && board.items[node.id]?.entityId ? `Moved ${world.entities[board.items[node.id].entityId!].name}` : 'Moved things on the board')
        }}
        onNodeDoubleClick={(e, n) => {
          if ((e.target as HTMLElement).closest('input, textarea')) return
          const i = board.items[n.id]
          i?.entityId ? openEntity(i.entityId, 'board') : setState({ editing: n.id })
        }}
        onEdgeClick={(_, edge) => { setEdgeSel(edge.id); setState({ selectedItems: [], selectedId: null }) }}
        onEdgeDoubleClick={(e, edge) => { if (board.links[edge.id]) setEditLine({ sx: e.clientX, sy: e.clientY, id: edge.id }) }}
        onNodeClick={() => setEdgeSel(null)}
        onPaneClick={() => { setEdgeSel(null); setState({ editing: null }) }}
        proOptions={{ hideAttribution: true }}
      >
        {board.background === 'grid' && <Background variant={BackgroundVariant.Dots} gap={28} size={2} color="var(--board-dot)" bgColor="transparent" />}
        {board.background === 'image' && board.image && <ViewportPortal><img className="board-map" src={assetUrl(world.id, board.image)} width={board.imageWidth ?? 1600} alt="" draggable={false} /></ViewportPortal>}
        {nodes.length > 7 && <MiniMap<ItemNode> pannable zoomable position="bottom-right" ariaLabel="Overview of this board" nodeColor={(n) => n.data.item.entityId ? entityType(world.entities[n.data.item.entityId]?.type ?? 'note').color : n.type === 'note' ? `var(--note-${n.data.item.color})` : 'var(--line)'} nodeBorderRadius={12} />}
      </ReactFlow>

      {nodes.length === 0 && (
        <div className="empty board-empty">
          <h2>{here.type === 'world' ? 'An empty universe' : `Nothing inside ${here.name} yet`}</h2>
          <p>Double-click anywhere to add something, or drag it in from the library on the left.</p>
        </div>
      )}

      {(chosen.length > 0 || edgeSel) && (
        <div className="context-bar" role="toolbar" aria-label="Selection">
          {edgeSel && board.links[edgeSel] && <button type="button" className="btn quiet" onClick={(e) => setEditLine({ sx: e.clientX, sy: e.clientY + 20, id: edgeSel })}>{board.links[edgeSel].label ? 'Edit label' : 'Add a label'}</button>}
          {edgeSel && world.relations[edgeSel] && <span className="context-say">{world.entities[world.relations[edgeSel].from]?.name} <b style={{ color: relationKind(world.relations[edgeSel].kind).color }}>{relationKind(world.relations[edgeSel].kind).label}</b> {world.entities[world.relations[edgeSel].to]?.name}</span>}
          {chosen.length > 1 && <span className="context-say">{chosen.length} selected</span>}
          {first?.kind === 'entity' && chosen.every((i) => i.kind === 'entity') && VIEWS.map(([v, label]) => (
            <button key={v} type="button" className="btn quiet" aria-pressed={chosen.every((i) => i.view === v)} onClick={() => update({ view: v }, `Showed ${chosen.length === 1 ? world.entities[first.entityId!].name : 'things'} as a ${label.toLowerCase()}`)}>{label}</button>
          ))}
          {first?.kind === 'entity' && chosen.length === 1 && <button type="button" className="btn quiet" onClick={() => openEntity(first.entityId!, 'board')}>Go inside</button>}
          {first && (first.kind === 'note' || first.kind === 'frame') && chosen.every((i) => i.kind === first.kind) && COLORS.map((c) => (
            <button key={c} type="button" className="dot" style={{ background: `var(--note-${c})` }} aria-label={`Make it ${c}`} aria-pressed={first.color === c} onClick={() => update({ color: c }, `Coloured a ${first.kind}`)} />
          ))}
          <button type="button" className="icon-btn" aria-label={first?.entityId && world.entities[first.entityId]?.parentId === boardId ? 'Move to the trash' : 'Remove'} title="Remove (Delete)" onClick={remove}><Trash2 size={16} /></button>
        </div>
      )}

      <div className="tools" role="toolbar" aria-label="Board tools">
        <button type="button" className="btn primary" title="Add something (A)" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAdd({ sx: r.left, sy: r.top - 430, ...middle() }) }}><Plus size={17} /> Add</button>
        <button type="button" className="icon-btn" title="Sticky note (N)" aria-label="Add a sticky note" onClick={() => addItem('note')}><StickyNote size={18} /></button>
        <button type="button" className="icon-btn" title="Label" aria-label="Add a label" onClick={() => addItem('text')}><Type size={18} /></button>
        <button type="button" className="icon-btn" title="Frame: moves everything inside it" aria-label="Add a frame" onClick={() => addItem('frame')}><Frame size={18} /></button>
        <button type="button" className="icon-btn" title="Picture" aria-label="Add a picture" onClick={() => { fileFor.current = 'item'; fileInput.current?.click() }}><ImageIcon size={18} /></button>
        <span className="tools-gap" />
        <span style={{ position: 'relative' }}>
          <button type="button" className="icon-btn" title="Background" aria-label="Change the background" aria-expanded={backdrop} onClick={() => setBackdrop(!backdrop)}><Mountain size={18} /></button>
          {backdrop && <BackdropMenu value={board.background} hasImage={!!board.image} onClose={() => setBackdrop(false)}
            onPick={(b) => { change([{ op: 'board.update', boardId, background: b }], 'Changed the board background'); setBackdrop(false) }}
            onUpload={() => { fileFor.current = 'background'; fileInput.current?.click(); setBackdrop(false) }} />}
        </span>
        <button type="button" className="icon-btn" title="Zoom out" aria-label="Zoom out" onClick={() => void flow.zoomOut({ duration: 150 })}><Minus size={18} /></button>
        <button type="button" className="icon-btn" title="Zoom in" aria-label="Zoom in" onClick={() => void flow.zoomIn({ duration: 150 })}><Plus size={18} /></button>
        <button type="button" className="icon-btn" title="Show everything" aria-label="Show everything" onClick={() => void flow.fitView({ duration: 300, ...FIT })}><Maximize size={17} /></button>
      </div>
      <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} />

      <PaneDoubleClick wrap={wrap} onOpen={(sx, sy) => setAdd({ sx, sy, ...flow.screenToFlowPosition({ x: sx, y: sy }) })} />
      {add && <AddMenu x={add.sx} y={add.sy} parentType={here.type} onClose={() => setAdd(null)}
        onPick={(t) => { setAdd(null); addEntity(t, add) }} onItem={(k) => { setAdd(null); addItem(k, add) }}
        onDocument={() => { setAdd(null); addEntity('chapter', add, 'document') }} />}
      {rel && <RelationMenu x={rel.sx} y={rel.sy} a={world.entities[rel.from]?.name ?? ''} b={world.entities[rel.to]?.name ?? ''} onClose={() => setRel(null)}
        onPick={(kind) => { change([{ op: 'relation.create', from: rel.from, to: rel.to, kind }], `Connected ${world.entities[rel.from].name} and ${world.entities[rel.to].name}`); setRel(null) }} />}
      {editLine && board.links[editLine.id] && <LineLabel at={editLine} value={board.links[editLine.id].label} onDone={(v) => {
        if (v !== null && v !== board.links[editLine.id].label) change([{ op: 'link.update', boardId, id: editLine.id, label: v }], 'Labelled a line')
        setEditLine(null)
      }} />}
    </div>
  )
}

/** Puts a library asset (and everything in it) on a board and selects it. */
export function addAsset(assetId: string, boardId: string, p?: { x: number; y: number }): void {
  if (assetId.startsWith('my-')) { void placeMine(assetId, boardId, p); return }
  const asset = LIBRARY.find((a) => a.id === assetId)
  if (!asset) return
  const size = DEFAULT_SIZE[asset.node.view ?? entityType(asset.node.type).view]
  const made = change(assetOps(asset, boardId, p ? { x: Math.round(p.x - size.w / 2), y: Math.round(p.y - size.h / 2) } : {}), `Added ${asset.node.name} from the library`)
  const op = made?.ops[0]
  if (op?.op === 'entity.create') setState({ selectedItems: [op.itemId!], selectedId: op.id!, ...(!p && { focus: { entityId: op.id!, n: (getState().focus?.n ?? 0) + 1 } }) })
}

function PaneDoubleClick({ wrap, onOpen }: { wrap: React.RefObject<HTMLDivElement | null>; onOpen: (x: number, y: number) => void }) {
  const fn = useRef(onOpen)
  fn.current = onOpen
  useEffect(() => {
    const el = wrap.current
    const dbl = (e: MouseEvent) => { if ((e.target as HTMLElement).classList.contains('react-flow__pane')) fn.current(e.clientX, e.clientY) }
    el?.addEventListener('dblclick', dbl)
    return () => el?.removeEventListener('dblclick', dbl)
  }, [wrap])
  return null
}

function BackdropMenu({ value, hasImage, onPick, onUpload, onClose }: { value: BoardBackground; hasImage: boolean; onPick: (b: BoardBackground) => void; onUpload: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, onClose)
  const all: [BoardBackground, string][] = [['stars', 'Night sky'], ['grid', 'Dotted grid'], ['plain', 'Plain']]
  if (hasImage) all.push(['image', 'Your map or picture'])
  return (
    <div ref={ref} className="menu" style={{ bottom: 42, left: -60 }}>
      {all.map(([b, label]) => <button key={b} type="button" aria-selected={b === value} onClick={() => onPick(b)}>{label}</button>)}
      <hr /><button type="button" onClick={onUpload}>Upload a map or picture…</button>
    </div>
  )
}

function LineLabel({ at, value, onDone }: { at: { sx: number; sy: number }; value: string; onDone: (v: string | null) => void }) {
  const [v, setV] = useState(value)
  return (
    <div className="menu" style={{ position: 'fixed', left: Math.min(at.sx - 90, innerWidth - 220), top: at.sy - 20 }}>
      <input className="input" autoFocus aria-label="Line label" placeholder="Label" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => onDone(v)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') onDone(null) }} />
    </div>
  )
}
