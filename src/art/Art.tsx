import { memo, useEffect, useState } from 'react'
import type { Art, Entity } from '../../shared/types.ts'
import { assetUrl } from '../api.ts'
import { getState } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'
import { drawRaster } from './raster.ts'
import { Vector } from './vector.tsx'

const VECTOR = new Set(['emblem', 'ship', 'station', 'glyph'])
const PX = 288

const cache = new Map<string, string>()
const waiting = new Map<string, { art: Art; done: Set<(url: string) => void> }>()
let running = false

/** Draws one picture per idle moment, so opening a busy board never freezes. */
function pump(): void {
  const next = waiting.entries().next().value
  if (!next) { running = false; return }
  const [key, job] = next
  waiting.delete(key)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PX
  drawRaster(canvas.getContext('2d')!, PX, job.art)
  canvas.toBlob((blob) => {
    const url = blob ? URL.createObjectURL(blob) : ''
    cache.set(key, url)
    job.done.forEach((f) => f(url))
  })
  setTimeout(pump, 0)
}

const keyOf = (a: Art) => [a.kind, a.variant ?? '', a.seed, a.color ?? ''].join('|')

function Raster({ art }: { art: Art }) {
  const key = keyOf(art)
  const [url, setUrl] = useState(() => cache.get(key))
  useEffect(() => {
    const have = cache.get(key)
    if (have) { setUrl(have); return }
    const job = waiting.get(key) ?? { art, done: new Set<(u: string) => void>() }
    job.done.add(setUrl)
    waiting.set(key, job)
    if (!running) { running = true; setTimeout(pump, 0) }
    return () => { job.done.delete(setUrl) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return url ? <img src={url} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} /> : null
}

export const ArtPicture = memo(function ArtPicture({ art }: { art: Art }) {
  return VECTOR.has(art.kind) ? <Vector art={art} /> : <Raster art={art} />
}, (a, b) => keyOf(a.art) === keyOf(b.art))

/** An entity's picture: the uploaded one, else the drawn one, else its type icon. */
export function ArtView({ entity, size, worldId, src }: { entity: Pick<Entity, 'type' | 'name' | 'art' | 'image'>; size: number; worldId?: string; /** Where the uploaded picture is, when not in a world. */ src?: string }) {
  const box = { width: size, height: size, flex: 'none' as const, display: 'grid', placeItems: 'center' }
  if (entity.image) {
    const w = worldId ?? getState().world?.id ?? ''
    return <span style={box}><img src={src ?? assetUrl(w, entity.image)} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: Math.min(8, size / 8) }} /></span>
  }
  if (entity.art) return <span style={box}><ArtPicture art={entity.art} /></span>
  return <span style={box}><TypeIcon type={entity.type} size={size * 0.55} /></span>
}
