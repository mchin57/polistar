import { describe, expect, it } from 'vitest'
import { childrenOf } from '../shared/ops.ts'
import { copyOf, duplicateOps, pasteOps } from '../shared/piece.ts'
import { shelfSiblings } from '../shared/shelf.ts'
import { add, fresh, run } from './helpers.ts'

const names = (w: ReturnType<typeof fresh>, id = 'root') => childrenOf(w, id).map((e) => e.name)

describe('copying inside a world', () => {
  const world = () => run(fresh(), [
    add('a', 'Kessra'), add('b', 'Vey'), add('town', 'Landfall', 'a', { doc: 'Under [Kessra](world:a), far from [Vey](world:b).' }),
    { op: 'item.create', boardId: 'a', item: { kind: 'note', text: 'storms' } },
    { op: 'relation.create', from: 'town', to: 'a', kind: 'capital' },
  ])
  it('duplicates a thing with everything inside it, right after the original', () => {
    const w = run(world(), duplicateOps(world(), ['a']))
    expect(names(w)).toEqual(['Kessra', 'Kessra copy', 'Vey'])
    const copy = childrenOf(w, 'root')[1], town = childrenOf(w, copy.id)[0]
    expect(town.name).toBe('Landfall')
    // Inside the copy, links point at the copy; everything else stays as it was.
    expect(town.doc).toBe(`Under [Kessra](world:${copy.id}), far from [Vey](world:b).`)
    expect(Object.values(w.boards[copy.id].items).some((i) => i.text === 'storms')).toBe(true)
    expect(Object.values(w.relations).filter((r) => r.to === copy.id && r.from === town.id)).toHaveLength(1)
    expect(names(run(w, duplicateOps(w, ['a', 'b'])))).toEqual(['Kessra', 'Kessra copy 2', 'Kessra copy', 'Vey', 'Vey copy'])
  })
  it('pastes what was copied, also when the original is gone or it goes inside itself', () => {
    let w = world()
    const held = [copyOf(w, 'a')]
    w = run(w, [{ op: 'entity.delete', id: 'a' }])
    w = run(w, pasteOps(w, held, 'b'))
    expect(names(w, 'b')).toEqual(['Kessra'])
    const inner = world()
    expect(names(run(inner, pasteOps(inner, [copyOf(inner, 'a')], 'a')), 'a')).toEqual(['Landfall', 'Kessra'])
  })
  it('keeps a duplicated chapter in its book', () => {
    const w = run(fresh(), [
      { op: 'folder.create', id: 'f', kind: 'book', name: 'Ashfall' }, add('c1', 'One', 'root', { type: 'chapter' }), add('c2', 'Two', 'root', { type: 'chapter' }),
      { op: 'shelf.place', id: 'c1', parentId: 'f' }, { op: 'shelf.place', id: 'c2', parentId: 'f' },
    ])
    const out = run(w, duplicateOps(w, ['c1']))
    expect(shelfSiblings(out, 'f').map((id) => out.entities[id].name)).toEqual(['One', 'One copy', 'Two'])
  })
})
