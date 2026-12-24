import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { WorldStore } from '../server/store.ts'
import { safeName } from '../server/pages.ts'
import { add, clean, PNG, tmp } from './helpers.ts'

let dir: string
let store: WorldStore
beforeEach(() => { dir = tmp(); store = new WorldStore(dir) })
afterEach(() => { store.flush(); clean(dir) })

const file = (...p: string[]) => path.join(dir, 'worlds', ...p)
const reopen = () => { store.flush(); return (store = new WorldStore(dir)) }

async function seeded(): Promise<string> {
  const { id } = await store.create('My World', 'blank')
  store.apply(id, {
    actor: 'you', label: 'Add', ops: [
      add('a', 'Alpha', 'root', { doc: 'See [Beta](world:b).', summary: 'first' }),
      add('b', 'Beta', 'a'),
      { op: 'item.create', boardId: 'a', item: { kind: 'note', text: 'remember' } },
      { op: 'relation.create', from: 'a', to: 'b', kind: 'rules' },
    ],
  })
  return id
}

describe('store', () => {
  it('gives worlds distinct ids and lists them despite a broken folder', async () => {
    expect((await store.create('My World')).id).toBe('my-world')
    expect((await store.create('My World')).id).toBe('my-world-2')
    expect((await store.create('CON')).id).toBe('con-world')
    fs.mkdirSync(file('broken'))
    fs.writeFileSync(file('broken', 'world.json'), '{nope')
    expect(reopen().list().map((w) => w.id).sort()).toEqual(['con-world', 'my-world', 'my-world-2'])
    expect(() => store.get('broken')).toThrow(/could not be read/)
  })

  it('keeps documents in files and survives a restart', async () => {
    const id = await seeded()
    const before = store.get(id)
    reopen()
    expect(store.get(id)).toEqual(before)
    expect(fs.readFileSync(file(id, 'docs', 'a.md'), 'utf8')).toBe('See [Beta](world:b).')
    expect(JSON.parse(fs.readFileSync(file(id, 'world.json'), 'utf8')).entities.a.doc).toBe('')
    fs.rmSync(file(id, 'docs', 'a.md'))
    expect(reopen().get(id).entities.a.doc).toBe('')
  })

  it('undoes and redoes, also after a restart, and keeps docRev rising', async () => {
    const id = await seeded()
    store.apply(id, { actor: 'claude', label: 'Write', ops: [{ op: 'doc.set', id: 'a', markdown: 'new' }] })
    reopen()
    expect(store.undo(id, 'you').label).toBe('Write')
    expect(store.get(id).entities.a).toMatchObject({ doc: 'See [Beta](world:b).', docRev: 2 })
    expect(store.history(id).map((h) => h.undone)).toEqual([true, false])
    reopen()
    store.redo(id, 'you')
    expect(store.get(id).entities.a).toMatchObject({ doc: 'new', docRev: 3 })
    store.undo(id, 'you')
    store.apply(id, { actor: 'you', ops: [{ op: 'entity.update', id: 'a', patch: { summary: 'z' } }] })
    expect(() => store.redo(id, 'you')).toThrow(/nothing to redo/)
    expect(store.get(id).rev).toBe(6)
  })

  it('removes the page file of a purged entity and brings it back on undo', async () => {
    const id = await seeded()
    store.flush()
    store.apply(id, { actor: 'you', ops: [{ op: 'entity.delete', id: 'a' }, { op: 'entity.purge', id: 'a' }] })
    store.flush()
    expect(fs.existsSync(file(id, 'docs', 'a.md'))).toBe(false)
    store.undo(id, 'you')
    store.flush()
    expect(fs.readFileSync(file(id, 'docs', 'a.md'), 'utf8')).toContain('Beta')
  })

  it('backs up and moves deleted worlds to the trash', async () => {
    const id = await seeded()
    reopen()
    fs.rmSync(file(id, 'backups'), { recursive: true, force: true })
    reopen().apply(id, { actor: 'you', ops: [{ op: 'entity.update', id: 'a', patch: { summary: 'q' } }] })
    store.flush()
    const [zip] = fs.readdirSync(file(id, 'backups'))
    expect(Object.keys(unzipSync(fs.readFileSync(file(id, 'backups', zip))))).toContain('docs/a.md')
    store.remove(id)
    expect(store.list()).toEqual([])
    expect(fs.readdirSync(path.join(dir, 'trash'))).toHaveLength(1)
  })

  it('round trips through export and import', async () => {
    const id = await seeded()
    const { name } = store.saveAsset(id, PNG)
    store.apply(id, { actor: 'you', ops: [{ op: 'entity.update', id: 'a', patch: { image: name } }] })
    const zip = store.export(id)
    const files = unzipSync(zip)
    const page = strFromU8(files['pages/Alpha/Alpha.md'])
    expect(page).toContain('[Beta](Beta.md)')
    expect(page).toContain('remember')
    expect(page).toContain('rules [Beta](Beta.md)')
    const copy = store.import(zip)
    expect(copy.id).toBe(`${id}-2`)
    expect({ ...store.get(copy.id), id }).toEqual(store.get(id))
    expect(fs.existsSync(store.assetPath(copy.id, name))).toBe(true)
  })

  it('refuses unsafe or damaged zips', async () => {
    const id = await seeded()
    const world = () => JSON.parse(strFromU8(unzipSync(store.export(id))['world.json']))
    const zip = (w: unknown, extra: Record<string, Uint8Array> = {}) => zipSync({ 'world.json': strToU8(JSON.stringify(w)), ...extra })
    for (const name of ['../evil.txt', 'assets/../../evil.png', '/abs.txt', 'C:/x.txt', 'a\\b.txt']) {
      expect(() => store.import(zip(world(), { [name]: PNG })), name).toThrow(/unsafe/)
    }
    const cycle = world(); cycle.entities.a.parentId = 'b'
    expect(() => store.import(zip(cycle))).toThrow(/inside itself/)
    const orphan = world(); orphan.entities.b.parentId = 'ghost'
    expect(() => store.import(zip(orphan))).toThrow(/parent/)
    const noBoard = world(); delete noBoard.boards.b
    expect(() => store.import(zip(noBoard))).toThrow(/no board/)
    const noRoot = world(); noRoot.rootId = 'ghost'
    expect(() => store.import(zip(noRoot))).toThrow(/root/)
    expect(() => store.import(zip(world(), { 'assets/x.png': strToU8('not a picture') }))).toThrow(/picture/)
    expect(() => store.import(strToU8('hello'))).toThrow(/zip/)
    expect(store.list()).toHaveLength(1)
  })

  it('refuses a zip that claims to be enormous', () => {
    // Deflate cannot grow more than about 1032 times (fflate refuses that itself), so the entry has to be sizeable.
    const zip = zipSync({ 'world.json': randomBytes(700_000) })
    const view = new DataView(zip.buffer, zip.byteOffset)
    for (let i = 0; i < zip.length - 4; i++) if (view.getUint32(i, true) === 0x02014b50) view.setUint32(i + 24, 600 * 1024 * 1024, true)
    expect(() => store.import(zip)).toThrow(/too large/)
  })

  it('makes file names Windows accepts', () => {
    expect(safeName('a/b:c?')).toBe('a b c')
    expect(safeName('nul')).toBe('_nul')
    expect(safeName('Dots...')).toBe('Dots')
    expect(safeName('..')).toBe('Untitled')
    expect(safeName('x'.repeat(300))).toHaveLength(60)
  })
})
