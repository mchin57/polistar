import type { World } from '../../shared/types.ts'
import { change } from '../store.ts'
import { CommitInput, parseYear } from './CommitInput.tsx'
import './calendar.css'

export function CalendarSettings({ world }: { world: World }) {
  const { suffix, now } = world.calendar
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
    </div>
  )
}
