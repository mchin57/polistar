import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { setState } from '../store.ts'
import './shared.css'

export function closeDialog(): void {
  // Leaving a field is what saves it.
  ;(document.activeElement as HTMLElement | null)?.blur()
  setState({ dialog: null })
}

export function DialogHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="dialog-head">
      <h2>{title}</h2>
      <div className="dlg-head-actions">
        {/* first in the page so a dialog never opens with a destructive button focused; shown last */}
        <button className="icon-btn dlg-close" aria-label="Close" onClick={closeDialog}><X size={17} /></button>
        {children}
      </div>
    </div>
  )
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
export function ago(iso: string): string {
  const s = (Date.parse(iso) - Date.now()) / 1000
  if (!Number.isFinite(s)) return ''
  if (Math.abs(s) < 45) return 'just now'
  const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]
  const [unit, secs] = units.find(([, n]) => Math.abs(s) >= n) ?? units.at(-1)!
  return rtf.format(Math.round(s / secs), unit)
}
