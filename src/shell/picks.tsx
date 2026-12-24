/** Selecting several rows of a sidebar list: Ctrl-click adds or removes one, Shift-click takes a range. */
import { useMemo, useRef } from 'react'
import { Trash2, X } from 'lucide-react'
import { pathOf } from '../../shared/ops.ts'
import type { World } from '../../shared/types.ts'
import { setState, useStore } from '../store.ts'

interface Held { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean }

/**
 * `ids`: the rows that can be selected, as shown from top to bottom. A row that is folded away
 * stops being selected, so nothing out of sight is ever moved or deleted.
 * `holds(a, b)`: a contains b. The open level is then left out when a selection starts inside it.
 */
export function usePicks(ids: string[], openId: string | null, holds: (a: string, b: string) => boolean = () => false) {
  const picked = useStore((s) => s.picked)
  const anchor = useRef<string | null>(null)
  const list = useMemo(() => { const p = new Set(picked); return p.size ? ids.filter((id) => p.has(id)) : [] }, [picked, ids])
  const set = useMemo(() => new Set(list), [list])
  const pick = (next: Set<string>) => setState({ picked: ids.filter((id) => next.has(id)), selectedId: null, selectedItems: [] })
  const clear = () => { if (picked.length) setState({ picked: [] }) }

  /** True when the click was about selecting. Otherwise it is an ordinary click, which ends the selection. */
  const click = (held: Held, id: string): boolean => {
    const more = !!(held.ctrlKey || held.metaKey)
    if ((more || held.shiftKey) && !ids.includes(id)) return true
    if (held.shiftKey) {
      const from = [anchor.current, openId, id].find((x) => x !== null && ids.includes(x))!
      const a = ids.indexOf(from), b = ids.indexOf(id)
      anchor.current = from
      pick(new Set([...(more ? list : []), ...ids.slice(Math.min(a, b), Math.max(a, b) + 1)]))
      return true
    }
    if (more) {
      const next = new Set(list), first = anchor.current
      // The row clicked just before this one is highlighted too, so it counts as the first of the selection.
      if (!next.size && first && first === openId && first !== id && !holds(first, id)) next.add(first)
      if (!next.delete(id)) next.add(id)
      anchor.current = id
      pick(next)
      return true
    }
    anchor.current = id
    clear()
    return false
  }

  /** Shift and an arrow, Ctrl+Space, and Delete. True when the key was used. */
  const key = (ev: React.KeyboardEvent<HTMLElement>, id: string, remove: () => void): boolean => {
    if (ev.target !== ev.currentTarget) return false
    const arrow = ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowUp' ? -1 : 0
    if (ev.key === 'Delete' && list.length) remove()
    else if (ev.shiftKey && !ev.altKey && arrow) {
      const rows = [...ev.currentTarget.closest('[role=tree]')!.querySelectorAll<HTMLElement>('[role=treeitem]')]
      const to = rows[rows.indexOf(ev.currentTarget) + arrow]
      if (!list.length) anchor.current = id
      if (to?.dataset.id) { to.focus(); click({ shiftKey: true }, to.dataset.id) }
    } else if (ev.key === ' ' && (ev.ctrlKey || ev.metaKey)) click({ ctrlKey: true }, id)
    else return false
    ev.preventDefault()
    ev.stopPropagation()
    return true
  }

  /** What a drag that starts on this row carries. */
  const carry = (id: string): string[] => { if (set.has(id)) return list; clear(); return [id] }

  return { list, set, click, key, carry, clear }
}

/** Leaves out what already comes along inside another of the things. */
export function outermost(w: World, ids: string[]): string[] {
  const all = new Set(ids)
  return ids.filter((id) => !pathOf(w, id).some((e) => e.id !== id && all.has(e.id)))
}

export function PickBar({ n, trash, clear }: { n: number; trash: () => void; clear: () => void }) {
  if (!n) return null
  return (
    <div className="pick-bar" role="group" aria-label="Selection">
      <span role="status">{n.toLocaleString('en')} selected</span>
      <button type="button" className="icon-btn" title="Move to the trash (Delete)" aria-label="Move the selection to the trash" onClick={trash}><Trash2 size={15} /></button>
      <button type="button" className="icon-btn" title="Clear the selection (Esc)" aria-label="Clear the selection" onClick={clear}><X size={15} /></button>
    </div>
  )
}
