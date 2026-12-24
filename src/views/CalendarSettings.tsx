import { Plus, X } from 'lucide-react'
import { newId } from '../../shared/ops.ts'
import type { Era, World } from '../../shared/types.ts'
import { change } from '../store.ts'
import { CommitInput, parseYear } from './CommitInput.tsx'
import './calendar.css'

export function CalendarSettings({ world }: { world: World }) {
  const { suffix, now, eras } = world.calendar
  const setEras = (next: Era[], label: string) => change([{ op: 'world.update', calendar: { eras: next } }], label)
  const edit = (id: string, patch: Partial<Era>) =>
    setEras(eras.map((e) => (e.id === id ? { ...e, ...patch } : e)), 'Changed an era')
  return (
    <div className="cal">
      <div className="cal-row">
        <label>
          <span className="label">Written after each year</span>
          <CommitInput value={suffix} placeholder="AE" maxLength={20}
            onCommit={(v) => change([{ op: 'world.update', calendar: { suffix: v } }], 'Changed the year suffix')} />
        </label>
        <label>
          <span className="label">Present year of the story</span>
          <CommitInput value={now === undefined ? '' : String(now)} placeholder="Not set" inputMode="numeric"
            onCommit={(v) => change([{ op: 'world.update', calendar: { now: parseYear(v) } }], 'Changed the present year')} />
        </label>
      </div>
      <fieldset>
        <legend className="label">Eras</legend>
        {!eras.length && <p className="muted">Named stretches of history, shown along the top of the timeline.</p>}
        {eras.map((era) => (
          <div className="cal-era" key={era.id}>
            <CommitInput aria-label="Era name" value={era.name} onCommit={(v) => { if (v) edit(era.id, { name: v }) }} />
            <CommitInput aria-label={`${era.name} starts`} value={String(era.start)} inputMode="numeric" placeholder="Start"
              onCommit={(v) => { const n = parseYear(v); if (n !== null) edit(era.id, { start: n }) }} />
            <CommitInput aria-label={`${era.name} ends`} value={era.end === undefined ? '' : String(era.end)} inputMode="numeric" placeholder="Ongoing"
              onCommit={(v) => edit(era.id, { end: parseYear(v) ?? undefined })} />
            <button type="button" className="icon-btn" aria-label={`Remove ${era.name}`} title="Remove era"
              onClick={() => setEras(eras.filter((e) => e.id !== era.id), `Removed the era “${era.name}”`)}>
              <X size={15} />
            </button>
          </div>
        ))}
        <button type="button" className="btn quiet" onClick={() => {
          const last = eras.at(-1)
          setEras([...eras, { id: newId('era'), name: 'New era', start: last ? (last.end ?? last.start + 100) : (now ?? 0) }], 'Added an era')
        }}><Plus size={15} /> Add era</button>
      </fieldset>
    </div>
  )
}
