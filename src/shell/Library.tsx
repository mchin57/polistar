import { useMemo, useState } from 'react'
import { CATEGORIES, countNodes, LIBRARY } from '../../shared/library/index.ts'
import type { Asset } from '../../shared/library/types.ts'
import { defaultArt } from '../../shared/entityTypes.ts'
import { ArtView } from '../art/Art.tsx'
import { addAsset } from '../board/BoardView.tsx'
import { getState, openEntity } from '../store.ts'
import { Plus } from 'lucide-react'
import { RowMenu } from './RowMenu.tsx'
import { topOf } from '../../shared/piece.ts'
import { MyAssets } from './MyAssets.tsx'
import { useMine } from './mine.ts'

const text = (a: Asset) => [a.node.name, a.category, a.node.summary, ...(a.node.tags ?? [])].join(' ').toLowerCase()

export function Library() {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [menu, setMenu] = useState<{ a: Asset; x: number; y: number } | null>(null)
  const mine = useMine()
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const ours = mine.filter((a) => { const e = topOf(a), t = [a.name, e.type, e.summary, ...e.tags].join(' ').toLowerCase(); return words.every((x) => t.includes(x)) })
  const showMine = (!cat || cat === 'mine') && (!words.length || ours.length > 0)
  const groups = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return CATEGORIES.filter((c) => !cat || c === cat).map((c) => ({ c, list: LIBRARY.filter((a) => a.category === c && words.every((x) => text(a).includes(x))) })).filter((g) => g.list.length)
  }, [q, cat])
  const use = (a: { id: string }) => {
    if (getState().mode !== 'board') openEntity(getState().openId, 'board')
    addAsset(a.id, getState().openId)
  }
  return (
    <div className="library">
      <div className="library-find">
        <input className="input" type="search" placeholder="Search the library" aria-label="Search the library" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          <option value="mine">My assets</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="library-list">
        {showMine && <MyAssets list={ours} searching={words.length > 0} use={use} />}
        {groups.map((g) => (
          <section key={g.c}>
            <h3>{g.c}</h3>
            <div className="assets">
              {g.list.map((a) => {
                const more = countNodes(a.node) - 1
                return (
                  <button key={a.id} type="button" className="asset" draggable title={a.node.summary + (more ? `\nComes with ${more} more inside.` : '')}
                    onDragStart={(e) => { e.dataTransfer.setData('polistar/asset', a.id); e.dataTransfer.effectAllowed = 'copy' }} onClick={() => use(a)}
                    onContextMenu={(e) => { e.preventDefault(); setMenu({ a, x: e.clientX, y: e.clientY }) }}>
                    <ArtView entity={{ type: a.node.type, name: a.node.name, art: a.node.art ?? defaultArt(a.node.type, a.id) }} size={62} />
                    <span>{a.node.name}</span>
                    {more > 0 && <em>+{more}</em>}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
        {!groups.length && !showMine && <p className="muted" style={{ padding: 16 }}>Nothing in the library matches that.</p>}
      </div>
      {menu && <RowMenu label={menu.a.node.name} x={menu.x} y={menu.y} close={() => setMenu(null)} items={[{ icon: <Plus size={15} />, label: 'Add to this board', run: () => use(menu.a) }]} />}
    </div>
  )
}
