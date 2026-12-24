import { useId, useState } from 'react'
import { useWorld } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'
import { matchEntities, parentPath } from './match.ts'
import './inspector.css'

interface Props {
  onPick: (id: string) => void
  /** Ids to leave out. */
  exclude?: Iterable<string>
  placeholder?: string
  autoFocus?: boolean
}

/** A search box over every entity: type, arrow down, Enter. */
export function EntityPicker({ onPick, exclude, placeholder = 'Search by name', autoFocus }: Props) {
  const world = useWorld()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const listId = useId()
  const hits = open ? matchEntities(world, query, new Set(exclude), 8) : []
  const active = Math.min(index, hits.length - 1)

  const pick = (id: string) => { setQuery(''); setOpen(false); onPick(id) }

  return (
    <div className="picker">
      <input
        className="input" role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={hits.length ? `${listId}-${active}` : undefined}
        aria-label={placeholder} placeholder={placeholder} value={query} autoFocus={autoFocus} autoComplete="off"
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onChange={(e) => { setQuery(e.target.value); setIndex(0); setOpen(true) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setOpen(true)
            if (hits.length) setIndex((active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length)
          } else if (e.key === 'Enter') {
            e.preventDefault()
            if (hits[active]) pick(hits[active].id)
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation()
            setOpen(false)
          }
        }}
      />
      {open && (
        <ul className="picker-list" id={listId} role="listbox">
          {hits.map((h, n) => (
            <li
              key={h.id} id={`${listId}-${n}`} role="option" aria-selected={n === active}
              // Keeps focus in the input so the list is still there on click.
              onPointerDown={(e) => e.preventDefault()} onClick={() => pick(h.id)} onPointerMove={() => setIndex(n)}
            >
              <TypeIcon type={h.type} size={14} />
              <span className="picker-name">{h.name}</span>
              <span className="picker-path">{parentPath(world, h.id)}</span>
            </li>
          ))}
          {!hits.length && <li className="muted" role="presentation">Nothing matches</li>}
        </ul>
      )}
    </div>
  )
}
