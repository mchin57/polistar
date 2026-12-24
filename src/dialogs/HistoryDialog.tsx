import { useEffect, useState } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import type { HistoryEntry } from '../../shared/types.ts'
import { api } from '../api.ts'
import { redo, undo, useWorld } from '../store.ts'
import { Dialog } from '../ui/parts.tsx'
import { DialogHead, ago, closeDialog } from './DialogHead.tsx'
import './history.css'

export function HistoryDialog() {
  const world = useWorld()
  const [list, setList] = useState<HistoryEntry[] | null>(null)
  const [error, setError] = useState('')
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    let live = true
    api.history(world.id).then(
      (h) => { if (live) { setList(h); setError('') } },
      (e: Error) => { if (live) setError(e.message) },
    )
    return () => { live = false }
  }, [world.id, world.rev, turn])

  const step = (fn: () => Promise<void>) => void fn().then(() => setTurn((n) => n + 1))

  return (
    <Dialog title="History" onClose={closeDialog} width={540}>
      <DialogHead title="History">
        <button className="btn" disabled={!list?.some((h) => !h.undone)} onClick={() => step(undo)}><Undo2 size={15} /> Undo</button>
        <button className="btn" disabled={!list?.some((h) => h.undone)} onClick={() => step(redo)}><Redo2 size={15} /> Redo</button>
      </DialogHead>
      {error && <p className="dlg-pad" role="alert">{error}</p>}
      {!list && !error && <p className="dlg-pad muted">Loading…</p>}
      {list && !list.length && <p className="dlg-pad muted">No changes yet. Everything you and Claude do will be listed here.</p>}
      <ul className="dlg-list">
        {list?.map((h, i) => (
          <li key={`${h.rev}:${i}`} className={h.undone ? 'hist-undone' : undefined}>
            <span className={`hist-who ${h.actor}`}>{h.actor === 'claude' ? 'Claude' : 'You'}</span>
            <span className="dlg-grow">{h.label || 'Made a change'}{h.undone && <span className="chip hist-chip">Undone</span>}</span>
            <time className="dlg-sub" dateTime={h.at} title={new Date(h.at).toLocaleString()}>{ago(h.at)}</time>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
