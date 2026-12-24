/** Brings an Obsidian vault in: choose it, look over what each note will become, import. */
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronRight, FolderSearch, Image, LayoutGrid, X } from 'lucide-react'
import { ENTITY_TYPES } from '../../shared/entityTypes.ts'
import type { VaultEntry } from '../../server/obsidian.ts'
import type { VaultPreview } from '../../server/vault.ts'
import type { WorldInfo } from '../../shared/types.ts'
import { api } from '../api.ts'
import { Dialog, TypeIcon } from '../ui/parts.tsx'
import './vault.css'

const GROUPS = [...new Set(ENTITY_TYPES.map((t) => t.group))]
const TypeOptions = () => GROUPS.map((g) => (
  <optgroup key={g} label={g}>
    {ENTITY_TYPES.filter((t) => t.group === g && t.key !== 'world').map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
  </optgroup>
))
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`

export function VaultDialog({ onClose, onDone }: { onClose: () => void; onDone: (w: WorldInfo, left: number) => void }) {
  const [found, setFound] = useState<{ path: string; name: string }[] | null>(null)
  const [path, setPath] = useState('')
  const [plan, setPlan] = useState<VaultPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { api.vaults().then(setFound, () => setFound([])) }, [])

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await job() } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    setBusy(false)
  }
  const look = (p: string) => void run(async () => setPlan(await api.previewVault(p)))

  return (
    <Dialog title="Import an Obsidian vault" onClose={onClose} width={plan ? 760 : 520}>
      <div className="dialog-head">
        <h2>Import an Obsidian vault</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={17} /></button>
      </div>
      {error && <p className="vault-error" role="alert">{error}</p>}
      {plan
        ? <Review key={plan.path} plan={plan} busy={busy} back={() => { setPlan(null); setError('') }} go={(name, types) => void run(async () => { const r = await api.importVault(plan.path, name, types); onDone(r.world, r.left.length) })} />
        : (
          <div className="vault-choose">
            <p className="muted">Your vault is only read, never changed. It becomes a new world, so your other worlds are safe too.</p>
            {found && found.length > 0 && (
              <ul aria-label="Vaults on this computer">
                {found.map((v) => <li key={v.path}><button type="button" disabled={busy} onClick={() => look(v.path)}><strong>{v.name}</strong><span className="muted">{v.path}</span></button></li>)}
              </ul>
            )}
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (path.trim()) look(path) }}>
              <label><span className="label">{found?.length ? 'Or the folder of another vault' : 'The folder of your vault'}</span>
                <input className="input" value={path} placeholder="C:\Users\you\Documents\My vault" onChange={(e) => setPath(e.target.value)} />
              </label>
              <button className="btn primary" disabled={!path.trim() || busy}><FolderSearch size={15} /> {busy ? 'Reading…' : 'Look inside'}</button>
            </form>
          </div>
        )}
    </Dialog>
  )
}

function Review({ plan, busy, back, go }: { plan: VaultPreview; busy: boolean; back: () => void; go: (name: string, types: Record<string, string>) => void }) {
  const [name, setName] = useState(plan.name)
  const [types, setTypes] = useState<Record<string, string>>({})
  const kids = useMemo(() => {
    const m = new Map<string | null, VaultEntry[]>()
    for (const e of plan.entries) { const l = m.get(e.parent); if (l) l.push(e); else m.set(e.parent, [e]) }
    return m
  }, [plan])
  const [open, setOpen] = useState(() => new Set(plan.entries.filter((e) => e.kind === 'folder' && (plan.entries.length <= 40 || (!e.parent && (kids.get(e.path)?.length ?? 0) <= 12))).map((e) => e.path)))
  const typeOf = (e: VaultEntry) => types[e.path] ?? e.type
  const under = (path: string): VaultEntry[] => (kids.get(path) ?? []).flatMap((e) => [e, ...under(e.path)])
  const notes = plan.entries.filter((e) => e.kind === 'note').length
  const unsure = plan.entries.filter((e) => e.kind === 'note' && !e.why && !(e.path in types)).length

  const rows = (parent: string | null, level: number, out: boolean) => (kids.get(parent) ?? []).map((e) => {
    const has = kids.has(e.path)
    const shut = !open.has(e.path)
    const gone = out || typeOf(e) === ''
    return (
      <li key={e.path}>
        <div className={`vault-row${gone ? ' out' : ''}`} style={{ paddingLeft: 8 + level * 18 }}>
          {has
            ? <button type="button" className="icon-btn" aria-label={`${shut ? 'Open' : 'Close'} ${e.name}`} aria-expanded={!shut} onClick={() => setOpen((s) => { const n = new Set(s); if (!n.delete(e.path)) n.add(e.path); return n })}><ChevronRight size={14} style={{ rotate: shut ? undefined : '90deg' }} /></button>
            : <span className="vault-gap" />}
          {e.kind === 'canvas' ? <LayoutGrid size={15} aria-label="Canvas" /> : e.kind === 'pictures' ? <Image size={15} aria-hidden /> : <TypeIcon type={typeOf(e) || 'note'} size={15} />}
          <span className="vault-name" title={e.path}>{e.name}{e.why && !(e.path in types) && <em>from {e.why}</em>}</span>
          {has && (
            <select className="input" aria-label={`Set everything inside ${e.name}`} value="" disabled={gone}
              onChange={(ev) => setTypes({ ...types, ...Object.fromEntries(under(e.path).filter((x) => x.kind === 'note').map((x) => [x.path, ev.target.value])) })}>
              <option value="">Set all inside…</option>
              <TypeOptions />
            </select>
          )}
          <select className="input" aria-label={`Type of ${e.name}`} value={typeOf(e)} disabled={out} onChange={(ev) => setTypes({ ...types, [e.path]: ev.target.value })}>
            <option value="">Leave out</option>
            <TypeOptions />
          </select>
        </div>
        {has && !shut && <ul>{rows(e.path, level + 1, gone)}</ul>}
      </li>
    )
  })

  return (
    <form className="vault-review" onSubmit={(e) => { e.preventDefault(); go(name.trim() || plan.name, types) }}>
      <label className="vault-world"><span className="label">Name of the new world</span><input className="input" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></label>
      <p className="muted">
        Found {count(notes, 'note')}. The type decides the picture and the fields a thing gets, and you can change it later too.
        {unsure > 0 && ` For ${count(unsure, 'note')} there was no clue, so ${unsure === 1 ? 'it becomes a plain Page' : 'they become plain Pages'}.`}
      </p>
      <ul className="vault-tree" aria-label="What will be imported">{rows(null, 0, false)}</ul>
      {plan.left.length > 0 && (
        <details>
          <summary>{count(plan.left.length, 'file')} will not come along in full</summary>
          <ul>{plan.left.slice(0, 500).map((l, n) => <li key={n}>{l.path}<span>{l.why}</span></li>)}</ul>
        </details>
      )}
      {plan.missing.length > 0 && (
        <details>
          <summary>{count(plan.missing.length, 'link')} to notes that do not exist {plan.missing.length === 1 ? 'becomes' : 'become'} plain text</summary>
          <ul>{plan.missing.slice(0, 500).map((m) => <li key={m}>{m}</li>)}</ul>
        </details>
      )}
      <div className="vault-foot">
        <button type="button" className="btn quiet" disabled={busy} onClick={back}>Choose another</button>
        <button className="btn primary" disabled={busy}>{busy ? 'Importing…' : 'Import'}</button>
      </div>
    </form>
  )
}
