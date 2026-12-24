/** The right-click menu of a sidebar row, and what its entries do to one thing or to several. */
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { copyOf, duplicateOps, pasteOps } from '../../shared/piece.ts'
import type { Copy } from '../../shared/piece.ts'
import { subtreeIds } from '../../shared/ops.ts'
import type { Op } from '../../shared/ops.ts'
import type { World } from '../../shared/types.ts'
import { usePlaced } from '../board/AddMenu.tsx'
import { EntityPicker } from '../inspector/EntityPicker.tsx'
import { change, getState, toast, undo } from '../store.ts'
import { useDismiss } from '../ui/parts.tsx'

/** `null` is a dividing line. `panel` replaces the menu when the entry is pressed; `run` does it at once. */
export type MenuItem = { icon: ReactNode; label: string; keys?: string; run?: () => void; panel?: ReactNode } | null

export function RowMenu({ label, x, y, close, items }: { label: string; x: number; y: number; close: () => void; items: (MenuItem | false)[] }) {
  const [panel, setPanel] = useState<ReactNode>(null)
  // Keyboard use goes on from the same row after the menu closes.
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null
    return () => { if (document.activeElement === document.body) from?.focus({ preventScroll: true }) }
  }, [])
  if (panel) return <Box key="panel" label={label} x={x} y={y} close={close} room>{panel}</Box>
  return (
    <Box key="menu" label={label} x={x} y={y} close={close}>
      {items.map((i, n) => (i === false ? null : i === null ? <hr key={n} /> : (
        <button key={i.label} type="button" onClick={() => { if (i.panel) { setPanel(i.panel); return } close(); i.run?.() }}>{i.icon}{i.label}{i.keys && <kbd>{i.keys}</kbd>}</button>
      )))}
    </Box>
  )
}

function Box({ label, x, y, close, room, children }: { label: string; x: number; y: number; close: () => void; room?: boolean; children: ReactNode }) {
  const { ref, style } = usePlaced(x, y)
  useDismiss(ref, close)
  useEffect(() => { if (!room) ref.current?.querySelector('button')?.focus({ preventScroll: true }) }, [ref, room])
  return (
    <div ref={ref} style={style} className={'menu row-menu' + (room ? ' room' : '')} role="menu" aria-label={label}
      onContextMenu={(ev) => ev.preventDefault()}
      onKeyDown={(ev) => {
        if (ev.target instanceof HTMLInputElement || (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp')) return
        ev.preventDefault()
        const all = [...ev.currentTarget.querySelectorAll('button')]
        all[(all.indexOf(document.activeElement as HTMLButtonElement) + (ev.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
      }}>
      {children}
    </div>
  )
}

const what = (w: World, ids: string[]) => (ids.length === 1 ? w.entities[ids[0]].name : `${ids.length} things`)

/** Set by the list that is showing: opens a menu for the sidebar's empty space, or for the world itself. */
export type SpaceMenu = { current: ((x: number, y: number, world: boolean) => void) | null }

/** Finds where on the map the things should go. */
export function MovePanel({ w, ids, close }: { w: World; ids: string[]; close: () => void }) {
  const from = new Set(ids.map((id) => w.entities[id].parentId))
  return (
    <>
      <div className="menu-head">Move {what(w, ids)} inside…</div>
      <EntityPicker autoFocus placeholder="Move inside which one?" exclude={[...ids.flatMap((id) => subtreeIds(w, id)), ...(from.size === 1 ? [...from].map(String) : [])]}
        onPick={(parentId) => {
          close()
          change(ids.filter((id) => w.entities[id].parentId !== parentId).map((id) => ({ op: 'entity.move', id, parentId })), `Moved ${what(w, ids)} into ${w.entities[parentId].name}`)
        }} />
    </>
  )
}

export function trashThings(w: World, ids: string[]): void {
  const label = `Moved ${what(w, ids)} to the trash`
  if (change(ids.map((id) => ({ op: 'entity.delete', id })), label)) toast(label, 'info', { label: 'Undo', run: () => void undo() })
}

const made = (ops: Op[] | undefined) => (ops ?? []).flatMap((o) => (o.op === 'entity.create' ? [o.id!] : []))

/** Puts a copy right after each one. Returns the id of the first copy. */
export function duplicate(w: World, ids: string[]): string | undefined {
  return made(change(duplicateOps(w, ids), `Duplicated ${what(w, ids)}`)?.ops)[0]
}

// What was copied stays as it was then, even if the original changes or goes. It is for this world only.
let held: { worldId: string; copies: Copy[] } | null = null
export const canPaste = (w: World) => held?.worldId === w.id

export function copyThings(w: World, ids: string[]): void {
  if (!ids.length) return
  held = { worldId: w.id, copies: ids.map((id) => copyOf(w, id)) }
  toast(`Copied ${what(w, ids)}. Right-click where it should go and choose "Paste inside".`)
}

export function pasteThings(parentId: string): string | undefined {
  const w = getState().world
  if (!w || !held || held.worldId !== w.id) return
  const n = held.copies.length
  return made(change(pasteOps(w, held.copies, parentId), `Pasted ${n === 1 ? held.copies[0].name : `${n} things`} into ${w.entities[parentId].name}`)?.ops)[0]
}

/** A name typed in place, in a row. */
export function NameBox({ name, done }: { name: string; done: (v: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const over = useRef(false)
  const end = (v: string | null) => { if (!over.current) { over.current = true; done(v) } }
  useEffect(() => { ref.current?.focus(); ref.current?.select() }, [])
  return <input ref={ref} className="row-edit" aria-label="Name" defaultValue={name} maxLength={200} onClick={(ev) => ev.stopPropagation()}
    onBlur={(ev) => end(ev.target.value)}
    onKeyDown={(ev) => { ev.stopPropagation(); if (ev.key === 'Enter') end(ev.currentTarget.value); else if (ev.key === 'Escape') end(null) }} />
}
