import { describe, expect, it } from 'vitest'
import { runChecks } from '../shared/checks.ts'
import { assetOps, countNodes, CATEGORIES, LIBRARY } from '../shared/library/index.ts'
import { exampleOps } from '../shared/library/example.ts'
import type { World } from '../shared/types.ts'
import { fresh, run } from './helpers.ts'

/** Cards that belong to things (not notes or frames) must not sit on top of each other. */
function overlaps(w: World): string[] {
  const out: string[] = []
  for (const e of Object.values(w.entities)) {
    const cards = Object.values(w.boards[e.id].items).filter((i) => i.kind === 'entity')
    cards.forEach((a, n) => cards.slice(n + 1).forEach((b) => {
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out.push(`${e.name}: ${a.id} / ${b.id}`)
    }))
  }
  return out
}
const broken = (w: World) => runChecks(w).filter((f) => f.kind === 'broken' || f.kind === 'contradiction')

describe('starter library', () => {
  it('has unique ids and known categories', () => {
    expect(new Set(LIBRARY.map((a) => a.id)).size).toBe(LIBRARY.length)
    for (const a of LIBRARY) expect(CATEGORIES).toContain(a.category)
  })
  it.each(LIBRARY.map((a) => [a.id, a] as const))('%s goes into a world cleanly, twice', (_id, a) => {
    const w = run(run(fresh(), assetOps(a, 'root')), assetOps(a, 'root'))
    expect(Object.keys(w.entities).length).toBe(1 + 2 * countNodes(a.node))
    expect(overlaps(w)).toEqual([])
    expect(broken(w)).toEqual([])
  })
})

it('the example world has its two deliberate contradictions and nothing else wrong', () => {
  const w = run(fresh(), exampleOps())
  expect(broken(w).map((f) => f.kind)).toEqual(['contradiction', 'contradiction'])
  expect(overlaps(w)).toEqual([])
})
