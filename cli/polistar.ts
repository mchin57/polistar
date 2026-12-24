/**
 * The command line Claude uses. Everything goes through the running server
 * (started here if needed), so the person sees each change as it happens.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { runChecks, yearText } from '../shared/checks.ts'
import { ENTITY_TYPES, entityType, RELATION_KINDS, relationKind } from '../shared/entityTypes.ts'
import { assetOps, countNodes, LIBRARY } from '../shared/library/index.ts'
import type { AssetNode } from '../shared/library/types.ts'
import type { VaultPreview } from '../server/vault.ts'
import { copyOf, duplicateOps, pasteOps, pieceOps, sizeOf, topOf } from '../shared/piece.ts'
import type { MyAsset } from '../shared/piece.ts'
import { shelfPath, shelfTree } from '../shared/shelf.ts'
import type { ShelfNode } from '../shared/shelf.ts'
import { childrenOf, homeItem, isTrashed, newId, pathOf, subtreeIds } from '../shared/ops.ts'
import type { LooseOp } from '../shared/ops.ts'
import { backlinks, findEntity, search } from '../shared/text.ts'
import type { Entity, HistoryEntry, ViewState, World, WorldInfo } from '../shared/types.ts'

const root = path.join(import.meta.dirname, '..')
const dataDir = path.resolve(process.env.POLISTAR_DATA || path.join(root, 'data'))

const HELP: Record<string, string> = {
  status: 'status  —  server address, open world, what the person is looking at and has selected',
  worlds: 'worlds  —  list worlds',
  'new-world': 'new-world <name> [--example]',
  tree: 'tree [entity] [--depth n]',
  show: 'show <entity>  —  fields, path, children, connections, board items, backlinks, document',
  search: 'search <words>',
  types: 'types [key]  —  entity types, their fields, and connection kinds',
  library: 'library [query]  —  ready-made assets; the user\'s own come first and start with "my-"',
  'library-show': 'library-show <asset-id>',
  add: 'add <type> <name> [--in entity] [--summary s] [--status idea|draft|canon] [--field key=value ...] [--tag t ...]\n    [--start n] [--end n] [--doc text | --doc-file path] [--x n --y n] [--view card|token|page]\n    [--under book, section or document]  puts it in reading order there; use with type chapter.\n    Without --in it goes at the top level of the world.',
  'save-asset': 'save-asset <entity> [--name n]  —  copy a thing, with everything inside it, to My assets for use in any world',
  'picture-asset': 'picture-asset <image file> [--name n] [--type planet]  —  make one of My assets from a picture alone',
  'remove-asset': 'remove-asset <my-asset-id>',
  books: 'books  —  every document in reading order: books, sections, chapters, subchapters',
  'new-book': 'new-book <name>',
  'new-section': 'new-section <name> --under <book or section>',
  place: 'place <document, book or section> (--under <book, section or document> | --loose) [--before <one already there>]\n    Changes reading order only. Under a book it is a chapter, under a document a subchapter. "move" changes its place on the map.',
  'rename-book': 'rename-book <book or section> <new name>',
  'remove-book': 'remove-book <book or section>  —  its documents are kept',
  use: 'use <asset-id> [--in entity] [--name n] [--x n --y n]  —  put a library asset into the world',
  set: 'set <entity> [--name n] [--type t] [same options as add]\n    --field key=   removes a field. --tag replaces all tags (--tag "" clears). --start "" or --end "" removes a date.',
  eras: 'eras  —  the named stretches of history along the top of the timeline',
  era: 'era <name> [--start n] [--end n|none] [--name new]  —  add an era, or change the one with that name',
  'remove-era': 'remove-era <name>',
  move: 'move <entity> <new parent> [--x n --y n]',
  copy: 'copy <entity> [--into e]  —  a copy with everything inside it, next to the original or inside another entity',
  delete: 'delete <entity>  —  to the trash, with everything inside it',
  restore: 'restore <entity>  —  back out of the trash',
  doc: 'doc <entity> [--set text | --append text | --file path | --append-file path] [--rev n]\n    No option prints the document. A path of "-" reads stdin. --rev is the docRev you read; replacing fails if the page moved on.',
  note: 'note <entity whose board> <text> [--color yellow|coral|green|blue|violet|white] [--x n --y n]',
  relate: 'relate <a> <kind> <b> [--note s] [--start n] [--end n]  —  reads "a <kind> b"; see types for kinds',
  unrelate: 'unrelate <relation id>',
  apply: 'apply <file.json|-> [--label s]  —  a list of ops, or {label, ops}. Creates may carry "ref"; "$ref" points at it.',
  check: 'check  —  contradictions, broken links and unfinished things',
  undo: 'undo  —  undo the newest change, whoever made it',
  redo: 'redo',
  history: 'history [--limit n]',
  goto: 'goto <entity> [--mode board|document]  —  move the person\'s screen there',
  upload: 'upload <image file>  —  prints the asset name',
  export: 'export <out.zip>',
  vaults: 'vaults  —  Obsidian vaults on this computer',
  'import-vault': 'import-vault <folder> [--name n] [--dry-run] [--types file.json|-]\n    Makes a new world from an Obsidian vault, which is only read. --dry-run lists what each note would become.\n    --types corrects the guesses: {"path in the vault": "type"}; "" leaves something out, with all inside it.',
  help: 'help [command]',
}
const COMMON = 'Every command takes --world <id|name> and --json. Changing commands take --label "what you did".\nEntities can be given as id, name, or path such as "Meridian/Kessra".'

/** Options each command takes besides --world, --json, --help. */
const EDIT = ['summary', 'status', 'field', 'tag', 'start', 'end', 'doc', 'doc-file', 'x', 'y', 'view', 'label']
const ALLOWED: Record<string, string[]> = {
  status: [], worlds: [], 'new-world': ['example'], tree: ['depth'], show: [], search: [], types: [], library: [], 'library-show': [],
  'save-asset': ['name'], copy: ['into', 'label'], eras: [], era: ['start', 'end', 'name', 'label'], 'remove-era': ['label'], 'picture-asset': ['name', 'type'], 'remove-asset': [], books: [], 'new-book': ['label'], 'new-section': ['under', 'label'],
  place: ['under', 'loose', 'before', 'label'], 'rename-book': ['label'], 'remove-book': ['label'],
  vaults: [], 'import-vault': ['name', 'dry-run', 'types'],
  add: [...EDIT, 'in', 'under'], use: ['in', 'name', 'x', 'y', 'label'], set: [...EDIT, 'name', 'type'], move: ['x', 'y', 'label'],
  delete: ['label'], restore: ['label'], doc: ['set', 'append', 'file', 'append-file', 'rev', 'label'],
  note: ['color', 'x', 'y', 'label'], relate: ['note', 'start', 'end', 'label'], unrelate: ['label'], apply: ['label'],
  check: [], undo: [], redo: [], history: ['limit'], goto: ['mode'], upload: [], export: [], help: [],
}
const FLAGS = new Set(['json', 'example', 'help', 'loose', 'dry-run'])

class Fail extends Error {}

interface Args { rest: string[]; opts: Map<string, string[]> }

function parse(argv: string[]): Args {
  const rest: string[] = []
  const opts = new Map<string, string[]>()
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--') { rest.push(...argv.slice(i + 1)); break }
    if (!a.startsWith('--')) { rest.push(a); continue }
    const eq = a.indexOf('=')
    const key = a.slice(2, eq < 0 ? undefined : eq)
    let value = eq < 0 ? undefined : a.slice(eq + 1)
    if (value === undefined && !FLAGS.has(key)) {
      value = argv[++i]
      if (value === undefined) throw new Fail(`--${key} needs a value.`)
    }
    opts.set(key, [...(opts.get(key) ?? []), value ?? ''])
  }
  return { rest, opts }
}

let args: Args
let command: string
const out = (s = '') => process.stdout.write(s + '\n')
const opt = (k: string) => args.opts.get(k)?.at(-1)
const has = (k: string) => args.opts.has(k)
const print = (data: unknown, text: () => string): void => { out(has('json') ? JSON.stringify(data, null, 1) : text()) }

function arg(n: number, what: string): string {
  const v = args.rest[n]
  if (v === undefined) throw new Fail(`Missing ${what}. Usage: ${HELP[command].split('\n')[0]}`)
  return v
}
function number(value: string, what: string): number {
  const n = Number(value)
  if (!value.trim() || !Number.isFinite(n)) throw new Fail(`${what} must be a number, not "${value}".`)
  return n
}
const optNumber = (k: string) => (has(k) ? number(opt(k)!, `--${k}`) : undefined)

function readInput(file: string): string {
  try { return fs.readFileSync(file === '-' ? 0 : file, 'utf8').replace(/^\uFEFF/, '') }
  catch (err) { throw new Fail(`Could not read ${file === '-' ? 'stdin' : file}: ${(err as Error).message}`) }
}

// ---------- finding the server ----------

let base = ''

async function health(port: number): Promise<{ dataDir: string } | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) })
    const h = await res.json()
    if (h.app !== 'polistar') return null
    // Told which data to use: a server holding other data is not ours.
    if (process.env.POLISTAR_DATA && path.resolve(h.dataDir).toLowerCase() !== dataDir.toLowerCase()) return null
    return h
  } catch { return null }
}

async function connect(): Promise<void> {
  if (base) return
  const ports: number[] = []
  try { ports.push(JSON.parse(fs.readFileSync(path.join(dataDir, 'server.json'), 'utf8')).port) } catch { /* not written */ }
  const usual = Number(process.env.POLISTAR_PORT || 5200)
  if (!ports.includes(usual)) ports.push(usual)
  for (const port of ports) if (await health(port)) { base = `http://127.0.0.1:${port}`; return }

  const child = spawn(process.execPath, [path.join(root, 'server', 'main.ts')], { detached: true, stdio: 'ignore', windowsHide: true })
  let exited = false
  child.on('exit', () => { exited = true })
  child.unref()
  for (let n = 0; n < 100 && !exited; n++) {
    await new Promise((r) => setTimeout(r, 150))
    if (await health(usual)) { base = `http://127.0.0.1:${usual}`; return }
  }
  throw new Fail(`Polistar could not be started on port ${usual}. Run "node server/main.ts" in ${root} to see why.`)
}

async function request(url: string, init?: RequestInit): Promise<Response> {
  await connect()
  const res = await fetch(base + '/api' + url, init)
  if (!res.ok) {
    const b = await res.json().catch(() => ({}))
    const err = new Fail(b.error ?? `The request failed (${res.status}).`)
    throw Object.assign(err, { status: res.status })
  }
  return res
}
const call = async <T>(url: string, init?: RequestInit): Promise<T> => (await request(url, init)).json() as Promise<T>
const post = <T>(url: string, body: unknown) => call<T>(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

async function openWorld(): Promise<World> {
  const worlds = await call<WorldInfo[]>('/worlds')
  if (!worlds.length) throw new Fail('There are no worlds yet. Make one with: new-world <name>')
  const want = opt('world')
  let id: string
  if (want !== undefined) {
    const lower = want.toLowerCase()
    let found = worlds.filter((w) => w.id === want)
    if (!found.length) found = worlds.filter((w) => w.name.toLowerCase() === lower)
    if (!found.length) found = worlds.filter((w) => w.name.toLowerCase().includes(lower))
    if (found.length !== 1) throw new Fail(`${found.length ? 'Several worlds fit' : 'There is no world called'} "${want}". Worlds: ${worlds.map((w) => `${w.name} (${w.id})`).join(', ')}.`)
    id = found[0].id
  } else {
    const view = await call<ViewState>('/view')
    id = worlds.find((w) => w.id === view.worldId)?.id ?? worlds[0].id
  }
  return call<World>(`/worlds/${id}`)
}

// ---------- describing things ----------

const named = (w: World, id: string) => `${w.entities[id]?.name ?? '?'} (${id})`
const pathText = (w: World, id: string) => pathOf(w, id).map((e) => e.name).join(' / ')
const worldLine = (w: { name: string; id: string }) => `World: ${w.name} (${w.id})`

function entity(w: World, what: string): Entity {
  const e = findEntity(w, what)
  if (isTrashed(w, e.id)) throw new Fail(`"${e.name}" (${e.id}) is in the trash. Use restore first.`)
  return e
}

/** findEntity only searches live things by name, so look through the trash here. */
function trashed(w: World, what: string): Entity {
  if (Object.hasOwn(w.entities, what)) return w.entities[what]
  const name = what.split('/').at(-1)!.trim().toLowerCase()
  const all = Object.values(w.entities).filter((e) => e.trashedAt)
  let found = all.filter((e) => e.name.toLowerCase() === name)
  if (!found.length) found = all.filter((e) => e.name.toLowerCase().includes(name))
  if (found.length === 1) return found[0]
  if (!found.length) throw new Fail(`Nothing in the trash is called "${what}".`)
  throw new Fail(`"${what}" fits ${found.length} things in the trash: ${found.map((e) => e.id).join(', ')}.`)
}

/** A book or section by id or name; undefined if there is none. */
function folder(w: World, what: string): { id: string; name: string } | undefined {
  if (Object.hasOwn(w.folders, what)) return w.folders[what]
  const parts = what.split('/').map((p) => p.trim().toLowerCase()).filter(Boolean)
  const fits = Object.values(w.folders).filter((f) => {
    const names = shelfPath(w, f.id).map((n) => n.toLowerCase())
    return names.at(-1) === parts.at(-1) && parts.every((p) => names.includes(p))
  })
  if (fits.length > 1) throw new Fail(`"${what}" fits ${fits.length} books or sections: ${fits.map((f) => `${shelfPath(w, f.id).join(' / ')} (${f.id})`).join(', ')}.`)
  return fits[0]
}
function needFolder(w: World, what: string): { id: string; name: string } {
  const f = folder(w, what)
  if (!f) throw new Fail(`There is no book or section called "${what}". See: books`)
  return f
}
const onShelf = (w: World, what: string): { id: string; name: string } => folder(w, what) ?? entity(w, what)

function parentOf(w: World): Entity {
  return has('in') ? entity(w, opt('in')!) : w.entities[w.rootId]
}

function years(w: World, start?: number, end?: number): string {
  if (start === undefined && end === undefined) return ''
  return `${start === undefined ? '?' : yearText(w, start)} – ${end === undefined ? '' : yearText(w, end)}`.trim()
}

function treeText(w: World, top: Entity, depth: number): string {
  const lines: string[] = []
  const walk = (e: Entity, level: number) => {
    const kids = childrenOf(w, e.id)
    const hidden = level >= depth && kids.length ? ` (+${subtreeIds(w, e.id).filter((id) => !isTrashed(w, id)).length - 1} inside)` : ''
    lines.push(`${'  '.repeat(level)}${e.name} [${e.type}, ${e.status}] ${e.id}${hidden}`)
    if (level < depth) for (const k of kids) walk(k, level + 1)
  }
  walk(top, 0)
  return lines.join('\n')
}

function showData(w: World, e: Entity) {
  return {
    entity: e,
    path: pathText(w, e.id),
    trashed: isTrashed(w, e.id),
    children: childrenOf(w, e.id).map((c) => ({ id: c.id, name: c.name, type: c.type })),
    connections: Object.values(w.relations)
      .filter((r) => (r.from === e.id || r.to === e.id) && !isTrashed(w, r.from === e.id ? r.to : r.from))
      .map((r) => {
        const otherId = r.from === e.id ? r.to : r.from
        const kind = relationKind(r.kind)
        return { ...r, label: r.from === e.id ? kind.label : kind.reverse, otherId, otherName: w.entities[otherId].name }
      }),
    board: w.boards[e.id],
    backlinks: backlinks(w, e.id).map((b) => ({ id: b.id, name: b.name })),
  }
}

function showText(w: World, e: Entity): string {
  const d = showData(w, e)
  const type = entityType(e.type)
  const lines = [worldLine(w), `${e.name} (${e.id})${d.trashed ? '  [IN THE TRASH]' : ''}`, `type: ${e.type} · status: ${e.status}`, `path: ${d.path}`]
  if (e.summary) lines.push(`summary: ${e.summary}`)
  if (Object.keys(e.fields).length) {
    lines.push('fields:')
    for (const [k, v] of Object.entries(e.fields)) lines.push(`  ${k}: ${v.replace(/\n/g, '\n    ')}`)
  }
  const empty = type.fields.filter((f) => !e.fields[f.key]).map((f) => f.key)
  if (empty.length) lines.push(`empty fields: ${empty.join(', ')}`)
  if (e.start !== undefined || e.end !== undefined) lines.push(`dates: ${years(w, e.start, e.end)}`)
  if (e.tags.length) lines.push(`tags: ${e.tags.join(', ')}`)
  if (e.image) lines.push(`picture: ${e.image}`)
  if (d.children.length) lines.push(`children (${d.children.length}):`, ...d.children.map((c) => `  ${c.name} [${c.type}] ${c.id}`))
  if (d.connections.length) {
    lines.push(`connections (${d.connections.length}):`)
    for (const r of d.connections) {
      const when = years(w, r.start, r.end)
      lines.push(`  ${r.label} → ${r.otherName} (${r.otherId})  relation ${r.id}${when ? `  ${when}` : ''}${r.note ? `  "${r.note}"` : ''}`)
    }
  }
  const items = Object.values(d.board?.items ?? {}).sort((a, b) => a.y - b.y || a.x - b.x)
  if (items.length) {
    lines.push(`board (${d.board!.background}):`)
    for (const i of items) {
      const at = `at ${Math.round(i.x)},${Math.round(i.y)} ${Math.round(i.w)}x${Math.round(i.h)}`
      if (i.entityId) lines.push(`  ${i.id} ${i.view} ${named(w, i.entityId)} ${at}${w.entities[i.entityId]?.parentId === e.id ? '' : ' [shortcut]'}${isTrashed(w, i.entityId) ? ' [trashed, hidden]' : ''}`)
      else lines.push(`  ${i.id} ${i.kind}${i.color ? ` ${i.color}` : ''} ${at}${i.image ? ` ${i.image}` : ''}${i.text ? `: ${i.text.replace(/\n/g, '\n      ')}` : ''}`)
    }
    for (const l of Object.values(d.board!.links)) lines.push(`  line ${l.id}: ${l.from} — ${l.to}${l.label ? ` "${l.label}"` : ''}`)
  }
  if (d.backlinks.length) lines.push(`linked from: ${d.backlinks.map((b) => `${b.name} (${b.id})`).join(', ')}`)
  lines.push(`document (docRev ${e.docRev}):`, e.doc || '(empty)')
  return lines.join('\n')
}

function assetText(node: AssetNode, level = 0): string[] {
  const pad = '  '.repeat(level)
  const lines = [`${pad}${node.name} [${node.type}] — ${node.summary}`]
  for (const [k, v] of Object.entries(node.fields ?? {})) lines.push(`${pad}  ${k}: ${v}`)
  for (const n of node.notes ?? []) lines.push(`${pad}  note: ${n.text}`)
  for (const c of node.children ?? []) lines.push(...assetText(c, level + 1))
  return lines
}

function asset(id: string) {
  const a = LIBRARY.find((x) => x.id === id)
  if (!a) throw new Fail(`There is no library asset "${id}". Try: library <word>`)
  return a
}

// ---------- changing things ----------

interface Applied { rev: number; ids: Record<string, string> }

async function change(w: World, ops: LooseOp[], label: string, extra: { expectDocRev?: Record<string, number> } = {}): Promise<Applied> {
  return post<Applied>(`/worlds/${w.id}/ops`, { ops, actor: 'claude', label: opt('label') ?? label, ...extra })
}
function done(w: World, r: object, message: string): void {
  print({ worldId: w.id, ...r }, () => `${message}\n${worldLine(w)}`)
}

/** --field, --tag, --start... as they apply to both add and set. */
function fieldOptions(): { key: string; value: string }[] {
  return (args.opts.get('field') ?? []).map((f) => {
    const eq = f.indexOf('=')
    if (eq < 1) throw new Fail(`--field must look like key=value, not "${f}".`)
    return { key: f.slice(0, eq).trim(), value: f.slice(eq + 1) }
  })
}
const tagOptions = () => (args.opts.get('tag') ?? []).filter((t) => t.trim())
const docOption = () => (has('doc-file') ? readInput(opt('doc-file')!) : opt('doc'))

async function writeDoc(w: World, e: Entity): Promise<void> {
  const modes = ['set', 'append', 'file', 'append-file'].filter(has)
  if (!modes.length) {
    print({ id: e.id, name: e.name, docRev: e.docRev, markdown: e.doc }, () => `--- ${e.name} (${e.id}) · docRev ${e.docRev} · ${worldLine(w)} ---\n${e.doc}`)
    return
  }
  if (modes.length > 1) throw new Fail('Use only one of --set, --append, --file, --append-file.')
  const [mode] = modes
  const markdown = mode === 'file' || mode === 'append-file' ? readInput(opt(mode)!) : opt(mode)!
  if (mode.startsWith('append')) {
    const r = await change(w, [{ op: 'doc.append', id: e.id, markdown }], `Added to the page for ${e.name}`)
    return done(w, r, `Appended to the page for ${named(w, e.id)}.`)
  }
  try {
    const docRev = optNumber('rev') ?? e.docRev
    const r = await change(w, [{ op: 'doc.set', id: e.id, markdown }], `Rewrote the page for ${e.name}`, { expectDocRev: { [e.id]: docRev } })
    done(w, r, `Replaced the page for ${named(w, e.id)}.`)
  } catch (err) {
    if ((err as { status?: number }).status !== 409) throw err
    throw new Fail(`The page for "${e.name}" changed since you read it, so nothing was written: read it again with "doc ${e.id}" and redo your edit.`)
  }
}

async function run(): Promise<void> {
  switch (command) {
    case 'help': {
      const one = args.rest[0]
      if (one && !Object.hasOwn(HELP, one)) throw new Fail(`There is no command "${one}".`)
      out(one ? `${HELP[one]}\n\n${COMMON}` : `Polistar command line\n\n${Object.values(HELP).map((h) => '  ' + h).join('\n')}\n\n${COMMON}`)
      return
    }
    case 'status': {
      await connect()
      const [view, worlds] = [await call<ViewState>('/view'), await call<WorldInfo[]>('/worlds')]
      const open = worlds.find((x) => x.id === view.worldId)
      const url = base.replace('127.0.0.1', 'localhost')
      if (!open) return print({ url, view, worlds }, () => `Server: ${url}\nOpen world: none (${worlds.length} saved)`)
      const w = await call<World>(`/worlds/${open.id}`)
      const selected = view.selection.filter((id) => w.entities[id])
      return print({ url, view, world: open }, () => [
        `Server: ${url}`,
        `Open world: ${w.name} (${w.id})`,
        `Looking at: ${view.entityId && w.entities[view.entityId] ? `${pathText(w, view.entityId)} (${view.entityId})` : 'nothing'} — ${view.mode} view`,
        ...(view.docked && w.entities[view.docked] ? [`Document open beside it: ${named(w, view.docked)}`] : []),
        `Selected: ${selected.length ? selected.map((id) => named(w, id)).join(', ') : 'nothing'}`,
        `Last seen: ${view.at}`,
      ].join('\n'))
    }
    case 'worlds': {
      const worlds = await call<WorldInfo[]>('/worlds')
      return print(worlds, () => worlds.map((w) => `${w.id}  ${w.name}  (${w.entities} things, changed ${w.updatedAt.slice(0, 16).replace('T', ' ')})`).join('\n') || 'No worlds yet.')
    }
    case 'new-world': {
      const info = await post<WorldInfo>('/worlds', { name: arg(0, 'a name'), template: has('example') ? 'example' : 'blank' })
      return print(info, () => `Created world ${info.name} (${info.id}) with ${info.entities} things.`)
    }
    case 'types': {
      const key = args.rest[0]
      if (key) {
        const t = ENTITY_TYPES.find((x) => x.key === key)
        if (!t) throw new Fail(`There is no type "${key}". Types: ${ENTITY_TYPES.map((x) => x.key).join(', ')}.`)
        return print(t, () => [
          `${t.key} (${t.label})`,
          'fields:', ...t.fields.map((f) => `  ${f.key} — ${f.label}: ${f.hint}`),
          `usually inside: ${t.inside.join(', ')}`,
          'questions:', ...t.prompts.map((p) => `  ${p}`),
        ].join('\n'))
      }
      return print({ types: ENTITY_TYPES, relationKinds: RELATION_KINDS }, () => [
        'Types (types <key> shows fields; any other word is a custom type):',
        ...ENTITY_TYPES.filter((t) => t.key !== 'world').map((t) => `  ${t.key} — ${t.label}: ${t.fields.map((f) => f.key).join(', ')}`),
        'Connection kinds (a <kind> b):',
        ...RELATION_KINDS.map((k) => `  ${k.key} — "a ${k.label} b" / "b ${k.reverse} a"`),
      ].join('\n'))
    }
    case 'library': {
      const words = args.rest.join(' ').toLowerCase().split(/\s+/).filter(Boolean)
      const hits = LIBRARY.filter((a) => {
        const text = JSON.stringify([a.id, a.category, a.node.name, a.node.summary, a.node.type, a.node.tags]).toLowerCase()
        return words.every((q) => text.includes(q))
      })
      const mine = (await call<MyAsset[]>('/library')).filter((a) => { const e = topOf(a), t = JSON.stringify([a.id, a.name, e.type, e.summary, e.tags]).toLowerCase(); return words.every((q) => t.includes(q)) })
      return print([...mine.map((a) => ({ id: a.id, category: 'My assets', name: a.name, type: topOf(a).type, nested: sizeOf(a) - 1 })), ...hits.map((a) => ({ id: a.id, category: a.category, name: a.node.name, type: a.node.type, nested: countNodes(a.node) - 1 }))],
        () => [...mine.map((a) => `${a.id}  [My assets] ${a.name}${sizeOf(a) > 1 ? ` (+${sizeOf(a) - 1} nested)` : ''}${topOf(a).summary ? ` — ${topOf(a).summary}` : ''}`), ...hits.map((a) => `${a.id}  [${a.category}] ${a.node.name}${countNodes(a.node) > 1 ? ` (+${countNodes(a.node) - 1} nested)` : ''} — ${a.node.summary}`)].join('\n') || 'Nothing in the library matches.')
    }
    case 'library-show': {
      const a = asset(arg(0, 'an asset id'))
      return print(a, () => [`${a.id} [${a.category}]`, ...assetText(a.node), ...(a.relations ?? []).map((r) => `connection: ${r.from} ${relationKind(r.kind).label} ${r.to}${r.note ? ` — ${r.note}` : ''}`)].join('\n'))
    }
    case 'vaults': {
      const list = await call<{ path: string; name: string }[]>('/vaults')
      return print(list, () => list.map((v) => `${v.name}  ${v.path}`).join('\n') || 'Obsidian knows of no vaults here. Give the folder to import-vault yourself.')
    }
    case 'import-vault': {
      const folder = path.resolve(arg(0, 'the vault folder'))
      const lost = (r: { left: { path: string; why: string }[]; missing: string[] }) => [
        ...(r.left.length ? ['Not brought along in full:', ...r.left.map((l) => `  ${l.path} — ${l.why}`)] : []),
        ...(r.missing.length ? [`Links to notes that do not exist, now plain text: ${r.missing.join(', ')}`] : []),
      ]
      if (has('dry-run')) {
        const p = await post<VaultPreview>('/vaults/preview', { path: folder })
        return print(p, () => [`${p.name}: nothing imported yet. Each path and its type:`, ...p.entries.map((e) => `  ${e.path}  [${e.type || 'left out'}]${e.why ? `  from ${e.why}` : ''}`), ...lost(p)].join('\n'))
      }
      let types: unknown = {}
      if (has('types')) { try { types = JSON.parse(readInput(opt('types')!)) } catch (err) { throw err instanceof Fail ? err : new Fail(`--types is not valid JSON: ${(err as Error).message}`) } }
      const r = await post<{ world: WorldInfo; left: { path: string; why: string }[]; missing: string[] }>('/vaults/import', { path: folder, name: opt('name'), types })
      return print(r, () => [`Imported ${r.world.name} (${r.world.id}) with ${r.world.entities} things.`, ...lost(r)].join('\n'))
    }
    case 'picture-asset': {
      const file = arg(0, 'an image file')
      let data: Buffer
      try { data = fs.readFileSync(file) } catch (err) { throw new Fail(`Could not read ${file}: ${(err as Error).message}`) }
      const q = new URLSearchParams({ name: opt('name') ?? path.basename(file, path.extname(file)), type: opt('type') ?? 'note' })
      const a = await call<MyAsset>(`/library?${q}`, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: new Uint8Array(data) })
      return print({ id: a.id, name: a.name }, () => `Saved ${a.name} to My assets (${a.id}).`)
    }
    case 'remove-asset': {
      const a = await post<MyAsset>(`/library/${encodeURIComponent(arg(0, 'an asset id'))}`, { removed: true })
      return print({ id: a.id }, () => `Removed ${a.name} from My assets. Copies in worlds stay.`)
    }
  }

  const w = await openWorld()
  switch (command) {
    case 'tree': {
      const top = args.rest[0] ? entity(w, args.rest[0]) : w.entities[w.rootId]
      const depth = optNumber('depth') ?? Infinity
      const inside = (id: string, level: number): object => ({ ...w.entities[id], doc: undefined, children: level < depth ? childrenOf(w, id).map((c) => inside(c.id, level + 1)) : [] })
      return print(inside(top.id, 0), () => `${worldLine(w)}\n${treeText(w, top, depth)}`)
    }
    case 'show': {
      const e = findEntity(w, arg(0, 'an entity'))
      return print(showData(w, e), () => showText(w, e))
    }
    case 'search': {
      arg(0, 'words to search for')
      const hits = search(w, args.rest.join(' '))
      return print(hits.map((h) => ({ id: h.entity.id, name: h.entity.name, type: h.entity.type, path: h.path, snippet: h.snippet })),
        () => [worldLine(w), ...hits.map((h) => `${h.entity.id}  ${h.entity.name} [${h.entity.type}]${h.path ? ` in ${h.path}` : ''}${h.snippet ? ` — ${h.snippet}` : ''}`), ...(hits.length ? [] : ['Nothing found.'])].join('\n'))
    }
    case 'add': {
      const type = arg(0, 'a type')
      const name = args.rest.slice(1).join(' ') || arg(1, 'a name')
      const parent = parentOf(w)
      const under = has('under') ? onShelf(w, opt('under')!) : undefined
      const fields = Object.fromEntries(fieldOptions().filter((f) => f.value).map((f) => [f.key, f.value]))
      const r = await change(w, [{
        op: 'entity.create', ref: 'new', parentId: parent.id, type, name,
        summary: opt('summary'), status: opt('status') as Entity['status'] | undefined, fields, tags: tagOptions(),
        start: opt('start') ? optNumber('start') : undefined, end: opt('end') ? optNumber('end') : undefined,
        doc: docOption(), x: optNumber('x'), y: optNumber('y'), view: opt('view') as 'card' | undefined,
      }, ...(under ? [{ op: 'shelf.place', id: '$new', parentId: under.id } as LooseOp] : [])], `Added ${entityType(type).label.toLowerCase()} ${name}`)
      const custom = ENTITY_TYPES.some((t) => t.key === type) ? '' : ` ("${type}" is a custom type)`
      return done(w, r, `Added ${name} (${r.ids.new}) in ${named(w, parent.id)}.${custom}`)
    }
    case 'save-asset': {
      const e = entity(w, arg(0, 'an entity'))
      const a = await post<MyAsset>(`/worlds/${w.id}/save-asset`, { entityId: e.id, name: opt('name') })
      return done(w, { id: a.id, name: a.name }, `Saved ${a.name} to My assets (${a.id})${sizeOf(a) > 1 ? ` with ${sizeOf(a) - 1} things inside` : ''}.`)
    }
    case 'books': {
      const tree = shelfTree(w)
      const lines = (n: ShelfNode, depth: number): string[] => [`${'  '.repeat(depth)}${n.name} [${n.kind}] ${n.id}${n.entity ? `  on the map: ${pathText(w, n.id)}` : ''}`, ...n.children.flatMap((c) => lines(c, depth + 1))]
      const bare = (n: ShelfNode): object => ({ id: n.id, name: n.name, kind: n.kind, children: n.children.map(bare) })
      const inBooks = tree.filter((n) => n.folder), loose = tree.filter((n) => !n.folder)
      return print(tree.map(bare), () => [worldLine(w), ...inBooks.flatMap((n) => lines(n, 0)), ...(loose.length ? ['Not in a book:', ...loose.flatMap((n) => lines(n, 1))] : []), ...(tree.length ? [] : ['Nothing written yet.'])].join('\n'))
    }
    case 'new-book':
    case 'new-section': {
      const kind = command === 'new-book' ? 'book' : 'section'
      const name = args.rest.join(' ') || arg(0, 'a name')
      if (kind === 'section' && !has('under')) throw new Fail('Say which book it goes in: --under "Book name".')
      const under = has('under') ? needFolder(w, opt('under')!) : undefined
      const r = await change(w, [{ op: 'folder.create', ref: 'new', kind, name, parentId: under?.id ?? null }], `Added ${kind} ${name}`)
      return done(w, r, `Added ${kind} ${name} (${r.ids.new})${under ? ` in ${under.name}` : ''}.`)
    }
    case 'place': {
      const what = onShelf(w, arg(0, 'a document, book or section'))
      if (has('under') === has('loose')) throw new Fail('Give either --under <book, section or document>, or --loose.')
      const under = has('under') ? onShelf(w, opt('under')!) : undefined
      const before = has('before') ? onShelf(w, opt('before')!) : undefined
      const r = await change(w, [{ op: 'shelf.place', id: what.id, parentId: under?.id ?? null, before: before?.id }], `Placed ${what.name}${under ? ` in ${under.name}` : ''}`)
      return done(w, r, `Placed ${what.name} (${what.id}) ${under ? `in ${under.name}` : 'outside any book'}${before ? `, before ${before.name}` : ''}.`)
    }
    case 'rename-book': {
      const f = needFolder(w, arg(0, 'a book or section'))
      const name = args.rest.slice(1).join(' ') || arg(1, 'the new name')
      const r = await change(w, [{ op: 'folder.update', id: f.id, name }], `Renamed ${f.name}`)
      return done(w, r, `Renamed ${f.name} to ${name}.`)
    }
    case 'remove-book': {
      const f = needFolder(w, arg(0, 'a book or section'))
      const r = await change(w, [{ op: 'folder.delete', id: f.id }], `Removed ${f.name}`)
      return done(w, r, `Removed ${f.name}. Its documents are still there.`)
    }
    case 'use': {
      if (args.rest[0]?.startsWith('my-')) {
        const a = await post<MyAsset>(`/worlds/${w.id}/lend`, { assetId: args.rest[0] })
        const parent = parentOf(w)
        const name = opt('name') ?? a.name
        const r = await change(w, pieceOps(a, w, parent.id, { name: opt('name'), x: optNumber('x'), y: optNumber('y'), ref: 'top' }), `Added ${name} from My assets`)
        return done(w, r, `Added ${name} (${r.ids.top}) in ${named(w, parent.id)}${sizeOf(a) > 1 ? ` with ${sizeOf(a) - 1} things inside` : ''}.`)
      }
      const a = asset(arg(0, 'an asset id'))
      const parent = parentOf(w)
      const name = opt('name') ?? a.node.name
      const r = await change(w, assetOps(a, parent.id, { name: opt('name'), x: optNumber('x'), y: optNumber('y'), ref: 'top' }), `Added ${name} from the library`)
      const nested = countNodes(a.node) - 1
      return done(w, r, `Added ${name} (${r.ids.top}) in ${named(w, parent.id)}${nested ? ` with ${nested} things inside` : ''}.`)
    }
    case 'set': {
      const e = entity(w, arg(0, 'an entity'))
      const patch: Record<string, unknown> = {}
      for (const k of ['name', 'type', 'summary', 'status'] as const) if (has(k)) patch[k] = opt(k)
      if (has('field')) patch.fields = Object.fromEntries(fieldOptions().map((f) => [f.key, f.value || null]))
      if (has('tag')) patch.tags = tagOptions()
      for (const k of ['start', 'end'] as const) if (has(k)) patch[k] = opt(k) === '' ? null : optNumber(k)
      const ops: LooseOp[] = []
      if (Object.keys(patch).length) ops.push({ op: 'entity.update', id: e.id, patch })
      const doc = docOption()
      if (doc !== undefined) ops.push({ op: 'doc.set', id: e.id, markdown: doc })
      if (has('x') || has('y') || has('view')) {
        const card = homeItem(w, e.id)
        if (!card) throw new Fail(`"${e.name}" has no card to move.`)
        ops.push({ op: 'item.update', boardId: e.parentId!, id: card.id, patch: { x: optNumber('x'), y: optNumber('y'), view: opt('view') as 'card' | undefined } })
      }
      if (!ops.length) throw new Fail('Nothing to change: give at least one option, such as --summary.')
      const r = await change(w, ops, `Edited ${e.name}`, doc === undefined ? {} : { expectDocRev: { [e.id]: e.docRev } })
      return done(w, r, `Updated ${opt('name') ?? e.name} (${e.id}).`)
    }
    case 'move': {
      const e = entity(w, arg(0, 'an entity'))
      const to = entity(w, arg(1, 'the new parent'))
      const r = await change(w, [{ op: 'entity.move', id: e.id, parentId: to.id, x: optNumber('x'), y: optNumber('y') }], `Moved ${e.name} into ${to.name}`)
      return done(w, r, `Moved ${named(w, e.id)} into ${named(w, to.id)}.`)
    }
    case 'eras':
      return print(w.calendar.eras, () => w.calendar.eras.map((x) => `${x.name}: ${yearText(w, x.start)} to ${x.end === undefined ? 'the next era' : yearText(w, x.end)}`).join('\n') || 'No eras yet. Add one with: era "The Long Regency" --start 140 --end 350')
    case 'era': {
      const name = arg(0, 'the name of an era'), eras = w.calendar.eras
      const old = eras.find((x) => x.name.toLowerCase() === name.toLowerCase())
      const start = optNumber('start') ?? old?.start
      if (start === undefined) throw new Fail('A new era needs --start <year>.')
      const end = opt('end') === 'none' ? undefined : optNumber('end') ?? old?.end
      if (end !== undefined && end <= start) throw new Fail('An era has to end after it starts.')
      const next = { id: old?.id ?? newId('era'), name: opt('name') ?? old?.name ?? name, start, ...(end !== undefined && { end }) }
      const r = await change(w, [{ op: 'world.update', calendar: { eras: old ? eras.map((x) => (x === old ? next : x)) : [...eras, next] } }], `${old ? 'Changed' : 'Added'} the era ${next.name}`)
      return done(w, r, `${old ? 'Changed' : 'Added'} the era ${next.name}.`)
    }
    case 'remove-era': {
      const name = arg(0, 'the name of an era')
      const old = w.calendar.eras.find((x) => x.name.toLowerCase() === name.toLowerCase())
      if (!old) throw new Fail(`There is no era called "${name}".${w.calendar.eras.length ? ` There are: ${w.calendar.eras.map((x) => x.name).join(', ')}.` : ''}`)
      const r = await change(w, [{ op: 'world.update', calendar: { eras: w.calendar.eras.filter((x) => x !== old) } }], `Removed the era ${old.name}`)
      return done(w, r, `Removed the era ${old.name}.`)
    }
    case 'copy': {
      const e = entity(w, arg(0, 'an entity'))
      if (e.id === w.rootId) throw new Fail('The world itself cannot be copied here. Use "export" for that.')
      const into = has('into') ? entity(w, opt('into')!) : undefined
      const r = await change(w, into ? pasteOps(w, [copyOf(w, e.id)], into.id) : duplicateOps(w, [e.id]), `Copied ${e.name}${into ? ` into ${into.name}` : ''}`)
      return done(w, r, `Copied ${named(w, e.id)}${into ? ` into ${named(w, into.id)}` : ''}. The copy is ${r.ids[e.id]}.`)
    }
    case 'delete': {
      const e = entity(w, arg(0, 'an entity'))
      const inside = subtreeIds(w, e.id).filter((id) => !isTrashed(w, id)).length - 1
      const r = await change(w, [{ op: 'entity.delete', id: e.id }], `Deleted ${e.name}`)
      return done(w, r, `Moved ${named(w, e.id)}${inside ? ` and ${inside} things inside it` : ''} to the trash. "restore ${e.id}" brings it back.`)
    }
    case 'restore': {
      const e = trashed(w, arg(0, 'an entity'))
      const r = await change(w, [{ op: 'entity.restore', id: e.id }], `Restored ${e.name}`)
      return done(w, r, `Restored ${named(w, e.id)}.`)
    }
    case 'doc':
      return writeDoc(w, entity(w, arg(0, 'an entity')))
    case 'note': {
      const e = entity(w, arg(0, 'an entity'))
      const text = args.rest.slice(1).join(' ') || arg(1, 'the note text')
      const r = await change(w, [{
        op: 'item.create', ref: 'note', boardId: e.id,
        item: { kind: 'note', text, color: opt('color') as 'yellow' | undefined, x: optNumber('x'), y: optNumber('y') },
      }], `Added a note to ${e.name}`)
      return done(w, r, `Added note ${r.ids.note} to the board of ${named(w, e.id)}.`)
    }
    case 'relate': {
      const a = entity(w, arg(0, 'the first entity'))
      const word = arg(1, 'a connection kind')
      const b = entity(w, arg(2, 'the second entity'))
      const lower = word.toLowerCase()
      let [from, to] = [a, b]
      let kind = word
      if (!RELATION_KINDS.some((k) => k.key === word)) {
        const forward = RELATION_KINDS.find((k) => k.label === lower)
        const backward = RELATION_KINDS.find((k) => k.reverse === lower)
        if (forward) kind = forward.key
        else if (backward) { kind = backward.key; [from, to] = [b, a] }
      }
      const r = await change(w, [{ op: 'relation.create', ref: 'rel', from: from.id, to: to.id, kind, note: opt('note'), start: optNumber('start'), end: optNumber('end') }],
        `Connected ${from.name} and ${to.name}`)
      return done(w, r, `${named(w, from.id)} ${relationKind(kind).label} ${named(w, to.id)}  (relation ${r.ids.rel}).`)
    }
    case 'unrelate': {
      const id = arg(0, 'a relation id')
      const rel = Object.hasOwn(w.relations, id) ? w.relations[id] : undefined
      if (!rel) throw new Fail(`There is no connection with id "${id}". "show <entity>" lists them.`)
      const what = `${w.entities[rel.from]?.name} ${relationKind(rel.kind).label} ${w.entities[rel.to]?.name}`
      const r = await change(w, [{ op: 'relation.delete', id }], `Removed "${what}"`)
      return done(w, r, `Removed the connection "${what}".`)
    }
    case 'apply': {
      let parsed: unknown
      const text = readInput(arg(0, 'a JSON file or -'))
      try { parsed = JSON.parse(text) } catch (err) { throw new Fail(`That is not valid JSON: ${(err as Error).message}`) }
      const file = (Array.isArray(parsed) ? { ops: parsed } : parsed) as { label?: string; ops?: LooseOp[]; expectDocRev?: Record<string, number> } | null
      if (!Array.isArray(file?.ops) || !file.ops.length) throw new Fail('Expected a list of ops, or {"label": ..., "ops": [...]}.')
      const ops = file.ops
      const expectDocRev: Record<string, number> = {}
      for (const o of ops) if (o?.op === 'doc.set' && Object.hasOwn(w.entities, o.id)) expectDocRev[o.id] = w.entities[o.id].docRev
      const r = await change(w, ops, file.label ?? `Applied ${ops.length} change${ops.length === 1 ? '' : 's'}`, { expectDocRev: { ...expectDocRev, ...file.expectDocRev } })
      const refs = Object.entries(r.ids).filter(([k]) => !/^\d+$/.test(k))
      const unnamed = Object.entries(r.ids).filter(([k, v]) => /^\d+$/.test(k) && !refs.some(([, id]) => id === v))
      return done(w, r, [
        `Applied ${ops.length} op${ops.length === 1 ? '' : 's'}.`,
        ...refs.map(([k, v]) => `  ${k} → ${v}`),
        ...unnamed.map(([k, v]) => `  op ${Number(k) + 1} → ${v}`),
      ].join('\n'))
    }
    case 'check': {
      const findings = runChecks(w)
      return print(findings, () => [worldLine(w), ...findings.map((f) => `[${f.kind}] ${f.text}  (${f.entityIds.join(', ')})`), ...(findings.length ? [] : ['Nothing to report.'])].join('\n'))
    }
    case 'undo':
    case 'redo': {
      const r = await post<{ rev: number; label: string }>(`/worlds/${w.id}/${command}`, { actor: 'claude' })
      return done(w, r, `${command === 'undo' ? 'Undid' : 'Redid'}: ${r.label}`)
    }
    case 'history': {
      const list = (await call<HistoryEntry[]>(`/worlds/${w.id}/history`)).slice(0, optNumber('limit') ?? 30)
      return print(list, () => [worldLine(w), ...list.map((h) => `${h.rev}  ${h.actor}  ${h.label}  ${h.at.slice(0, 19).replace('T', ' ')}${h.undone ? '  (undone)' : ''}`), ...(list.length ? [] : ['No changes yet.'])].join('\n'))
    }
    case 'goto': {
      const e = entity(w, arg(0, 'an entity'))
      const mode = opt('mode')
      if (mode !== undefined && mode !== 'board' && mode !== 'document') throw new Fail('--mode must be board or document.')
      const r = await post<{ listeners: number }>(`/worlds/${w.id}/goto`, { entityId: e.id, mode })
      return done(w, r, r.listeners ? `Showing ${named(w, e.id)}.` : `Nobody has this world open in the browser, so nothing moved.`)
    }
    case 'upload': {
      const file = arg(0, 'an image file')
      let data: Buffer
      try { data = fs.readFileSync(file) } catch (err) { throw new Fail(`Could not read ${file}: ${(err as Error).message}`) }
      const ext = path.extname(file).slice(1).toLowerCase()
      const r = await call<{ name: string }>(`/worlds/${w.id}/assets`, {
        method: 'POST', headers: { 'Content-Type': `image/${ext === 'jpg' ? 'jpeg' : ext || 'png'}` }, body: new Uint8Array(data),
      })
      return done(w, r, r.name)
    }
    case 'export': {
      const file = path.resolve(arg(0, 'an output file'))
      const zip = new Uint8Array(await (await request(`/worlds/${w.id}/export`)).arrayBuffer())
      try { fs.writeFileSync(file, zip) } catch (err) { throw new Fail(`Could not write ${file}: ${(err as Error).message}`) }
      return done(w, { file }, `Exported to ${file}`)
    }
  }
}

try {
  args = parse(process.argv.slice(2))
  command = args.rest.shift() ?? 'help'
  if (has('help')) { args.rest = [command]; command = 'help'; args.opts.delete('help') }
  if (!Object.hasOwn(HELP, command)) throw new Fail(`There is no command "${command}". Try: help`)
  for (const k of args.opts.keys()) {
    if (k !== 'world' && k !== 'json' && !ALLOWED[command].includes(k)) throw new Fail(`${command} has no --${k} option. See: help ${command}`)
  }
  await run()
} catch (err) {
  process.stderr.write(`${(err as Error).message}\n`)
  process.exitCode = 1
}
