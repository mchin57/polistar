/** Emblems, ships, stations and type pictures, as SVG in a 200 by 200 box. */
import type { ReactNode } from 'react'
import type { Art } from '../../shared/types.ts'
import { rng, shade } from './noise.ts'

const around = (n: number, f: (a: number, i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f((i / n) * 360, i))
const poly = (n: number, r: number, turn = -90, cx = 100, cy = 100) =>
  Array.from({ length: n }, (_, i) => { const a = ((turn + (i / n) * 360) * Math.PI) / 180; return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}` }).join(' ')
const starPts = (n: number, R: number, r: number, turn = -90) =>
  Array.from({ length: n * 2 }, (_, i) => { const q = i % 2 ? r : R, a = ((turn + (i / (n * 2)) * 360) * Math.PI) / 180; return `${(100 + Math.cos(a) * q).toFixed(1)},${(100 + Math.sin(a) * q).toFixed(1)}` }).join(' ')

export const EMBLEMS = ['crown', 'hex', 'eye', 'sun', 'ring', 'blade', 'star', 'broken']

function Emblem({ art }: { art: Art }) {
  const r = rng(art.seed)
  const c = art.color ?? '#e0604c', dark = shade(c, -0.72), mid = shade(c, -0.38), lite = shade(c, 0.45)
  const v = EMBLEMS.includes(art.variant ?? '') ? art.variant! : EMBLEMS[Math.floor(r() * 7)]
  const field = Math.floor(r() * 4), n = 5 + Math.floor(r() * 4)
  const shapes: ReactNode[] = [
    <circle key="f" cx="100" cy="100" r="86" />, <polygon key="f" points={poly(6, 92)} />,
    <path key="f" d="M28 26h144v78c0 40-32 62-72 78-40-16-72-38-72-78z" />, <polygon key="f" points={poly(8, 90, -67.5)} />,
  ]
  const mark: Record<string, ReactNode> = {
    crown: <><path d="M52 124 44 70l28 22 28-42 28 42 28-22-8 54z" fill={lite} /><rect x="52" y="131" width="96" height="11" fill={lite} />{[44, 100, 156].map((x, i) => <circle key={x} cx={x} cy={i === 1 ? 44 : 64} r="6" fill={c} />)}</>,
    hex: <>{[[100, 100], ...Array.from({ length: 6 }, (_, i) => [100 + Math.cos((i * Math.PI) / 3 + Math.PI / 6) * 39, 100 + Math.sin((i * Math.PI) / 3 + Math.PI / 6) * 39])].map(([x, y], i) => <polygon key={i} points={poly(6, 20, -90, x, y)} fill={i === 0 ? lite : (art.seed >> i) & 1 ? c : 'none'} stroke={lite} strokeWidth="3" />)}</>,
    eye: <><path d="M34 100q66-62 132 0-66 62-132 0z" fill="none" stroke={lite} strokeWidth="7" /><circle cx="100" cy="100" r="25" fill={c} /><circle cx="100" cy="100" r="10" fill={dark} />{around(n, (a) => <rect key={a} x="98" y="32" width="4" height="15" fill={lite} transform={`rotate(${a} 100 100)`} />)}</>,
    sun: <>{around(n * 2, (a, i) => <path key={a} d={`M94 66 100 ${i % 2 ? 44 : 32}l6 ${i % 2 ? 22 : 34}z`} fill={i % 2 ? c : lite} transform={`rotate(${a} 100 100)`} />)}<circle cx="100" cy="100" r="28" fill={lite} /><circle cx="100" cy="100" r="17" fill={dark} /></>,
    ring: <><circle cx="100" cy="100" r="50" fill="none" stroke={lite} strokeWidth="6" /><circle cx="100" cy="100" r="33" fill="none" stroke={c} strokeWidth="3" />{around(n, (a, i) => <circle key={a} cx="100" cy="50" r={i % 2 ? 7 : 11} fill={i % 2 ? c : lite} stroke={dark} strokeWidth="4" transform={`rotate(${a} 100 100)`} />)}<circle cx="100" cy="100" r="11" fill={lite} /></>,
    blade: <><path d="M100 28 114 112 100 128 86 112z" fill={lite} /><path d="M100 28 114 112 100 128z" fill={c} /><rect x="66" y="126" width="68" height="9" fill={lite} /><rect x="95" y="135" width="10" height="28" fill={lite} />{[-1, 1].map((s) => <path key={s} d="M62 118Q38 88 52 50 58 88 80 106z" fill={c} transform={s > 0 ? 'translate(200 0) scale(-1 1)' : undefined} />)}</>,
    star: <><polygon points={starPts(n, 64, 27)} fill={lite} /><polygon points={starPts(n, 34, 15)} fill={dark} /><circle cx="100" cy="100" r="8" fill={c} /></>,
    broken: <><g transform="rotate(8 100 100) translate(5 -3)"><path d="M100 42a58 58 0 0 1 0 116l9-28-12-22 14-24z" fill={lite} /></g><g transform="rotate(-5 100 100) translate(-6 4)"><path d="M98 42a58 58 0 0 0 0 116l7-28-14-22 14-26z" fill={c} /></g></>,
  }
  return <><g fill={dark} stroke={mid} strokeWidth="6">{shapes[field]}</g><g transform="translate(100 100) scale(.9) translate(-100 -100)">{mark[v]}</g></>
}

const METAL = { hi: '#c9ccd8', mid: '#878da0', lo: '#4a4e62', deep: '#262838', glass: '#ffd890' }
const Win = ({ x, y, n, gap = 7, w = 4, h = 2.6 }: { x: number; y: number; n: number; gap?: number; w?: number; h?: number }) =>
  <>{Array.from({ length: n }, (_, i) => <rect key={i} x={x + i * gap} y={y} width={w} height={h} fill={METAL.glass} opacity={(i * 7 + n) % 5 === 0 ? 0.25 : 0.95} />)}</>
const Flame = ({ x, y, h, l = 26 }: { x: number; y: number; h: number; l?: number }) =>
  <><path d={`M${x} ${y - h / 2}L${x - l} ${y}L${x} ${y + h / 2}z`} fill="#6fc4ff" opacity=".55" /><path d={`M${x} ${y - h / 4}L${x - l * 0.55} ${y}L${x} ${y + h / 4}z`} fill="#eefaff" /></>

export const SHIPS = ['fighter', 'freighter', 'frigate', 'capital', 'ark', 'scout', 'liner', 'hulk']

/** Side views, nose to the right. */
function Ship({ art }: { art: Art }) {
  const r = rng(art.seed), c = art.color ?? '#93a7bd', { hi, mid, lo, deep } = METAL
  const v = SHIPS.includes(art.variant ?? '') ? art.variant! : SHIPS[Math.floor(r() * 7)]
  const boxes = Array.from({ length: 6 }, (_, i) => [c, shade(c, -0.35), mid, shade(c, 0.2)][Math.floor(r() * 4 + i) % 4])
  const s: Record<string, ReactNode> = {
    fighter: <><Flame x={44} y={104} h={18} l={34} /><path d="M58 96 34 58h22l44 36z" fill={lo} /><path d="M46 92h66l66 14-66 12H46l-6-13z" fill={mid} /><path d="M46 92h66l66 14H42z" fill={hi} /><path d="M104 92q14-16 34 6l6 5h-38z" fill="#ffcf7a" /><path d="M66 112 48 144h24l42-28z" fill={shade(c, -0.25)} /><path d="M66 112 48 144h8l30-31z" fill={c} /><path d="M100 125h62v4h-62z" fill={deep} /></>,
    freighter: <><Flame x={24} y={106} h={24} /><rect x="24" y="86" width="26" height="40" fill={lo} /><rect x="24" y="86" width="26" height="12" fill={mid} /><rect x="48" y="101" width="98" height="9" fill={deep} />{boxes.map((b, i) => <g key={i}><rect x={54 + (i % 3) * 30} y={i < 3 ? 76 : 112} width="27" height="23" fill={b} /><path d={`M${61 + (i % 3) * 30} ${i < 3 ? 76 : 112}v23m7-23v23m7-23v23`} stroke={deep} strokeWidth="1.4" opacity=".5" /></g>)}<path d="M144 84h22l16 14v18l-12 10h-26z" fill={mid} /><path d="M144 84h22l16 14h-38z" fill={hi} /><path d="M164 96h16l2 6h-18z" fill="#ffcf7a" /></>,
    frigate: <><Flame x={26} y={98} h={13} /><Flame x={26} y={114} h={13} /><path d="M26 88h34l14-10h40l10 12 62 14-62 16H26z" fill={mid} /><path d="M26 88h34l14-10h40l10 12 62 14H26z" fill={hi} /><path d="M78 78 86 58h16l6 20z" fill={lo} /><path d="M92 58V40" stroke={hi} strokeWidth="2.5" /><path d="M30 104h126l-10 4H30z" fill={c} /><path d="M54 120h52l-10 14H62z" fill={lo} /><Win x={66} y={95} n={9} /><path d="M118 88h30v-4h-30z" fill={deep} /></>,
    capital: <><Flame x={16} y={92} h={15} l={14} /><Flame x={16} y={110} h={15} l={14} /><path d="M16 80h34l10-14h50l14 14 66 22-66 24H16z" fill={mid} /><path d="M16 80h34l10-14h50l14 14 66 22H16z" fill={hi} /><path d="M66 66l8-26h20l5 12h11l4 14z" fill={lo} /><path d="M74 40h20l2 5H72z" fill={c} /><rect x="16" y="100" width="150" height="6" fill={c} /><Win x={28} y={90} n={15} gap={6.5} /><Win x={34} y={112} n={14} gap={6.5} /><Win x={77} y={54} n={4} gap={6} />{[60, 92, 124].map((x) => <g key={x}><rect x={x} y="124" width="14" height="7" fill={lo} /><path d={`M${x + 12} 128h16`} stroke={deep} strokeWidth="3" /></g>)}</>,
    ark: <><Flame x={20} y={100} h={26} l={16} /><rect x="20" y="84" width="18" height="32" fill={lo} /><rect x="36" y="94" width="142" height="12" fill={deep} />{[52, 86, 120].map((x, i) => <g key={x}><ellipse cx={x + 10} cy="100" rx="11" ry="46" fill={mid} /><ellipse cx={x + 7} cy="100" rx="9" ry="46" fill={hi} /><ellipse cx={x + 7} cy="100" rx="4.5" ry="33" fill={i === 1 ? '#7cc48a' : c} />{[-30, -15, 0, 15, 30].map((d) => <rect key={d} x={x + 14} y={99 + d} width="3" height="3" fill={METAL.glass} />)}</g>)}<path d="M152 86h16l14 14-14 14h-16z" fill={hi} /><path d="M160 94h12l5 6h-17z" fill="#ffcf7a" /></>,
    scout: <><Flame x={50} y={102} h={14} l={30} /><path d="M50 92q50-22 104 10-54 24-104 10z" fill={mid} /><path d="M50 92q50-22 104 10H46z" fill={hi} /><path d="M106 88q18-3 30 9h-32z" fill="#ffcf7a" /><path d="M70 90 58 66h10l22 21z" fill={c} /><circle cx="86" cy="72" r="2" fill={hi} /><path d="M82 118q10 14 26 0z" fill={c} /><path d="M154 102h22" stroke={hi} strokeWidth="2" /></>,
    liner: <><Flame x={22} y={106} h={16} /><path d="M22 98q10-8 28-8h96q28 0 40 16-14 18-46 18H50q-18 0-28-10z" fill={hi} /><path d="M20 108h166q-14 16-46 16H50q-20 0-30-12z" fill={shade(c, -0.15)} /><path d="M56 90q6-26 34-26h34q18 0 26 26z" fill={mid} /><path d="M72 70h52q12 0 16 8H64z" fill="#ffcf7a" opacity=".85" /><Win x={44} y={98} n={18} gap={7} h={3} /><Win x={66} y={82} n={11} gap={7} h={3} /></>,
    hulk: <><path d="M20 84l22 4 10-16 26 6 4 14 20-6 6 18-12 14 8 12-60 2-26-14z" fill={lo} /><path d="M20 84l22 4 10-16 26 6 4 14 20-6 3 9-83 3z" fill={mid} /><path d="M124 88l22 6 36 12-30 16-24-4 6-12-14-6z" fill={lo} /><path d="M124 88l22 6 36 12-62-2z" fill={mid} /><path d="M46 100h20v12H46zM142 104h12v8h-12z" fill={deep} /><path d="M104 96l14 6M108 112l12-2M96 122l6 14" stroke={mid} strokeWidth="2" /><path d="M60 76v-20M36 128l-6 16" stroke={lo} strokeWidth="3" /><path d="M108 78l8-6 6 8-8 5zM112 132l9 2-3 8-8-3z" fill={mid} /><rect x="72" y="96" width="5" height="3" fill="#ff7a5a" /></>,
  }
  return <g transform={v === 'hulk' ? 'rotate(-11 100 100)' : 'rotate(-7 100 100)'}>{s[v]}</g>
}

export const STATIONS = ['ring', 'spindle', 'platform', 'spire', 'hub']
function Station({ art }: { art: Art }) {
  const r = rng(art.seed), c = art.color ?? '#8fb3c9', { hi, mid, lo, deep, glass } = METAL
  const v = STATIONS.includes(art.variant ?? '') ? art.variant! : STATIONS[Math.floor(r() * 5)]
  const s: Record<string, ReactNode> = {
    ring: <><g transform="rotate(-16 100 100)"><ellipse cx="100" cy="100" rx="82" ry="36" fill="none" stroke={lo} strokeWidth="15" /><ellipse cx="100" cy="97" rx="82" ry="36" fill="none" stroke={hi} strokeWidth="8" />{around(26, (a) => { const t = (a * Math.PI) / 180; return <rect key={a} x={98 + Math.cos(t) * 82} y={102 + Math.sin(t) * 36} width="4" height="3" fill={glass} /> })}<path d="M100 64v72M22 100h156" stroke={mid} strokeWidth="5" /><rect x="86" y="58" width="28" height="84" rx="6" fill={mid} /><rect x="86" y="58" width="12" height="84" rx="6" fill={hi} /><rect x="86" y="92" width="28" height="10" fill={c} /><path d="M100 58V30M100 142v24" stroke={hi} strokeWidth="3" /></g></>,
    spindle: <><path d="M100 14v172" stroke={hi} strokeWidth="3" />{[[46, 20, 13], [70, 38, 16], [100, 56, 20], [130, 38, 16], [154, 20, 13]].map(([y, w, h], i) => <g key={y}><rect x={100 - w} y={y - h / 2} width={w * 2} height={h} rx="4" fill={lo} /><rect x={100 - w} y={y - h / 2} width={w * 2} height={h * 0.45} rx="3" fill={i === 2 ? c : hi} /><Win x={100 - w + 5} y={y + 2} n={Math.floor((w * 2 - 8) / 8)} gap={8} /></g>)}<path d="M20 100h24M156 100h24" stroke={mid} strokeWidth="4" /><rect x="10" y="84" width="12" height="32" fill={shade(c, -0.3)} /><rect x="178" y="84" width="12" height="32" fill={shade(c, -0.3)} /></>,
    platform: <><path d="M22 104h156l-18 20H40z" fill={lo} /><rect x="22" y="94" width="156" height="12" fill={hi} />{[[34, 34], [58, 54], [84, 26], [112, 62], [140, 40]].map(([x, h], i) => <g key={x}><rect x={x} y={94 - h} width="20" height={h} fill={i % 2 ? mid : lo} /><rect x={x} y={94 - h} width="20" height="5" fill={i === 3 ? c : hi} />{Array.from({ length: Math.floor(h / 11) }, (_, k) => <Win key={k} x={x + 3} y={94 - h + 10 + k * 10} n={2} gap={8} />)}</g>)}<path d="M60 124v30M100 124v46M140 124v26" stroke={mid} strokeWidth="6" /><circle cx="100" cy="172" r="7" fill={c} /></>,
    spire: <><path d="M100 12 112 84 100 188 88 84z" fill={mid} /><path d="M100 12 100 188 88 84z" fill={hi} />{[70, 104, 134].map((y, i) => <g key={y}><ellipse cx="100" cy={y} rx={58 - i * 14} ry={13 - i * 2.5} fill="none" stroke={i ? mid : c} strokeWidth="7" /><ellipse cx="100" cy={y - 2} rx={58 - i * 14} ry={13 - i * 2.5} fill="none" stroke={hi} strokeWidth="2" /></g>)}<Win x={97} y={48} n={1} /><Win x={97} y={88} n={1} /><Win x={97} y={118} n={1} /></>,
    hub: <><g>{around(6, (a, i) => <g key={a} transform={`rotate(${a + 15} 100 100)`}><path d="M100 78V44" stroke={mid} strokeWidth="8" /><rect x="82" y="16" width="36" height="28" rx="5" fill={i % 2 ? lo : mid} /><rect x="82" y="16" width="36" height="9" rx="4" fill={i % 3 === 0 ? c : hi} /><Win x={87} y={32} n={4} gap={7} /></g>)}</g><circle cx="100" cy="100" r="31" fill={lo} /><circle cx="97" cy="97" r="27" fill={hi} /><circle cx="100" cy="100" r="15" fill={deep} /><circle cx="100" cy="100" r="8" fill={glass} /></>,
  }
  return <>{s[v]}</>
}

/** A made-up face, always symmetrical: shape, eyes and crest come from the seed. */
function Creature({ art }: { art: Art }) {
  const r = rng(art.seed), c = art.color ?? '#7cc36a', dark = shade(c, -0.6), mid = shade(c, -0.25), lite = shade(c, 0.35)
  const w = 34 + r() * 22, top = 38 + r() * 16, jaw = 12 + r() * 30, bottom = 142 + r() * 20
  const crest = Math.floor(r() * 5), eyes = 1 + Math.floor(r() * 3), eyeR = 6 + r() * 6, slit = r() > 0.5, mouth = Math.floor(r() * 3)
  const half = (k: ReactNode) => <><g>{k}</g><g transform="translate(200 0) scale(-1 1)">{k}</g></>
  const horn = [
    <path key="a" d={`M${100 - w * 0.6} ${top + 16}Q${46 - w * 0.2} 34 ${30} 18Q62 24 ${100 - w * 0.2} ${top + 6}z`} fill={dark} />,
    <g key="b">{[0, 1, 2, 3].map((i) => <path key={i} d={`M${100 - i * 11} ${top + 8}q${-8 - i * 7} -26 ${-3 - i * 10} -${34 - i * 4}`} fill="none" stroke={i % 2 ? c : lite} strokeWidth="5" strokeLinecap="round" />)}</g>,
    <path key="c" d={`M${100 - w + 4} ${top + 40}L${34} ${top + 6}L${100 - w * 0.5} ${top + 14}z`} fill={mid} />,
    <g key="d">{[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={100 - w * 0.96 - 3 + i * 1.5} cy={top + 34 + i * 15} r={8 - i} fill={i % 2 ? lite : mid} />)}</g>,
    <path key="e" d={`M100 ${top - 24}L88 ${top + 14}h12z`} fill={lite} />,
  ][crest]
  return <>
    {half(<path d="M100 150Q56 150 34 200H100z" fill={dark} />)}
    {half(horn)}
    {half(<path d={`M101 ${top}Q${100 - w} ${top} ${100 - w} ${top + 48}Q${100 - w} ${bottom - 24} ${100 - jaw} ${bottom}H101z`} fill={c} />)}
    <path d={`M100 ${top}Q${100 + w} ${top} ${100 + w} ${top + 48}Q${100 + w} ${bottom - 24} ${100 + jaw} ${bottom}H100z`} fill={mid} />
    {half(<>{Array.from({ length: eyes }, (_, i) => { const x = 100 - w * (0.42 + i * 0.12), y = top + 42 + i * 19, q = eyeR * (1 - i * 0.24); return <g key={i}><ellipse cx={x} cy={y} rx={q * 1.25} ry={q} fill="#15101f" transform={`rotate(14 ${x} ${y})`} />{slit ? <ellipse cx={x} cy={y} rx={q * 0.24} ry={q * 0.8} fill={lite} /> : <circle cx={x + 1} cy={y - 1} r={q * 0.4} fill={lite} />}</g> })}
      {mouth === 0 && <path d={`M100 ${bottom - 16}q-9 3 -15 -3`} fill="none" stroke={dark} strokeWidth="4" strokeLinecap="round" />}
      {mouth === 1 && [0, 1, 2].map((i) => <path key={i} d={`M${96 - i * 8} ${bottom - 14}q-4 18 ${-2 - i * 5} 30`} fill="none" stroke={i % 2 ? c : lite} strokeWidth="6" strokeLinecap="round" />)}
      {mouth === 2 && [0, 1, 2].map((i) => <path key={i} d={`M${97 - i * 7} ${bottom - 22}v11`} stroke={dark} strokeWidth="3" />)}</>)}
  </>
}

/** Head and shoulders with no features: the person fills in who it is. */
function Person({ art }: { art: Art }) {
  const r = rng(art.seed), c = art.color ?? '#e9a0a6', dark = shade(c, -0.68), mid = shade(c, -0.35)
  const skin = ['#f0c8a4', '#d9a07a', '#a8714c', '#7a4c34', '#54352a', '#8fa8a0'][Math.floor(r() * 6)]
  const hair = ['#241a20', '#4a2f26', '#8c5a34', '#c9c2c8', '#7a2f2a', '#d8b068'][Math.floor(r() * 6)]
  const style = Math.floor(r() * 7), coat = Math.floor(r() * 4), shadow = shade(skin, -0.3)
  return <>
    {style === 1 && <path d="M58 90q-6-56 42-56t42 56q4 40 12 62H46q10-24 12-62z" fill={hair} />}
    {style === 5 && <path d="M52 92q-4-62 48-62t48 62v58H52z" fill={mid} />}
    <path d="M24 200q4-44 46-52l30-4 30 4q42 8 46 52z" fill={mid} />
    <path d="M100 144l30 4q42 8 46 52h-76z" fill={dark} />
    <path d="M84 118h32v28q-16 14-32 0z" fill={shadow} />
    {coat === 0 && <path d="M72 146l28 34 28-34 8 4-36 50-36-50z" fill={c} />}
    {coat === 1 && <path d="M78 138q22 16 44 0l4 14q-26 18-52 0z" fill={c} />}
    {coat === 2 && <><path d="M34 172q12-22 40-24l-6 22zM166 172q-12-22-40-24l6 22z" fill={c} /><path d="M98 160h4v40h-4z" fill={c} /></>}
    {coat === 3 && <><path d="M100 154v46" stroke={c} strokeWidth="5" />{[0, 1, 2].map((i) => <rect key={i} x="58" y={170 + i * 9} width="18" height="5" fill={c} />)}</>}
    <path d="M66 84q0-42 34-42t34 42q0 34-20 46-14 8-28 0-20-12-20-46z" fill={skin} />
    <path d="M100 42q34 0 34 42 0 34-20 46-7 4-14 4z" fill={shadow} opacity=".55" />
    {style === 0 && <path d="M62 82q-4-50 40-50 40 0 36 50-8-22-22-26-26 8-46-2-6 12-8 28z" fill={hair} />}
    {style === 1 && <path d="M62 88q0-48 38-50 38 2 38 50-10-28-38-34-28 6-38 34z" fill={hair} />}
    {style === 2 && <><circle cx="100" cy="30" r="14" fill={hair} /><path d="M64 78q2-40 36-40t36 40q-14-22-36-22T64 78z" fill={hair} /></>}
    {style === 3 && <path d="M88 60 92 18q8-6 16 0l4 42q-12-6-24 0z" fill={hair} />}
    {style === 4 && <><path d="M58 90q0-58 42-58t42 58v10H58z" fill={mid} /><path d="M68 72h64q6 0 6 10-2 18-16 18-10 0-22-8-12 8-22 8-14 0-16-18 0-10 6-10z" fill="#ffcf7a" /><path d="M76 78h22" stroke="#fff4d8" strokeWidth="4" /></>}
    {style === 5 && <path d="M56 96q-2-60 44-60t44 60q-6-38-44-40-38 2-44 40z" fill={c} />}
  </>
}

function Glyph({ art }: { art: Art }) {
  const r = rng(art.seed), c = art.color ?? '#a9a4ba', dark = shade(c, -0.7), mid = shade(c, -0.4), lite = shade(c, 0.4)
  switch (art.variant) {
    case 'species': return <Creature art={art} />
    case 'character': return <Person art={art} />
    case 'settlement': {
      const b = Array.from({ length: 11 }, (_, i) => ({ x: 14 + i * 16, h: 34 + r() * 52 + (1 - Math.abs(i - 5) / 5) * 62, w: 13 + r() * 9 }))
      return <><circle cx={60 + r() * 80} cy="62" r="24" fill={shade(c, 0.1)} opacity=".5" />{b.map((k, i) => <rect key={i} x={k.x} y={176 - k.h * 0.72 - 18} width={k.w} height={k.h * 0.72 + 18} fill={dark} />)}{b.map((k, i) => i % 2 === 0 && <g key={i}><rect x={k.x - 2} y={176 - k.h} width={k.w} height={k.h} fill={mid} /><rect x={k.x - 2} y={176 - k.h} width={k.w} height="4" fill={c} />{Array.from({ length: Math.floor(k.h / 13) }, (_, j) => r() > 0.35 && <rect key={j} x={k.x + 2} y={184 - k.h + j * 12} width={k.w - 9} height="4" fill="#ffd890" />)}</g>)}<rect x="8" y="176" width="184" height="6" fill={c} /></>
    }
    case 'location': return <><path d="M40 178V92q0-60 60-60t60 60v86z" fill={mid} /><path d="M56 178V94q0-46 44-46t44 46v84z" fill={dark} /><path d="M70 178V98q0-34 30-34t30 34v80z" fill={shade(c, 0.1)} /><path d="M82 178v-76q0-24 18-24t18 24v76z" fill="#ffe2a8" /><path d="M24 178h152v8H24z" fill={c} />{r() > 0.5 && <circle cx="100" cy="40" r="7" fill={lite} />}</>
    case 'technology': { const n = 5 + Math.floor(r() * 4); return <><circle cx="100" cy="100" r="70" fill={dark} />{around(n, (a, i) => <g key={a} transform={`rotate(${a} 100 100)`}><path d={`M100 72V48l${i % 2 ? 14 : -14}-14V18`} fill="none" stroke={i % 2 ? c : lite} strokeWidth="4" /><circle cx={100 + (i % 2 ? 14 : -14)} cy="18" r="6" fill={i % 2 ? c : lite} /></g>)}<polygon points={poly(6, 32)} fill={mid} stroke={c} strokeWidth="4" /><circle cx="100" cy="100" r="13" fill="#ffe2a8" /></> }
    case 'artifact': { const k = 40 + r() * 16; return <><polygon points={`100,22 ${100 + k},76 ${100 + k * 0.7},140 100,180 ${100 - k * 0.7},140 ${100 - k},76`} fill={c} /><polygon points={`100,22 ${100 + k},76 100,92`} fill={lite} /><polygon points={`100,22 ${100 - k},76 100,92`} fill={shade(c, 0.2)} /><polygon points={`${100 + k},76 ${100 + k * 0.7},140 100,92`} fill={mid} /><polygon points={`100,180 ${100 + k * 0.7},140 100,92`} fill={dark} /><polygon points={`100,180 ${100 - k * 0.7},140 100,92`} fill={mid} /></> }
    case 'event': { const n = 9 + Math.floor(r() * 6); return <><polygon points={starPts(n, 84, 44)} fill={mid} /><polygon points={starPts(n, 60, 30, -80)} fill={c} /><circle cx="100" cy="100" r="22" fill="#fff0c8" /></> }
    case 'era': {
      const sand = 18 + r() * 34
      return <><rect x="44" y="20" width="112" height="15" rx="4" fill={c} /><rect x="44" y="165" width="112" height="15" rx="4" fill={c} /><path d="M58 35h84c0 38-32 48-32 65s32 27 32 65H58c0-38 32-48 32-65S58 73 58 35z" fill={dark} /><path d="M72 62h56c-7 17-22 24-28 34-6-10-21-17-28-34z" fill={mid} /><path d={`M62 165q8-${sand} 38-${sand}t38 ${sand}z`} fill={lite} /><path d="M100 94v50" stroke={lite} strokeWidth="4" /></>
    }
    case 'economy': {
      const stacks = [44, 100, 156].map((x) => ({ x, n: 2 + Math.floor(r() * 7) }))
      return <>{stacks.map((s) => Array.from({ length: s.n }, (_, i) => <g key={`${s.x}-${i}`}><path d={`M${s.x - 25} ${160 - i * 15}v11a25 9 0 0 0 50 0v-11z`} fill={mid} stroke={dark} strokeWidth="2" /><ellipse cx={s.x} cy={160 - i * 15} rx="25" ry="9" fill={i === s.n - 1 ? lite : c} stroke={dark} strokeWidth="2" /></g>))}</>
    }
    case 'culture': { const n = 6 + Math.floor(r() * 3); return <>{around(n, (a, i) => <g key={a} transform={`rotate(${a} 100 100)`}><ellipse cx="100" cy="50" rx="16" ry="34" fill={i % 2 ? c : mid} stroke={dark} strokeWidth="4" /><circle cx="100" cy="42" r="5" fill={lite} /></g>)}<circle cx="100" cy="100" r="22" fill={dark} /><circle cx="100" cy="100" r="12" fill={lite} /></> }
    case 'story': return <><path d="M100 54Q70 34 26 42v110q44-8 74 12z" fill={mid} /><path d="M100 54q30-20 74-12v110q-44-8-74 12z" fill={c} />{[0, 1, 2, 3].map((i) => <g key={i} stroke={dark} strokeWidth="4" fill="none"><path d={`M42 ${66 + i * 18}q26-3 44 7`} stroke={lite} /><path d={`M158 ${66 + i * 18}q-26-3-44 7`} /></g>)}</>
    case 'scene': return <><rect x="26" y="70" width="148" height="96" fill={dark} /><path d="M26 70h148V50H26z" fill={c} />{[0, 1, 2, 3].map((i) => <path key={i} d={`M${34 + i * 38} 70l14-20h16l-14 20z`} fill={dark} />)}<path d="M36 156l38-46 24 28 20-20 46 38z" fill={mid} /><circle cx="140" cy="98" r="11" fill="#ffe2a8" /></>
    default: return <><circle cx="100" cy="100" r="62" fill={mid} /><circle cx="100" cy="100" r="26" fill={c} /></>
  }
}

export function Vector({ art }: { art: Art }) {
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden style={{ display: 'block' }}>
      {art.kind === 'emblem' ? <Emblem art={art} /> : art.kind === 'ship' ? <Ship art={art} /> : art.kind === 'station' ? <Station art={art} /> : <Glyph art={art} />}
    </svg>
  )
}
