import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { CalendarCog, ChevronDown, ChevronRight, Maximize2, Plus, ZoomIn, ZoomOut } from 'lucide-react'
import { ENTITY_TYPES, entityType } from '../../shared/entityTypes.ts'
import { isTrashed, pathOf } from '../../shared/ops.ts'
import { yearText } from '../../shared/checks.ts'
import type { Entity, World } from '../../shared/types.ts'
import { change, openEntity, reveal, select, useStore, useWorld } from '../store.ts'
import { TypeIcon, useDismiss } from '../ui/parts.tsx'
import { CalendarSettings } from './CalendarSettings.tsx'
import { parseYear } from './CommitInput.tsx'
import './timeline.css'

const ROW = 26
const MIN_SPAN = 5
const MAX_SPAN = 10_000_000

interface Cam { t0: number; k: number } // year at the left edge, pixels per year
const cameras = new Map<string, Cam>()

function niceStep(min: number): number {
  const p = 10 ** Math.floor(Math.log10(min))
  const step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= min) ?? 10 * p
  return Math.max(1, step)
}

let ctx: CanvasRenderingContext2D | null = null
function textWidth(s: string): number {
  ctx ??= document.createElement('canvas').getContext('2d')
  if (!ctx) return s.length * 7
  ctx.font = '500 12.5px "Saira Variable", system-ui, sans-serif'
  return Math.min(220, Math.ceil(ctx.measureText(s).width) + 2)
}

/** An entity placed on the axis. x values are year * pixels-per-year, so panning does not repack. */
interface Placed { e: Entity; point: boolean; open: boolean; x: number; w: number; inside: boolean; labelW: number; row: number }

function pack(list: Entity[], k: number, openEnd: number): { items: Placed[]; rows: number } {
  const ends: number[] = []
  const items = [...list].sort((a, b) => a.start! - b.start! || a.name.localeCompare(b.name)).map((e): Placed => {
    const labelW = textWidth(e.name)
    const x = e.start! * k
    const point = e.end === undefined && e.type === 'event'
    const open = !point && e.end === undefined
    const w = point ? 0 : Math.max(open ? 40 : 6, (Math.max(e.end ?? openEnd, e.start!) - e.start!) * k)
    const inside = !point && labelW + 16 <= w
    const left = point ? x - 7 : x
    const right = point ? x + 12 + labelW : x + w + (inside ? 0 : 8 + labelW)
    let row = ends.findIndex((end) => end + 10 <= left)
    if (row < 0) row = ends.length
    ends[row] = right
    return { e, point, open, x, w, inside, labelW, row }
  })
  return { items, rows: Math.max(1, ends.length) }
}

interface Lane { key: string; name: string; type: string; depth: number; path: string; list: Entity[] }

function lanesByKind(dated: Entity[]): Lane[] {
  const map = new Map<string, Lane>()
  for (const e of dated) {
    let lane = map.get(e.type)
    if (!lane) {
      const name = entityType(e.type).plural
      map.set(e.type, lane = { key: e.type, name, type: e.type, depth: 0, path: name, list: [] })
    }
    lane.list.push(e)
  }
  const rank = (l: Lane) => {
    if (l.key === 'event') return -1
    const i = ENTITY_TYPES.findIndex((t) => t.key === l.key)
    return i < 0 ? 999 : i
  }
  return [...map.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

/** The tree of places, each followed by the places inside it. */
function lanesByPlace(world: World, dated: Entity[]): Lane[] {
  // A top-level thing with nothing inside it is not a place worth a lane of its own.
  const holds = new Set(Object.values(world.entities).filter((e) => !e.trashedAt).map((e) => e.parentId))
  // Every place on the way down to something dated gets a lane, dated itself or not.
  const kids = new Map<string, Set<string>>()
  const loose: Entity[] = []
  const tops = new Set<string>()
  for (const e of dated) {
    const path = pathOf(world, e.id).slice(1)
    if (path.length === 1 && !holds.has(e.id)) { loose.push(e); continue }
    tops.add(path[0].id)
    for (let i = 1; i < path.length; i++) {
      const up = path[i - 1].id
      if (!kids.has(up)) kids.set(up, new Set())
      kids.get(up)!.add(path[i].id)
    }
  }
  const isDated = new Set(dated.map((e) => e.id))
  const lanes: Lane[] = []
  const inOrder = (ids: Iterable<string>) => [...ids].map((id) => world.entities[id]).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
  const walk = (e: Entity, depth: number, above: string) => {
    const inside = inOrder(kids.get(e.id) ?? [])
    const path = above + e.name
    // A place is drawn in its own lane, along with the things in it that are not places themselves.
    const list = inside.filter((x) => !kids.has(x.id))
    lanes.push({ key: e.id, name: e.name, type: e.type, depth, path, list: isDated.has(e.id) ? [e, ...list] : list })
    for (const x of inside) if (kids.has(x.id)) walk(x, depth + 1, path + ' / ')
  }
  for (const e of inOrder(tops)) walk(e, 0, '')
  if (loose.length) lanes.push({ key: '', name: 'Not inside anything', type: 'world', depth: 0, path: 'Not inside anything', list: loose })
  return lanes
}

function fit(world: World, all: Entity[], width: number): Cam {
  const years = all.flatMap((e) => (e.end === undefined ? [e.start!] : [e.start!, e.end]))
  if (world.calendar.now !== undefined) years.push(world.calendar.now)
  let lo = Math.min(...(years.length ? years : [0])), hi = Math.max(...(years.length ? years : [100]))
  if (hi - lo < 10) { const mid = (lo + hi) / 2; lo = mid - 5; hi = mid + 5 }
  const span = Math.min(MAX_SPAN, hi - lo)
  // room on the right for the last label
  const k = Math.max(width - 230, width * 0.5) / span
  return { t0: lo - 30 / k, k }
}

interface AddForm { x: number; y: number; year: number; kind: 'event' | 'era' }
interface Drag { id: string; year: number; px: number; py: number }

export function TimelineView() {
  const world = useWorld()
  const selectedId = useStore((s) => s.selectedId)
  const [group, setGroup] = useState<'kind' | 'place'>(() => (localStorage.getItem('polistar.timeline.group') === 'place' ? 'place' : 'kind'))
  const [width, setWidth] = useState(0)
  const [cam, setCamState] = useState<Cam | null>(() => cameras.get(world.id) ?? null)
  const [settings, setSettings] = useState(false)
  const [adding, setAdding] = useState<AddForm | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [undatedOpen, setUndatedOpen] = useState(false)
  const chart = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const settingsRef = useRef<HTMLDivElement>(null)

  const live = useMemo(() => Object.values(world.entities).filter((e) => e.id !== world.rootId && !isTrashed(world, e.id)), [world])
  const all = useMemo(() => live.filter((e) => e.start !== undefined), [live])
  const dated = useMemo(() => all.filter((e) => e.type !== 'era'), [all])
  const eras = useMemo(() => all.filter((e) => e.type === 'era').sort((a, b) => a.start! - b.start! || a.order - b.order), [all])
  const undated = useMemo(() => live.filter((e) => (e.type === 'event' || e.type === 'era') && e.start === undefined), [live])
  const lanes = useMemo(() => (group === 'place' ? lanesByPlace(world, dated) : lanesByKind(dated)), [world, dated, group])
  const openEnd = world.calendar.now ?? Math.max(0, ...dated.map((e) => e.end ?? e.start!))
  const view = cam ?? (width ? fit(world, all, width) : { t0: 0, k: 1 })
  const { t0, k } = view
  const packed = useMemo(() => lanes.map((l) => ({ ...l, ...pack(l.list, k, openEnd) })), [lanes, k, openEnd])
  const nothing = !all.length

  const viewRef = useRef(view)
  viewRef.current = view
  const widthRef = useRef(width)
  widthRef.current = width
  function setCam(next: Cam) {
    const w = widthRef.current || 1000
    const k2 = Math.min(w / MIN_SPAN, Math.max(w / MAX_SPAN, next.k))
    const c = { t0: next.t0, k: k2 }
    viewRef.current = c
    cameras.set(world.id, c)
    setCamState(c)
  }
  function zoom(factor: number, atX = widthRef.current / 2) {
    const v = viewRef.current, w = widthRef.current || 1000
    const k2 = Math.min(w / MIN_SPAN, Math.max(w / MAX_SPAN, v.k * factor))
    setCam({ t0: v.t0 + atX / v.k - atX / k2, k: k2 })
  }

  useEffect(() => {
    const el = track.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [nothing])

  useEffect(() => {
    const el = chart.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if ((e.target as Element).closest('.tl-form')) return
      const unit = e.deltaMode === 1 ? 16 : 1
      const dx = e.deltaX * unit, dy = e.deltaY * unit
      const left = track.current!.getBoundingClientRect().left
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoom(Math.exp(-Math.max(-300, Math.min(300, dy)) * 0.002), Math.max(0, e.clientX - left))
        return
      }
      const b = body.current!
      // With more lanes than fit, the wheel scrolls them; shift or the axis pans time.
      if (b.scrollHeight > b.clientHeight + 1 && b.contains(e.target as Node) && !e.shiftKey && Math.abs(dy) > Math.abs(dx)) return
      e.preventDefault()
      const v = viewRef.current
      setCam({ t0: v.t0 + (Math.abs(dx) > Math.abs(dy) ? dx : dy) / v.k, k: v.k })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [world.id, nothing])

  // ---- dragging: pan the axis, or move an event in time ----
  const down = useRef<{ x: number; y: number; t0: number; scroll: number; id?: string; moved: boolean; pointer: number } | null>(null)
  const suppressClick = useRef(false)
  function yearAt(e: Entity, dx: number): number {
    const step = niceStep(2 / viewRef.current.k)
    return Math.round((e.start! + dx / viewRef.current.k) / step) * step
  }
  function onPointerDown(ev: ReactPointerEvent) {
    const t = ev.target as Element
    suppressClick.current = false
    if (ev.button !== 0 || t.closest('.tl-form')) return
    const id = t.closest<HTMLElement>('[data-drag]')?.dataset.drag
    down.current = { x: ev.clientX, y: ev.clientY, t0: viewRef.current.t0, scroll: body.current?.scrollTop ?? 0, id, moved: false, pointer: ev.pointerId }
  }
  function onPointerMove(ev: ReactPointerEvent) {
    const d = down.current
    if (!d || d.pointer !== ev.pointerId) return
    const dx = ev.clientX - d.x, dy = ev.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return
      d.moved = true
      chart.current!.setPointerCapture(ev.pointerId)
    }
    if (d.id) {
      const e = world.entities[d.id]
      if (e) setDrag({ id: d.id, year: yearAt(e, dx), px: ev.clientX, py: ev.clientY })
    } else {
      setCam({ t0: d.t0 - dx / viewRef.current.k, k: viewRef.current.k })
      if (body.current) body.current.scrollTop = d.scroll - dy
    }
  }
  function onPointerUp(ev: ReactPointerEvent) {
    const d = down.current
    down.current = null
    if (!d?.moved) return
    suppressClick.current = true
    setDrag(null)
    const e = d.id ? world.entities[d.id] : undefined
    if (e && ev.type === 'pointerup') moveTo(e, yearAt(e, ev.clientX - d.x))
  }
  function moveTo(e: Entity, year: number) {
    if (year === e.start) return
    const patch = e.end === undefined ? { start: year } : { start: year, end: e.end + (year - e.start!) }
    change([{ op: 'entity.update', id: e.id, patch }], `Moved “${e.name}” to ${yearText(world, year)}`)
  }
  function itemKey(ev: ReactKeyboardEvent, e: Entity) {
    if (ev.key === 'Enter') { ev.preventDefault(); reveal(e.id) }
    if (e.type === 'event' && ev.altKey && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
      ev.preventDefault()
      moveTo(e, e.start! + (ev.key === 'ArrowLeft' ? -1 : 1) * niceStep(2 / k))
    }
  }

  /** Where a new era most likely begins: where the last one ended. */
  function nextEra(): number | undefined {
    const last = eras.at(-1)
    return last?.end ?? (last ? undefined : world.calendar.now)
  }
  function openForm(kind: AddForm['kind'], clientX?: number, clientY?: number) {
    const c = chart.current?.getBoundingClientRect()
    const tr = track.current?.getBoundingClientRect()
    if (!c || !tr) { setAdding({ x: 16, y: 16, kind, year: (kind === 'era' ? nextEra() : undefined) ?? world.calendar.now ?? 0 }); return }
    const sx = clientX ?? tr.left + tr.width / 2
    const step = niceStep(4 / k)
    const usual = kind === 'era' ? nextEra() : world.calendar.now
    const year = clientX === undefined && usual !== undefined ? usual : Math.round((t0 + (sx - tr.left) / k) / step) * step
    setAdding({
      x: Math.max(8, Math.min(c.width - 268, sx - c.left - 20)),
      y: Math.max(8, Math.min(c.height - 270, (clientY ?? c.top + 90) - c.top)),
      year, kind,
    })
  }
  function add(type: 'event' | 'era', name: string, year: number, end?: number) {
    const made = change([{ op: 'entity.create', parentId: world.rootId, type, name, start: year, end }], `Added ${type} “${name}”`)
    if (!made) return
    setAdding(null)
    const op = made.ops[0]
    if (op.op === 'entity.create' && op.id) select(op.id)
    bringIn(year)
  }
  function bringIn(year: number) {
    const x = (year - t0) * k
    if (width && (x < 0 || x > width - 60)) setCam({ t0: year - width / 2 / k, k })
  }

  const closeSettings = () => { (document.activeElement as HTMLElement | null)?.blur(); setSettings(false) }
  useDismiss(settingsRef, closeSettings, settings)

  const step = niceStep(100 / k)
  const ticks: number[] = []
  if (width) for (let i = Math.ceil(t0 / step); i * step <= t0 + width / k && ticks.length < 60; i++) ticks.push(i * step)
  const fmt = (y: number) => (Math.abs(y) < 10_000 ? yearText(world, y) : yearText(world, y).replace(String(y), y.toLocaleString('en-US')))
  const eraRows = useMemo(() => layoutEras(eras), [eras])
  const now = world.calendar.now
  const sx = (year: number) => (year - t0) * k
  // One row is always there, to show where eras go.
  const headH = Math.max(1, eraRows.rows) * 22 + 24

  return (
    <div className={'view tl' + (lanes.some((l) => l.depth) ? ' nested' : '')}>
      <header className="tl-bar">
        <label className="tl-group">
          <span>Lanes</span>
          <select className="input" value={group} onChange={(e) => {
            const g = e.target.value as 'kind' | 'place'
            localStorage.setItem('polistar.timeline.group', g)
            setGroup(g)
          }}>
            <option value="kind">By kind</option>
            <option value="place">By place</option>
          </select>
        </label>
        <span className="tl-space" />
        <button className="icon-btn" aria-label="Zoom out" title="Zoom out (Ctrl and scroll)" disabled={nothing} onClick={() => zoom(1 / 1.5)}><ZoomOut size={17} /></button>
        <button className="icon-btn" aria-label="Zoom in" title="Zoom in (Ctrl and scroll)" disabled={nothing} onClick={() => zoom(1.5)}><ZoomIn size={17} /></button>
        <button className="btn quiet" disabled={nothing} onClick={() => setCam(fit(world, all, width))}><Maximize2 size={15} /> Fit all</button>
        <div className="tl-settings" ref={settingsRef}>
          <button className="btn quiet" aria-expanded={settings} onClick={() => (settings ? closeSettings() : setSettings(true))}><CalendarCog size={15} /> Calendar</button>
          {settings && <div className="menu tl-pop" role="dialog" aria-label="Calendar settings"><CalendarSettings world={world} /></div>}
        </div>
        <button className="btn" onClick={() => openForm('era')}><Plus size={15} /> Add era</button>
        <button className="btn primary" onClick={() => openForm('event')}><Plus size={15} /> Add event</button>
      </header>

      <div
        className={'tl-chart' + (drag ? ' dragging' : '')} ref={chart}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onClickCapture={(e) => { if (suppressClick.current) { e.stopPropagation(); suppressClick.current = false } }}
        onDoubleClick={(e) => { const t = e.target as Element; if (!nothing && !t.closest('[data-item], .tl-era, .tl-form')) openForm(t.closest('.tl-head') ? 'era' : 'event', e.clientX, e.clientY) }}
      >
        {nothing ? (
          <div className="empty">
            <h2>Nothing has a date yet</h2>
            <p>Add an event here, or give any planet, person or empire a start year in its details. It will show up on this line. Eras run along the top, and each has a page of its own.</p>
            <div className="tl-start">
              <button className="btn primary" onClick={() => openForm('event')}><Plus size={15} /> Add event</button>
              <button className="btn" onClick={() => openForm('era')}><Plus size={15} /> Add era</button>
            </div>
          </div>
        ) : (
          <>
            <div className="tl-head" style={{ height: headH }}>
              <div className="tl-gutter">Eras</div>
              <div className="tl-track" ref={track}>
                {!eraRows.list.length && <span className="tl-hint">Double click here to add an era</span>}
                {eraRows.list.map(({ era, row, until }) => {
                  const a = sx(era.start!), b = until === undefined ? width + 20 : sx(until)
                  if (b < 0 || a > width) return null
                  return (
                    <button key={era.id} type="button" className={'tl-era' + (selectedId === era.id ? ' selected' : '')} aria-pressed={selectedId === era.id} title={`${era.name}, ${fmt(era.start!)}${era.end === undefined ? ' onward' : ' to ' + fmt(era.end)}. Double click to open its page.`}
                      onClick={() => select(era.id)} onDoubleClick={() => openEntity(era.id, 'document')}
                      style={{ left: a, width: Math.max(3, b - a - 2), top: row * 22 + 3 }}>
                      <span style={{ marginLeft: Math.max(0, Math.min(-a, b - a - textWidth(era.name) - 16)) }}>{era.name}</span>
                    </button>
                  )
                })}
                {ticks.filter((t) => sx(t) > 30 && sx(t) < width - 24 && (now === undefined || Math.abs(sx(t) - sx(now)) > 84))
                  .map((t) => <span key={t} className="tl-tick" style={{ left: sx(t) }}>{fmt(t)}</span>)}
                {now !== undefined && sx(now) >= 0 && sx(now) <= width && (
                  <span className="tl-present" title="The present year of the story"
                    style={{ left: Math.max(56, Math.min(width - 56, sx(now))) }}>Present, {fmt(now)}</span>
                )}
              </div>
            </div>
            <div className="tl-body" ref={body}>
              <div className="tl-lanes">
                {!packed.length && <p className="tl-none muted">Nothing has a start year yet. Double click to add an event.</p>}
                {packed.map((lane) => (
                  <section key={lane.key} className="tl-lane" style={{ height: lane.rows * ROW + 12 }} aria-label={lane.path}>
                    <div className={'tl-gutter' + (lane.depth ? ' sub' : '')} style={{ '--depth': Math.min(lane.depth, 6) } as CSSProperties}><TypeIcon type={lane.type} size={14} /><span title={lane.path}>{lane.name}</span></div>
                    <div className="tl-track">
                      {lane.items.map((p) => {
                        const dragged = drag?.id === p.e.id
                        const left = sx(dragged ? drag.year : p.e.start!)
                        const right = left + p.w + (p.inside ? 0 : p.labelW + 20)
                        if (right < -20 || left > width + 20) return null
                        const color = entityType(p.e.type).color
                        const pad = p.inside ? Math.max(8, Math.min(-left + 8, p.w - p.labelW - 8)) : 0
                        const when = p.e.end !== undefined ? `${fmt(p.e.start!)} to ${fmt(p.e.end)}` : p.open ? `since ${fmt(p.e.start!)}` : fmt(p.e.start!)
                        return (
                          <button
                            key={p.e.id} data-item={p.e.id} data-drag={p.e.type === 'event' ? p.e.id : undefined}
                            className={`tl-item ${p.point ? 'point' : 'bar'}${p.open ? ' open' : ''}${p.inside ? ' inside' : ''}${selectedId === p.e.id ? ' selected' : ''}`}
                            style={{ left: p.point ? left - 7 : left, top: p.row * ROW + 6, '--c': color } as CSSProperties}
                            title={`${p.e.name}, ${when}${p.e.type === 'event' ? '. Drag to change the year.' : ''}`}
                            aria-label={`${p.e.name}, ${entityType(p.e.type).label}, ${when}`}
                            aria-pressed={selectedId === p.e.id}
                            onClick={() => select(p.e.id)} onDoubleClick={() => reveal(p.e.id)} onKeyDown={(ev) => itemKey(ev, p.e)}
                          >
                            {p.point ? <i /> : <b style={{ width: p.w }} />}
                            <span style={p.inside ? { left: pad, maxWidth: p.w - 12 } : { marginLeft: p.point ? 5 : p.w + 8 }}>{p.e.name}</span>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
            <div className="tl-overlay" aria-hidden>
              <div className="tl-track">
                {eraRows.list.map(({ era, until }, n) => {
                  const a = sx(era.start!), b = until === undefined ? width : sx(until)
                  return b < 0 || a > width ? null : <i key={era.id} className={'tl-band' + (n % 2 ? ' odd' : '')} style={{ left: a, width: Math.max(1, b - a), top: headH }} />
                })}
                {ticks.map((t) => <i key={t} className="tl-grid" style={{ left: sx(t), top: headH - 6 }} />)}
                {now !== undefined && sx(now) >= 0 && sx(now) <= width && <i className="tl-now" style={{ left: sx(now), top: headH - 3 }} />}
              </div>
            </div>
          </>
        )}
        {adding?.kind === 'event' && <AddEventForm key={`${adding.x}:${adding.year}`} at={adding} suffix={world.calendar.suffix} onAdd={(name, year) => add('event', name, year)} onClose={() => setAdding(null)} />}
        {adding?.kind === 'era' && <EraForm key={`${adding.x}:${adding.year}`} at={adding} suffix={world.calendar.suffix} onAdd={(name, start, end) => add('era', name, start, end)} onClose={() => setAdding(null)} />}
      </div>

      {drag && <div className="tl-readout" style={{ left: drag.px + 14, top: drag.py - 34 }} role="status">{fmt(drag.year)}</div>}

      {undated.length > 0 && <Undated world={world} list={undated} open={undatedOpen} toggle={() => setUndatedOpen(!undatedOpen)} />}
    </div>
  )
}

function layoutEras(sorted: Entity[]) {
  const ends: number[] = []
  const list = sorted.map((era, i) => {
    // An era with no end lasts until the next one starts.
    const until = era.end ?? sorted.slice(i + 1).find((x) => x.start! > era.start!)?.start
    let row = ends.findIndex((e) => e <= era.start!)
    if (row < 0) row = ends.length
    ends[row] = until ?? Infinity
    return { era, row, until }
  })
  return { list, rows: ends.length }
}

function AddEventForm({ at, suffix, onAdd, onClose }: { at: AddForm; suffix: string; onAdd: (name: string, year: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLFormElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [year, setYear] = useState(String(at.year))
  useDismiss(ref, onClose)
  useEffect(() => { nameRef.current?.focus() }, [])
  const y = parseYear(year)
  function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim() && y !== null) onAdd(name.trim(), y)
  }
  return (
    <form className="tl-form" ref={ref} style={{ left: at.x, top: at.y }} onSubmit={submit} aria-label="Add event">
      <label><span className="label">What happens</span>
        <input className="input" ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="The siege of Kessra" maxLength={200} /></label>
      <label><span className="label">Year{suffix && ` (${suffix})`}</span>
        <input className="input" value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" /></label>
      <div>
        <button type="button" className="btn quiet" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!name.trim() || y === null}>Add event</button>
      </div>
    </form>
  )
}

function EraForm({ at, suffix, onAdd, onClose }: { at: AddForm; suffix: string; onAdd: (name: string, start: number, end?: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLFormElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [start, setStart] = useState(String(at.year))
  const [end, setEnd] = useState('')
  useDismiss(ref, onClose)
  useEffect(() => { nameRef.current?.focus() }, [])
  const a = parseYear(start), b = end.trim() ? parseYear(end) : null
  const backwards = a !== null && b !== null && b <= a
  const ready = !!name.trim() && a !== null && !backwards && (!end.trim() || b !== null)
  const unit = suffix && ` (${suffix})`
  return (
    <form className="tl-form" ref={ref} style={{ left: at.x, top: at.y }} aria-label="Add era"
      onSubmit={(e) => { e.preventDefault(); if (ready) onAdd(name.trim(), a, b ?? undefined) }}>
      <label><span className="label">Name of the era</span>
        <input className="input" ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="The Long Regency" maxLength={100} /></label>
      <div className="tl-years">
        <label><span className="label">Starts{unit}</span><input className="input" value={start} onChange={(e) => setStart(e.target.value)} inputMode="numeric" /></label>
        <label><span className="label">Ends{unit}</span><input className="input" value={end} onChange={(e) => setEnd(e.target.value)} inputMode="numeric" placeholder="Not set" /></label>
      </div>
      <p className="muted">{backwards ? 'It has to end after it starts.' : 'Without an end, it lasts until the next era starts.'}</p>
      <div>
        <button type="button" className="btn quiet" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!ready}>Add era</button>
      </div>
    </form>
  )
}

function Undated({ world, list, open, toggle }: { world: World; list: Entity[]; open: boolean; toggle: () => void }) {
  function setYear(e: Entity, raw: string) {
    const y = parseYear(raw)
    if (y !== null) change([{ op: 'entity.update', id: e.id, patch: { start: y } }], `Dated “${e.name}” to ${yearText(world, y)}`)
  }
  return (
    <section className="tl-undated">
      <button className="tl-undated-head" aria-expanded={open} onClick={toggle}>
        {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />} No date yet <span className="chip">{list.length}</span>
      </button>
      {open && (
        <ul>
          {list.slice(0, 200).map((e) => (
            <li key={e.id}>
              <button className="btn quiet" onClick={() => select(e.id)} onDoubleClick={() => reveal(e.id)}><TypeIcon type={e.type} size={14} /> <span>{e.name}</span></button>
              <form onSubmit={(ev) => { ev.preventDefault(); setYear(e, new FormData(ev.currentTarget).get('year') as string) }}>
                <input className="input" name="year" placeholder="Year" inputMode="numeric" aria-label={`Year for ${e.name}`} />
                <button className="btn">Set</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
