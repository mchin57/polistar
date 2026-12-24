/** Pictures of things in space, drawn pixel by pixel onto a transparent canvas. */
import type { Art } from '../../shared/types.ts'
import { fbm, hex, mixc, noise3, ramp, ridged, rng, smooth } from './noise.ts'
import type { Noise3, RGB } from './noise.ts'

type Stops = [number, RGB][]
const S = (...a: [number, string][]): Stops => a.map(([t, c]) => [t, hex(c)])

interface Look {
  /** Colour by height (-1..1). */
  ground?: Stops
  /** Below this height is liquid. */
  sea?: number
  seaColor?: [string, string]
  seaGlow?: boolean
  scale: number
  bump: number
  ridges?: number
  /** Latitude (0..1) where polar caps start. */
  caps?: number
  clouds?: number
  cloudColor?: string
  air: string
  airStrength: number
  bands?: string[]
  lights?: number
  craters?: number
  radius?: number
}

const LOOKS: Record<string, Look> = {
  ocean: { ground: S([-1, '#3f7f6a'], [0.45, '#5f9a68'], [1, '#c9c79a']), sea: 0.42, seaColor: ['#0b2f66', '#2a86b8'], scale: 1.7, bump: 0.6, caps: 0.93, clouds: 0.55, air: '#7cc4ff', airStrength: 0.9 },
  terran: { ground: S([-0.2, '#c8b887'], [0.05, '#5f8f4a'], [0.35, '#3f6b3b'], [0.6, '#8a7a5c'], [0.9, '#efefef']), sea: 0.0, seaColor: ['#0c2a5c', '#2b76a8'], scale: 1.6, bump: 1.1, caps: 0.86, clouds: 0.5, air: '#8ccaff', airStrength: 0.85 },
  desert: { ground: S([-1, '#6d3a24'], [-0.3, '#a65f35'], [0.1, '#cf8c4f'], [0.5, '#e3b57a'], [1, '#f4dcae']), scale: 1.5, bump: 1.5, ridges: 0.35, caps: 0.96, air: '#ffc890', airStrength: 0.5 },
  ice: { ground: S([-1, '#5d8fb5'], [-0.2, '#a9d0e4'], [0.2, '#dcedf5'], [1, '#ffffff']), scale: 1.9, bump: 0.9, ridges: -0.55, clouds: 0.15, air: '#bfe6ff', airStrength: 0.7 },
  lava: { ground: S([-1, '#120d10'], [0, '#2a1c1d'], [0.5, '#4a3230'], [1, '#6b4a42']), sea: -0.18, seaColor: ['#ffb02e', '#e23a12'], seaGlow: true, scale: 2.1, bump: 1.8, air: '#ff6a3a', airStrength: 0.6 },
  jungle: { ground: S([-0.4, '#1f4a35'], [0, '#2f7a3f'], [0.3, '#5aa045'], [0.6, '#96b552'], [1, '#d3c77a']), sea: -0.32, seaColor: ['#0c4a4d', '#2a9a86'], scale: 2.1, bump: 1.1, clouds: 0.62, air: '#a7f0b8', airStrength: 0.75 },
  gas: { bands: ['#e8c9a0', '#c98f5e', '#f0dcc0', '#a8643f', '#dcb084', '#8d5238', '#f3e3cb'], scale: 1, bump: 0, air: '#ffdcb0', airStrength: 0.45, radius: 0.44 },
  ringed: { bands: ['#d9cfa4', '#bba678', '#eee4c2', '#a48e68', '#d2c294'], scale: 1, bump: 0, air: '#fff0c8', airStrength: 0.4, radius: 0.27 },
  city: { ground: S([-1, '#2b2c3c'], [0, '#4a4a5c'], [0.4, '#6f6b78'], [1, '#a29a9c']), scale: 2.2, bump: 0.7, clouds: 0.3, cloudColor: '#c8b8b0', air: '#ffb884', airStrength: 0.6, lights: 1 },
  toxic: { ground: S([-1, '#3b3a12'], [0, '#7a7a1f'], [0.5, '#b3a634'], [1, '#e0d56a']), sea: -0.25, seaColor: ['#2f5a10', '#93c224'], scale: 1.8, bump: 0.9, clouds: 0.72, cloudColor: '#d8dc7c', air: '#d4f060', airStrength: 1 },
  barren: { ground: S([-1, '#3e3a3c'], [0, '#78706c'], [0.5, '#a0968e'], [1, '#c8beb2']), scale: 2.2, bump: 1.4, craters: 26, air: '#c8c0b8', airStrength: 0.1 },
  storm: { bands: ['#274a86', '#3b74b4', '#1b2f63', '#69a4d2', '#2d5a9c', '#a4cbe6'], scale: 1, bump: 0, air: '#86c0ff', airStrength: 0.8, radius: 0.42 },
  tidal: { ground: S([-1, '#5d3a2c'], [0, '#a7643c'], [0.5, '#c9905c'], [1, '#e8c79a']), scale: 1.7, bump: 1.2, air: '#ffb48c', airStrength: 0.6 },
  crystal: { ground: S([-1, '#3a1f66'], [-0.1, '#7a4cc0'], [0.3, '#c08af0'], [0.7, '#f0c8ff'], [1, '#ffffff']), scale: 2.0, bump: 2.2, ridges: 0.8, air: '#e0a8ff', airStrength: 0.7 },
  shattered: { ground: S([-1, '#2a2024'], [0, '#5f4a48'], [0.5, '#8d7468'], [1, '#b79c88']), sea: -0.42, seaColor: ['#ffc24a', '#f0561c'], seaGlow: true, scale: 1.9, bump: 1.9, air: '#ff9468', airStrength: 0.25, radius: 0.33 },
  moon: { ground: S([-1, '#4c4d56'], [0, '#8c8c94'], [0.5, '#b2b1b6'], [1, '#dcdadb']), scale: 1.9, bump: 0.9, craters: 34, air: '#c8c8d8', airStrength: 0.06, radius: 0.33 },
}
export const PLANET_VARIANTS = Object.keys(LOOKS)

const LIGHT = (() => { const v = [-0.62, -0.5, 0.6]; const l = Math.hypot(...v); return v.map((a) => a / l) })()

function put(d: Uint8ClampedArray, i: number, c: RGB, a: number) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a * 255 }

function planet(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  const r = rng(art.seed + 1)
  const variant = art.variant && LOOKS[art.variant] ? art.variant : PLANET_VARIANTS[Math.floor(r() * (PLANET_VARIANTS.length - 1))]
  const L = LOOKS[variant]
  const n = noise3(art.seed + 11), n2 = noise3(art.seed + 77)
  const R = size * (L.radius ?? 0.4)
  const c = size / 2
  const tilt = (r() - 0.5) * 0.9
  const ct = Math.cos(tilt), st = Math.sin(tilt)
  const hue = r() * 0.24 - 0.12
  const off = [r() * 50, r() * 50, r() * 50]
  const spot = { lat: (r() - 0.5) * 0.9, lon: r() * 0.9 - 0.3, w: 0.14 + r() * 0.12 }
  const craters = Array.from({ length: L.craters ?? 0 }, () => {
    const z = r() * 1.6 - 0.6, a = r() * Math.PI * 2, q = Math.sqrt(Math.max(0, 1 - Math.min(1, z * z)))
    return { x: Math.cos(a) * q, y: Math.sin(a) * q, z, s: 0.04 + r() ** 3 * 0.2 }
  })
  const seaA = L.seaColor && hex(L.seaColor[0]), seaB = L.seaColor && hex(L.seaColor[1])
  const air = hex(L.air), cloudC = hex(L.cloudColor ?? '#ffffff')
  const bands = L.bands?.map(hex)
  const shards = variant === 'shattered' ? noise3(art.seed + 5) : null

  const height = (x: number, y: number, z: number) => {
    const s = L.scale
    let h = fbm(n, x * s + off[0], y * s + off[1], z * s + off[2], 6)
    if (L.ridges) {
      const g = ridged(n2, x * s * 1.3, y * s * 1.3, z * s * 1.3, 4)
      h = h * (1 - Math.abs(L.ridges) * 0.5) + (g - 0.4) * L.ridges
    }
    for (const k of craters) {
      const d = Math.hypot(x - k.x, y - k.y, z - k.z) / k.s
      if (d < 1.35) h += d < 1 ? (d * d - 0.75) * 0.55 * Math.min(1, k.s * 9) : (1.35 - d) * 0.45 * Math.min(1, k.s * 9)
    }
    return h
  }

  const img = ctx.createImageData(size, size)
  const pad = 1.22
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const X = (px + 0.5 - c) / R, Y = (py + 0.5 - c) / R
      const d2 = X * X + Y * Y
      if (d2 > pad * pad) continue
      const i = (py * size + px) * 4
      const dist = Math.sqrt(d2)
      if (dist >= 1) {
        const lit = smooth(-0.5, 0.8, (X * LIGHT[0] + Y * LIGHT[1]) / dist)
        const g = Math.exp(-(dist - 1) * 17) * L.airStrength * 0.6 * (0.12 + lit)
        if (g > 0.004) put(img.data, i, air, Math.min(1, g))
        // soft edge
        const edge = 1 - (dist - 1) * R
        if (edge <= 0) continue
      }
      const k = Math.min(1, 0.9999 / dist)
      const x0 = X * k, y0 = Y * k, z = Math.sqrt(Math.max(0, 1 - x0 * x0 - y0 * y0))
      const x = x0 * ct + y0 * st, y = -x0 * st + y0 * ct
      const lat = Math.abs(y)
      let col: RGB, glow = 0, spec = 0
      let nx = x0, ny = y0, nz = z

      if (bands) {
        const warp = fbm(n, x * 1.4 + off[0], y * 5, z * 1.4, 4) * (variant === 'storm' ? 0.26 : 0.13)
        let v = (y + warp) * (variant === 'ringed' ? 4.2 : 3.4) + 10
        const dx = x - spot.lon, dy = (y - spot.lat) * 2.1
        const sd = Math.hypot(dx, dy) / spot.w
        if (sd < 1.5) v += (1.5 - sd) * 0.9 * (variant === 'ringed' ? 0 : 1)
        const f = Math.floor(v), t = v - f
        col = mixc(bands[((f % bands.length) + bands.length) % bands.length], bands[(((f + 1) % bands.length) + bands.length) % bands.length], smooth(0.15, 0.85, t))
        const fine = fbm(n2, x * 3, y * 22, z * 3, 3)
        col = mixc(col, fine > 0 ? [255, 248, 235] : [40, 22, 30], Math.abs(fine) * 0.32)
      } else {
        const h = height(x, y, z)
        const sea = L.sea ?? -9
        if (h < sea && seaA && seaB) {
          const depth = smooth(0, 0.5, sea - h)
          col = L.seaGlow ? mixc(seaB, seaA, depth) : mixc(seaB, seaA, depth)
          if (L.seaGlow) glow = 0.75 + depth * 0.25
          else spec = 1
        } else {
          col = ramp(L.ground!, h)
          if (L.bump) {
            const e = 0.018
            const hx = height(x + e, y, z) - h, hy = height(x, y + e, z) - h
            const b = L.bump * 2.4
            nx -= (hx * ct - hy * st) * b; ny -= (hx * st + hy * ct) * b
            const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len
          }
        }
        if (L.caps && lat + fbm(n2, x * 4, y * 4, z * 4, 3) * 0.1 > L.caps) { col = mixc(col, [240, 246, 252], 0.92); spec = 0 }
        if (variant === 'tidal') {
          const face = x0 * LIGHT[0] + y0 * LIGHT[1] + z * LIGHT[2]
          if (face < 0.42) col = mixc(col, face < 0.2 ? [205, 226, 240] : [70, 120, 84], smooth(0.42, 0.34, face))
        }
        if (L.clouds) {
          const q = fbm(n2, x * 2.1 + off[1] + fbm(n, x * 2, y * 2, z * 2, 2) * 0.5, y * 3.4, z * 2.1, 5)
          const cl = smooth(0.5 - L.clouds * 0.75, 0.85 - L.clouds * 0.5, q)
          col = mixc(col, cloudC, cl * 0.88); spec *= 1 - cl; glow *= 1 - cl
          if (cl > 0.3) { nx = nx * 0.5 + x0 * 0.5; ny = ny * 0.5 + y0 * 0.5; nz = nz * 0.5 + z * 0.5 }
        }
      }
      if (hue) col = hue > 0 ? [col[0] * (1 + hue), col[1], col[2] * (1 - hue)] : [col[0] * (1 + hue), col[1], col[2] * (1 - hue)]

      const lambert = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]
      const soft = x0 * LIGHT[0] + y0 * LIGHT[1] + z * LIGHT[2]
      let light = Math.max(0, lambert) * smooth(-0.12, 0.25, soft)
      light = 0.055 + light * 1.12
      if (spec) {
        const hz = LIGHT[2] + 1, hl = Math.hypot(LIGHT[0], LIGHT[1], hz)
        const s = Math.max(0, (x0 * LIGHT[0] + y0 * LIGHT[1] + z * hz) / hl) ** 70
        col = [col[0] * light + s * 190, col[1] * light + s * 190, col[2] * light + s * 180]
      } else col = [col[0] * light, col[1] * light, col[2] * light]
      if (glow) { const g = ramp(S([0, '#d8300c'], [0.6, '#ff7a1c'], [1, '#ffdf80']), glow); col = mixc(col, g, glow * 0.9) }
      if (L.lights && soft < 0.6) {
        const grid = ridged(n, x * 7, y * 7, z * 7, 3) * (fbm(n2, x * 3, y * 3, z * 3, 2) + 0.55)
        const on = smooth(0.42, 0.75, grid) * smooth(0.6, 0.1, soft)
        col = mixc(col, [255, 206, 128], on)
      }
      const rim = (1 - z) ** 2.6 * L.airStrength * smooth(-0.25, 0.5, soft)
      col = mixc(col, air, Math.min(0.8, rim))
      let a = Math.min(1, (1 - dist) * R + 1)
      if (shards) {
        const crack = shards(x0 * 2.1 + 3, y0 * 2.1, 0.5) + x0 * 0.55 - y0 * 0.25
        if (crack > 0.42) a = 0
        else if (crack > 0.36) col = mixc(col, [255, 140, 50], 0.75)
      }
      if (a > 0) {
        if (dist >= 1 && img.data[i + 3]) { col = mixc([img.data[i], img.data[i + 1], img.data[i + 2]], col, a); a = Math.max(a, img.data[i + 3] / 255) }
        put(img.data, i, col, Math.max(0, a))
      }
    }
  }

  if (variant === 'ringed') { rings(ctx, size, img, R, c, r, tilt); return }
  ctx.putImageData(img, 0, 0)
  if (variant === 'shattered') {
    for (let k = 0; k < 26; k++) {
      const t = r(), a = -0.45 + (r() - 0.5) * 1.1, d = R * (0.72 + t * 0.75), s = R * (0.02 + r() * 0.1 * (1.1 - t))
      rock(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, s, r)
    }
  }
}

function rock(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, r: () => number, tone = 0): void {
  const pts = 7, a0 = r() * 6
  const path = new Path2D()
  for (let i = 0; i < pts; i++) {
    const a = a0 + (i / pts) * Math.PI * 2, q = s * (0.7 + r() * 0.5)
    path[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q)
  }
  path.closePath()
  const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s)
  g.addColorStop(0, tone ? '#c9bfb4' : '#a98f80'); g.addColorStop(0.55, '#5e4f4e'); g.addColorStop(1, '#1e181e')
  ctx.fillStyle = g
  ctx.fill(path)
}

function rings(ctx: CanvasRenderingContext2D, size: number, img: ImageData, R: number, c: number, r: () => number, tilt: number): void {
  const body = document.createElement('canvas'); body.width = body.height = size
  body.getContext('2d')!.putImageData(img, 0, 0)
  const angle = tilt * 0.6 - 0.32, squash = 0.3
  const lines = Array.from({ length: 34 }, (_, i) => ({ q: 1.32 + i * 0.0155, a: i === 20 || i === 21 ? 0.03 : 0.25 + r() * 0.65, t: r() }))
  const half = (front: boolean) => {
    ctx.save(); ctx.translate(c, c); ctx.rotate(angle); ctx.scale(1, squash)
    for (const l of lines) {
      ctx.beginPath(); ctx.arc(0, 0, R * l.q, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2)
      ctx.lineWidth = R * 0.017
      const g = ctx.createLinearGradient(-R * 1.8, 0, R * 1.8, 0)
      const tone = l.t > 0.5 ? '235,218,184' : '190,166,132'
      g.addColorStop(0, `rgba(${tone},${l.a})`); g.addColorStop(0.55, `rgba(${tone},${l.a * 0.8})`); g.addColorStop(1, `rgba(${tone},${l.a * 0.35})`)
      ctx.strokeStyle = g; ctx.stroke()
    }
    ctx.restore()
  }
  half(false); ctx.drawImage(body, 0, 0); half(true)
}

const STAR: Record<string, [string, string, string]> = {
  yellow: ['#fff6d8', '#ffc84a', '#f08a1e'], red: ['#ffd9b0', '#f4683a', '#a81f1c'], blue: ['#ffffff', '#9cc8ff', '#3f74e8'],
  white: ['#ffffff', '#e4ecff', '#9fb0e0'], neutron: ['#ffffff', '#b8f2ff', '#48a8e0'],
}
function sun(ctx: CanvasRenderingContext2D, size: number, cx: number, cy: number, R: number, key: string, seed: number): void {
  const [core, mid, edge] = STAR[key].map(hex)
  const glow = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, Math.min(cx, cy, size - cx, size - cy, R * 2.3))
  const m = mid.map(Math.round).join(',')
  glow.addColorStop(0, `rgba(${m},.75)`); glow.addColorStop(0.35, `rgba(${m},.24)`); glow.addColorStop(1, `rgba(${m},0)`)
  ctx.fillStyle = glow; ctx.fillRect(0, 0, size, size)
  const n = noise3(seed + 3)
  const D = Math.ceil(R * 2) + 2, t = document.createElement('canvas'); t.width = t.height = D
  const tc = t.getContext('2d')!, img = tc.createImageData(D, D)
  for (let py = 0; py < D; py++) for (let px = 0; px < D; px++) {
    const X = (px + 0.5 - D / 2) / R, Y = (py + 0.5 - D / 2) / R, d = Math.hypot(X, Y)
    const a = Math.min(1, (1 - d) * R + 0.5); if (a <= 0) continue
    const z = Math.sqrt(Math.max(0, 1 - d * d))
    const g = ridged(n, X * 3.2, Y * 3.2, z * 3.2, 4), b = fbm(n, X * 1.6 + 9, Y * 1.6, z * 1.6, 3)
    let col = mixc(edge, mid, smooth(0, 0.65, z + b * 0.3))
    col = mixc(col, core, smooth(0.25, 0.9, z * 0.75 + g * 0.45))
    if (b < -0.38) col = mixc(col, edge, smooth(-0.38, -0.6, b) * 0.7)
    put(img.data, (py * D + px) * 4, col, a)
  }
  tc.putImageData(img, 0, 0)
  ctx.drawImage(t, cx - D / 2, cy - D / 2)
}
function star(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  const r = rng(art.seed)
  const v = art.variant ?? ['yellow', 'red', 'blue', 'white'][Math.floor(r() * 4)]
  const c = size / 2
  if (v === 'binary') { sun(ctx, size, size * 0.38, size * 0.44, size * 0.2, 'yellow', art.seed); sun(ctx, size, size * 0.69, size * 0.61, size * 0.115, 'blue', art.seed + 1); return }
  if (v === 'neutron') {
    ctx.save(); ctx.translate(c, c); ctx.rotate(0.5 + r() * 0.5)
    for (const s of [1, -1]) {
      const g = ctx.createLinearGradient(0, 0, 0, s * c * 0.96)
      g.addColorStop(0, 'rgba(190,242,255,.95)'); g.addColorStop(1, 'rgba(90,170,240,0)')
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-size * 0.012, 0); ctx.lineTo(size * 0.012, 0); ctx.lineTo(size * 0.055 * s, s * c * 0.96); ctx.lineTo(-size * 0.055 * s, s * c * 0.96); ctx.fill()
    }
    ctx.strokeStyle = 'rgba(130,210,255,.35)'; ctx.lineWidth = size * 0.006
    for (const q of [0.2, 0.29, 0.38]) { ctx.beginPath(); ctx.ellipse(0, 0, size * q, size * q * 0.45, 0, 0, 7); ctx.stroke() }
    ctx.restore()
    sun(ctx, size, c, c, size * 0.09, 'neutron', art.seed); return
  }
  sun(ctx, size, c, c, size * (v === 'red' ? 0.34 : v === 'white' ? 0.2 : 0.28), STAR[v] ? v : 'yellow', art.seed)
}

function dots(ctx: CanvasRenderingContext2D, r: () => number, count: number, at: () => [number, number], colors: string[], max: number): void {
  for (let i = 0; i < count; i++) {
    const [x, y] = at()
    ctx.globalAlpha = 0.35 + r() * 0.65; ctx.fillStyle = colors[Math.floor(r() * colors.length)]
    const s = 0.35 + r() ** 4 * max
    ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill()
  }
  ctx.globalAlpha = 1
}
const gauss = (r: () => number) => (r() + r() + r() - 1.5) / 1.5

function galaxy(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  const r = rng(art.seed), c = size / 2, v = art.variant ?? 'spiral'
  ctx.save(); ctx.translate(c, c); ctx.rotate(r() * 3); ctx.scale(1, 0.62)
  const R = size * 0.46
  ctx.globalCompositeOperation = 'lighter'
  const blob = (x: number, y: number, s: number, col: string, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`)
    ctx.fillStyle = g; ctx.fillRect(x - s, y - s, s * 2, s * 2)
  }
  const arms = v === 'spiral' ? 2 + Math.floor(r() * 2) : 0, twist = 3.4 + r() * 1.8
  const point = (): [number, number] => {
    if (v === 'elliptical') { const a = r() * 7, q = R * Math.abs(gauss(r)) * 0.95; return [Math.cos(a) * q, Math.sin(a) * q] }
    if (v === 'ring') { const a = r() * 7, q = R * (0.74 + gauss(r) * 0.13); return [Math.cos(a) * q, Math.sin(a) * q] }
    const q = r() ** 0.75, a = Math.floor(r() * arms) * ((Math.PI * 2) / arms) + q * twist + gauss(r) * (1.15 - q * 0.45)
    return [Math.cos(a) * q * R, Math.sin(a) * q * R]
  }
  const cols = ['150,130,255', '255,130,190', '110,180,255', '255,190,140']
  for (let i = 0; i < 300; i++) { const [x, y] = point(); blob(x, y, size * (0.03 + r() * 0.05), cols[Math.floor(r() * cols.length)], 0.07) }
  dots(ctx, r, 1300, point, ['#ffffff', '#cfdcff', '#ffe6c8', '#ffc4dc'], size / 170)
  blob(0, 0, R * (v === 'elliptical' ? 0.75 : 0.42), '255,226,180', 0.95); blob(0, 0, R * 0.16, '255,250,235', 1)
  ctx.restore()
}

function cloud(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  const n: Noise3 = noise3(art.seed + 4), r = rng(art.seed)
  const base = hex(art.color ?? ['#e07fc4', '#5fb8e0', '#e88a5a', '#7cd0a8', '#a07cf0'][Math.floor(r() * 5)])
  const other: RGB = [base[2] * 0.75 + 40, base[0] * 0.55 + 30, base[1] * 0.9 + 60]
  const img = ctx.createImageData(size, size)
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const X = (px / size - 0.5) * 2, Y = (py / size - 0.5) * 2, d = Math.hypot(X, Y)
    const wx = fbm(n, X * 1.3, Y * 1.3, 3, 4), wy = fbm(n, X * 1.3 + 5, Y * 1.3, 8, 4)
    const v = fbm(n, X * 1.5 + wx * 1.3, Y * 1.5 + wy * 1.3, 1, 6), f = ridged(n, X * 1.8 + wx, Y * 1.8 + wy, 6, 5)
    const a = smooth(0.92, 0.25, d + wx * 0.3) * smooth(1, 0.85, d) * smooth(-0.55, 0.45, v + f * 0.35)
    if (a <= 0.004) continue
    let col = mixc(other, base, smooth(-0.3, 0.4, v)); col = mixc(col, [255, 244, 236], smooth(0.5, 1, f * 0.7 + v * 0.7) * 0.75)
    put(img.data, (py * size + px) * 4, col, a * 0.95)
  }
  ctx.putImageData(img, 0, 0)
  dots(ctx, r, 46, () => [size * (0.5 + gauss(r) * 0.42), size * (0.5 + gauss(r) * 0.42)], ['#ffffff', '#ffeedd'], size / 90)
}

function hole(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  const r = rng(art.seed), n = noise3(art.seed + 2), c = size / 2, R = size * 0.155, ang = -0.25 + r() * 0.5
  const img = ctx.createImageData(size, size), ca = Math.cos(ang), sa = Math.sin(ang)
  const hot = S([0, '#fff8e6'], [0.25, '#ffd98a'], [0.55, '#ff8c3a'], [1, '#8a1f1a'])
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x0 = (px + 0.5 - c) / R, y0 = (py + 0.5 - c) / R, x = x0 * ca + y0 * sa, y = -x0 * sa + y0 * ca
    const d = Math.hypot(x, y)
    let a = 0, col: RGB = [4, 2, 8]
    // light from the far side of the disc, bent over the top and under the bottom
    const halo = Math.exp(-(((d - 1.28) / 0.17) ** 2)) * (0.75 + 0.25 * -y)
    const doppler = 0.72 - 0.38 * (x / Math.max(1, d))
    if (halo > 0.01) { col = ramp(hot, 0.45 - halo * 0.35); a = halo * (0.55 + doppler * 0.6) }
    if (d < 1.08) { const k = smooth(1.08, 1.0, d); col = mixc(col, [4, 2, 8], k); a = Math.max(a, k) }
    const e = Math.hypot(x, y / 0.2)
    if (e > 1.25 && e < 3.05 && (y > -0.02 || d > 1.12)) {
      const th = Math.atan2(y / 0.2, x), t = (e - 1.25) / 1.8
      const streak = 0.7 + 0.5 * fbm(n, e * 5, Math.cos(th + e) * 1.2, Math.sin(th + e) * 1.2, 4)
      const k = smooth(0, 0.08, t) * smooth(1, 0.35, t) * streak * (0.55 + doppler)
      if (k > 0) { const q = Math.min(1, k); col = mixc(col, ramp(hot, t * 1.05), q); a = Math.max(a, q) }
    }
    if (a > 0.004) put(img.data, (py * size + px) * 4, col, Math.min(1, a))
  }
  ctx.putImageData(img, 0, 0)
}

function system(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  const r = rng(art.seed), c = size / 2, count = 3 + Math.floor(r() * 4)
  const kind = ['yellow', 'yellow', 'red', 'blue', 'white'][Math.floor(r() * 5)]
  ctx.save(); ctx.translate(c, c); ctx.rotate(-0.32 + r() * 0.2)
  const cols = ['#5fa8d8', '#d98a52', '#8fc47a', '#d8c8a0', '#b48ae0', '#9fb4c4', '#e0705a']
  const bodies: [number, number, number, string][] = []
  for (let i = 0; i < count; i++) {
    const q = size * (0.17 + (i / Math.max(1, count - 1)) * 0.29), a = r() * 7
    ctx.strokeStyle = 'rgba(190,176,226,.42)'; ctx.lineWidth = Math.max(1, size / 220)
    ctx.beginPath(); ctx.ellipse(0, 0, q, q * 0.42, 0, 0, 7); ctx.stroke()
    bodies.push([Math.cos(a) * q, Math.sin(a) * q * 0.42, size * (0.016 + r() * 0.024), cols[Math.floor(r() * cols.length)]])
  }
  const ball = ([x, y, s, col]: [number, number, number, string]) => {
    const g = ctx.createRadialGradient(x * 0.985, y * 0.985, 0, x, y, s); g.addColorStop(0, col); g.addColorStop(0.75, col); g.addColorStop(1, '#1c1428')
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill()
  }
  bodies.filter((b) => b[1] < 0).forEach(ball)
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); sun(ctx, size, c, c, size * 0.085, kind, art.seed); ctx.restore()
  bodies.filter((b) => b[1] >= 0).forEach(ball)
  ctx.restore()
}

function belt(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  const r = rng(art.seed), c = size / 2, ang = -0.5 + r() * 0.3
  const all = Array.from({ length: 120 }, () => {
    const t = gauss(r), off = gauss(r) * (0.13 - Math.abs(t) * 0.06), depth = r() ** 2.6
    return { x: c + (Math.cos(ang) * t * 0.5 - Math.sin(ang) * off) * size, y: c + (Math.sin(ang) * t * 0.5 + Math.cos(ang) * off) * size, s: size * (0.004 + depth * 0.055) }
  }).sort((a, b) => a.s - b.s)
  for (const k of all) rock(ctx, k.x, k.y, k.s, r, 1)
}

export function drawRaster(ctx: CanvasRenderingContext2D, size: number, art: Art): void {
  switch (art.kind) {
    case 'planet': return planet(ctx, size, art)
    case 'star': return star(ctx, size, art)
    case 'galaxy': return galaxy(ctx, size, art)
    case 'nebula': return cloud(ctx, size, art)
    case 'blackhole': return hole(ctx, size, art)
    case 'system': return system(ctx, size, art)
    case 'belt': return belt(ctx, size, art)
  }
}
