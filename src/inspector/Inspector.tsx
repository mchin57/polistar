import { useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowRightLeft, BookmarkPlus, Dices, FileText, LayoutDashboard, Link2, Pencil, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react'
import { childrenOf, isTrashed, subtreeIds } from '../../shared/ops.ts'
import type { EntityPatch } from '../../shared/ops.ts'
import { backlinks } from '../../shared/text.ts'
import { ENTITY_TYPES, RELATION_KINDS, defaultArt, entityType, relationKind } from '../../shared/entityTypes.ts'
import { suggestName } from '../../shared/names.ts'
import type { ArtKind, Entity, Relation, Status } from '../../shared/types.ts'
import { api } from '../api.ts'
import { ArtView } from '../art/Art.tsx'
import { change, openEntity, reveal, toast, useWorld } from '../store.ts'
import { saveMine } from '../shell/mine.ts'
import { STATUS_LABEL, TypeIcon } from '../ui/parts.tsx'
import { EntityPicker } from './EntityPicker.tsx'
import { Field } from './Field.tsx'
import './inspector.css'

const LOOKS: Partial<Record<ArtKind, string[]>> = {
  planet: ['ocean', 'terran', 'desert', 'ice', 'lava', 'jungle', 'gas', 'ringed', 'city', 'toxic', 'barren', 'storm', 'tidal', 'crystal', 'shattered', 'moon'],
  star: ['yellow', 'red', 'blue', 'white', 'neutron', 'binary'],
  galaxy: ['spiral', 'ring', 'elliptical'],
  emblem: ['crown', 'hex', 'eye', 'sun', 'ring', 'blade', 'star', 'broken'],
  ship: ['fighter', 'freighter', 'frigate', 'capital', 'ark', 'scout', 'liner', 'hulk'],
  station: ['ring', 'spindle', 'platform', 'spire', 'hub'],
}
const COLOURED: ArtKind[] = ['emblem', 'ship', 'station', 'glyph', 'nebula']
const GROUPS = ['Space', 'Places', 'Powers', 'Life', 'Things', 'Story'] as const
const REL_GROUPS = ['Politics', 'People', 'Place', 'Story'] as const
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function Inspector({ entityId }: { entityId: string }) {
  const world = useWorld()
  const e = world.entities[entityId]
  if (!e || isTrashed(world, entityId)) return <aside className="inspector"><p className="muted">This is no longer here.</p></aside>
  // Keyed, so half-typed text is saved to the entity it was typed for.
  return <Panel key={`${world.id}/${entityId}`} e={e} />
}

function update(id: string, patch: EntityPatch, name: string): void {
  change([{ op: 'entity.update', id, patch }], `Edited ${name}`)
}

function Panel({ e }: { e: Entity }) {
  const world = useWorld()
  const isRoot = e.id === world.rootId
  const set = (patch: EntityPatch) => update(e.id, patch, e.name)

  return (
    <aside className="inspector" aria-label={`Details of ${e.name}`}>
      <Picture e={e} />

      <div className="insp-name">
        <Field className="input" aria-label="Name" value={e.name} maxLength={200}
          onCommit={(v) => { if (v.trim()) set({ name: v.trim() }) }} />
        <button type="button" className="icon-btn" title="Suggest a name" aria-label="Suggest a name"
          onClick={() => set({ name: suggestName(e.type) })}>
          <Dices size={16} />
        </button>
      </div>

      <label className="insp-row">
        <TypeIcon type={e.type} />
        <span className="sr-only">Type</span>
        <select className="input" value={e.type} disabled={isRoot} onChange={(ev) => {
          const type = ev.target.value
          const art = defaultArt(type, e.id)
          set({ type, art: art ? { ...art, seed: e.art?.seed ?? art.seed } : null })
        }}>
          {isRoot && <option value="world">World</option>}
          {!ENTITY_TYPES.some((x) => x.key === e.type) && <option value={e.type}>{e.type}</option>}
          {GROUPS.map((g) => (
            <optgroup key={g} label={g}>
              {ENTITY_TYPES.filter((x) => x.group === g && x.key !== 'world').map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
            </optgroup>
          ))}
        </select>
      </label>

      <fieldset className="segmented">
        <legend className="sr-only">Status</legend>
        {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
          <label key={s} className={e.status === s ? 'on' : undefined}>
            <input type="radio" name={`status-${e.id}`} checked={e.status === s} onChange={() => set({ status: s })} />
            {STATUS_LABEL[s]}
          </label>
        ))}
      </fieldset>

      <Field multiline className="input grow" aria-label="Summary" placeholder="One or two sentences" maxLength={2000}
        value={e.summary} onCommit={(v) => set({ summary: v })} />

      <div className="insp-buttons">
        <button type="button" className="btn" onClick={() => openEntity(e.id, 'board')}><LayoutDashboard size={15} />Open board</button>
        <button type="button" className="btn" onClick={() => openEntity(e.id, 'document')}><FileText size={15} />Open page</button>
      </div>

      <Fields e={e} />

      <Section title={e.type === 'event' ? 'When' : 'Dates'}>
        <div className="insp-dates">
          {(['start', 'end'] as const).map((k) => (
            <label key={k}>
              <span className="label">{k === 'end' ? 'Ended' : e.type === 'event' ? 'When' : 'Began'}</span>
              <span className="insp-row">
                <Field className="input" inputMode="numeric" value={e[k]?.toString() ?? ''} placeholder="Year"
                  onCommit={(v) => {
                    const s = v.trim().replace('−', '-')
                    const n = Number(s)
                    if (!s) set({ [k]: null })
                    else if (Number.isFinite(n)) set({ [k]: n })
                    else toast(`"${v}" is not a number.`, 'error')
                  }} />
                {world.calendar.suffix && <span className="muted">{world.calendar.suffix}</span>}
              </span>
            </label>
          ))}
        </div>
      </Section>

      <Tags e={e} />
      <Connections e={e} />
      <Mentions id={e.id} />
      {!isRoot && <Footer e={e} />}
    </aside>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="insp-section"><h3>{title}</h3>{children}</section>
}

function Picture({ e }: { e: Entity }) {
  const world = useWorld()
  const file = useRef<HTMLInputElement>(null)
  const set = (patch: EntityPatch) => update(e.id, patch, e.name)
  const kind: ArtKind = e.art?.kind ?? entityType(e.type).art ?? 'glyph'
  const art = e.art ?? { kind, seed: 1, ...(kind === 'glyph' && { variant: e.type }) }
  const looks = LOOKS[kind]

  const upload = async (f: File) => {
    try { set({ image: (await api.upload(world.id, f)).name }) }
    catch (err) { toast(err instanceof Error ? err.message : String(err), 'error') }
  }

  return (
    <>
      <div className="insp-art">
        <ArtView entity={e} size={120} worldId={world.id} />
        <div className="insp-art-buttons">
          {!e.image && (
            <button type="button" className="btn" onClick={() => set({ art: { ...art, seed: Math.floor(Math.random() * 100000) } })}>
              <RefreshCw size={13} />New look
            </button>
          )}
          <button type="button" className="btn" onClick={() => file.current?.click()}><Upload size={13} />Upload picture</button>
          {e.image && <button type="button" className="btn" onClick={() => set({ image: null })}><X size={13} />Remove picture</button>}
        </div>
        <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(ev) => {
          const f = ev.target.files?.[0]
          ev.target.value = ''
          if (f) void upload(f)
        }} />
      </div>
      {!e.image && (looks || COLOURED.includes(kind)) && (
        <div className="insp-row insp-look">
          {looks && (
            <select className="input" aria-label="Look" value={art.variant ?? ''}
              onChange={(ev) => set({ art: { ...art, variant: ev.target.value || undefined } })}>
              <option value="">Look: automatic</option>
              {art.variant && !looks.includes(art.variant) && <option value={art.variant}>{art.variant}</option>}
              {looks.map((v) => <option key={v} value={v}>{cap(v)}</option>)}
            </select>
          )}
          {COLOURED.includes(kind) && (
            <Field type="color" className="insp-colour" aria-label="Colour" title="Colour"
              value={(art.color ?? entityType(e.type).color).toLowerCase()} onCommit={(color) => set({ art: { ...art, color } })} />
          )}
        </div>
      )}
    </>
  )
}

function Fields({ e }: { e: Entity }) {
  const template = entityType(e.type).fields
  const custom = Object.keys(e.fields).filter((k) => !template.some((f) => f.key === k))
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const set = (key: string, v: string | null) => update(e.id, { fields: { [key]: v } }, e.name)

  const add = () => {
    const key = name.trim().slice(0, 80)
    if (key && !(key in e.fields) && !template.some((f) => f.key === key || f.label.toLowerCase() === key.toLowerCase())) set(key, '')
    setName('')
    setAdding(false)
  }

  return (
    <Section title="Fields">
      {template.map((f) => (
        <label key={f.key} className="insp-field">
          <span className="label">{f.label}</span>
          <Field multiline className="input grow" placeholder={f.hint} value={e.fields[f.key] ?? ''} maxLength={5000}
            onCommit={(v) => set(f.key, v === '' ? null : v)} />
        </label>
      ))}
      {custom.map((k) => (
        <div key={k} className="insp-field">
          <div className="insp-field-head">
            <label className="label" htmlFor={`f-${e.id}-${k}`}>{k}</label>
            <button type="button" className="icon-btn small" aria-label={`Remove field ${k}`} title="Remove field" onClick={() => set(k, null)}><X size={13} /></button>
          </div>
          <Field multiline id={`f-${e.id}-${k}`} className="input grow" value={e.fields[k]} maxLength={5000} onCommit={(v) => set(k, v)} />
        </div>
      ))}
      {adding ? (
        <div className="insp-row">
          <input className="input" aria-label="Field name" placeholder="Field name" autoFocus value={name}
            onChange={(ev) => setName(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter') add()
              if (ev.key === 'Escape') { ev.stopPropagation(); setAdding(false); setName('') }
            }} />
          <button type="button" className="btn" onClick={add}>Add</button>
        </div>
      ) : (
        <button type="button" className="btn quiet start" onClick={() => setAdding(true)}><Plus size={14} />Add field</button>
      )}
    </Section>
  )
}

function Tags({ e }: { e: Entity }) {
  const world = useWorld()
  const [text, setText] = useState('')
  const all = useMemo(() => [...new Set(Object.values(world.entities).flatMap((x) => x.tags))].sort(), [world.entities])
  const set = (tags: string[]) => update(e.id, { tags }, e.name)
  const add = () => {
    const tag = text.trim().slice(0, 60)
    setText('')
    if (tag && !e.tags.includes(tag)) set([...e.tags, tag])
  }
  return (
    <Section title="Tags">
      {e.tags.length > 0 && (
        <ul className="insp-tags">
          {e.tags.map((tag) => (
            <li key={tag} className="chip">
              {tag}
              <button type="button" aria-label={`Remove tag ${tag}`} onClick={() => set(e.tags.filter((x) => x !== tag))}><X size={11} /></button>
            </li>
          ))}
        </ul>
      )}
      <input className="input" aria-label="Add a tag" placeholder="Add a tag, then press Enter" list={`tags-${e.id}`} value={text}
        onChange={(ev) => setText(ev.target.value)} onBlur={add}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') { ev.preventDefault(); add() }
          if (ev.key === 'Escape' && text) { ev.stopPropagation(); setText('') }
        }} />
      <datalist id={`tags-${e.id}`}>{all.filter((x) => !e.tags.includes(x)).map((x) => <option key={x} value={x} />)}</datalist>
    </Section>
  )
}

/** Both directions of every kind; "~" marks the reverse reading. */
function KindOptions({ current }: { current?: string }) {
  return (
    <>
      {current && !RELATION_KINDS.some((k) => k.key === current.replace(/^~/, '')) && <option value={current}>{current.replace(/^~/, '')}</option>}
      {REL_GROUPS.map((g) => (
        <optgroup key={g} label={g}>
          {RELATION_KINDS.filter((k) => k.group === g).flatMap((k) => [
            <option key={k.key} value={k.key}>{k.label}</option>,
            ...(k.reverse !== k.label ? [<option key={'~' + k.key} value={'~' + k.key}>{k.reverse}</option>] : []),
          ])}
        </optgroup>
      ))}
    </>
  )
}

function Connections({ e }: { e: Entity }) {
  const world = useWorld()
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState('related')
  const [editing, setEditing] = useState<string | null>(null)
  const rels = Object.values(world.relations).filter((r) =>
    (r.from === e.id || r.to === e.id) && !isTrashed(world, r.from === e.id ? r.to : r.from))

  const connect = (other: string) => {
    const rev = kind.startsWith('~')
    change([{ op: 'relation.create', from: rev ? other : e.id, to: rev ? e.id : other, kind: kind.replace(/^~/, '') }], `Connected ${e.name}`)
    setAdding(false)
  }
  const setRelKind = (r: Relation, value: string) => {
    const other = r.from === e.id ? r.to : r.from
    const rev = value.startsWith('~')
    change([{ op: 'relation.update', id: r.id, patch: { kind: value.replace(/^~/, ''), from: rev ? other : e.id, to: rev ? e.id : other } }], `Edited a connection of ${e.name}`)
  }

  return (
    <Section title="Connections">
      {rels.length > 0 && (
        <ul className="insp-list">
          {rels.map((r) => {
            const mine = r.from === e.id
            const other = world.entities[mine ? r.to : r.from]
            const k = relationKind(r.kind)
            const label = mine ? k.label : k.reverse
            const open = editing === r.id
            return (
              <li key={r.id}>
                <div className="insp-rel">
                  <span className="insp-rel-kind" style={{ borderColor: k.color }}>{label}</span>
                  <button type="button" className="insp-link" onClick={() => reveal(other.id)}>
                    <TypeIcon type={other.type} size={14} /><span>{other.name}</span>
                  </button>
                  <button type="button" className="icon-btn small" aria-expanded={open} aria-label={`Edit connection with ${other.name}`} title="Edit"
                    onClick={() => setEditing(open ? null : r.id)}><Pencil size={13} /></button>
                  <button type="button" className="icon-btn small" aria-label={`Remove connection with ${other.name}`} title="Remove"
                    onClick={() => change([{ op: 'relation.delete', id: r.id }], `Removed a connection of ${e.name}`)}><X size={14} /></button>
                </div>
                {!open && r.note && <p className="insp-note">{r.note}</p>}
                {open && (
                  <div className="insp-rel-edit">
                    <select className="input" aria-label="Kind of connection" value={!mine && k.label !== k.reverse ? '~' + r.kind : r.kind}
                      onChange={(ev) => setRelKind(r, ev.target.value)}>
                      <KindOptions current={r.kind} />
                    </select>
                    <Field multiline className="input grow" aria-label="Note" placeholder="Note about this connection" value={r.note}
                      onCommit={(note) => change([{ op: 'relation.update', id: r.id, patch: { note } }], `Edited a connection of ${e.name}`)} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {adding ? (
        <div className="insp-connect" onKeyDown={(ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); setAdding(false) } }}>
          <label>
            <span className="label">{e.name} is…</span>
            <select className="input" value={kind} onChange={(ev) => setKind(ev.target.value)}><KindOptions /></select>
          </label>
          <EntityPicker autoFocus exclude={[e.id]} placeholder="Connect to which one?" onPick={connect} />
          <button type="button" className="btn quiet start" onClick={() => setAdding(false)}>Cancel</button>
        </div>
      ) : (
        <button type="button" className="btn quiet start" onClick={() => setAdding(true)}><Link2 size={14} />Connect to…</button>
      )}
    </Section>
  )
}

function Mentions({ id }: { id: string }) {
  const world = useWorld()
  const from = backlinks(world, id)
  if (!from.length) return null
  return (
    <Section title="Mentioned in">
      <ul className="insp-list">
        {from.map((m) => (
          <li key={m.id}>
            <button type="button" className="insp-link" onClick={() => openEntity(m.id, 'document')}>
              <TypeIcon type={m.type} size={14} /><span>{m.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Footer({ e }: { e: Entity }) {
  const world = useWorld()
  const [moving, setMoving] = useState(false)
  const remove = () => {
    const inside = childrenOf(world, e.id).length
    if (change([{ op: 'entity.delete', id: e.id }], `Deleted ${e.name}`)) {
      toast(`Moved ${e.name}${inside ? ' and what is inside it' : ''} to the trash`, 'info', {
        label: 'Undo',
        run: () => { change([{ op: 'entity.restore', id: e.id }], `Restored ${e.name}`) },
      })
    }
  }
  return (
    <div className="insp-footer">
      {moving ? (
        <div className="insp-connect" onKeyDown={(ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); setMoving(false) } }}>
          <EntityPicker autoFocus exclude={[...subtreeIds(world, e.id), e.parentId!]} placeholder="Move inside which one?"
            onPick={(parentId) => { change([{ op: 'entity.move', id: e.id, parentId }], `Moved ${e.name}`); setMoving(false) }} />
          <button type="button" className="btn quiet start" onClick={() => setMoving(false)}>Cancel</button>
        </div>
      ) : (
        <div className="insp-buttons">
          <button type="button" className="btn" onClick={() => setMoving(true)}><ArrowRightLeft size={15} />Move to…</button>
          <button type="button" className="btn" title="Keep a copy, with everything inside it, to use again in any world" onClick={() => void saveMine(e.id)}><BookmarkPlus size={15} />Save to Library</button>
          <button type="button" className="btn danger" onClick={remove}><Trash2 size={15} />Delete</button>
        </div>
      )}
    </div>
  )
}
