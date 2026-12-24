import { useEffect, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import {
  BookOpen, Building2, CalendarClock, Clapperboard, Coins, Cpu, Crown, Dna, Drama, FileText, Flag, Folder, Gem, Globe, Hexagon,
  Hourglass, MapPin, Moon, Orbit, Rocket, Satellite, ScrollText, Sparkles, Sun, Tornado, UserRound,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { entityType } from '../../shared/entityTypes.ts'

const ICONS: Record<string, LucideIcon> = {
  BookOpen, Building2, CalendarClock, Clapperboard, Coins, Cpu, Crown, Dna, Drama, FileText, Flag, Folder, Gem, Globe, Hexagon,
  Hourglass, MapPin, Moon, Orbit, Rocket, Satellite, ScrollText, Sparkles, Sun, Galaxy: Tornado, UserRound,
}

/** The icon for an entity type, in that type's colour. */
export function TypeIcon({ type, size = 16, plain }: { type: string; size?: number; plain?: boolean }) {
  const t = entityType(type)
  const Icon = ICONS[t.icon] ?? FileText
  // The light theme darkens the colour (--icon-mix), so pale types stay visible.
  const color = plain ? undefined : `color-mix(in oklab, ${t.color} var(--icon-mix), var(--text))`
  return <Icon size={size} strokeWidth={1.8} aria-hidden style={{ flex: 'none', color }} />
}

export const STATUS_LABEL = { idea: 'Idea', draft: 'Draft', canon: 'Canon' } as const

/** Calls `close` on Escape or a press outside `ref`. */
export function useDismiss(ref: RefObject<HTMLElement | null>, close: () => void, on = true): void {
  const fn = useRef(close)
  fn.current = close
  useEffect(() => {
    if (!on) return
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) fn.current() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); fn.current() } }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('keydown', key, true)
    return () => { document.removeEventListener('pointerdown', down, true); document.removeEventListener('keydown', key, true) }
  }, [on, ref])
}

export function Dialog({ title, onClose, children, width = 520 }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="dialog" style={{ width }} aria-label={title} onClose={onClose}
      onPointerDown={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="dialog-body">{children}</div>
    </dialog>
  )
}
