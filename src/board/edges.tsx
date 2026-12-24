import { memo } from 'react'
import { EdgeLabelRenderer, useInternalNode } from '@xyflow/react'
import type { Edge, EdgeProps, InternalNode } from '@xyflow/react'

export type LineData = { label: string; color: string; arrow: boolean; bend: number; dashed?: boolean }
export type LineEdge = Edge<LineData, 'line'>

interface Box { cx: number; cy: number; hw: number; hh: number; round: boolean }
function box(n: InternalNode): Box {
  const w = n.measured.width ?? 100, h = n.measured.height ?? 100
  const { x, y } = n.internals.positionAbsolute
  // Tokens are a round picture with a name beneath: lines aim at the picture.
  if (n.type === 'entity' && (n.data as { view?: string }).view === 'token') return { cx: x + w / 2, cy: y + w / 2, hw: w * 0.42, hh: w * 0.42, round: true }
  return { cx: x + w / 2, cy: y + h / 2, hw: w / 2 + 4, hh: h / 2 + 4, round: false }
}
/** Where a line from the middle of `b` towards (tx,ty) leaves it. */
function leave(b: Box, tx: number, ty: number): [number, number] {
  const dx = tx - b.cx, dy = ty - b.cy, d = Math.hypot(dx, dy) || 1
  if (b.round) return [b.cx + (dx / d) * b.hw, b.cy + (dy / d) * b.hh]
  const k = Math.min(b.hw / Math.abs(dx || 1e-6), b.hh / Math.abs(dy || 1e-6))
  return [b.cx + dx * k, b.cy + dy * k]
}

export const LineEdgeView = memo(function LineEdgeView({ id, source, target, data, selected }: EdgeProps<LineEdge>) {
  const a = useInternalNode(source), b = useInternalNode(target)
  if (!a || !b || !data) return null
  const A = box(a), B = box(b)
  const mx = (A.cx + B.cx) / 2, my = (A.cy + B.cy) / 2
  const dx = B.cx - A.cx, dy = B.cy - A.cy, d = Math.hypot(dx, dy) || 1
  const qx = mx + (-dy / d) * data.bend * 2, qy = my + (dx / d) * data.bend * 2
  const [x1, y1] = leave(A, qx, qy), [x2, y2] = leave(B, qx, qy)
  const path = `M${x1} ${y1}Q${qx} ${qy} ${x2} ${y2}`
  const lx = 0.25 * x1 + 0.5 * qx + 0.25 * x2, ly = 0.25 * y1 + 0.5 * qy + 0.25 * y2
  const ang = Math.atan2(y2 - qy, x2 - qx), s = 9
  return (
    <>
      <path d={path} fill="none" stroke="transparent" strokeWidth={18} className="react-flow__edge-interaction" />
      <path d={path} fill="none" stroke={data.color} strokeWidth={selected ? 3.5 : 2} strokeDasharray={data.dashed ? '6 5' : undefined} strokeLinecap="round" />
      {data.arrow && <path fill={data.color} d={`M${x2} ${y2}L${x2 - s * Math.cos(ang - 0.45)} ${y2 - s * Math.sin(ang - 0.45)}L${x2 - s * Math.cos(ang + 0.45)} ${y2 - s * Math.sin(ang + 0.45)}z`} />}
      {data.label && (
        <EdgeLabelRenderer>
          <button type="button" data-edge={id} tabIndex={-1} className={'line-label nopan' + (selected ? ' on' : '')}
            style={{ transform: `translate(-50%,-50%) translate(${lx}px,${ly}px)`, ['--c' as string]: data.color }}>{data.label}</button>
        </EdgeLabelRenderer>
      )}
    </>
  )
})
