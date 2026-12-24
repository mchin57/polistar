import { rng } from '../art/noise.ts'

let tile: string | null = null
/** A repeating patch of night sky, drawn once. */
export function starTile(): string {
  if (tile) return tile
  const S = 900, c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!, r = rng(42)
  for (let i = 0; i < 420; i++) {
    const x = r() * S, y = r() * S, m = r() ** 7
    g.globalAlpha = 0.16 + m * 0.75
    g.fillStyle = ['#ffffff', '#cdd8ff', '#ffe3c4', '#d9c8ff'][Math.floor(r() * 4)]
    g.beginPath(); g.arc(x, y, 0.5 + m * 1.5, 0, 7); g.fill()
  }
  return (tile = `url(${c.toDataURL()})`)
}
