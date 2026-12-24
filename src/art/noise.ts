/** Small deterministic random and noise helpers. Same seed, same picture. */
export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Noise3 = (x: number, y: number, z: number) => number

/** Gradient noise in roughly -1..1. */
export function noise3(seed: number): Noise3 {
  const r = rng(seed)
  const p = new Uint8Array(512)
  const src = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [src[i], src[j]] = [src[j], src[i]] }
  for (let i = 0; i < 512; i++) p[i] = src[i & 255]
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const grad = (h: number, x: number, y: number, z: number) => {
    const u = (h & 15) < 8 ? x : y
    const v = (h & 15) < 4 ? y : (h & 15) === 12 || (h & 15) === 14 ? x : z
    return (h & 1 ? -u : u) + (h & 2 ? -v : v)
  }
  const mix = (t: number, a: number, b: number) => a + t * (b - a)
  return (x, y, z) => {
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z)
    const X = fx & 255, Y = fy & 255, Z = fz & 255
    x -= fx; y -= fy; z -= fz
    const u = fade(x), v = fade(y), w = fade(z)
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z
    return mix(w,
      mix(v, mix(u, grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z)), mix(u, grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z))),
      mix(v, mix(u, grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1)), mix(u, grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1))))
  }
}

export function fbm(n: Noise3, x: number, y: number, z: number, octaves: number): number {
  let sum = 0, amp = 0.5, f = 1
  for (let i = 0; i < octaves; i++) { sum += amp * n(x * f, y * f, z * f); f *= 2.03; amp *= 0.5 }
  return sum * 1.6
}
/** Sharp ridges, 0..1. */
export function ridged(n: Noise3, x: number, y: number, z: number, octaves: number): number {
  let sum = 0, amp = 0.5, f = 1
  for (let i = 0; i < octaves; i++) { const v = 1 - Math.abs(n(x * f, y * f, z * f)) * 1.7; sum += amp * Math.max(0, v) ** 3; f *= 2.1; amp *= 0.5 }
  return Math.min(1, sum * 1.15)
}

export type RGB = [number, number, number]
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
export const mixc = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Colour along a list of [position, colour] stops. */
export function ramp(stops: [number, RGB][], t: number): RGB {
  if (t <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mixc(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]))
  return stops[stops.length - 1][1]
}
export const toHex = (c: RGB) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
export const shade = (h: string, t: number) => toHex(t < 0 ? mixc(hex(h), [14, 10, 24], -t) : mixc(hex(h), [255, 250, 240], t))
