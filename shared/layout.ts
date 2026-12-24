import type { Board } from './types.ts'

export const DEFAULT_SIZE = {
  card: { w: 240, h: 232 },
  token: { w: 128, h: 152 },
  page: { w: 340, h: 400 },
  note: { w: 190, h: 150 },
  text: { w: 280, h: 48 },
  frame: { w: 620, h: 420 },
  image: { w: 320, h: 220 },
} as const

const GAP = 28

/** First free w-by-h gap, reading left to right in rows from the board's top-left corner. */
export function findSpot(b: Board, w: number, h: number): { x: number; y: number } {
  const taken = Object.values(b.items)
  if (!taken.length) return { x: 0, y: 0 }
  const solid = taken
  const x0 = Math.min(...solid.map((i) => i.x)), y0 = Math.min(...solid.map((i) => i.y))
  const width = Math.max(1100, Math.max(...solid.map((i) => i.x + i.w)) - x0)
  const clear = (x: number, y: number) =>
    solid.every((i) => x + w + GAP <= i.x || i.x + i.w + GAP <= x || y + h + GAP <= i.y || i.y + i.h + GAP <= y)
  for (let y = y0; ; y += 40) {
    for (let x = x0; x + w <= x0 + width; x += 40) if (clear(x, y)) return { x, y }
  }
}
