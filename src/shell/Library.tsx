import { useMemo, useState } from 'react'
import { CATEGORIES, countNodes, LIBRARY } from '../../shared/library/index.ts'
import type { Asset } from '../../shared/library/types.ts'
import { defaultArt } from '../../shared/entityTypes.ts'
import { ArtView } from '../art/Art.tsx'
import { addAsset } from '../board/BoardView.tsx'
import { getState, openEntity } from '../store.ts'

const text = (a: Asset) => [a.node.name, a.category, a.node.summary, ...(a.node.tags ?? [])].join(' ').toLowerCase()

export function Library() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const groups = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return CATEGORIES.filter((c) => !cat || c === cat).map((c) => ({ c, list: LIBRARY.filter((a) => a.category === c && words.every((x) => text(a).includes(x))) })).filter((g) => g.list.length)
  }, [q, cat])
  const use = (a: Asset) => {
    if (getState().mode !== 'board') openEntity(getState().openId, 'board')
    addAsset(a.id, getState().openId)
  }
  return (
    <div className="library">
      <div className="library-find">
        <input className="input" type="search" placeholder="Search the library" aria-label="Search the library" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="library-list">
        {groups.map((g) => (
          <section key={g.c}>
            <h3>{g.c}</h3>
            <div className="assets">
              {g.list.map((a) => {
                const more = countNodes(a.node) - 1
                return (
                  <button key={a.id} type="button" className="asset" draggable title={a.node.summary + (more ? `\nComes with ${more} more inside.` : '')}
                    onDragStart={(e) => { e.dataTransfer.setData('orrery/asset', a.id); e.dataTransfer.effectAllowed = 'copy' }} onClick={() => use(a)}>
                    <ArtView entity={{ type: a.node.type, name: a.node.name, art: a.node.art ?? defaultArt(a.node.type, a.id) }} size={62} />
                    <span>{a.node.name}</span>
                    {more > 0 && <em>+{more}</em>}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
        {!groups.length && <p className="muted" style={{ padding: 16 }}>Nothing in the library matches that.</p>}
      </div>
    </div>
  )
}
