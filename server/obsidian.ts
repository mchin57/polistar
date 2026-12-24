/**
 * Turns the text of an Obsidian vault into the ops that build a world.
 * Nothing here touches the disk: vault.ts reads the files and saves the pictures.
 */
import { parse } from 'yaml'
import { entityType, RELATION_KINDS, relationKind } from '../shared/entityTypes.ts'
import { DEFAULT_SIZE } from '../shared/layout.ts'
import { newId } from '../shared/ops.ts'
import type { LooseOp } from '../shared/ops.ts'
import type { EntityView, NoteColor } from '../shared/types.ts'

export interface VaultFiles {
  name: string
  /** Paths use "/" and start at the vault's folder. */
  notes: Map<string, string>
  canvases: Map<string, string>
  /** Everything else: pictures and files Polistar cannot hold. */
  others: string[]
  /** The folder Obsidian keeps templates in, if it says so. */
  templates?: string
}

/** One thing the import would make. The person can change `type`; "" leaves it out, with all inside. */
export interface VaultEntry {
  path: string
  kind: 'folder' | 'note' | 'canvas' | 'pictures'
  name: string
  /** Path of the folder it is in; null at the top. */
  parent: string | null
  type: string
  /** What the type was guessed from. */
  why: string
}

export interface VaultPlan {
  entries: VaultEntry[]
  left: { path: string; why: string }[]
  /** Names that are linked to but have no note. */
  missing: string[]
  ops: LooseOp[]
}

export const PICTURES = ':pictures'
const IMAGE = /\.(png|jpe?g|webp|gif)$/i
const MAX_EMBED = 20_000

// ---------- guessing types ----------

const WORDS: Record<string, string> = {
  galaxy: 'galaxy', region: 'region', sector: 'region', quadrant: 'region', system: 'system', 'star system': 'system', 'solar system': 'system',
  star: 'star', sun: 'star', planet: 'planet', world: 'planet', moon: 'moon', nebula: 'phenomenon', anomaly: 'phenomenon', phenomenon: 'phenomenon',
  station: 'station', 'space station': 'station', outpost: 'station', city: 'settlement', town: 'settlement', village: 'settlement', settlement: 'settlement', colony: 'settlement',
  location: 'location', place: 'location', landmark: 'location', building: 'location', setting: 'location',
  empire: 'empire', nation: 'empire', country: 'empire', kingdom: 'empire', government: 'empire',
  faction: 'faction', organization: 'faction', organisation: 'faction', guild: 'faction', corporation: 'faction', company: 'faction', group: 'faction', clan: 'faction',
  economy: 'economy', currency: 'economy', market: 'economy',
  species: 'species', race: 'species', alien: 'species', creature: 'species', monster: 'species', animal: 'species',
  culture: 'culture', religion: 'culture', language: 'culture', character: 'character', npc: 'character', pc: 'character', person: 'character', protagonist: 'character', antagonist: 'character', villain: 'character',
  ship: 'ship', starship: 'ship', spaceship: 'ship', vessel: 'ship', vehicle: 'ship', technology: 'technology', tech: 'technology',
  artifact: 'artifact', artefact: 'artifact', item: 'artifact', object: 'artifact', relic: 'artifact', weapon: 'artifact',
  era: 'era', age: 'era', epoch: 'era', period: 'era', event: 'event', battle: 'event', war: 'event', story: 'story', plot: 'story', arc: 'story', quest: 'story', storyline: 'story', scene: 'scene', chapter: 'chapter', note: 'note', page: 'note',
}
const PLURALS: Record<string, string> = { people: 'character', nebulae: 'phenomenon', phenomena: 'phenomenon', species: 'species' }
for (const [w, type] of Object.entries(WORDS)) {
  PLURALS[/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|x|ch)$/.test(w) ? w + 'es' : w + 's'] ??= type
}
/** Last words that say what a single thing is: "Low Lantern Station". */
const ENDINGS = /\b(city|town|village|colony|outpost|station|empire|kingdom|nebula|galaxy|guild|corporation|clan|war)$/

const own = <T>(o: Record<string, T>, k: string): T | undefined => (Object.hasOwn(o, k) ? o[k] : undefined)
const words = (s: string) => s.normalize('NFC').toLowerCase().replace(/[_-]+/g, ' ').replace(/^[^\p{L}]+/u, '').replace(/\s+/g, ' ').trim()
const wordType = (s: string): string | undefined => { const w = words(s); return own(WORDS, w) ?? own(PLURALS, w) }
/** "Characters", "03 Minor characters": a folder that sorts things of one kind. */
const sorts = (name: string): string | undefined => wordType(name) ?? own(PLURALS, words(name).split(' ').at(-1)!)
const named = (name: string): string | undefined => {
  const w = words(name)
  if (/^(chapter|prologue|epilogue|interlude)\b/.test(w)) return 'chapter'
  if (/^scene\b/.test(w)) return 'scene'
  const end = ENDINGS.exec(w)
  return end && w !== end[1] ? WORDS[end[1]] : undefined
}

// ---------- properties ----------

type Props = Record<string, unknown>
interface Note { path: string; body: string; props: Props; tags: string[] }

const flatten = (v: unknown): unknown[] => (Array.isArray(v) ? v : [v])
/** YAML reads an unquoted [[Link]] as a list in a list. */
const asText = (v: unknown): string => {
  if (v === null || v === undefined) return ''
  if (v === true) return 'yes'
  if (v === false) return 'no'
  if (Array.isArray(v)) return v.length === 1 && Array.isArray(v[0]) && v[0].length === 1 ? `[[${asText(v[0][0])}]]` : v.map((x) => (Array.isArray(x) ? `[[${x.map(asText).join(', ')}]]` : asText(x))).filter(Boolean).join(', ')
  if (typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k}: ${asText(x)}`).join('; ')
  return String(v).trim()
}

function readNote(path: string, raw: string): Note {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const front = /^---[ \t]*\n([\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(text)
  let props: Props = {}
  let body = text
  if (front) {
    try {
      const v: unknown = parse(front[1] ?? '', { schema: 'core', logLevel: 'error', uniqueKeys: false })
      if (v === null || (typeof v === 'object' && !Array.isArray(v))) { props = (v as Props) ?? {}; body = text.slice(front[0].length) }
    } catch { /* not readable as properties: it stays in the text */ body = '```yaml\n' + (front[1] ?? '') + '```\n\n' + text.slice(front[0].length) }
  }
  const tags: string[] = []
  for (const [k, v] of Object.entries(props)) if (/^tags?$/i.test(k)) tags.push(...flatten(v).flatMap((t) => (typeof t === 'string' ? t.split(/[,\s]+/) : [asText(t)])))
  const prose = body.replace(/(`{3,}|~{3,})[\s\S]*?(\1|$)/g, ' ').replace(/`[^`\n]*`/g, ' ').replace(/\[\[[^\]]*\]\]|\]\([^)]*\)|https?:\/\/\S+/g, ' ')
  for (const m of prose.matchAll(/(?<=^|\s)#([\p{L}\p{N}_/-]*[\p{L}_][\p{L}\p{N}_/-]*)/gu)) tags.push(m[1])
  return { path, body: body.trim(), props, tags: [...new Set(tags.map((t) => t.replace(/^#/, '').slice(0, 60)).filter(Boolean))] }
}

/** How a property that links to another note reads as a connection. True: the other way round. */
const LINKS: Record<string, [string, boolean?]> = {
  ally: ['allied'], allies: ['allied'], enemy: ['rival'], enemies: ['rival'], rivals: ['rival'],
  faction: ['member'], factions: ['member'], organization: ['member'], organisation: ['member'], affiliation: ['member'], affiliations: ['member'], members: ['member', true],
  leader: ['leads', true], leaders: ['leads', true], ruler: ['rules', true], rulers: ['rules', true],
  father: ['parent', true], mother: ['parent', true], parents: ['parent', true], child: ['parent'], children: ['parent'], son: ['parent'], daughter: ['parent'],
  spouse: ['loves'], partner: ['loves'], lover: ['loves'], home: ['from'], homeworld: ['from'], origin: ['from'], birthplace: ['from'],
  location: ['based'], base: ['based'], 'located in': ['based'], owner: ['owns', true], creator: ['created', true],
  participants: ['involves'], characters: ['involves'], related: ['related'], 'see also': ['related'],
}
function linkKind(said: string): [string, boolean] {
  const w = words(said)
  const l = own(LINKS, w)
  if (l) return [l[0], !!l[1]]
  for (const k of RELATION_KINDS) {
    if (w === k.key || w === k.label) return [k.key, false]
    if (w === k.reverse) return [k.key, true]
  }
  return [said.trim().slice(0, 60) || 'related', false]
}

const START = /^(start|began|begins|born|founded|established|year|date)$/
const END = /^(end|ended|ends|died|destroyed|dissolved)$/
const COVER = /^(image|cover|banner|portrait|picture|thumbnail|avatar)$/
const SUMMARY = /^(summary|description|synopsis|tagline)$/

// ---------- finding what a link means ----------

const fold = (s: string) => s.normalize('NFC').toLowerCase()
const base = (p: string) => p.slice(p.lastIndexOf('/') + 1)
const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '')
const stem = (p: string) => base(p).replace(/\.(md|canvas)$/i, '')
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare

/** Finds files the way Obsidian does: by name, or by the end of the path when names repeat. */
function finder(paths: string[]): (link: string, from: string) => string | undefined {
  const exact = new Map(paths.map((p) => [fold(p), p]))
  const byName = new Map<string, string[]>()
  for (const p of paths) byName.set(fold(base(p)), [...(byName.get(fold(base(p))) ?? []), p])
  const one = (want: string, from: string): string | undefined => {
    if (/^\.{1,2}\//.test(want)) {
      const parts = dirOf(from).split('/').filter(Boolean)
      for (const s of want.split('/')) { if (s === '..') parts.pop(); else if (s !== '.') parts.push(s) }
      return exact.get(fold(parts.join('/')))
    }
    const w = fold(want.replace(/^\//, ''))
    const near = exact.get(fold(dirOf(from) ? `${dirOf(from)}/` : '') + w)
    if (near) return near
    const whole = exact.get(w)
    if (whole) return whole
    return (byName.get(base(w)) ?? []).filter((p) => fold(p) === w || fold(p).endsWith('/' + w))
      .sort((a, b) => a.split('/').length - b.split('/').length || natural(a, b))[0]
  }
  return (link, from) => {
    const l = link.trim()
    if (!l) return undefined
    return one(l + '.md', from) ?? one(l, from)
  }
}

// ---------- the plan ----------

const COLORS: Record<string, NoteColor> = { 1: 'coral', 2: 'coral', 3: 'yellow', 4: 'green', 5: 'blue', 6: 'violet' }
const escapeText = (s: string) => s.replace(/[\\[\]*`]/g, '\\$&').replace(/\s*\n\s*/g, ' ')
const cut = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + '…' : s)

/**
 * `types` holds the person's choices by path. `picture` saves one picture and gives its asset name,
 * or null if it cannot be used.
 */
export function planVault(v: VaultFiles, types: Record<string, string> = {}, picture: (path: string) => string | null = () => 'preview.png'): VaultPlan {
  const left: VaultPlan['left'] = []
  const missing = new Map<string, string>()

  const notes = new Map<string, Note>()
  for (const [p, raw] of v.notes) {
    const n = readNote(p, raw)
    if ('excalidraw-plugin' in n.props) left.push({ path: p, why: 'An Excalidraw drawing, which only that plugin can read' })
    else notes.set(p, n)
  }

  // Folders that hold any note or canvas, and the note that describes each one.
  const folders = new Set<string>()
  for (const p of [...notes.keys(), ...v.canvases.keys()]) for (let d = dirOf(p); d; d = dirOf(d)) folders.add(d)
  const paths = new Map([...notes.keys()].map((p) => [fold(p), p]))
  const noteOf = new Map<string, Note>()
  const folderOf = new Map<string, string>()
  for (const d of folders) {
    const p = paths.get(fold(`${d}/${base(d)}.md`)) ?? paths.get(fold(`${d}.md`))
    if (p) { noteOf.set(d, notes.get(p)!); folderOf.set(p, d) }
  }

  // ----- one entry for each thing, in reading order, with a guessed type -----
  const entries: VaultEntry[] = []
  const inside = new Map<string, { path: string; kind: 'folder' | 'note' | 'canvas' }[]>()
  const put = (path: string, kind: 'folder' | 'note' | 'canvas') => inside.set(dirOf(path), [...(inside.get(dirOf(path)) ?? []), { path, kind }])
  for (const d of folders) put(d, 'folder')
  for (const p of notes.keys()) if (!folderOf.has(p)) put(p, 'note')
  for (const p of v.canvases.keys()) put(p, 'canvas')

  const guess = (n: Note | undefined, name: string, sorted?: { type: string; by: string }): [string, string] => {
    for (const [k, x] of Object.entries(n?.props ?? {})) {
      if (!/^(type|kind|category)$/i.test(k)) continue
      for (const one of flatten(x)) { const t = wordType(asText(one).replace(/[[\]]/g, '')); if (t) return [t, `property “${k}”`] }
    }
    for (const tag of n?.tags ?? []) for (const part of tag.split('/')) { const t = wordType(part); if (t && t !== 'note') return [t, `tag #${tag}`] }
    if (sorted) return [sorted.type, `folder “${sorted.by}”`]
    const t = named(name)
    return t ? [t, 'its name'] : ['note', '']
  }
  const walk = (dir: string, sorted?: { type: string; by: string }) => {
    const rank = { folder: 0, canvas: 1, note: 2 }
    const list = (inside.get(dir) ?? []).sort((a, b) => rank[a.kind] - rank[b.kind] || natural(a.path, b.path))
    for (const { path, kind } of list) {
      const name = kind === 'folder' ? base(path) : stem(path)
      const n = kind === 'folder' ? noteOf.get(path) : notes.get(path)
      let type = 'collection', why = ''
      let next = sorted
      if (kind === 'folder') {
        const by = sorts(name)
        if (by) next = { type: by, by: name }
        if (n && !by) {
          // A described folder is the thing itself, so what is inside is no longer "one of the planets".
          [type, why] = guess(n, name, sorted)
          next = undefined
        } else if (!by && named(name)) { type = named(name)!; why = 'its name'; next = undefined }
      } else if (kind === 'note') [type, why] = guess(n, name, sorted)
      if (v.templates && fold(path) === fold(v.templates)) { type = ''; why = 'your templates folder' }
      const mine = own(types, path)
      entries.push({ path, kind, name, parent: dir || null, type: mine ?? type, why })
      if (kind === 'folder') walk(path, next)
    }
  }
  walk('')

  // ----- which of them come along, and under which id -----
  const byPath = new Map(entries.map((e) => [e.path, e]))
  const ids = new Map<string, string>()
  const live = (e: VaultEntry): boolean => e.type !== '' && (e.parent === null || ids.has(e.parent))
  for (const e of entries) if (live(e)) ids.set(e.path, newId('e'))
  for (const [p, d] of folderOf) if (ids.has(d)) ids.set(p, ids.get(d)!)
  const shown = entries.filter((e) => ids.has(e.path))
  const nameOf = (path: string) => byPath.get(folderOf.get(path) ?? path)?.name ?? stem(path)

  const find = finder([...notes.keys(), ...v.canvases.keys(), ...v.others])
  const saved = new Map<string, string | null>()
  const pictureName = (path: string): string | null => {
    if (!saved.has(path)) saved.set(path, picture(path))
    return saved.get(path)!
  }

  // ----- text -----
  const link = (label: string, path: string) => `[${escapeText(label)}](world:${ids.get(path)})`
  /** The part of a note after "#": a heading's section, or a block. */
  const section = (body: string, part: string): string => {
    const lines = body.split('\n')
    if (part.startsWith('^')) {
      const at = lines.findIndex((l) => l.trimEnd().endsWith(part))
      if (at < 0) return ''
      let from = lines[at].trim() === part ? at - 1 : at
      while (from >= 0 && !lines[from].trim()) from--
      let to = from
      if (!/^\s*([-*+]|\d+\.)\s/.test(lines[Math.max(from, 0)])) while (from > 0 && lines[from - 1].trim()) from--
      return lines.slice(Math.max(from, 0), ++to).join('\n')
    }
    const norm = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const want = norm(part.split('#').at(-1)!)
    const at = lines.findIndex((l) => /^#{1,6}\s/.test(l) && norm(l) === want)
    if (at < 0) return ''
    const level = /^#+/.exec(lines[at])![0].length
    const end = lines.findIndex((l, n) => n > at && /^#{1,6}\s/.test(l) && /^#+/.exec(l)![0].length <= level)
    return lines.slice(at + 1, end < 0 ? undefined : end).join('\n').trim()
  }

  /** One [[link]] or ![[embed]]. `alone`: it has the line to itself. */
  const wiki = (inner: string, from: string, embed: boolean, alone: boolean, depth: number): string => {
    const [target, ...more] = inner.split(/\\?\|/)
    const alias = more.at(-1)?.trim()
    const hash = target.indexOf('#')
    const file = (hash < 0 ? target : target.slice(0, hash)).trim()
    const part = hash < 0 ? '' : target.slice(hash + 1).trim()
    if (!file) return escapeText(alias || part.replace(/^\^.*/, '').replace(/#/g, ' > '))
    const path = find(file, from)
    const size = alias !== undefined && /^\d+(x\d+)?$/.test(alias)
    if (path && ids.has(path)) {
      const label = `${nameOf(path)}${part && !part.startsWith('^') ? ` > ${part.replace(/#/g, ' > ')}` : ''}`
      const n = notes.get(path)
      if (embed && alone && !depth && n) {
        const text = part ? section(n.body, part) : n.body
        if (text && text.length <= MAX_EMBED) return `**${link(alias && !size ? alias : label, path)}**\n\n${convert({ ...n, body: text }, 1).text}`.split('\n').map((l) => `> ${l}`.trimEnd()).join('\n')
      }
      return link(alias && !size ? alias : label, path)
    }
    if (path && IMAGE.test(path)) {
      const name = embed ? pictureName(path) : null
      return name ? `![${alias && !size ? escapeText(alias) : escapeText(stem(path).replace(IMAGE, ''))}](asset:${name})` : escapeText(alias && !size ? alias : base(path))
    }
    if (!path && !depth) missing.set(fold(file), base(file))
    return escapeText(alias && !size ? alias : path ? stem(path) : base(target).replace(/#/g, ' > '))
  }

  function convert(n: Note, depth = 0): { text: string; comments: string[] } {
    const code: string[] = []
    const keep = (s: string) => `\u0000${code.push(s) - 1}\u0000`
    const comments: string[] = []
    let t = n.body.replace(/\u0000/g, '')
      .replace(/^([ \t>]*)(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*?\n)??[ \t>]*\2[`~]*[ \t]*$/gm, keep)
      .replace(/(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g, keep)
    t = t.replace(/%%([\s\S]*?)%%/g, (_, c: string) => { if (c.trim()) comments.push(restore(c.trim())); return '' })
      .replace(/^([ \t]*>?[ \t]*)?!\[\[([^[\]\n]+)\]\][ \t]*$/gm, (_, lead: string | undefined, x: string) => {
        const out = wiki(x, n.path, true, true, depth)
        const pad = lead ?? ''
        return out.startsWith('> ') ? (pad.includes('>') ? out.replace(/^/gm, '> ') : `\n${out}\n`) : pad + out
      })
      .replace(/!\[\[([^[\]\n]+)\]\]/g, (_, x: string) => wiki(x, n.path, true, false, depth))
      .replace(/\[\[([^[\]\n]+)\]\]/g, (_, x: string) => wiki(x, n.path, false, false, depth))
      // Ordinary Markdown links and pictures that point inside the vault.
      .replace(/(!?)\[((?:\\.|[^\]\\\n])*)\]\((<[^>\n]+>|[^()\s]+(?:\([^()\s]*\)[^()\s]*)*)(?:\s+"[^"\n]*")?\)/g, (all, bang: string, label: string, to: string) => {
        const url = to.replace(/^<|>$/g, '')
        if (/^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(url)) return url.startsWith('#') ? label : all
        let clean = url
        try { clean = decodeURIComponent(url) } catch { /* a stray % */ }
        const path = find(clean.split('#')[0], n.path)
        const [text, size] = label.split(/\\?\|/)
        if (path && ids.has(path)) return `[${text || escapeText(nameOf(path))}](world:${ids.get(path)})`
        const name = bang && path && IMAGE.test(path) ? pictureName(path) : null
        if (name) return `![${size === undefined && /^\d+$/.test(text) ? '' : text}](asset:${name})`
        if (!path) missing.set(fold(clean), base(clean))
        return text || escapeText(base(clean))
      })
      .replace(/^([ \t]*(?:>[ \t]*)+)\[!([\w-]+)[^\]\n]*\][+-]?[ \t]*(.*)$/gm, (_, q: string, kind: string, title: string) => `${q}**${title.trim() || kind[0].toUpperCase() + kind.slice(1).toLowerCase()}**`)
      .replace(/<iframe\b[^>]*\bsrc="(https?:[^"]+)"[^>]*>(?:\s*<\/iframe>)?/gi, '[$1]($1)')
      .replace(/==(?=\S)([^=\n]+?)(?<=\S)==/g, '<u>$1</u>')
      .replace(/\[\^([^\]\s]+)\]/g, '\\[^$1\\]')
      .replace(/^#{5,6}(?=\s)/gm, '####')
      .replace(/[ \t]+\^[A-Za-z0-9-]+[ \t]*$/gm, '')
      .replace(/^\^[A-Za-z0-9-]+[ \t]*$/gm, '')
    function restore(s: string): string { return s.replace(/\u0000(\d+)\u0000/g, (_, i) => code[Number(i)]) }
    t = restore(t).replace(/\n{4,}/g, '\n\n\n').trim()
    // The page already shows its name above the text.
    const h1 = /^# +(.+?)[ \t]*#*(?:\n+|$)/.exec(t)
    if (!depth && h1 && fold(h1[1]) === fold(nameOf(n.path))) t = t.slice(h1[0].length)
    return { text: t, comments }
  }
  /** For sticky notes, labels and fields, which hold plain text. */
  const flat = (s: string) => s
    .replace(/%%[\s\S]*?%%/g, '')
    .replace(/!?\[\[([^[\]\n]+)\]\]/g, (_, x: string) => { const [to, ...a] = x.split(/\\?\|/); return a.at(-1)?.trim() || base(to.trim()).replace(/\.md$/i, '').replace(/#\^?/g, ' > ') })
    .replace(/!?\[([^\]\n]*)\]\(([^)\n]*)\)/g, (_, a: string, b: string) => (/^https?:/.test(b) && a !== b ? `${a} (${b})` : a || b))
    .replace(/^#{1,6}\s+/gm, '').replace(/(\*\*|__|==|~~)(?=\S)(.+?)\1/g, '$2').trim()

  // ----- connections -----
  const relations: LooseOp[] = []
  const known = new Set<string>()
  const connect = (a: string, b: string, kind: string, note = '') => {
    if (a === b) return
    const k = relationKind(kind)
    const key = `${a} ${b} ${kind}`
    if (known.has(key) || (k.label === k.reverse && known.has(`${b} ${a} ${kind}`))) return
    known.add(key)
    relations.push({ op: 'relation.create', from: a, to: b, kind, note: cut(note, 2000) })
  }

  // ----- things -----
  const creates: LooseOp[] = []
  const items: LooseOp[] = []
  const shelf: LooseOp[] = []
  const spots = layout(shown, ids)
  for (const e of shown) {
    if (e.kind === 'canvas') {
      creates.push({ op: 'entity.create', id: ids.get(e.path)!, parentId: e.parent ? ids.get(e.parent)! : 'root', type: e.type, name: cut(e.name, 200), ...spots.get(e.path) })
      continue
    }
    const id = ids.get(e.path)!
    const n = e.kind === 'folder' ? noteOf.get(e.path) : notes.get(e.path)
    const { text, comments } = n ? convert(n) : { text: '', comments: [] }
    const fields: Record<string, string> = {}
    let doc = text
    let summary = '', status: 'idea' | 'draft' | 'canon' = text ? 'draft' : 'idea'
    let image: string | undefined, start: number | undefined, end: number | undefined
    const template = entityType(e.type).fields
    for (const [key, value] of Object.entries(n?.props ?? {})) {
      const k = words(key)
      const said = asText(value)
      if (!said || /^(tags?|cssclass(es)?|publish)$/.test(k)) continue
      if (COVER.test(k)) {
        const to = /^!?\[\[([^\]|#]+)/.exec(said)?.[1] ?? /\]\(<?([^)>]+)>?\)/.exec(said)?.[1] ?? said
        const path = find(to, n!.path)
        const name = path && IMAGE.test(path) ? pictureName(path) : null
        if (name) { image ??= name; continue }
      }
      if (/^(type|kind|category)$/.test(k) && [e.type, entityType(e.type).label.toLowerCase()].includes(words(said))) continue
      if (k === 'status' && /^(idea|draft|canon)$/i.test(said)) { status = said.toLowerCase() as typeof status; continue }
      if (START.test(k) && start === undefined && /^-?\d+$/.test(said)) { start = Number(said); continue }
      if (END.test(k) && end === undefined && /^-?\d+$/.test(said)) { end = Number(said); continue }
      if (SUMMARY.test(k) && !summary && flat(said).length <= 2000) { summary = flat(said); continue }

      const links = [...said.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)].map((m) => ({ name: m[1], path: find(m[1], n!.path) }))
      let all = links.length > 0 && !said.replace(/!?\[\[[^\]]*\]\]/g, '').replace(/[,;\s]/g, '')
      for (const l of links) {
        const to = l.path && ids.get(l.path)
        if (!to) { all = false; if (!l.path) missing.set(fold(l.name), base(l.name)); continue }
        let [kind, back] = linkKind(key)
        // "parent" is family between people, but usually means "part of" for anything else.
        if (kind === 'parent' && !(e.type === 'character' && byPath.get(folderOf.get(l.path!) ?? l.path!)?.type === 'character')) { kind = back || k === 'parent' ? 'part of' : 'contains'; back = false }
        if (back) connect(to, id, kind)
        else connect(id, to, kind)
      }
      if (all) continue
      const label = k === 'aliases' || k === 'alias' ? 'Also called' : template.find((f) => f.key === k || f.label.toLowerCase() === k)?.key ?? cut(key.trim(), 80)
      if (label && flat(said).length <= 5000) fields[label] = flat(said)
      else doc += `${doc ? '\n\n' : ''}**${escapeText(key)}**\n\n${flat(said)}`
    }
    // A picture at the very top of a note is what the note is about.
    image ??= /^!\[[^\]]*\]\(asset:([a-z0-9-]+\.\w+)\)/.exec(doc)?.[1]
    if (doc.length > 2_000_000) { left.push({ path: n!.path, why: 'Only its first two million characters fit on a page' }); doc = doc.slice(0, 2_000_000) }
    creates.push({
      op: 'entity.create', id, parentId: e.parent ? ids.get(e.parent)! : 'root', type: e.type, name: cut(e.name, 200),
      summary, status, fields, tags: n?.tags ?? [], doc, ...(image && { image }), ...(start !== undefined && { start }), ...(end !== undefined && { end }), ...spots.get(e.path),
    })
    // What Obsidian hides from readers becomes a sticky note, so that it is not lost.
    for (const c of comments) items.push({ op: 'item.create', boardId: id, item: { kind: 'note', color: 'yellow', text: cut(flat(c), 20_000) } })
  }

  // ----- canvases -----
  for (const e of shown) {
    if (e.kind !== 'canvas') continue
    const boardId = ids.get(e.path)!
    let data: { nodes?: any[]; edges?: any[] }
    try { data = JSON.parse(v.canvases.get(e.path)!.trim() || '{}') } catch { left.push({ path: e.path, why: 'The canvas file is damaged, so its board is empty' }); continue }
    const at = new Map<string, { item: string; entity?: string }>()
    const used = new Set<string>()
    for (const c of Array.isArray(data.nodes) ? data.nodes : []) {
      if (![c?.x, c?.y, c?.width, c?.height].every(Number.isFinite)) continue
      const id = newId('i')
      const box = { x: c.x, y: c.y, w: Math.max(40, c.width), h: Math.max(32, c.height) }
      const color = COLORS[c.color] ?? 'white'
      const path = c.type === 'file' ? find(String(c.file ?? ''), e.path) : undefined
      const to = path && ids.get(path)
      const name = path && !to && IMAGE.test(path) ? pictureName(path) : null
      if (to && to !== boardId && !used.has(to)) {
        used.add(to)
        const reads = !!notes.get(path)?.body
        items.push({ op: 'item.create', boardId, item: { id, kind: 'entity', entityId: to, x: c.x, y: c.y, view: reads ? 'page' : 'card' } })
        if (reads) items.push({ op: 'item.update', boardId, id, patch: { w: Math.max(200, c.width), h: Math.max(160, c.height) } })
        at.set(c.id, { item: id, entity: to })
        continue
      }
      if (c.type === 'group') items.push({ op: 'item.create', boardId, item: { id, kind: 'frame', color, text: cut(String(c.label ?? ''), 20_000), ...box } })
      else if (name) items.push({ op: 'item.create', boardId, item: { id, kind: 'image', image: name, ...box } })
      else {
        const text = c.type === 'text' ? flat(String(c.text ?? '')) : c.type === 'link' ? String(c.url ?? '') : `${path ? nameOf(path) : base(String(c.file ?? ''))}${c.subpath ? ` ${c.subpath}` : ''}`
        items.push({ op: 'item.create', boardId, item: { id, kind: 'note', color, text: cut(text, 20_000), ...box } })
      }
      at.set(c.id, { item: id })
    }
    for (const l of Array.isArray(data.edges) ? data.edges : []) {
      const a = at.get(l?.fromNode), b = at.get(l?.toNode)
      if (!a || !b || a === b) continue
      const label = flat(String(l.label ?? ''))
      if (a.entity && b.entity) {
        const [kind, back] = label.length <= 60 ? linkKind(label) : ['related', false]
        connect(back ? b.entity : a.entity, back ? a.entity : b.entity, kind, label.length > 60 ? label : '')
      } else items.push({ op: 'link.create', boardId, from: a.item, to: b.item, label: cut(label, 200) })
    }
  }

  // ----- a folder of chapters is a book, in the order of the file names -----
  for (const f of shown) {
    const chapters = f.kind === 'folder' ? shown.filter((e) => e.parent === f.path && e.kind === 'note' && e.type === 'chapter') : []
    if (chapters.length < 2) continue
    const book = newId('f')
    // "Chapters" says nothing as a title; what it is in does.
    const name = sorts(f.name) === 'chapter' ? (f.parent ? base(f.parent) : v.name) : f.name
    shelf.push({ op: 'folder.create', id: book, kind: 'book', name: cut(name, 200) })
    for (const c of chapters) shelf.push({ op: 'shelf.place', id: ids.get(c.path)!, parentId: book })
  }

  // ----- pictures no note shows -----
  const spare = v.others.filter((p) => IMAGE.test(p) && !saved.has(p) && !(v.templates && fold(p).startsWith(fold(v.templates) + '/'))).sort(natural)
  if (spare.length) {
    const type = own(types, PICTURES) ?? 'collection'
    entries.push({ path: PICTURES, kind: 'pictures', name: 'Unused pictures', parent: null, type, why: `${spare.length} that no note shows` })
    if (type) {
      const id = newId('e')
      creates.push({ op: 'entity.create', id, parentId: 'root', type, name: 'Unused pictures', summary: 'Pictures from the vault that no note shows.' })
      const wide = Math.max(4, Math.ceil(Math.sqrt(spare.length)))
      let n = 0
      for (const p of spare) {
        const image = pictureName(p)
        if (image) { items.push({ op: 'item.create', boardId: id, item: { kind: 'image', image, text: stem(p).replace(IMAGE, ''), x: (n % wide) * 360, y: Math.floor(n / wide) * 280, w: 320, h: 220 } }); n++ }
      }
    }
  }
  for (const p of v.others) if (!IMAGE.test(p)) left.push({ path: p, why: /\.base$/i.test(p) ? 'An Obsidian database view' : 'Polistar holds text and PNG, JPG, WEBP or GIF pictures only' })

  return { entries, left: left.sort((a, b) => natural(a.path, b.path)), missing: [...missing.values()].sort(natural), ops: [...creates, ...items, ...relations, ...shelf] }
}

/** Rows of cards on each board, in the same order as in the vault. */
function layout(shown: VaultEntry[], ids: Map<string, string>): Map<string, { x: number; y: number; view: EntityView }> {
  const out = new Map<string, { x: number; y: number; view: EntityView }>()
  const groups = new Map<string, VaultEntry[]>()
  for (const e of shown) groups.set(e.parent ? ids.get(e.parent)! : 'root', [...(groups.get(e.parent ? ids.get(e.parent)! : 'root') ?? []), e])
  for (const list of groups.values()) {
    const width = Math.max(1300, Math.ceil(Math.sqrt(list.length)) * 380)
    let x = 0, y = 0, tall = 0
    for (const e of list) {
      const usual = e.kind === 'canvas' ? 'card' : entityType(e.type).view
      const view = usual === 'page' && list.length > 12 ? 'card' : usual
      const { w, h } = DEFAULT_SIZE[view]
      if (x && x + w > width) { x = 0; y += tall + 70; tall = 0 }
      out.set(e.path, { x, y, view })
      x += w + 70
      tall = Math.max(tall, h)
    }
  }
  return out
}
