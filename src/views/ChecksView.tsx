import { useMemo, useState } from 'react'
import { CircleCheck, Eye, Link2 } from 'lucide-react'
import { runChecks } from '../../shared/checks.ts'
import type { CheckKind, Finding } from '../../shared/checks.ts'
import type { World } from '../../shared/types.ts'
import { change, reveal, toast, useWorld } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'
import { linkify } from './linkify.ts'
import './checks.css'

const GROUPS: { kind: CheckKind; title: string; about: string }[] = [
  { kind: 'contradiction', title: 'Contradictions', about: 'Dates and connections that cannot both be true.' },
  { kind: 'broken', title: 'Broken links', about: 'Pages that point at something deleted.' },
  { kind: 'link', title: 'Names without links', about: 'A page mentions something by name but does not link to it.' },
  { kind: 'unfinished', title: 'Unfinished', about: 'Only a name, or a name used twice. Fine to leave as is.' },
]
const PAGE = 60

function readHidden(key: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(key) ?? '[]') as string[]) } catch { return new Set() }
}

export function ChecksView() {
  const world = useWorld()
  const key = `polistar.hidden.${world.id}`
  const findings = useMemo(() => runChecks(world), [world])
  const [hidden, setHidden] = useState(() => readHidden(key))
  const [showHidden, setShowHidden] = useState(false)
  const [limits, setLimits] = useState<Partial<Record<CheckKind, number>>>({})

  const hiddenCount = findings.filter((f) => hidden.has(f.id)).length
  const shown = findings.filter((f) => showHidden || !hidden.has(f.id))

  function toggleHidden(id: string) {
    const next = new Set(hidden)
    if (!next.delete(id)) next.add(id)
    localStorage.setItem(key, JSON.stringify([...next]))
    setHidden(next)
  }

  return (
    <div className="view">
      <div className="ck">
        <header>
          <div>
            <h1>Loose ends</h1>
            <p className="muted">Things that may want a second look. Nothing here stops you from doing anything.</p>
          </div>
          {hiddenCount > 0 && (
            <button className="btn quiet" aria-pressed={showHidden} onClick={() => setShowHidden(!showHidden)}>
              {showHidden ? 'Leave out hidden' : `Show hidden (${hiddenCount})`}
            </button>
          )}
        </header>

        {!shown.length && (
          <div className="empty">
            <CircleCheck size={34} color="var(--ok)" aria-hidden />
            <h2>No loose ends</h2>
            <p>{hiddenCount ? 'Everything else is hidden.' : 'Dates agree, links lead somewhere and every name has something behind it.'}</p>
          </div>
        )}

        {GROUPS.map((g) => {
          const list = shown.filter((f) => f.kind === g.kind)
          if (!list.length) return null
          const limit = limits[g.kind] ?? PAGE
          return (
            <section key={g.kind} className={`ck-group ck-${g.kind}`}>
              <h2>{g.title} <span className="chip">{list.length}</span></h2>
              <p className="muted">{g.about}</p>
              <ul>
                {list.slice(0, limit).map((f, i) => (
                  <Row key={f.id + i} world={world} finding={f} hidden={hidden.has(f.id)} onHide={() => toggleHidden(f.id)} />
                ))}
              </ul>
              {list.length > limit && (
                <button className="btn quiet" onClick={() => setLimits({ ...limits, [g.kind]: limit + 200 })}>
                  Show more ({list.length - limit} left)
                </button>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Row({ world, finding, hidden, onHide }: { world: World; finding: Finding; hidden: boolean; onHide: () => void }) {
  const first = world.entities[finding.entityIds[0]]
  function linkIt() {
    const page = world.entities[finding.entityIds[0]]
    const target = world.entities[finding.entityIds[1]]
    const next = linkify(page.doc, target.name, target.id)
    if (next === null) {
      toast(`Could not find a place to link ${target.name}. Open the page and link it there.`, 'info')
      return
    }
    change([{ op: 'doc.set', id: page.id, markdown: next }], `Linked ${target.name} in ${page.name}`, { expectDocRev: { [page.id]: page.docRev } })
  }
  return (
    <li className={hidden ? 'is-hidden' : undefined}>
      {first && <TypeIcon type={first.type} />}
      <span className="ck-text">{finding.text}</span>
      <span className="ck-actions">
        {finding.kind === 'link' && <button className="btn" onClick={linkIt}><Link2 size={14} /> Link it</button>}
        {first && <button className="btn" onClick={() => reveal(first.id)} aria-label={`Show ${first.name}`}><Eye size={14} /> Show</button>}
        <button className="btn quiet" onClick={onHide}>{hidden ? 'Unhide' : 'Hide'}</button>
      </span>
    </li>
  )
}
