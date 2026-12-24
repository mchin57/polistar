import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import type { SimulationLinkDatum, SimulationNodeDatum } from 'd3-force'
import { Filter, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { ENTITY_TYPES, RELATION_KINDS, entityType, relationKind } from '../../shared/entityTypes.ts'
import { isTrashed } from '../../shared/ops.ts'
import { yearText } from '../../shared/checks.ts'
import type { Entity, Relation, World } from '../../shared/types.ts'
import { reveal, select, useStore, useWorld } from '../store.ts'
import { ArtView } from '../art/Art.tsx'
import { TypeIcon, useDismiss } from '../ui/parts.tsx'
import './web.css'

type Point = { x: number; y: number }
interface Cam { x: number; y: number; z: number }
const layouts = new Map<string, Map<string, Point>>()
const cameras = new Map<string, Cam>()

const GROUPS = ['Politics', 'People', 'Place', 'Story', 'Custom'] as const
type Group = (typeof GROUPS)[number]
const known = new Set(RELATION_KINDS.map((k) => k.key))
const groupOf = (kind: string): Group => (known.has(kind) ? relationKind(kind).group : 'Custom')

const existsIn = (x: { start?: number; end?: number }, y: number | null) =>
  y === null || ((x.start === undefined || x.start <= y) && (x.end === undefined || x.end >= y))

type SimNode = SimulationNodeDatum & { id: string }

/**
 * Places every connected entity, settling before anything is drawn. Entities
 * that already have a place stay exactly where they are.
 */
function place(pos: Map<string, Point>, ids: string[], relations: Relation[]): void {
  const fresh = ids.filter((id) => !pos.has(id))
  if (!fresh.length) return
  const all = fresh.length === ids.length
  const fixed = new Set(ids.filter((id) => pos.has(id)))
  const nodes: SimNode[] = ids.map((id) => {
    const p = pos.get(id)
    if (p) return { id, x: p.x, y: p.y, fx: p.x, fy: p.y }
    if (all) return { id }
    // start a newcomer beside something it is connected to
    const near = relations.map((r) => (r.from === id ? pos.get(r.to) : r.to === id ? pos.get(r.from) : undefined)).find(Boolean)
    const a = Math.random() * Math.PI * 2
    return { id, x: (near?.x ?? 0) + Math.cos(a) * 120, y: (near?.y ?? 0) + Math.sin(a) * 120 }
  })
  const links: SimulationLinkDatum<SimNode>[] = relations.map((r) => ({ source: r.from, target: r.to }))
  const sim = forceSimulation(nodes)
    .force('link', forceLink<SimNode, SimulationLinkDatum<SimNode>>(links).id((n) => n.id).distance(125))
    .force('charge', forceManyBody().strength(-520).distanceMax(900))
    .force('collide', forceCollide(56).iterations(2))
    .force('x', forceX(0).strength(0.035))
    .force('y', forceY(0).strength(0.055))
    .stop()
  if (!all) sim.alpha(0.4)
  const ticks = all ? 320 : 120
  for (let i = 0; i < ticks; i++) sim.tick()
  for (const n of nodes) if (!fixed.has(n.id)) pos.set(n.id, { x: n.x!, y: n.y! })
}

export function WebView() {
  const world = useWorld()
  const selectedId = useStore((s) => s.selectedId)
  const [off, setOff] = useState<Set<string>>(new Set()) // unticked groups
  const [offTypes, setOffTypes] = useState<Set<string>>(new Set())
  const [focus, setFocus] = useState(false)
  const [steps, setSteps] = useState<1 | 2>(1)
  const [year, setYear] = useState<number | null>(null)
  const [loners, setLoners] = useState(false)
  const [hover, setHover] = useState<{ node?: string; edge?: string }>({})
  const [panel, setPanel] = useState(false)
  const [moved, setMoved] = useState(0)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [cam, setCamState] = useState<Cam | null>(() => cameras.get(world.id) ?? null)
  const stage = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const entities = useMemo(() => Object.values(world.entities).filter((e) => !isTrashed(world, e.id)), [world])
  const relations = useMemo(() => {
    const ok = new Set(entities.map((e) => e.id))
    return Object.values(world.relations).filter((r) => ok.has(r.from) && ok.has(r.to))
  }, [world.relations, entities])

  // Layout covers the whole web, so filtering never rearranges it.
  const pos = useMemo(() => {
    let p = layouts.get(world.id)
    if (!p) layouts.set(world.id, p = new Map())
    const linked = [...new Set(relations.flatMap((r) => [r.from, r.to]))].sort()
    place(p, linked, relations)
    // Things with no connections wait in a grid underneath.
    const rest = entities.filter((e) => !p.has(e.id) && e.id !== world.rootId)
    if (rest.length) {
      const pts = [...p.values()]
      const bottom = pts.length ? Math.max(...pts.map((q) => q.y)) : -100
      const cols = Math.max(6, Math.ceil(Math.sqrt(rest.length * 2.5)))
      const before = p.size - linked.length // earlier waiting things keep their cells
      rest.forEach((e, i) => {
        const n = i + before
        p.set(e.id, { x: (n % cols - (cols - 1) / 2) * 120, y: bottom + 150 + Math.floor(n / cols) * 105 })
      })
    }
    return p
  }, [world.id, world.rootId, entities, relations])

  const years = useMemo(() => {
    const all = [...relations, ...entities].flatMap((x) => [x.start, x.end]).filter((n): n is number => n !== undefined)
    if (!all.length) return null
    if (world.calendar.now !== undefined) all.push(world.calendar.now)
    return { min: Math.min(...all), max: Math.max(...all) }
  }, [relations, entities, world.calendar.now])
  const at = years && year !== null ? Math.min(years.max, Math.max(years.min, year)) : null

  const shown = useMemo(() => {
    const alive = new Set(entities.filter((e) => !offTypes.has(e.type) && existsIn(e, at)).map((e) => e.id))
    let edges = relations.filter((r) => !off.has(groupOf(r.kind)) && existsIn(r, at) && alive.has(r.from) && alive.has(r.to))
    let ids = new Set(edges.flatMap((r) => [r.from, r.to]))
    const lonely = [...alive].filter((id) => !ids.has(id) && id !== world.rootId)
    if (focus && selectedId && alive.has(selectedId)) {
      let near = new Set([selectedId])
      for (let i = 0; i < steps; i++) {
        const next = new Set(near)
        for (const r of edges) {
          if (near.has(r.from)) next.add(r.to)
          if (near.has(r.to)) next.add(r.from)
        }
        near = next
      }
      ids = near
      edges = edges.filter((r) => near.has(r.from) && near.has(r.to))
    } else if (loners) for (const id of lonely) ids.add(id)

    const degree = new Map<string, number>()
    for (const r of edges) for (const id of [r.from, r.to]) degree.set(id, (degree.get(id) ?? 0) + 1)
    // Several connections between one pair bend apart.
    const pairs = new Map<string, Relation[]>()
    for (const r of edges) {
      const k = [r.from, r.to].sort().join(' ')
      pairs.set(k, [...(pairs.get(k) ?? []), r])
    }
    const bend = new Map<string, number>()
    for (const list of pairs.values()) list.forEach((r, i) => bend.set(r.id, (i - (list.length - 1) / 2) * 34 * (r.from < r.to ? 1 : -1)))
    return { ids: [...ids], edges, degree, bend, lonely: lonely.length }
  }, [entities, relations, off, offTypes, at, focus, selectedId, steps, loners, world.rootId])

  const radius = (id: string) => Math.min(28, 18 + 2.2 * Math.max(0, (shown.degree.get(id) ?? 0) - 1))
  const sel = selectedId && shown.ids.includes(selectedId) ? selectedId : null
  const lit = useMemo(() => {
    if (!sel) return null
    const s = new Set([sel])
    for (const r of shown.edges) { if (r.from === sel) s.add(r.to); if (r.to === sel) s.add(r.from) }
    return s
  }, [sel, shown.edges])

  // ---- camera ----
  function fit(): Cam {
    const pts = shown.ids.map((id) => pos.get(id)!).filter(Boolean)
    if (!pts.length || !size.w) return { x: size.w / 2, y: size.h / 2, z: 1 }
    const x0 = Math.min(...pts.map((p) => p.x)) - 70, x1 = Math.max(...pts.map((p) => p.x)) + 70
    const y0 = Math.min(...pts.map((p) => p.y)) - 50, y1 = Math.max(...pts.map((p) => p.y)) + 70
    const foot = 54 // the year slider and counts sit along the bottom
    const z = Math.min(1.25, (size.w - 24) / (x1 - x0), (size.h - foot - 16) / (y1 - y0))
    return { x: size.w / 2 - ((x0 + x1) / 2) * z, y: (size.h - foot) / 2 - ((y0 + y1) / 2) * z, z }
  }
  const view = cam ?? fit()
  const viewRef = useRef(view)
  viewRef.current = view
  function setCam(c: Cam) { viewRef.current = c; cameras.set(world.id, c); setCamState(c) }
  function zoom(f: number, x = size.w / 2, y = size.h / 2) {
    const v = viewRef.current
    const z = Math.min(2.5, Math.max(0.12, v.z * f))
    setCam({ x: x - ((x - v.x) / v.z) * z, y: y - ((y - v.y) / v.z) * z, z })
  }

  const empty = !relations.length && !loners
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const unit = e.deltaMode === 1 ? 16 : 1
      const dy = Math.max(-300, Math.min(300, e.deltaY * unit))
      zoom(Math.exp(-dy * (e.ctrlKey ? 0.006 : 0.0015)), e.clientX - box.left, e.clientY - box.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel) }
  }, [empty, world.id])

  // Fix the camera once it has been fitted, so filtering does not make the view jump.
  useEffect(() => { if (!cam && size.w && shown.ids.length) setCam(fit()) })

  // Narrowing to a neighbourhood should bring it into view.
  const focusKey = focus && sel ? `${sel}:${steps}` : ''
  const lastFocus = useRef(focusKey)
  useEffect(() => {
    if (lastFocus.current === focusKey) return
    lastFocus.current = focusKey
    cameras.delete(world.id)
    setCamState(null)
  }, [focusKey, world.id])

  // ---- pointer: pan, drag a node, click ----
  const down = useRef<{ x: number; y: number; from: Point; id?: string; moved: boolean; pointer: number } | null>(null)
  function onPointerDown(e: ReactPointerEvent) {
    if (e.button !== 0) return
    const id = (e.target as Element).closest<HTMLElement>('[data-node]')?.dataset.node
    const from = id ? { ...pos.get(id)! } : { x: viewRef.current.x, y: viewRef.current.y }
    down.current = { x: e.clientX, y: e.clientY, from, id, moved: false, pointer: e.pointerId }
  }
  function onPointerMove(e: ReactPointerEvent) {
    const d = down.current
    if (!d || d.pointer !== e.pointerId) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return
      d.moved = true
      stage.current!.setPointerCapture(e.pointerId)
    }
    const v = viewRef.current
    if (d.id) { pos.set(d.id, { x: d.from.x + dx / v.z, y: d.from.y + dy / v.z }); setMoved((n) => n + 1) }
    else setCam({ x: d.from.x + dx, y: d.from.y + dy, z: v.z })
  }
  function onPointerUp(e: ReactPointerEvent) {
    const d = down.current
    down.current = null
    if (d && !d.moved && !d.id && e.type === 'pointerup' && !(e.target as Element).closest('.web-edge-hit')) select(null)
  }

  const closePanel = () => setPanel(false)
  useDismiss(panelRef, closePanel, panel)

  const present = useMemo(() => {
    const t = new Set(entities.filter((e) => e.id !== world.rootId).map((e) => e.type))
    const order = ENTITY_TYPES.map((x) => x.key)
    return [...t].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  }, [entities, world.rootId])
  const hasCustom = relations.some((r) => groupOf(r.kind) === 'Custom')
  const flip = (set: Set<string>, key: string) => { const n = new Set(set); if (!n.delete(key)) n.add(key); return n }
  const selName = selectedId && selectedId !== world.rootId ? world.entities[selectedId]?.name : undefined

  const geo = useMemo(() => shown.edges.map((r) => {
    const a = pos.get(r.from)!, b = pos.get(r.to)!
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
    const bend = shown.bend.get(r.id) ?? 0
    // normal taken from a fixed direction of the pair, so opposite relations bend apart
    const s = r.from < r.to ? 1 : -1
    const cx = (a.x + b.x) / 2 - (dy / len) * bend * s * 2, cy = (a.y + b.y) / 2 + (dx / len) * bend * s * 2
    // unit vector arriving at the target
    const tl = Math.hypot(b.x - cx, b.y - cy) || 1, ux = (b.x - cx) / tl, uy = (b.y - cy) / tl
    const tipX = b.x - ux * (radius(r.to) + 2), tipY = b.y - uy * (radius(r.to) + 2)
    const kind = relationKind(r.kind)
    return {
      r, kind, d: `M${a.x},${a.y} Q${cx},${cy} ${b.x},${b.y}`,
      arrow: kind.label !== kind.reverse ? `${tipX},${tipY} ${tipX - ux * 10 - uy * 5},${tipY - uy * 10 + ux * 5} ${tipX - ux * 10 + uy * 5},${tipY - uy * 10 - ux * 5}` : null,
      mx: (a.x + 2 * cx + b.x) / 4, my: (a.y + 2 * cy + b.y) / 4,
    }
    // `moved` marks node drags: positions live outside React state
  }), [shown, pos, moved])

  const edgeLit = (r: Relation) => r.id === hover.edge || r.from === hover.node || r.to === hover.node || r.from === sel || r.to === sel
  const labels = geo.filter((g) => edgeLit(g.r))

  return (
    <div className="view web">
      <header className="web-bar">
        <fieldset className="web-groups">
          <legend className="web-sr">Connection groups</legend>
          {GROUPS.filter((g) => g !== 'Custom' || hasCustom).map((g) => (
            <label key={g}><input type="checkbox" checked={!off.has(g)} onChange={() => setOff(flip(off, g))} /> {g}</label>
          ))}
        </fieldset>
        <div className="web-types" ref={panelRef}>
          <button className="btn quiet" aria-expanded={panel} onClick={() => setPanel(!panel)}>
            <Filter size={14} /> {offTypes.size ? `${present.length - present.filter((t) => offTypes.has(t)).length} of ${present.length} types` : 'All types'}
          </button>
          {panel && (
            <div className="menu web-type-menu" role="group" aria-label="Types to show">
              <button onClick={() => setOffTypes(offTypes.size ? new Set() : new Set(present))}>{offTypes.size ? 'Show all' : 'Show none'}</button>
              <hr />
              {present.map((t) => (
                <label key={t}>
                  <input type="checkbox" checked={!offTypes.has(t)} onChange={() => setOffTypes(flip(offTypes, t))} />
                  <TypeIcon type={t} size={14} /> {entityType(t).plural}
                </label>
              ))}
            </div>
          )}
        </div>
        <label className={'web-focus' + (selName ? '' : ' muted')}>
          <input type="checkbox" checked={focus} disabled={!selName && !focus} onChange={(e) => setFocus(e.target.checked)} />
          <span>{selName ? `Only show things connected to ${selName}` : focus ? 'Select something to focus on it' : 'Only show things connected to the selection'}</span>
        </label>
        {focus && (
          <select className="input web-steps" aria-label="How far to follow connections" value={steps} onChange={(e) => setSteps(Number(e.target.value) as 1 | 2)}>
            <option value={1}>1 step</option>
            <option value={2}>2 steps</option>
          </select>
        )}
        <span className="web-space" />
        <button className="icon-btn" aria-label="Zoom out" title="Zoom out" onClick={() => zoom(1 / 1.3)}><ZoomOut size={17} /></button>
        <button className="icon-btn" aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1.3)}><ZoomIn size={17} /></button>
        <button className="btn quiet" onClick={() => setCam(fit())}><Maximize2 size={15} /> Fit all</button>
      </header>

      {empty ? (
        <div className="empty">
          <h2>No connections yet</h2>
          <p>Connect two things from the details of either one, or draw a line between their cards on a board. Alliances, wars, families and routes show up here.</p>
          {shown.lonely > 0 && <button className="btn" onClick={() => setLoners(true)}>Show all {shown.lonely} things anyway</button>}
        </div>
      ) : (
        <div className="web-stage" ref={stage} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <div className={'web-world' + (view.z < 0.55 ? ' far' : '')} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
            <svg className="web-svg">
              {geo.map((g) => (
                <g key={g.r.id} className={'web-edge' + (lit && !edgeLit(g.r) ? ' dim' : '') + (edgeLit(g.r) ? ' lit' : '')}>
                  <path d={g.d} stroke={g.kind.color} />
                  {g.arrow && <polygon points={g.arrow} fill={g.kind.color} />}
                  <path
                    className="web-edge-hit" d={g.d}
                    onPointerEnter={() => setHover({ edge: g.r.id })} onPointerLeave={() => setHover({})}
                  />
                </g>
              ))}
            </svg>
            {shown.ids.map((id) => {
              const e = world.entities[id], p = pos.get(id)!
              return (
                <Node key={id} entity={e} worldId={world.id} x={p.x} y={p.y} r={radius(id)}
                  dim={!!lit && !lit.has(id)} selected={id === sel} hovered={id === hover.node} onHover={setHover} />
              )
            })}
            <svg className="web-svg web-labels" aria-hidden>
              {labels.map((g) => (
                <text key={g.r.id} x={g.mx} y={g.my} fontSize={12 / Math.min(1, view.z)}>{g.kind.label}</text>
              ))}
            </svg>
          </div>
          {!shown.ids.length && <p className="web-none muted">Nothing matches these filters{at !== null ? ' in that year' : ''}.</p>}
          <div className="web-foot" onPointerDown={(e) => e.stopPropagation()}>
            {shown.lonely > 0 && !(focus && sel) && (
              <div className="web-card">
                <span>{shown.lonely} {shown.lonely === 1 ? 'thing has' : 'things have'} no connections</span>
                <button className="btn quiet" aria-pressed={loners} onClick={() => { setLoners(!loners); setCamState(null); cameras.delete(world.id) }}>{loners ? 'Hide them' : 'Show them'}</button>
              </div>
            )}
            {years && years.max > years.min && (
              <div className="web-card web-year">
                <label htmlFor="web-year">Year</label>
                <input id="web-year" type="range" min={years.min} max={years.max} step={1} value={at ?? years.max}
                  aria-valuetext={at === null ? 'Any time' : yearText(world, at)} onChange={(e) => setYear(Number(e.target.value))} />
                <output>{at === null ? 'Any time' : yearText(world, at)}</output>
                <button className="btn quiet" disabled={at === null} onClick={() => setYear(null)}>Any time</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const Node = memo(function Node({ entity: e, worldId, x, y, r, dim, selected, hovered, onHover }: {
  entity: Entity; worldId: World['id']; x: number; y: number; r: number; dim: boolean; selected: boolean; hovered: boolean
  onHover: (h: { node?: string }) => void
}) {
  const t = entityType(e.type)
  function key(ev: ReactKeyboardEvent) { if (ev.key === 'Enter') { ev.preventDefault(); reveal(e.id) } }
  return (
    <button
      data-node={e.id}
      className={'web-node' + (dim ? ' dim' : '') + (selected ? ' selected' : '') + (hovered ? ' hovered' : '')}
      style={{ left: x - r, top: y - r, width: r * 2, height: r * 2 }}
      aria-label={`${e.name}, ${t.label}`} aria-pressed={selected}
      onClick={() => select(e.id)} onDoubleClick={() => reveal(e.id)} onKeyDown={key}
      onPointerEnter={() => onHover({ node: e.id })} onPointerLeave={() => onHover({})}
    >
      <span className="web-thumb" style={{ borderColor: t.color }}>
        <ArtView entity={e} size={r * 2 - 4} worldId={worldId} />
        <span className="web-fallback"><TypeIcon type={e.type} size={Math.round(r)} /></span>
      </span>
      <span className="web-name">{e.name}</span>
    </button>
  )
})
