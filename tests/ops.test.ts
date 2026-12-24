import { describe, expect, it } from 'vitest'
import { childrenOf, homeItem, isTrashed, OpError, prepareOps } from '../shared/ops.ts'
import type { LooseOp } from '../shared/ops.ts'
import { add, AT, fresh, run } from './helpers.ts'

const base = () => run(fresh(), [add('a', 'Alpha'), add('b', 'Beta'), add('c', 'Core', 'a')])

describe('prepareOps', () => {
  it('resolves refs, including forward ones and links in documents', () => {
    const ops = prepareOps([
      { op: 'entity.create', ref: 'x', parentId: 'root', type: 'planet', name: 'X', doc: 'See [Y](world:$y).' },
      { op: 'relation.create', from: '$x', to: '$y', kind: 'allied' },
      { op: 'entity.create', ref: 'y', parentId: '$x', type: 'moon', name: 'Y' },
    ]) as any[]
    expect(ops[0].doc).toBe(`See [Y](world:${ops[2].id}).`)
    expect(ops[1].to).toBe(ops[2].id)
    expect(ops[2].parentId).toBe(ops[0].id)
  })
  it('rejects unknown and repeated refs', () => {
    expect(() => prepareOps([{ op: 'entity.delete', id: '$nope' }])).toThrow(OpError)
    expect(() => prepareOps([add('a', 'A', 'root', { ref: 'r' }), add('b', 'B', 'root', { ref: 'r' })])).toThrow(/twice/)
  })
  it('replays to the same world', () => {
    const ops = prepareOps([
      { op: 'entity.create', ref: 'x', parentId: 'root', type: 'planet', name: 'X' },
      { op: 'item.create', boardId: '$x', item: { kind: 'note', text: 'hi' } },
    ])
    const again = prepareOps(ops)
    expect(again).toEqual(ops)
    expect(run(fresh(), ops)).toEqual(run(fresh(), ops))
  })
})

describe('every op', () => {
  it('works', () => {
    let w = base()
    w = run(w, [
      { op: 'entity.update', id: 'a', patch: { name: 'Aleph', summary: 's', fields: { climate: 'cold' }, tags: ['t', 't'], start: 3 } },
      { op: 'entity.update', id: 'a', patch: { fields: { climate: null }, start: null } },
      { op: 'doc.set', id: 'a', markdown: 'one' },
      { op: 'doc.append', id: 'a', markdown: 'two' },
      { op: 'item.create', ref: 'n', boardId: 'root', item: { kind: 'note', text: 'note' } },
      { op: 'item.update', boardId: 'root', id: '$n', patch: { x: 900, color: 'blue' } },
      { op: 'link.create', ref: 'l', boardId: 'root', from: '$n', to: homeItem(w, 'a')!.id },
      { op: 'link.update', boardId: 'root', id: '$l', label: 'see' },
      { op: 'relation.create', ref: 'r', from: 'a', to: 'b', kind: 'war', start: 1 },
      { op: 'relation.update', id: '$r', patch: { kind: 'allied', start: null, note: 'peace' } },
      { op: 'board.update', boardId: 'a', image: 'abc.png' },
      { op: 'board.update', boardId: 'a', background: 'grid' },
      { op: 'world.update', name: 'Renamed', calendar: { suffix: 'AE', now: 9, eras: [{ id: '', name: 'Dawn', start: 0 }] } },
    ])
    expect(w.entities.a).toMatchObject({ name: 'Aleph', tags: ['t'], fields: {}, doc: 'one\n\ntwo', docRev: 2 })
    expect(Object.values(w.relations)[0]).toMatchObject({ kind: 'allied', note: 'peace' })
    expect(w.name).toBe('Renamed')
    expect(w.entities.root.name).toBe('Renamed')
    const note = Object.values(w.boards.root.items).find((i) => i.kind === 'note')!
    const link = Object.values(w.boards.root.links)[0]
    w = run(w, [
      { op: 'link.delete', boardId: 'root', id: link.id },
      { op: 'item.delete', boardId: 'root', id: note.id },
      { op: 'relation.delete', id: Object.keys(w.relations)[0] },
    ])
    expect([Object.keys(w.boards.root.links), Object.keys(w.relations)]).toEqual([[], []])
  })

  it('refuses bad input', () => {
    const w = base()
    const bad: LooseOp[] = [
      add('a', 'Again'),
      add('z', '  '),
      add('z', 'Z', 'missing'),
      { op: 'entity.delete', id: 'root' },
      { op: 'entity.move', id: 'a', parentId: 'c' },
      { op: 'entity.move', id: 'a', parentId: 'a' },
      { op: 'entity.restore', id: 'a' },
      { op: 'entity.purge', id: 'a' },
      { op: 'item.delete', boardId: 'root', id: homeItem(w, 'a')!.id },
      { op: 'relation.create', from: 'a', to: 'a', kind: 'allied' },
      { op: 'board.update', boardId: 'a', image: '../x.png' },
      { op: 'nonsense' } as any,
    ]
    for (const op of bad) expect(() => run(w, [op]), JSON.stringify(op)).toThrow(OpError)
  })
})

describe('move, restore and purge', () => {
  it('moves the card with the entity and turns a shortcut into it', () => {
    let w = base()
    w = run(w, [{ op: 'item.create', ref: 's', boardId: 'b', item: { kind: 'entity', entityId: 'c' } }])
    w = run(w, [{ op: 'entity.move', id: 'c', parentId: 'b' }])
    expect(Object.values(w.boards.a.items)).toEqual([])
    expect(Object.values(w.boards.b.items).filter((i) => i.entityId === 'c')).toHaveLength(1)
    expect(childrenOf(w, 'b').map((e) => e.id)).toEqual(['c'])
  })
  it('restores to the top level when the old home is in the trash', () => {
    let w = run(base(), [{ op: 'entity.delete', id: 'c' }])
    w = run(w, [{ op: 'entity.delete', id: 'a' }])
    w = run(w, [{ op: 'entity.restore', id: 'c' }])
    expect(w.entities.c.parentId).toBe('root')
    expect(homeItem(w, 'c')).toBeDefined()
    expect(Object.values(w.boards.a.items)).toEqual([])
    expect(isTrashed(w, 'c')).toBe(false)
  })
  it('purges a branch with its cards, shortcuts and connections', () => {
    let w = run(base(), [
      { op: 'item.create', boardId: 'b', item: { kind: 'entity', entityId: 'c' } },
      { op: 'relation.create', from: 'c', to: 'b', kind: 'allied' },
      { op: 'entity.delete', id: 'a' },
    ])
    w = run(w, [{ op: 'entity.purge', id: 'a' }], AT)
    expect(Object.keys(w.entities).sort()).toEqual(['b', 'root'])
    expect([Object.keys(w.boards.b.items), Object.keys(w.relations)]).toEqual([[], []])
  })
})
