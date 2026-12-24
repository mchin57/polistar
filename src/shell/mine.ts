/** "My assets" in the browser: the list, and putting one into the open world. */
import { useEffect, useSyncExternalStore } from 'react'
import { DEFAULT_SIZE } from '../../shared/layout.ts'
import { entityType } from '../../shared/entityTypes.ts'
import { pieceOps, topOf } from '../../shared/piece.ts'
import type { MyAsset } from '../../shared/piece.ts'
import { api } from '../api.ts'
import { change, getState, setState, toast } from '../store.ts'

let list: MyAsset[] = []
const listeners = new Set<() => void>()
const show = (l: MyAsset[]) => { list = l; listeners.forEach((f) => f()) }
const say = (err: unknown) => toast(err instanceof Error ? err.message : String(err), 'error')

export async function refreshMine(): Promise<void> {
  try { show(await api.mine()) } catch (err) { say(err) }
}

export function useMine(): MyAsset[] {
  // Looked up again each time the library opens, since Claude can add assets too.
  useEffect(() => { void refreshMine() }, [])
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => list)
}

export async function saveMine(entityId: string): Promise<void> {
  const w = getState().world
  if (!w) return
  try {
    const a = await api.saveMine(w.id, entityId)
    toast(`Saved ${a.name} to My assets in the Library. Use it in any world.`, 'info', { label: 'Undo', run: () => void removeMine(a, true) })
    await refreshMine()
  } catch (err) { say(err) }
}

export async function addPicture(file: File, name: string, type: string): Promise<void> {
  try { await api.pictureAsset(file, name, type); await refreshMine() } catch (err) { say(err) }
}

export async function renameMine(a: MyAsset, name: string): Promise<void> {
  if (!name.trim() || name.trim() === a.name) return
  try { await api.updateMine(a.id, { name }); await refreshMine() } catch (err) { say(err) }
}

export async function removeMine(a: MyAsset, quiet = false): Promise<void> {
  try {
    await api.updateMine(a.id, { removed: true })
    if (!quiet) toast(`Removed ${a.name} from My assets. Copies in your worlds stay.`, 'info', { label: 'Undo', run: () => void api.updateMine(a.id, { removed: false }).then(refreshMine, say) })
    await refreshMine()
  } catch (err) { say(err) }
}

/** Puts one on a board and selects it. */
export async function placeMine(id: string, boardId: string, p?: { x: number; y: number }): Promise<void> {
  const w = getState().world
  if (!w) return
  try {
    const a = await api.lend(w.id, id)
    const now = getState().world
    if (now?.id !== w.id) return
    const size = DEFAULT_SIZE[entityType(topOf(a).type).view]
    const made = change(pieceOps(a, now, boardId, p ? { x: Math.round(p.x - size.w / 2), y: Math.round(p.y - size.h / 2) } : {}), `Added ${a.name} from My assets`)
    const op = made?.ops[0]
    if (op?.op === 'entity.create' && getState().openId === boardId) {
      setState({ selectedItems: [op.itemId!], selectedId: op.id!, ...(!p && { focus: { entityId: op.id!, n: (getState().focus?.n ?? 0) + 1 } }) })
    }
  } catch (err) { say(err) }
}
