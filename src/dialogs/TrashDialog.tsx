import { useState } from 'react'
import { entityType } from '../../shared/entityTypes.ts'
import { pathOf, subtreeIds } from '../../shared/ops.ts'
import { change, useWorld } from '../store.ts'
import { Dialog, TypeIcon } from '../ui/parts.tsx'
import { DialogHead, ago, closeDialog } from './DialogHead.tsx'

export function TrashDialog() {
  const world = useWorld()
  const [confirm, setConfirm] = useState<string | null>(null)
  const list = Object.values(world.entities).filter((e) => e.trashedAt).sort((a, b) => b.trashedAt!.localeCompare(a.trashedAt!))

  function empty() {
    if (confirm !== '*') { setConfirm('*'); return }
    // Deepest first: removing a parent would take a trashed child with it.
    const ordered = [...list].sort((a, b) => pathOf(world, b.id).length - pathOf(world, a.id).length)
    change(ordered.map((e) => ({ op: 'entity.purge', id: e.id })), 'Emptied the trash')
    setConfirm(null)
  }

  return (
    <Dialog title="Trash" onClose={closeDialog} width={560}>
      <DialogHead title="Trash">
        {list.length > 0 && <button className="btn danger" onClick={empty} onBlur={() => setConfirm(null)}>{confirm === '*' ? 'Empty it?' : 'Empty trash'}</button>}
      </DialogHead>
      {!list.length && <p className="dlg-pad muted">The trash is empty.</p>}
      {confirm && <p className="dlg-pad muted" role="status">This removes {confirm === '*' ? 'everything here' : 'it'} from the trash. You can still undo it.</p>}
      <ul className="dlg-list">
        {list.map((e) => {
          const inside = subtreeIds(world, e.id).length - 1
          return (
            <li key={e.id}>
              <TypeIcon type={e.type} />
              <div className="dlg-grow">
                {e.name}
                <span className="dlg-sub">
                  {entityType(e.type).label}, was in {pathOf(world, e.id).slice(0, -1).map((p) => p.name).join(' / ')}
                  {inside > 0 && `, with ${inside} inside`}. Deleted {ago(e.trashedAt!)}.
                </span>
              </div>
              <button className="btn" aria-label={`Restore ${e.name}`} onClick={() => change([{ op: 'entity.restore', id: e.id }], `Restored “${e.name}”`)}>Restore</button>
              <button className="btn quiet danger" onBlur={() => setConfirm(null)} onClick={() => {
                if (confirm !== e.id) { setConfirm(e.id); return }
                change([{ op: 'entity.purge', id: e.id }], `Removed “${e.name}” from the trash`)
                setConfirm(null)
              }}>{confirm === e.id ? 'Delete for good?' : 'Delete'}</button>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
