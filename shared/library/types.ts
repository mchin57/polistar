import type { Art, EntityView, NoteColor } from '../types.ts'

/** A ready-made thing, possibly with more things nested inside it. */
export interface AssetNode {
  /** Lets `relations` and documents (`world:$key`) in the same asset point here. */
  key?: string
  type: string
  name: string
  summary: string
  art?: Art
  fields?: Record<string, string>
  tags?: string[]
  /** Markdown. */
  doc?: string
  view?: EntityView
  start?: number
  end?: number
  /** Position on the parent's board; leave out for automatic. */
  x?: number
  y?: number
  children?: AssetNode[]
  /** Sticky notes placed on this node's own board. */
  notes?: { text: string; color?: NoteColor; x?: number; y?: number }[]
}

export type AssetCategory =
  | 'Planets' | 'Stars and systems' | 'Deep space' | 'Empires' | 'Factions' | 'Species'
  | 'Characters' | 'Ships' | 'Stations and places' | 'Technology' | 'Events and stories'

export interface Asset {
  /** kebab-case, unique */
  id: string
  category: AssetCategory
  node: AssetNode
  /** Connections between keyed nodes. `kind` is a relationKinds key. */
  relations?: { from: string; to: string; kind: string; note?: string }[]
}
