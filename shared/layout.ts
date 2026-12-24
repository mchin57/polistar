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

const GAP = 60

/** First free w-by-h gap, reading left to right in rows from the board's top-left corner. */
export function findSpot(b: Board, w: number, h: number): { x: number; y: number } {
  // Plain copies: `b` may be an immer draft, where every property read is slow.
  const taken = Object.values(b.items).map((i) => { const { x, y, w, h } = i; return { x, y, w, h } })
  if (!taken.length) return { x: 0, y: 0 }
  const x0 = Math.min(...taken.map((i) => i.x)), y0 = Math.min(...taken.map((i) => i.y))
  const right = Math.max(x0 + Math.max(1100, w), ...taken.map((i) => i.x + i.w))
  for (let y = y0; ; y += 40) {
    const row = taken.filter((i) => y + h + GAP > i.y && i.y + i.h + GAP > y)
    for (let x = x0; x + w <= right; ) {
      const hit = row.find((i) => x + w + GAP > i.x && i.x + i.w + GAP > x)
      if (!hit) return { x, y }
      x += Math.max(40, Math.ceil((hit.x + hit.w + GAP - x) / 40) * 40)
    }
  }
}
