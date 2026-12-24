import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { ENTITY_TYPES } from '../../shared/entityTypes.ts'
import { sizeOf, topOf } from '../../shared/piece.ts'
import type { MyAsset } from '../../shared/piece.ts'
import { myPictureUrl } from '../api.ts'
import { ArtView } from '../art/Art.tsx'
import { usePlaced } from '../board/AddMenu.tsx'
import { useDismiss } from '../ui/parts.tsx'
import { addPicture, removeMine, renameMine } from './mine.ts'

export function MyAssets({ list, searching, use }: { list: MyAsset[]; searching: boolean; use: (a: MyAsset) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [chosen, setChosen] = useState<File[]>([])
  const [menu, setMenu] = useState<{ a: MyAsset; x: number; y: number } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  return (
    <section>
      <h3>My assets</h3>
      {!searching && (chosen.length
        ? <PictureForm files={chosen} done={() => setChosen([])} />
        : <button type="button" className="btn mine-add" onClick={() => file.current?.click()}><ImagePlus size={15} /> Add my own pictures</button>)}
      <input ref={file} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Pictures for my assets" onChange={(ev) => { setChosen([...(ev.target.files ?? [])]); ev.target.value = '' }} />
      <div className="assets">
        {list.map((a) => {
          const top = topOf(a), more = sizeOf(a) - 1
          return (
            <button key={a.id} type="button" className="asset" draggable={renaming !== a.id} title={`${top.summary || a.name}${more ? `\nComes with ${more} more inside.` : ''}\nRight-click to rename or remove.`}
              onDragStart={(ev) => { ev.dataTransfer.setData('polistar/asset', a.id); ev.dataTransfer.effectAllowed = 'copy' }}
              onContextMenu={(ev) => { ev.preventDefault(); setMenu({ a, x: ev.clientX, y: ev.clientY }) }}
              onClick={() => { if (renaming !== a.id) use(a) }}>
              <ArtView entity={{ ...top, name: a.name }} size={62} src={top.image && myPictureUrl(top.image)} />
              {renaming === a.id ? <Rename a={a} done={() => setRenaming(null)} /> : <span>{a.name}</span>}
              {more > 0 && <em>+{more}</em>}
            </button>
          )
        })}
      </div>
      {!list.length && !chosen.length && <p className="documents-hint">Nothing here yet. Select anything in a world and press "Save to Library" in its details, and you can use it again in every world.</p>}
      {menu && <AssetMenu {...menu} close={() => setMenu(null)} use={() => use(menu.a)} rename={() => setRenaming(menu.a.id)} />}
    </section>
  )
}

function Rename({ a, done }: { a: MyAsset; done: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { ref.current?.focus(); ref.current?.select() }, [])
  return <input ref={ref} className="row-edit" aria-label="Name" defaultValue={a.name} maxLength={200} onClick={(ev) => ev.stopPropagation()}
    onBlur={(ev) => { void renameMine(a, ev.target.value); done() }}
    onKeyDown={(ev) => { ev.stopPropagation(); if (ev.key === 'Enter') ev.currentTarget.blur(); if (ev.key === 'Escape') { ev.currentTarget.value = a.name; ev.currentTarget.blur() } }} />
}

function AssetMenu({ a, x, y, close, use, rename }: { a: MyAsset; x: number; y: number; close: () => void; use: () => void; rename: () => void }) {
  const { ref, style } = usePlaced(x, y)
  useDismiss(ref, close)
  return (
    <div ref={ref} style={style} className="menu" role="menu" aria-label={a.name}>
      <button type="button" onClick={() => { close(); use() }}><Plus size={15} />Add to this board</button>
      <button type="button" onClick={() => { close(); rename() }}><Pencil size={15} />Rename</button>
      <button type="button" onClick={() => { close(); void removeMine(a) }}><Trash2 size={15} />Remove from My assets</button>
    </div>
  )
}

function PictureForm({ files, done }: { files: File[]; done: () => void }) {
  const [names, setNames] = useState(() => files.map((f) => f.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim()))
  const [type, setType] = useState('planet')
  const [busy, setBusy] = useState(false)
  return (
    <form className="mine-form" onSubmit={async (ev) => {
      ev.preventDefault()
      setBusy(true)
      for (const [n, f] of files.entries()) await addPicture(f, names[n] || f.name, type)
      done()
    }}>
      {names.map((name, n) => <input key={n} className="input" aria-label={`Name of picture ${n + 1}`} value={name} maxLength={200} onChange={(ev) => setNames(names.map((x, i) => (i === n ? ev.target.value : x)))} />)}
      <label><span className="label">{files.length > 1 ? 'What are they?' : 'What is it?'}</span>
        <select className="input" value={type} onChange={(ev) => setType(ev.target.value)}>
          {ENTITY_TYPES.filter((t) => t.key !== 'world').map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
      </label>
      <div><button type="submit" className="btn primary" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button><button type="button" className="btn quiet" onClick={done}>Cancel</button></div>
    </form>
  )
}
