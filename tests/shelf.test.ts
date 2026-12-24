import { produce } from 'immer'
import { afterEach, describe, expect, it } from 'vitest'
import { applyOps, OpError, prepareOps } from '../shared/ops.ts'
import type { LooseOp } from '../shared/ops.ts'
import { pieceOps } from '../shared/piece.ts'
import { shelfTree } from '../shared/shelf.ts'
import type { ShelfNode } from '../shared/shelf.ts'
import { plain } from '../shared/text.ts'
import type { World } from '../shared/types.ts'
import { MyLibrary } from '../server/library.ts'
import { books } from '../server/pages.ts'
import { WorldStore } from '../server/store.ts'
import { validateWorld } from '../server/validate.ts'
import { add, AT, clean, fresh, PNG, run, tmp } from './helpers.ts'

const chapter = (id: string, name: string, parentId = 'root'): LooseOp => ({ op: 'entity.create', id, parentId, type: 'chapter', name, doc: `Text of ${name}.` })
const place = (id: string, parentId: string | null, before?: string): LooseOp => ({ op: 'shelf.place', id, parentId, before })
const draw = (w: World) => {
  const line = (n: ShelfNode): string => `${n.kind}:${n.name}${n.children.length ? `(${n.children.map(line).join(' ')})` : ''}`
  return shelfTree(w).map(line).join(' ')
}
const book = () => run(fresh(), [
  add('kessra', 'Kessra'), { op: 'folder.create', id: 'b', kind: 'book', name: 'B' }, { op: 'folder.create', id: 's', kind: 'section', name: 'S', parentId: 'b' },
  chapter('one', 'One', 'kessra'), chapter('two', 'Two'), chapter('three', 'Three'), place('one', 's'), place('two', 's'), place('three', 'two'),
])

describe('books', () => {
  it('order documents without moving them on the map', () => {
    let w = book()
    expect(draw(w)).toBe('book:B(section:S(chapter:One chapter:Two(subchapter:Three)))')
    expect(w.entities.one.parentId).toBe('kessra')
    w = run(w, [place('two', 's', 'one')])
    expect(draw(w)).toBe('book:B(section:S(chapter:Two(subchapter:Three) chapter:One))')
    w = run(w, [place('three', null)])
    expect(draw(w)).toBe('book:B(section:S(chapter:Two chapter:One)) page:Three')
    expect(w.entities.one.parentId).toBe('kessra')
  })
  it('list everything with writing in it, and nothing else', () => {
    const w = run(book(), [add('blank', 'Blank'), add('lore', 'Lore', 'root', { doc: 'Old songs.' })])
    expect(draw(w)).toMatch(/ page:Lore$/)
  })
  it('refuse to hold themselves, or to sit in a document', () => {
    const w = book()
    expect(() => run(w, [place('two', 'three')])).toThrow(/inside itself/)
    expect(() => run(w, [place('b', 's')])).toThrow(/inside itself/)
    expect(() => run(w, [place('s', 'one')])).toThrow(OpError)
    expect(() => run(w, [place('one', 's', 'three')])).toThrow(/not in that place/)
  })
  it('keep their documents when a folder goes, or a chapter is trashed', () => {
    const w = book()
    expect(draw(run(w, [{ op: 'folder.delete', id: 's' }]))).toBe('book:B(chapter:One chapter:Two(subchapter:Three))')
    const gone = run(w, [{ op: 'entity.delete', id: 'two' }])
    expect(draw(gone)).toBe('book:B(section:S(chapter:One chapter:Three))')
    expect(draw(run(gone, [{ op: 'entity.restore', id: 'two' }]))).toBe(draw(w))
    expect(draw(run(run(gone, [{ op: 'folder.delete', id: 's' }]), [{ op: 'entity.restore', id: 'two' }]))).toContain('chapter:Two(subchapter:Three)')
  })
  it('come out as one readable file, and survive validation', () => {
    const w = run(book(), [{ op: 'doc.set', id: 'one', markdown: 'On [Kessra](world:kessra).' }])
    expect(books(w).get('B.md')).toBe('# B\n\n## S\n\n### One\n\nOn Kessra.\n\n### Two\n\nText of Two.\n\n#### Three\n\nText of Three.\n')
    expect(validateWorld(structuredClone(w))).toEqual(w)
    const old = structuredClone(w) as any
    delete old.folders
    for (const e of Object.values<any>(old.entities)) delete e.shelf
    expect(validateWorld(old).folders).toEqual({})
    const looped = structuredClone(w)
    looped.folders.b.parentId = 's'
    expect(() => validateWorld(looped)).toThrow(/inside itself/)
  })
})

it('text for search and previews has no formatting tags', () => {
  expect(plain('A <u>quiet</u> <span style="font-family: Georgia; font-size: 14pt">sea</span>, 3 < 4')).toBe('A quiet sea, 3 < 4')
})

describe('on disk', () => {
  let dir = ''
  afterEach(() => clean(dir))
  const open = async () => {
    dir = tmp()
    const store = new WorldStore(dir)
    const a = (await store.create('A')).id, b = (await store.create('B')).id
    return { store, a, b }
  }

  it('typing in one document is one step to undo, until something else happens', async () => {
    const { store, a } = await open()
    const type = (markdown: string) => store.apply(a, { actor: 'you', label: 'Edited One', ops: [{ op: 'doc.set', id: 'one', markdown }] })
    store.apply(a, { actor: 'you', ops: [chapter('one', 'One')] })
    for (const t of ['a', 'ab', 'abc']) type(t)
    expect(store.history(a)).toHaveLength(2)
    store.apply(a, { actor: 'claude', ops: [{ op: 'doc.append', id: 'one', markdown: 'claude' }] })
    type('abc more')
    expect(store.history(a)).toHaveLength(4)
    store.undo(a, 'you'); store.undo(a, 'you')
    expect(store.get(a).entities.one.doc).toBe('abc')
    store.undo(a, 'you')
    expect(store.get(a).entities.one.doc).toBe('Text of One.')
    store.redo(a, 'you')
    expect(store.get(a).entities.one.doc).toBe('abc')
    // Typing after an undo starts a step of its own.
    type('abcd')
    store.undo(a, 'you')
    expect(store.get(a).entities.one.doc).toBe('abc')
  })

  it('my assets go from one world to another with everything inside them', async () => {
    const { store, a, b } = await open()
    const image = store.saveAsset(a, PNG).name
    store.apply(a, { actor: 'you', ops: [
      add('p', 'Kessra', 'root', { image, fields: { climate: 'dust' }, tags: ['home'] }), add('other', 'Elsewhere'),
      add('m', 'Moonlet', 'p', { x: 40, y: 60, view: 'card', doc: `Circles [Kessra](world:p), far from [Elsewhere](world:other). ![x](asset:${image})` }),
      add('n', 'City', 'p'), { op: 'relation.create', from: 'm', to: 'n', kind: 'trades' }, { op: 'relation.create', from: 'p', to: 'other', kind: 'war' },
      { op: 'item.create', boardId: 'p', item: { id: 'note', kind: 'note', text: 'Who built it?', color: 'coral', x: 300, y: 10, w: 210, h: 120 } },
      { op: 'item.create', boardId: 'p', item: { id: 'pic', kind: 'image', image, x: 600, y: 10 } },
      { op: 'item.create', boardId: 'n', item: { id: 'cut', kind: 'entity', entityId: 'm' } },
      { op: 'link.create', boardId: 'p', from: 'note', to: 'pic', label: 'see' },
    ] })
    const library = new MyLibrary(store)
    const saved = library.save(a, 'p')
    expect(saved.id).toBe('my-kessra')
    expect(library.save(a, 'p', 'Kessra').id).toBe('my-kessra-2')
    // Read again from disk, as after a restart, and used twice in the other world.
    const again = new MyLibrary(store)
    const lent = again.lend('my-kessra', b)
    for (const ref of ['top', 'top']) store.apply(b, { actor: 'you', ops: pieceOps(lent, store.get(b), 'root', { ref }) })
    const w = store.get(b)
    expect(() => validateWorld(structuredClone(w))).not.toThrow()
    const tops = Object.values(w.entities).filter((e) => e.name === 'Kessra')
    expect(tops).toHaveLength(2)
    const top = tops[0], moon = Object.values(w.entities).find((e) => e.name === 'Moonlet' && e.parentId === top.id)!
    expect(top).toMatchObject({ image, fields: { climate: 'dust' }, tags: ['home'] })
    expect(store.assetPath(b, image)).toBeTruthy()
    expect(moon.doc).toBe(`Circles [Kessra](world:${top.id}), far from Elsewhere. ![x](asset:${image})`)
    const items = Object.values(w.boards[top.id].items)
    expect(items.find((i) => i.entityId === moon.id)).toMatchObject({ x: 40, y: 60, view: 'card' })
    expect(items.find((i) => i.kind === 'note')).toMatchObject({ text: 'Who built it?', color: 'coral', w: 210, h: 120 })
    expect(Object.values(w.boards[top.id].links)).toHaveLength(1)
    expect(Object.values(w.relations).map((r) => r.kind)).toEqual(['trades', 'trades'])
    again.update('my-kessra', { removed: true })
    expect(again.list().map((x) => x.id)).toEqual(['my-kessra-2'])
    again.update('my-kessra', { removed: false, name: 'Kessra Prime' })
    expect(new MyLibrary(store).list().map((x) => x.name).sort()).toEqual(['Kessra', 'Kessra Prime'])
    expect(again.fromPicture(PNG, 'Gull', 'ship').entities['e-top']).toMatchObject({ type: 'ship', name: 'Gull', image })
    expect(() => again.save(a, 'root')).toThrow(/whole world/)
    expect(() => again.fromPicture(new Uint8Array([1, 2, 3]), 'x', 'ship')).toThrow()
  })
})

it('ops for books replay to the same world', () => {
  const ops = prepareOps([{ op: 'folder.create', ref: 'b', kind: 'book', name: 'B' }, { op: 'entity.create', ref: 'c', parentId: 'root', type: 'chapter', name: 'C' }, { op: 'shelf.place', id: '$c', parentId: '$b' }])
  const go = () => produce(fresh(), (d) => applyOps(d, ops, AT))
  expect(go()).toEqual(go())
  expect(draw(go())).toBe('book:B(chapter:C)')
})
