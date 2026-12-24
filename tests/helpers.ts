import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { produce } from 'immer'
import { applyOps, blankWorld, prepareOps } from '../shared/ops.ts'
import type { LooseOp } from '../shared/ops.ts'
import type { World } from '../shared/types.ts'

export const AT = '2026-01-01T00:00:00.000Z'
export const LATER = '2026-01-02T00:00:00.000Z'

export const fresh = () => blankWorld('w', 'Test', AT)
export const run = (w: World, ops: LooseOp[], at = AT) => produce(w, (d) => applyOps(d, prepareOps(ops), at))
export const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'polistar-test-'))
export const clean = (dir: string) => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
/** A PNG as far as the magic bytes go. */
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

export const add = (id: string, name: string, parentId = 'root', more: object = {}): LooseOp =>
  ({ op: 'entity.create', id, parentId, type: 'planet', name, ...more }) as LooseOp
