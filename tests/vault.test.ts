import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Entity, World } from '../shared/types.ts'
import { validateWorld } from '../server/validate.ts'
import { WorldStore } from '../server/store.ts'
import { importVault, previewVault } from '../server/vault.ts'
import { clean, PNG, tmp } from './helpers.ts'

let dir = '', vault = '', store: WorldStore
beforeEach(() => { dir = tmp(); vault = path.join(dir, 'My world'); fs.mkdirSync(vault); store = new WorldStore(path.join(dir, 'data')) })
afterEach(() => clean(dir))

const write = (files: Record<string, string | Uint8Array>) => {
  for (const [p, data] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(vault, p)), { recursive: true })
    fs.writeFileSync(path.join(vault, p), data)
  }
}
const go = (types: Record<string, string> = {}) => {
  const r = importVault(store, vault, undefined, types)
  const w = store.get(r.world.id)
  expect(() => validateWorld(structuredClone(w))).not.toThrow()
  const e = (name: string, parent?: string): Entity => {
    const all = Object.values(w.entities).filter((x) => x.name === name && (!parent || w.entities[x.parentId!].name === parent))
    expect(all, name).toHaveLength(1)
    return all[0]
  }
  return { ...r, w, e }
}
const guesses = () => Object.fromEntries(previewVault(vault).entries.map((e) => [e.path, e.type]))
const links = (w: World) => Object.values(w.relations).map((r) => `${w.entities[r.from].name} ${r.kind} ${w.entities[r.to].name}`).sort()

describe('an Obsidian vault', () => {
  it('keeps its folders, and a folder note becomes the folder itself', () => {
    write({ 'Planets/Kessra/Kessra.md': '# Kessra\n\nRed and dry.', 'Planets/Kessra/Landfall.md': 'A town.', 'Planets/Vey.md': 'Green.', 'Planets/Vey/Harbour.md': 'x', 'Home.md': '[[Kessra]] [[Vey]]', '.obsidian/app.json': '{}', '.trash/Old.md': 'gone' })
    const { w, e, world } = go()
    expect(world.name).toBe('My world')
    expect(world.entities).toBe(6)
    expect(e('Kessra')).toMatchObject({ type: 'planet', doc: 'Red and dry.' })
    expect(e('Landfall').parentId).toBe(e('Kessra').id)
    expect(e('Harbour').parentId).toBe(e('Vey').id)
    expect(e('Vey').parentId).toBe(e('Planets').id)
    expect(e('Home').doc).toBe(`[Kessra](world:${e('Kessra').id}) [Vey](world:${e('Vey').id})`)
    expect(Object.keys(w.boards[e('Planets').id].items)).toHaveLength(2)
  })

  it('guesses types from properties, tags, folders and names, and takes corrections', () => {
    write({
      '01 - Characters/Ines.md': '', '01 - Characters/Rebels/Dov.md': '', '01 - Characters/Hull.md': '---\ntype: Starship\n---\n', 'Misc/Ashmere.md': 'a #planet/ocean', 'Misc/Low Lantern Station.md': '',
      'Misc/Chapter 1.md': '', 'Misc/Thoughts.md': '', 'Templates/Person.md': '{{title}}', '.obsidian/templates.json': '{"folder":"Templates"}', 'War.md': '',
    })
    expect(guesses()).toEqual({
      '01 - Characters': 'collection', '01 - Characters/Rebels': 'collection', '01 - Characters/Rebels/Dov.md': 'character', '01 - Characters/Hull.md': 'ship', '01 - Characters/Ines.md': 'character',
      Misc: 'collection', 'Misc/Ashmere.md': 'planet', 'Misc/Low Lantern Station.md': 'station', 'Misc/Chapter 1.md': 'chapter', 'Misc/Thoughts.md': 'note', Templates: '', 'Templates/Person.md': 'note', 'War.md': 'note',
    })
    const { w, e } = go({ 'Misc/Thoughts.md': 'faction', '01 - Characters/Rebels': '' })
    expect(e('Thoughts').type).toBe('faction')
    expect(Object.values(w.entities).map((x) => x.name)).not.toContain('Dov')
    expect(Object.values(w.entities).map((x) => x.name)).not.toContain('Person')
  })

  it('translates links the way Obsidian reads them', () => {
    write({
      'A/Kessra.md': 'near', 'B/Kessra.md': 'far', 'A/Note.md': [
        '[[Kessra]] [[B/Kessra|the other]] [[Kessra#Old City]] [[#Below]] [[Nowhere|somewhere]] [[Nobody]]',
        '| a |\n|---|\n| [[Kessra\\|red]] |',
        '[plain](Kessra.md) [spaces](<../Two words.md>) [coded](../Two%20words.md#part) [web](https://example.com/a_(b))',
        '`[[Kessra]]` stays', '```\n[[Kessra]] ==x== %%c%%\n```', 'Odd [[We [ird]] ones',
      ].join('\n\n'), 'Two words.md': 'x',
    })
    const { e, missing } = go()
    const near = e('Kessra', 'A').id, far = e('Kessra', 'B').id, two = e('Two words').id
    expect(e('Note').doc.split('\n\n')).toEqual([
      `[Kessra](world:${near}) [the other](world:${far}) [Kessra > Old City](world:${near}) Below somewhere Nobody`,
      `| a |\n|---|\n| [red](world:${near}) |`,
      `[plain](world:${near}) [spaces](world:${two}) [coded](world:${two}) [web](https://example.com/a_(b))`,
      '`[[Kessra]]` stays', '```\n[[Kessra]] ==x== %%c%%\n```', 'Odd [[We [ird]] ones',
    ])
    expect(missing).toEqual(['Nobody', 'Nowhere'])
  })

  it('brings pictures, and says which files it could not', () => {
    write({
      'img/map.png': PNG, 'img/Lone star.png': new Uint8Array([...PNG, 9]), 'img/fake.png': 'not a picture', 'img/doc.pdf': 'x', 'img/art.svg': '<svg/>',
      'Kessra.md': '![[map.png|300]]\n\nSee ![a map](img/map.png) and ![[fake.png]] and ![[doc.pdf]].', 'Vey.md': '---\ncover: "[[map.png]]"\n---\n![[map.png|The map]]', 'D.excalidraw.md': '---\nexcalidraw-plugin: parsed\n---\nxx',
    })
    const { w, e, left } = go()
    const file = e('Kessra').image!
    expect(fs.readFileSync(store.assetPath(w.id, file))).toEqual(Buffer.from(PNG))
    expect(e('Kessra').doc).toBe(`![map](asset:${file})\n\nSee ![a map](asset:${file}) and fake.png and doc.pdf.`)
    expect(e('Vey')).toMatchObject({ image: file, doc: `![The map](asset:${file})`, fields: {} })
    expect(Object.values(w.boards[e('Unused pictures').id].items).map((i) => i.text)).toEqual(['Lone star'])
    expect(left.map((l) => l.path).sort()).toEqual(['D.excalidraw.md', 'img/art.svg', 'img/doc.pdf', 'img/fake.png'])
  })

  it('copies embedded notes in as quotes, once and only the part asked for', () => {
    write({
      'Law.md': '# Law\n\nIntro ![[Note]]\n\n## Tides\n\nThe [[Law]] of tides.\n\n### Deep\n\nMore.\n\n## Other\n\nNo.\n\nA single rule. ^rule\n\nEnd.',
      'Note.md': 'Before\n\n![[Law#Tides]]\n\n![[Law#^rule]]\n\nInline ![[Law]] here.\n\n- ![[Law#^rule]]', 'Loop.md': '![[Loop2]]', 'Loop2.md': '![[Loop]]',
    })
    const { e } = go()
    const law = `(world:${e('Law').id})`
    expect(e('Note').doc).toContain(`> **[Law > Tides]${law}**\n>\n> The [Law]${law} of tides.\n>\n> ### Deep\n>\n> More.\n`)
    expect(e('Note').doc).toContain(`> **[Law]${law}**\n>\n> A single rule.\n`)
    expect(e('Note').doc).toContain(`Inline [Law]${law} here.`)
    expect(e('Loop').doc).toBe(`> **[Loop2](world:${e('Loop2').id})**\n>\n> [Loop](world:${e('Loop').id})`)
  })

  it('makes fields, dates, tags and connections out of properties', () => {
    write({
      'Characters/Ines.md': '---\ntype: character\naliases: [The Keeper, Ink]\ntags: [lamp, "#old/guard"]\nborn: 380\nstatus: canon\nsummary: Keeps the [[Lamp]].\nallies:\n  - "[[Dov]]"\nfaction: [[League]]\nfather: "[[Oro]]"\nEye colour: grey\nalive: true\nknows: "[[Dov]] and [[Ghost]]"\nempty:\n---\nText #seen #123 `#no`',
      'Characters/Dov.md': '---\nallies: ["[[Ines]]"]\n---', 'Characters/Oro.md': '', 'League.md': '---\nparent: "[[Lamp]]"\n---', 'Lamp.md': '---\nbad: [unclosed\n---\nLight', 'Empty.md': '---\n---\n',
    })
    const { w, e } = go()
    expect(e('Ines')).toMatchObject({ type: 'character', start: 380, status: 'canon', summary: 'Keeps the Lamp.', tags: ['lamp', 'old/guard', 'seen'], doc: 'Text #seen #123 `#no`' })
    expect(e('Ines').fields).toEqual({ 'Also called': 'The Keeper, Ink', 'Eye colour': 'grey', alive: 'yes', knows: 'Dov and Ghost' })
    expect(links(w)).toEqual(['Dov allied Ines', 'Ines knows Dov', 'Ines member League', 'League part of Lamp', 'Oro parent Ines'])
    expect(e('Lamp').doc).toBe('```yaml\nbad: [unclosed\n```\n\nLight')
  })

  it('translates the rest of Obsidian\'s Markdown', () => {
    write({ 'N.md': '\uFEFF> [!warning]- Do not land\r\n> Storms.\r\n\r\n> [!note]\r\n> x\r\n\r\n##### Small\r\n\r\n==bright== a == b, note[^1]\r\n\r\n[^1]: one\r\n\r\nShown %%hidden [[N]]%% end ^abc123\r\n\r\n%%\r\nA longer secret.\r\n%%\r\n\r\n<iframe src="https://example.com/v"></iframe>' })
    const { w, e } = go()
    expect(e('N').doc).toBe('> **Do not land**\n> Storms.\n\n> **Note**\n> x\n\n#### Small\n\n<u>bright</u> a == b, note\\[^1\\]\n\n\\[^1\\]: one\n\nShown  end\n\n\n[https://example.com/v](https://example.com/v)')
    expect(Object.values(w.boards[e('N').id].items).map((i) => i.text)).toEqual(['hidden N', 'A longer secret.'])
  })

  it('lays a canvas out as a board', () => {
    const node = (id: string, x: number, more: object) => ({ id, x, y: 10, width: 300, height: 200, ...more })
    write({
      'Kessra.md': 'Dry.', 'Vey.md': '', 'map.png': PNG, 'Broken.canvas': '{', 'Plan.canvas': JSON.stringify({
        nodes: [
          node('g', -50, { type: 'group', label: 'Act one', width: 900, height: 700, color: '6' }), node('a', 0, { type: 'file', file: 'Kessra.md' }), node('b', 400, { type: 'file', file: 'Vey.md' }),
          node('again', 1200, { type: 'file', file: 'Kessra.md' }), node('t', 800, { type: 'text', text: '**Who** lit [[Kessra|it]]?', color: '1' }), node('p', 1600, { type: 'file', file: 'map.png' }),
          node('u', 2000, { type: 'link', url: 'https://example.com' }), { id: 'bad', type: 'text' },
        ],
        edges: [{ id: '1', fromNode: 'a', toNode: 'b', label: 'at war with' }, { id: '2', fromNode: 't', toNode: 'a', label: 'asks' }, { id: '3', fromNode: 'a', toNode: 'nope' }],
      }),
    })
    const { w, e, left } = go()
    const board = w.boards[e('Plan').id]
    const items = Object.values(board.items).sort((a, b) => a.x - b.x)
    expect(items.map((i) => [i.kind, i.entityId ? w.entities[i.entityId].name : i.text, i.x])).toEqual([
      ['frame', 'Act one', -50], ['entity', 'Kessra', 0], ['entity', 'Vey', 400], ['note', 'Who lit it?', 800], ['note', 'Kessra', 1200], ['image', '', 1600], ['note', 'https://example.com', 2000],
    ])
    expect(items[1]).toMatchObject({ w: 300, h: 200, view: 'page' })
    expect(items[3].color).toBe('coral')
    expect(items[0]).toMatchObject({ z: 0, color: 'violet' })
    expect(Object.values(board.links).map((l) => l.label)).toEqual(['asks'])
    expect(links(w)).toEqual(['Kessra war Vey'])
    expect(left).toEqual([{ path: 'Broken.canvas', why: expect.stringContaining('damaged') }])
  })

  it('makes a book of a folder of chapters', () => {
    write({ 'Ashfall/Chapters/Chapter 10.md': 'j', 'Ashfall/Chapters/Chapter 2.md': 'b', 'Ashfall/Plan.md': 'x' })
    const { w, e } = go()
    expect(Object.values(w.folders).map((f) => f.name)).toEqual(['Ashfall'])
    expect([e('Chapter 2').shelf?.order, e('Chapter 10').shelf?.order, e('Plan').shelf]).toEqual([1, 2, undefined])
  })

  it('never touches the vault, and leaves nothing behind when it fails', () => {
    write({ 'A.md': 'x' })
    const before = fs.statSync(path.join(vault, 'A.md')).mtimeMs
    previewVault(vault); go()
    expect(fs.readdirSync(vault)).toEqual(['A.md'])
    expect(fs.statSync(path.join(vault, 'A.md')).mtimeMs).toBe(before)
    expect(() => importVault(store, vault, 'x'.repeat(201), {})).toThrow(/too long/)
    expect(() => importVault(store, vault, 'B', { 'A.md': 'world' })).toThrow(/not a type/)
    expect(() => importVault(store, vault, 'B', { 'A.md': 'y'.repeat(41) })).toThrow()
    expect(store.list()).toHaveLength(1)
    expect(fs.readdirSync(path.join(dir, 'data', 'worlds'))).toHaveLength(1)
    expect(() => previewVault('relative')).toThrow(/whole path/)
    expect(() => previewVault(path.join(dir, 'nope'))).toThrow(/no folder/)
    fs.mkdirSync(path.join(dir, 'empty'))
    expect(() => previewVault(`"${path.join(dir, 'empty')}"`)).toThrow(/no notes/)
  })

  it('copes with thousands of notes', () => {
    const files: Record<string, string> = {}
    for (let n = 0; n < 3000; n++) files[`${['Characters', 'Planets', 'Notes'][n % 3]}/Name ${n}.md`] = `Text about [[Name ${(n * 7) % 3000}]]. ${'Words and words. '.repeat(40)}`
    write(files)
    const t = performance.now()
    const { world } = go()
    console.log(`3000 notes imported in ${Math.round(performance.now() - t)} ms`)
    expect(world.entities).toBe(3003)
  }, 60_000)
})
