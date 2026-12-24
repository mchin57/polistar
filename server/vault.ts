/** Reads an Obsidian vault from disk and makes a world of it. The vault itself is only ever read. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { WorldInfo } from '../shared/types.ts'
import { imageType, MAX_ASSET, readJson, retry, StoreError } from './files.ts'
import { planVault } from './obsidian.ts'
import type { VaultEntry, VaultFiles, VaultPlan } from './obsidian.ts'
import type { WorldStore } from './store.ts'

const FILES_MAX = 50_000
const TEXT_MAX = 300 * 1024 * 1024

export interface VaultPreview { path: string; name: string; entries: VaultEntry[]; left: VaultPlan['left']; missing: string[] }

/** The vaults Obsidian itself remembers on this computer, last used first. */
export function knownVaults(): { path: string; name: string }[] {
  const config = process.env.APPDATA ?? (process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support') : path.join(os.homedir(), '.config'))
  try {
    const { vaults } = readJson(process.env.POLISTAR_OBSIDIAN ?? path.join(config, 'obsidian', 'obsidian.json')) as { vaults?: Record<string, { path?: unknown; ts?: number }> }
    return Object.values(vaults ?? {})
      .filter((v): v is { path: string; ts?: number } => typeof v.path === 'string' && fs.existsSync(v.path))
      .sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0))
      .map((v) => ({ path: v.path, name: path.basename(v.path) }))
  } catch { return [] }
}

function readVault(where: unknown): { dir: string; files: VaultFiles; tooBig: Set<string> } {
  const dir = path.normalize(String(where ?? '').trim().replace(/^"(.*)"$/, '$1'))
  if (!path.isAbsolute(dir)) throw new StoreError(422, 'Give the whole path of the vault folder, such as C:\\Users\\you\\Documents\\My vault.')
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) throw new StoreError(422, `There is no folder at ${dir}.`)
  const files: VaultFiles = { name: path.basename(dir) || 'Vault', notes: new Map(), canvases: new Map(), others: [] }
  const tooBig = new Set<string>()
  let count = 0
  let size = 0
  const walk = (at: string) => {
    for (const d of fs.readdirSync(path.join(dir, at), { withFileTypes: true })) {
      // Hidden folders hold Obsidian's own settings and trash. Links to elsewhere are not followed.
      if (d.name.startsWith('.') || d.name === 'node_modules') continue
      const p = at ? `${at}/${d.name}` : d.name
      if (d.isDirectory()) { walk(p); continue }
      if (!d.isFile()) continue
      if (++count > FILES_MAX) throw new StoreError(413, `That folder holds more than ${FILES_MAX.toLocaleString('en')} files. Is it really the vault?`)
      const full = path.join(dir, p)
      const into = /\.md$/i.test(d.name) ? files.notes : /\.canvas$/i.test(d.name) ? files.canvases : undefined
      const bytes = fs.statSync(full).size
      if (into) {
        size += bytes
        if (size > TEXT_MAX) throw new StoreError(413, 'That folder holds too much text to import.')
        into.set(p, retry(() => fs.readFileSync(full, 'utf8')))
      } else {
        if (bytes > MAX_ASSET) tooBig.add(p)
        files.others.push(p)
      }
    }
  }
  try { walk('') } catch (err) {
    if (err instanceof StoreError) throw err
    throw new StoreError(422, `The vault could not be read: ${(err as Error).message}`)
  }
  if (!files.notes.size && !files.canvases.size) throw new StoreError(422, `There are no notes in ${dir}. Choose the folder that holds your vault.`)
  try {
    const t = (readJson(path.join(dir, '.obsidian', 'templates.json')) as { folder?: unknown }).folder
    if (typeof t === 'string' && t.trim()) files.templates = t.replace(/^\/|\/$/g, '')
  } catch { /* no templates set up */ }
  return { dir, files, tooBig }
}

export function previewVault(where: unknown): VaultPreview {
  const { dir, files, tooBig } = readVault(where)
  const plan = planVault(files, {}, (p) => (tooBig.has(p) ? null : 'preview.png'))
  return { path: dir, name: files.name, entries: plan.entries, left: [...[...tooBig].map((p) => ({ path: p, why: 'Larger than 25 MB' })), ...plan.left], missing: plan.missing }
}

/** Everything goes into a new world, so nothing that exists can be damaged by it. */
export function importVault(store: WorldStore, where: unknown, name: unknown, types: unknown): { world: WorldInfo; left: VaultPlan['left']; missing: string[] } {
  const { dir, files, tooBig } = readVault(where)
  const chosen: Record<string, string> = {}
  for (const [k, v] of Object.entries((types && typeof types === 'object' ? types : {}) as Record<string, unknown>)) {
    if (typeof v !== 'string' || v.length > 40 || v === 'world') throw new StoreError(422, `"${String(v).slice(0, 40)}" is not a type.`)
    chosen[k] = v
  }
  const bad: VaultPlan['left'] = []
  let plan: VaultPlan | undefined
  const world = store.build(typeof name === 'string' && name.trim() ? name.trim() : files.name, (save) => {
    plan = planVault(files, chosen, (p) => {
      if (tooBig.has(p)) { bad.push({ path: p, why: 'Larger than 25 MB' }); return null }
      try {
        const data = retry(() => fs.readFileSync(path.join(dir, p)))
        if (!imageType(data)) { bad.push({ path: p, why: 'Not really a PNG, JPG, WEBP or GIF picture' }); return null }
        return save(data)
      } catch (err) {
        bad.push({ path: p, why: `Could not be read: ${(err as Error).message}` })
        return null
      }
    })
    return plan.ops
  })
  return { world, left: [...bad, ...plan!.left], missing: plan!.missing }
}
