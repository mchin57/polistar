/**
 * The whole data model. Everything in a world is an Entity in one tree.
 * An entity has a document (Markdown), typed fields, and a board (a canvas).
 * An entity's children always appear on its board, so the tree and the boards
 * can never disagree.
 */

export type Status = 'idea' | 'draft' | 'canon'

export type ArtKind =
  | 'planet' | 'star' | 'galaxy' | 'nebula' | 'blackhole' | 'system' | 'belt'
  | 'emblem' | 'ship' | 'station' | 'glyph'

/** Procedural picture. `variant` picks the look, `seed` makes it unique. */
export interface Art {
  kind: ArtKind
  variant?: string
  seed: number
  /** Main colour (hex). Used by emblems, ships, stations, glyphs, nebulae. */
  color?: string
}

export interface Entity {
  id: string
  /** null only for the root entity, which stands for the world itself. */
  parentId: string | null
  type: string
  name: string
  /** One or two sentences, shown on cards. */
  summary: string
  status: Status
  /** Asset file name of an uploaded picture. Wins over `art`. */
  image?: string
  art?: Art
  /** Free-form; template keys come from entityTypes.ts, others are custom. */
  fields: Record<string, string>
  tags: string[]
  /** When it began / ended, in the world's calendar. Events use start. */
  start?: number
  end?: number
  /** Position among siblings in the outline. */
  order: number
  /** Its place among the documents: in a book, a section or another document. Null: in none of them. */
  shelf?: { parentId: string | null; order: number }
  /** Markdown. Links to other entities are written [Name](world:entity-id). */
  doc: string
  /** Goes up by one on every document change; used to detect clashes. */
  docRev: number
  createdAt: string
  updatedAt: string
  /** Set on the top entity of a deleted branch. */
  trashedAt?: string
}

export type ItemKind = 'entity' | 'note' | 'text' | 'frame' | 'image'
/** card: picture + summary. token: just the picture + name. page: shows the document. */
export type EntityView = 'card' | 'token' | 'page'
export type NoteColor = 'yellow' | 'coral' | 'green' | 'blue' | 'violet' | 'white'

export interface BoardItem {
  id: string
  kind: ItemKind
  x: number
  y: number
  w: number
  h: number
  z: number
  /** kind 'entity'. A child of this board, or a shortcut to something elsewhere. */
  entityId?: string
  view?: EntityView
  /** note / text / frame title / image caption */
  text?: string
  color?: NoteColor
  /** kind 'image' */
  image?: string
}

/** A line between two board items where at least one is not an entity. */
export interface BoardLink {
  id: string
  from: string
  to: string
  label: string
}

export type BoardBackground = 'stars' | 'plain' | 'grid' | 'image'

export interface Board {
  background: BoardBackground
  /** Asset file name when background is 'image'. Its width is `imageWidth` board units. */
  image?: string
  imageWidth?: number
  items: Record<string, BoardItem>
  links: Record<string, BoardLink>
}

/** A connection between two entities. Drawn on every board that shows both. */
export interface Relation {
  id: string
  from: string
  to: string
  /** Key from relationKinds in entityTypes.ts, or any custom word. */
  kind: string
  note: string
  start?: number
  end?: number
}

/** Groups documents. It is not a place in the world, so it has no board. */
export interface Folder {
  id: string
  kind: 'book' | 'section'
  name: string
  /** Another folder, or null at the top. */
  parentId: string | null
  order: number
}

/** How eras were kept before they became things of their own. Turned into entities when a world is loaded. */
export interface Era { id: string; name: string; start: number; end?: number }

export interface Calendar {
  /** Written after a year number, e.g. "AE" gives "412 AE". May be empty. */
  suffix: string
  /** The story's present year. */
  now?: number
  /** Always empty now; see `Era`. */
  eras: Era[]
}

export interface World {
  id: string
  name: string
  /** Goes up by one with every change set. */
  rev: number
  rootId: string
  calendar: Calendar
  entities: Record<string, Entity>
  /** Keyed by entity id. Every entity has one. */
  boards: Record<string, Board>
  relations: Record<string, Relation>
  /** Books and sections, for ordering documents. See shelf.ts. */
  folders: Record<string, Folder>
  createdAt: string
}

export interface WorldInfo { id: string; name: string; entities: number; updatedAt: string }

export type Actor = 'you' | 'claude'

/** What the person has on screen; lets Claude know what "this" means. */
export interface ViewState {
  worldId: string | null
  /** Entity whose board/document is open. */
  entityId: string | null
  mode: 'board' | 'document' | 'timeline' | 'web' | 'checks'
  /** Selected entity ids. */
  selection: string[]
  /** Document kept open beside the main area. */
  docked?: string | null
  at: string
}

export interface HistoryEntry {
  rev: number
  actor: Actor
  label: string
  at: string
  undone: boolean
}
