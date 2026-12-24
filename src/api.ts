import type { HistoryEntry, ViewState, World, WorldInfo, Actor } from '../shared/types.ts'
import type { Op } from '../shared/ops.ts'
import type { MyAsset } from '../shared/piece.ts'
import type { VaultPreview } from '../server/vault.ts'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try { res = await fetch('/api' + path, init) } catch { throw new ApiError('Polistar is not running. Start it again, then reload this page.', 0) }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status}).`, res.status)
  return body as T
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export const api = {
  worlds: () => call<WorldInfo[]>('/worlds'),
  createWorld: (name: string, template: 'blank' | 'example') => call<WorldInfo>('/worlds', json('POST', { name, template })),
  deleteWorld: (id: string) => call<unknown>(`/worlds/${id}`, { method: 'DELETE' }),
  world: (id: string) => call<World>(`/worlds/${id}`),
  ops: (id: string, body: { ops: Op[]; actor: Actor; label?: string; clientId: string; changeId: string; expectDocRev?: Record<string, number> }) =>
    call<{ rev: number }>(`/worlds/${id}/ops`, json('POST', body)),
  undo: (id: string) => call<{ rev: number; label: string }>(`/worlds/${id}/undo`, json('POST', { actor: 'you' })),
  redo: (id: string) => call<{ rev: number; label: string }>(`/worlds/${id}/redo`, json('POST', { actor: 'you' })),
  history: (id: string) => call<HistoryEntry[]>(`/worlds/${id}/history`),
  setView: (v: Omit<ViewState, 'at'>) => call<unknown>('/view', json('PUT', v)),
  upload: (id: string, file: Blob) => call<{ name: string }>(`/worlds/${id}/assets`, { method: 'POST', headers: { 'Content-Type': file.type }, body: file }),
  mine: () => call<MyAsset[]>('/library'),
  saveMine: (id: string, entityId: string) => call<MyAsset>(`/worlds/${id}/save-asset`, json('POST', { entityId })),
  updateMine: (id: string, patch: { name?: string; removed?: boolean }) => call<MyAsset>(`/library/${id}`, json('POST', patch)),
  pictureAsset: (file: Blob, name: string, type: string) =>
    call<MyAsset>(`/library?${new URLSearchParams({ name, type })}`, { method: 'POST', headers: { 'Content-Type': file.type }, body: file }),
  lend: (worldId: string, assetId: string) => call<MyAsset>(`/worlds/${worldId}/lend`, json('POST', { assetId })),
  vaults: () => call<{ path: string; name: string }[]>('/vaults'),
  previewVault: (path: string) => call<VaultPreview>('/vaults/preview', json('POST', { path })),
  importVault: (path: string, name: string, types: Record<string, string>) => call<{ world: WorldInfo; left: { path: string; why: string }[] }>('/vaults/import', json('POST', { path, name, types })),
  importWorld: (file: Blob) => call<WorldInfo>('/import', { method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: file }),
}
export const myPictureUrl = (name: string) => `/api/library/pictures/${name}`
export const assetUrl = (worldId: string, name: string) => `/api/worlds/${worldId}/assets/${name}`
export const exportUrl = (worldId: string) => `/api/worlds/${worldId}/export`
