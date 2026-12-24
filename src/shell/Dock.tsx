/** The document you were reading, kept open in a smaller window while you look around. */
import { useRef, useState } from 'react'
import { Maximize2, X } from 'lucide-react'
import { DocumentView } from '../doc/DocumentView.tsx'
import { openEntity, setState, useWorld } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'

const MIN = 300, MAX = 760
const stored = Number(localStorage.getItem('polistar.dock'))
export const startWidth = stored >= MIN && stored <= MAX ? stored : 400

export function Dock({ entityId, onWidth }: { entityId: string; onWidth: (w: number) => void }) {
  const e = useWorld().entities[entityId]
  const [pulling, setPulling] = useState(false)
  const width = useRef(startWidth)
  if (!e) return null
  const size = (v: number) => { width.current = Math.round(Math.max(MIN, Math.min(MAX, innerWidth - 560, v))); onWidth(width.current); localStorage.setItem('polistar.dock', String(width.current)) }
  return (
    <section className="dock" aria-label={`Open beside: ${e.name}`}>
      <div className={'dock-pull' + (pulling ? ' on' : '')} role="separator" aria-orientation="vertical" aria-label="Width of the side window" tabIndex={0}
        onPointerDown={(ev) => { ev.preventDefault(); ev.currentTarget.setPointerCapture(ev.pointerId); setPulling(true) }}
        onPointerMove={(ev) => { if (pulling) size(innerWidth - ev.clientX) }}
        onPointerUp={() => setPulling(false)} onPointerCancel={() => setPulling(false)}
        onKeyDown={(ev) => { if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); size(width.current + (ev.key === 'ArrowLeft' ? 30 : -30)) } }} />
      <header>
        <TypeIcon type={e.type} size={15} /><span>{e.name}</span>
        <button type="button" className="icon-btn" title="Open full size" aria-label="Open full size" onClick={() => openEntity(e.id, 'document')}><Maximize2 size={15} /></button>
        <button type="button" className="icon-btn" title="Close" aria-label="Close the side window" onClick={() => setState({ docked: null })}><X size={16} /></button>
      </header>
      <div className="dock-doc"><DocumentView entityId={entityId} docked /></div>
    </section>
  )
}
