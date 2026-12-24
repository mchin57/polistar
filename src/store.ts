/**
 * Browser state. `server` is the last state the server confirmed; `world` is
 * that plus our own changes still on their way. When someone else (Claude)
 * changes the world, the pending changes are replayed on top.
 */
import { useSyncExternalStore } from 'react'
import { applyPatches, enablePatches, produce } from 'immer'
import type { Patch } from 'immer'
import { applyOps, isTrashed, prepareOps } from '../shared/ops.ts'
import type { LooseOp, Op } from '../shared/ops.ts'
import { entityType } from '../shared/entityTypes.ts'
import type { Actor, ViewState, World } from '../shared/types.ts'
import { api, ApiError } from './api.ts'

enablePatches()

export type Mode = ViewState['mode']
export interface Toast { id: number; text: string; tone: 'info' | 'error' | 'claude'; action?: { label: string; run: () => void } }

export interface State {
  world: World | null
  /** The entity whose board or document fills the main area. */
  openId: string
  mode: Mode
  /** Selected entity: shown in the inspector. */
  selectedId: string | null
  /** Selected board items (ids on the open board). */
  selectedItems: string[]
  /** Rows selected together in the sidebar: entities, and books or sections. */
  picked: string[]
  /** Bumped to ask the board to centre on an item. */
  focus: { entityId: string; n: number } | null
  toasts: Toast[]
  saving: boolean
  offline: boolean
  /** Entities Claude just touched, for a brief highlight. */
  touched: Record<string, number>
  /** Board item whose text or name is being typed. */
  editing: string | null
  dialog: 'search' | 'history' | 'settings' | 'trash' | null
  /** Document kept open in the side window while the main area shows something else. */
  docked: string | null
  /** Document whose name should be ready to type over: it was just made. */
  naming: string | null
  canBack: boolean
  canForward: boolean
}

let state: State = {
  world: null, openId: 'root', mode: 'board', selectedId: null, selectedItems: [], picked: [], focus: null,
  toasts: [], saving: false, offline: false, touched: {}, dialog: null, editing: null,
  docked: null, naming: null, canBack: false, canForward: false,
}
let server: World | null = null
/** `rev` is known once the server has the change, even if word of it has not come back through the events. */
let pending: { changeId: string; ops: Op[]; at: string; rev?: number }[] = []
let events: EventSource | null = null
const clientId = crypto.randomUUID()
const listeners = new Set<() => void>()

export function getState(): State { return state }
export function setState(patch: Partial<State>): void {
  const next = { ...state, ...patch }
  // There is one selection at a time: on the board, or in the sidebar.
  if (patch.selectedItems?.length) next.picked = []
  if (next.world?.id !== state.world?.id) next.picked = []
  // One document is never open twice: the two editors would argue.
  if (next.docked && next.docked === next.openId && next.mode === 'document') next.docked = null
  remember(state, next)
  next.canBack = behind.length > 0
  next.canForward = ahead.length > 0
  state = next
  listeners.forEach((l) => l())
}
function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } }
/** `pick` must return a stable value (a field or a primitive), not a fresh object. */
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state))
}
export function useWorld(): World {
  const w = useStore((s) => s.world)
  if (!w) throw new Error('No world is open')
  return w
}

// ---------- where you have been ----------
interface Place { openId: string; mode: Mode }
let behind: Place[] = []
let ahead: Place[] = []
let stepping = false
const inside = (m: Mode) => m === 'board' || m === 'document'

function remember(from: State, to: State): void {
  if (from.world?.id !== to.world?.id) { behind = []; ahead = []; return }
  if (!from.world || stepping) return
  // Switching between a thing's board and its page is not going anywhere.
  if (from.openId === to.openId && (from.mode === to.mode || (inside(from.mode) && inside(to.mode)))) return
  behind = [...behind.slice(-99), { openId: from.openId, mode: from.mode }]
  ahead = []
}

/** Back to where you were, or forward again. Changes nothing in the world. */
export function travel(way: 'back' | 'forward'): void {
  const w = state.world
  if (!w) return
  const list = way === 'back' ? behind : ahead
  let to: Place | undefined
  while ((to = list.pop()) && (isTrashed(w, to.openId) || (to.openId === state.openId && to.mode === state.mode))) { /* gone, or already here */ }
  if (to) (way === 'back' ? ahead : behind).push({ openId: state.openId, mode: state.mode })
  stepping = true
  setState(to ? { ...to, selectedId: null, selectedItems: [], editing: null, dialog: null } : {})
  stepping = false
}

// ---------- toasts ----------
let toastId = 0
export function toast(text: string, tone: Toast['tone'] = 'info', action?: Toast['action']): void {
  const id = ++toastId
  setState({ toasts: [...state.toasts.slice(-3), { id, text, tone, action }] })
  setTimeout(() => dismissToast(id), action ? 9000 : tone === 'error' ? 8000 : 4500)
}
export function dismissToast(id: number): void { setState({ toasts: state.toasts.filter((t) => t.id !== id) }) }

// ---------- opening worlds ----------
export async function openWorld(id: string): Promise<void> {
  const w = await api.world(id)
  events?.close()
  server = w
  pending = []
  localStorage.setItem('polistar.world', id)
  setState({ world: w, openId: w.rootId, mode: 'board', selectedId: null, selectedItems: [], touched: {}, dialog: null, editing: null, docked: null, naming: null })
  listen(id)
}
export function closeWorld(): void {
  events?.close(); events = null; server = null; pending = []
  localStorage.removeItem('polistar.world')
  setState({ world: null, selectedId: null, selectedItems: [], dialog: null, editing: null, docked: null, naming: null })
}

interface ChangeEvent { rev: number; patches: Patch[]; actor: Actor; label: string; clientId?: string; changeId?: string }

const RETRY = 2000
function listen(id: string): void {
  const es = (events = new EventSource(`/api/worlds/${id}/events`))
  es.onopen = () => { if (state.offline) { setState({ offline: false }); void resync() } }
  es.onerror = () => {
    if (events !== es) return
    setState({ offline: true })
    // The browser retries a lost connection, but not one it closed itself, as it does when it saves or stops the page.
    if (es.readyState === EventSource.CLOSED) setTimeout(() => { if (events === es) listen(id) }, RETRY)
  }
  es.addEventListener('change', (e) => {
    if (events === es) receive(JSON.parse((e as MessageEvent).data))
  })
  es.addEventListener('goto', (e) => {
    const g = JSON.parse((e as MessageEvent).data) as { entityId: string; mode?: Mode }
    if (events === es) { reveal(g.entityId, g.mode); toast('Claude is showing you this', 'claude') }
  })
}

function receive(c: ChangeEvent): void {
  if (!server || c.rev <= server.rev) return
  if (c.rev !== server.rev + 1) { void resync(); return }
  try { server = applyPatches(server, c.patches) } catch { void resync(); return }
  if (c.clientId === clientId) pending = pending.filter((p) => p.changeId !== c.changeId)
  if (c.actor === 'claude') {
    const now = Date.now()
    const touched = { ...state.touched }
    for (const p of c.patches) if ((p.path[0] === 'entities') && p.path[1]) touched[String(p.path[1])] = now
    state = { ...state, touched }
    toast(`Claude: ${c.label}`, 'claude', { label: 'Undo', run: () => void undo() })
  }
  rebuild()
}

async function resync(): Promise<void> {
  if (!server) return
  try {
    const fresh = await api.world(server.id)
    if (server?.id !== fresh.id) return
    server = fresh
    settle()
    rebuild()
  } catch { setState({ offline: true }) }
}

/** Forgets pending changes the server's state already holds, so they are not applied twice. */
function settle(): void {
  const rev = server?.rev ?? 0
  pending = pending.filter((p) => p.rev === undefined || p.rev > rev)
}

/** Recomputes `world`, and leaves places that no longer exist. */
function rebuild(): void {
  if (!server) return
  let world = server
  for (const p of [...pending]) {
    try { world = produce(world, (d) => applyOps(d, p.ops, p.at)) } catch { pending = pending.filter((x) => x !== p) }
  }
  const patch: Partial<State> = { world, saving: pending.length > 0 }
  let open = state.openId
  while (isTrashed(world, open) && open !== world.rootId) open = world.entities[open]?.parentId ?? world.rootId
  if (open !== state.openId) patch.openId = open
  if (state.selectedId && isTrashed(world, state.selectedId)) patch.selectedId = null
  if (state.docked && isTrashed(world, state.docked)) patch.docked = null
  const items = world.boards[open]?.items ?? {}
  if (state.selectedItems.some((i) => !items[i])) patch.selectedItems = state.selectedItems.filter((i) => items[i])
  setState(patch)
}

// ---------- changing the world ----------
let queue: Promise<unknown> = Promise.resolve()

/**
 * Applies ops at once on screen and sends them to the server, in order.
 * Returns the prepared ops (with ids), or null if they were not valid.
 * `done` settles when saved; it resolves to an ApiError on failure.
 */
export function change(ops: LooseOp[], label: string, opts: { expectDocRev?: Record<string, number>; quiet?: boolean } = {}):
  { ops: Op[]; done: Promise<ApiError | null> } | null {
  if (!server || !state.world || !ops.length) return null
  const at = new Date().toISOString()
  let prepared: Op[]
  let world: World
  try {
    prepared = prepareOps(ops)
    world = produce(state.world, (d) => applyOps(d, prepared, at))
  } catch (err) {
    toast(err instanceof Error ? err.message : String(err), 'error')
    return null
  }
  const changeId = crypto.randomUUID()
  pending.push({ changeId, ops: prepared, at })
  setState({ world, saving: true })
  const worldId = server.id
  const done = queue.then(async () => {
    try {
      const { rev } = await api.ops(worldId, { ops: prepared, actor: 'you', label, clientId, changeId, expectDocRev: opts.expectDocRev })
      const mine = pending.find((p) => p.changeId === changeId)
      if (mine) {
        mine.rev = rev
        if (server && server.rev >= rev) { settle(); rebuild() }
      }
      return null
    } catch (err) {
      const e = err instanceof ApiError ? err : new ApiError(String(err), 0)
      pending = pending.filter((p) => p.changeId !== changeId)
      rebuild()
      if (!opts.quiet) toast(e.message, 'error')
      return e
    }
  })
  queue = done
  return { ops: prepared, done }
}

export async function undo(): Promise<void> { await step('undo') }
export async function redo(): Promise<void> { await step('redo') }
async function step(kind: 'undo' | 'redo'): Promise<void> {
  if (!server) return
  await queue
  try {
    const r = await api[kind](server.id)
    toast(`${kind === 'undo' ? 'Undid' : 'Redid'}: ${r.label}`)
  } catch (err) { toast(err instanceof Error ? err.message : String(err), 'info') }
}

// ---------- moving around ----------
/** Goes inside an entity: its board, or its document. */
export function openEntity(id: string, mode?: Mode): void {
  if (!state.world || isTrashed(state.world, id)) return
  const m = mode ?? (state.mode === 'document' ? 'document' : 'board')
  setState({ openId: id, mode: m, selectedId: null, selectedItems: [], picked: [], dialog: null, editing: null })
}
/** Shows an entity where it lives: opens its parent's board and selects it. */
export function reveal(id: string, mode?: Mode): void {
  const w = state.world
  const e = w?.entities[id]
  if (!w || !e || isTrashed(w, id)) return
  if ((mode && mode !== 'board') || !e.parentId) { openEntity(id, mode ?? 'board'); return }
  const item = Object.values(w.boards[e.parentId].items).find((i) => i.entityId === id)
  setState({
    openId: e.parentId, mode: 'board', selectedId: id, selectedItems: item ? [item.id] : [], picked: [], dialog: null,
    focus: { entityId: id, n: (state.focus?.n ?? 0) + 1 },
  })
}
/** Follows a link in a document: goes to the target's level and keeps the document open beside it. */
export function followLink(id: string, fromDoc: string): void {
  const w = state.world
  if (!w || isTrashed(w, id) || id === fromDoc) return
  // Things that are mostly writing open as writing; everything else as a place.
  const mode: Mode = entityType(w.entities[id].type).view === 'page' ? 'document' : 'board'
  setState({ openId: id, mode, docked: fromDoc, selectedId: null, selectedItems: [], dialog: null, editing: null })
}
/** Selects without leaving the current view. */
export function select(id: string | null): void { setState({ selectedId: id }) }

// Tell the server what is on screen, so Claude knows what "this" is.
let last = ''
let viewTimer: ReturnType<typeof setTimeout> | undefined
listeners.add(() => {
  const sel = new Set<string>()
  if (state.selectedId) sel.add(state.selectedId)
  const items = state.world?.boards[state.openId]?.items ?? {}
  for (const i of state.selectedItems) if (items[i]?.entityId) sel.add(items[i].entityId!)
  for (const id of state.picked) if (state.world?.entities[id] && !isTrashed(state.world, id)) sel.add(id)
  const v = { worldId: state.world?.id ?? null, entityId: state.world ? state.openId : null, mode: state.mode, selection: [...sel], docked: state.docked }
  const s = JSON.stringify(v)
  if (s === last) return
  last = s
  clearTimeout(viewTimer)
  viewTimer = setTimeout(() => { api.setView(v).catch(() => {}) }, 250)
})
