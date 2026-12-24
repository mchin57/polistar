import { describe, expect, it } from 'vitest'
import { runChecks } from '../shared/checks.ts'
import { backlinks, findEntity, linkedIds, plain, search } from '../shared/text.ts'
import { add, fresh, run } from './helpers.ts'

const world = () => run(fresh(), [
  add('meridian', 'Meridian', 'root', { type: 'system', start: 100 }),
  add('kessra', 'Kessra', 'meridian', { summary: 'A desert world', doc: 'Home of **glass** and [Vey](world:vey).' }),
  add('vey', 'Vey', 'root'),
  add('vey2', 'Vey', 'meridian'),
])

describe('text', () => {
  it('reads links and strips Markdown', () => {
    const w = world()
    expect(linkedIds(w.entities.kessra.doc)).toEqual(['vey'])
    expect(plain(w.entities.kessra.doc)).toBe('Home of glass and Vey.')
    expect(backlinks(w, 'vey').map((e) => e.id)).toEqual(['kessra'])
  })
  it('finds by id, name and path, and lists the choices', () => {
    const w = world()
    expect(findEntity(w, 'kessra').id).toBe('kessra')
    expect(findEntity(w, 'KESS').id).toBe('kessra')
    expect(findEntity(w, 'Meridian/Vey').id).toBe('vey2')
    expect(() => findEntity(w, 'Ve')).toThrow(/fits 2 things/)
    expect(() => findEntity(w, 'zzz')).toThrow(/Nothing/)
  })
  it('searches names and documents, skipping the trash', () => {
    const w = world()
    expect(search(w, 'glass')[0].entity.id).toBe('kessra')
    expect(search(w, 'desert kessra')).toHaveLength(1)
    expect(search(run(w, [{ op: 'entity.delete', id: 'kessra' }]), 'glass')).toEqual([])
  })
})

describe('checks', () => {
  it('reports contradictions, broken links and mentions', () => {
    const w = run(world(), [
      { op: 'entity.update', id: 'vey', patch: { start: 10, end: 5 } },
      { op: 'relation.create', from: 'vey', to: 'meridian', kind: 'war' },
      { op: 'relation.create', from: 'vey', to: 'meridian', kind: 'allied' },
      { op: 'doc.set', id: 'vey', markdown: 'Near Meridian, and [gone](world:nothing).' },
    ])
    const ids = runChecks(w).map((f) => f.id)
    expect(ids).toContain('span:vey')
    expect(ids.some((i) => i.startsWith('warally:'))).toBe(true)
    expect(ids).toContain('link:vey:nothing')
    expect(ids).toContain('mention:vey:meridian')
  })
})
