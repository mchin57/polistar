import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, exportUrl } from '../api.ts'
import { change, closeWorld, openWorld, toast, useWorld } from '../store.ts'
import { Dialog } from '../ui/parts.tsx'
import { CalendarSettings } from '../views/CalendarSettings.tsx'
import { CommitInput } from '../views/CommitInput.tsx'
import { DialogHead, closeDialog } from './DialogHead.tsx'
import { readTheme, setTheme } from './theme.ts'
import type { Theme } from './theme.ts'
import { ImportButton } from './ImportButton.tsx'
import './settings.css'

const THEMES: [Theme, string][] = [['dark', 'Dark'], ['light', 'Light'], ['system', 'Match system']]

export function SettingsDialog() {
  const world = useWorld()
  const [theme, setChosen] = useState(readTheme)
  const [typed, setTyped] = useState('')
  const [removing, setRemoving] = useState(false)

  async function remove() {
    setRemoving(true)
    try {
      await api.deleteWorld(world.id)
      closeWorld()
      toast(`Moved “${world.name}” to the trash folder`)
    } catch (err) {
      setRemoving(false)
      toast(err instanceof Error ? err.message : String(err), 'error')
    }
  }

  return (
    <Dialog title="Settings" onClose={closeDialog} width={520}>
      <DialogHead title="Settings" />
      <div className="set">
        <section>
          <label>
            <span className="label">World name</span>
            <CommitInput value={world.name} maxLength={200}
              onCommit={(name) => { if (name) change([{ op: 'world.update', name }], `Renamed the world to “${name}”`) }} />
          </label>
          <fieldset>
            <legend className="label">Theme</legend>
            {THEMES.map(([key, label]) => (
              <label key={key}><input type="radio" name="theme" checked={theme === key} onChange={() => { setTheme(key); setChosen(key) }} /> {label}</label>
            ))}
          </fieldset>
        </section>

        <section>
          <h3>Calendar</h3>
          <CalendarSettings world={world} />
        </section>

        <section>
          <h3>Copies</h3>
          <p className="muted">Export saves the whole world, pictures and pages included, as one zip file. Import opens such a file as a world.</p>
          <div className="set-row">
            <a className="btn" href={exportUrl(world.id)} download><Download size={15} /> Export</a>
            <ImportButton onDone={(info) => void openWorld(info.id)} />
          </div>
        </section>

        <section>
          <h3>Claude can work on this world</h3>
          <p className="muted">
            Ask Claude in Claude Code, for example “add three moons to the planet I have open” or “find contradictions and suggest fixes”.
            Everything it does shows up here as it happens, is listed in History and can be undone.
          </p>
        </section>

        <section>
          <h3>Move this world to the trash</h3>
          <p className="muted">It is moved to Polistar's trash folder. To confirm, type <strong>{world.name}</strong>.</p>
          <form className="set-row" onSubmit={(e) => { e.preventDefault(); if (typed.trim() === world.name) void remove() }}>
            <input className="input" aria-label="Type the world name to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} />
            <button className="btn danger" disabled={typed.trim() !== world.name || removing}>Move to trash</button>
          </form>
        </section>
      </div>
    </Dialog>
  )
}
