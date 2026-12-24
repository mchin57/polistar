import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { NotebookText, Orbit } from 'lucide-react'
import type { WorldInfo } from '../../shared/types.ts'
import { api } from '../api.ts'
import { openWorld, toast } from '../store.ts'
import { ago } from './DialogHead.tsx'
import { ImportButton } from './ImportButton.tsx'
import { VaultDialog } from './VaultDialog.tsx'
import './picker.css'

export function WorldPicker() {
  const [worlds, setWorlds] = useState<WorldInfo[] | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [vault, setVault] = useState(false)
  const say = (e: unknown) => setError(e instanceof Error ? e.message : String(e))

  useEffect(() => {
    api.worlds().then(setWorlds, (e) => { say(e); setWorlds([]) })
  }, [])

  async function run(job: () => Promise<WorldInfo | string>) {
    setBusy(true)
    setError('')
    try {
      const r = await job()
      await openWorld(typeof r === 'string' ? r : r.id)
    } catch (e) { say(e) }
    setBusy(false)
  }
  function create(e: FormEvent) {
    e.preventDefault()
    if (name.trim()) void run(() => api.createWorld(name.trim(), 'blank'))
  }

  return (<>
    <main className="world-picker">
      <div className="picker-col">
        <header>
          <Orbit size={26} color="var(--accent)" aria-hidden />
          <h1>Polistar</h1>
          <p>A place to lay out a world: its places, powers, people and history.</p>
        </header>

        {error && <p className="picker-error" role="alert">{error}</p>}

        <section aria-labelledby="picker-worlds">
          <h2 id="picker-worlds">Your worlds</h2>
          {!worlds && <p className="muted">Loading…</p>}
          {worlds && !worlds.length && <p className="muted">None yet. Start a new one, or look around the example first.</p>}
          {worlds && worlds.length > 0 && (
            <ul>
              {worlds.map((w) => (
                <li key={w.id}>
                  <button disabled={busy} onClick={() => void run(async () => w.id)}>
                    <strong>{w.name}</strong>
                    <span className="muted">{w.entities} {w.entities === 1 ? 'thing' : 'things'}, edited {ago(w.updatedAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="picker-new">
          <h2 id="picker-new">New world</h2>
          <form onSubmit={create}>
            <input className="input" aria-label="Name of the new world" placeholder="Name it" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
            <button className="btn primary" disabled={!name.trim() || busy}>Create</button>
          </form>
          <div className="picker-more">
            <button className="btn" disabled={busy} onClick={() => void run(() => api.createWorld('', 'example'))}>Explore the example</button>
            <ImportButton onDone={(info) => void run(async () => info)} onError={setError} />
            <button type="button" className="btn" disabled={busy} onClick={() => setVault(true)}><NotebookText size={15} /> Import an Obsidian vault</button>
          </div>
        </section>
      </div>
    </main>
    {vault && <VaultDialog onClose={() => setVault(false)} onDone={(w, left) => {
      setVault(false)
      void run(async () => w).then(() => toast(`Imported ${w.name} with ${w.entities.toLocaleString('en')} things.${left ? ` ${left === 1 ? 'One file' : `${left} files`} did not come along in full.` : ''}`))
    }} />}
  </>)
}
