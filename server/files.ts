/** Careful file writing, and the few name rules everything that touches the disk shares. */
import fs from 'node:fs'
import path from 'node:path'

/** An error with the HTTP status it should be answered with. */
export class StoreError extends Error {
  status: number
  extra: Record<string, unknown>
  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

export const ID = /^[a-z0-9][a-z0-9-]{0,63}$/
export const ASSET = /^[a-z0-9-]+\.(png|jpg|webp|gif)$/
export const MAX_ASSET = 25 * 1024 * 1024

/** Names Windows will not let a file or folder have. */
export const RESERVED = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i

export const validId = (id: string): boolean => ID.test(id) && !RESERVED.test(id)

const BUSY = new Set(['EPERM', 'EBUSY', 'EACCES'])

/** Windows virus scanners hold files for a moment, so try again before giving up. */
export function retry<T>(fn: () => T): T {
  for (let n = 0; ; n++) {
    try {
      return fn()
    } catch (err) {
      if (n >= 8 || !BUSY.has((err as NodeJS.ErrnoException).code ?? '')) throw err
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * (n + 1))
    }
  }
}

export function writeAtomic(file: string, data: string | Uint8Array): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  retry(() => fs.writeFileSync(tmp, data))
  try {
    retry(() => fs.renameSync(tmp, file))
  } catch (err) {
    fs.rmSync(tmp, { force: true })
    throw err
  }
}

export function readJson(file: string): unknown {
  return JSON.parse(retry(() => fs.readFileSync(file, 'utf8')))
}

/** The extension a picture's first bytes say it is, or null. */
export function imageType(b: Uint8Array): 'png' | 'jpg' | 'webp' | 'gif' | null {
  const at = (i: number, s: string) => [...s].every((c, n) => b[i + n] === c.charCodeAt(0))
  if (at(0, '\x89PNG\r\n\x1a\n')) return 'png'
  if (at(0, '\xff\xd8\xff')) return 'jpg'
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp'
  if (at(0, 'GIF87a') || at(0, 'GIF89a')) return 'gif'
  return null
}

export function slug(name: string): string {
  const s = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 48).replace(/-+$/, '')
  if (!s) return 'world'
  return RESERVED.test(s) ? `${s}-world` : s
}
