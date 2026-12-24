import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import type { Editor, Range } from '@tiptap/core'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold, ExternalLink, Heading2, Heading3, Image as ImageIcon, Italic, Link2, Link2Off, List, ListChecks, ListOrdered, Minus, Plus, Quote, Strikethrough, Table, Underline,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { isTrashed, newId } from '../../shared/ops.ts'
import { backlinks, plain } from '../../shared/text.ts'
import { entityType } from '../../shared/entityTypes.ts'
import type { Entity } from '../../shared/types.ts'
import { api } from '../api.ts'
import { ArtView } from '../art/Art.tsx'
import { change, followLink, getState, openEntity, setState, toast, useWorld } from '../store.ts'
import { TypeIcon } from '../ui/parts.tsx'
import { Field } from '../inspector/Field.tsx'
import { matchEntities, parentPath } from '../inspector/match.ts'
import { allowedHref, parseMarkdown, schemaExtensions, tidyEntities, toMarkdown, worldId as linkTarget } from './markdown.ts'
import { Saver } from './saver.ts'
import { suggest } from './suggest.ts'
import type { Item, MenuState } from './suggest.ts'
import { FONTS, SIZES } from './textStyle.ts'
import './doc.css'

/** Where you were in each document: a position in the text, and how far below the top of the window it was. */
const spots = new Map<string, { pos: number; off: number }>()

export function DocumentView({ entityId, docked = false }: { entityId: string; docked?: boolean }) {
  const world = useWorld()
  const e = world.entities[entityId]
  if (!e || isTrashed(world, entityId)) {
    return <div className="view"><div className="empty"><h2>This page is gone</h2><p>It may be in the trash.</p></div></div>
  }
  return <Page key={`${world.id}/${entityId}`} e={e} docked={docked} />
}

interface MenuItem extends Item { label: string; icon: ReactNode; detail?: string }
type Menu = MenuState & { items: MenuItem[] }

// ---------- "@" ----------
function insertLink(editor: Editor, range: Range, id: string, name: string): void {
  editor.chain().focus().insertContentAt(range, [
    { type: 'text', text: name, marks: [{ type: 'link', attrs: { href: `world:${id}` } }] },
    { type: 'text', text: ' ' },
  ]).run()
}

function entityItems(selfId: string, query: string): MenuItem[] {
  const w = getState().world
  if (!w) return []
  const items: MenuItem[] = matchEntities(w, query, new Set([selfId]), 8).map((e) => ({
    key: e.id, label: e.name, icon: <TypeIcon type={e.type} size={15} />, detail: parentPath(w, e.id),
    run: (editor, range) => insertLink(editor, range, e.id, e.name),
  }))
  const name = query.trim()
  if (name) {
    items.push({
      key: '+', label: `Create "${name}"`, icon: <Plus size={15} />,
      run: (editor, range) => {
        const id = newId('e')
        if (change([{ op: 'entity.create', id, parentId: selfId, type: 'note', name }], `Created ${name}`)) insertLink(editor, range, id, name)
      },
    })
  }
  return items
}

// ---------- "/" ----------
function blockItems(query: string, pickImage: () => void): MenuItem[] {
  const block = (key: string, label: string, Icon: LucideIcon, words: string, run: (c: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>): MenuItem & { words: string } => ({
    key, label, words, icon: <Icon size={15} />,
    run: (editor, range) => { run(editor.chain().focus().deleteRange(range)).run() },
  })
  const q = query.toLowerCase()
  return [
    block('h1', 'Large heading', Heading2, 'h1 title', (c) => c.setHeading({ level: 1 })),
    block('h2', 'Heading', Heading2, 'h2', (c) => c.setHeading({ level: 2 })),
    block('h3', 'Small heading', Heading3, 'h3 subheading', (c) => c.setHeading({ level: 3 })),
    block('ul', 'Bullet list', List, 'ul', (c) => c.toggleBulletList()),
    block('ol', 'Numbered list', ListOrdered, 'ol ordered', (c) => c.toggleOrderedList()),
    block('task', 'Checklist', ListChecks, 'todo task', (c) => c.toggleTaskList()),
    block('quote', 'Quote', Quote, 'blockquote', (c) => c.toggleBlockquote()),
    block('hr', 'Divider', Minus, 'rule line hr', (c) => c.setHorizontalRule()),
    block('table', 'Table', Table, 'grid', (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true })),
    block('image', 'Picture', ImageIcon, 'image photo', (c) => { pickImage(); return c }),
  ].filter((i) => `${i.label} ${i.words}`.toLowerCase().includes(q))
}

interface Peek { id: string; rect: DOMRect; pinned: boolean }
interface Heading { level: number; text: string; pos: number }

function Page({ e, docked }: { e: Entity; docked: boolean }) {
  const world = useWorld()
  const type = entityType(e.type)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [peek, setPeek] = useState<Peek | null>(null)
  const [, setTick] = useState(0)
  const [linking, setLinking] = useState(false)
  const saver = useMemo(() => new Saver(world.id, e.id), [world.id, e.id])
  const view = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const peekTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const editorRef = useRef<Editor | null>(null)
  const applying = useRef(false)

  const addImages = async (files: File[], at?: number) => {
    for (const f of files) {
      try {
        const { name } = await api.upload(saver.worldId, f)
        const ed = editorRef.current
        if (!ed || ed.isDestroyed) return
        const node = { type: 'image', attrs: { src: `asset:${name}`, alt: f.name.replace(/\.\w+$/, '').replace(/[[\]]/g, '') } }
        if (at === undefined) ed.chain().focus().insertContent(node).run()
        else ed.chain().focus().insertContentAt(Math.min(at, ed.state.doc.content.size), node).run()
      } catch (err) { toast(err instanceof Error ? err.message : String(err), 'error') }
    }
  }
  const images = (list: FileList | undefined | null) => [...(list ?? [])].filter((f) => /^image\/(png|jpeg|webp|gif)$/.test(f.type))

  const [extensions] = useState(() => [
    ...schemaExtensions(),
    Placeholder.configure({ placeholder: 'Write here. Type @ to link something, or / for headings and lists.' }),
    suggest<MenuItem>('@', (q) => entityItems(e.id, q), (m) => setMenu(m)),
    suggest<MenuItem>('/', (q) => blockItems(q, () => file.current?.click()), (m) => setMenu(m)),
  ])

  const editor = useEditor({
    extensions,
    editorProps: {
      attributes: { 'aria-label': 'Page text', role: 'textbox', 'aria-multiline': 'true', spellcheck: 'true' },
      handlePaste: (_v, ev) => {
        const files = images(ev.clipboardData?.files)
        if (!files.length) return false
        void addImages(files)
        return true
      },
      handleDrop: (v, ev, _slice, moved) => {
        const files = images(ev.dataTransfer?.files)
        if (moved || !files.length) return false
        ev.preventDefault()
        void addImages(files, v.posAtCoords({ left: ev.clientX, top: ev.clientY })?.pos)
        return true
      },
    },
    onUpdate: ({ editor }) => { if (!applying.current) saver.type(() => toMarkdown(editor)) },
    onBlur: () => saver.flush(),
  })
  editorRef.current = editor

  useEffect(() => {
    if (!editor) return
    tidyEntities(editor)
    saver.show = (md) => {
      const top = view.current?.scrollTop ?? 0
      applying.current = true
      editor.chain().setMeta('addToHistory', false).setContent(parseMarkdown(editor, md), { emitUpdate: false }).run()
      const out = toMarkdown(editor)
      applying.current = false
      if (view.current) view.current.scrollTop = top
      return out
    }
    saver.onChange = () => setTick((n) => n + 1)
    saver.open()
    const box = view.current, spot = spots.get(saver.id)
    if (box && spot) {
      const at = editor.view.coordsAtPos(Math.min(spot.pos, editor.state.doc.content.size)).top
      box.scrollTop += at - box.getBoundingClientRect().top - spot.off
    }
    const leaving = (ev: BeforeUnloadEvent) => {
      if (!saver.unsaved) return
      saver.flush()
      ev.preventDefault()
    }
    window.addEventListener('beforeunload', leaving)
    return () => { window.removeEventListener('beforeunload', leaving); saver.close() }
  }, [editor, saver])

  useEffect(() => { saver.sync() }, [saver, e.doc, e.docRev])

  // Names, types and trashed state show in links, so redraw them when the world changes.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    applying.current = true
    editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false))
    applying.current = false
  }, [editor, world.entities])

  useEffect(() => () => clearTimeout(peekTimer.current), [])

  // Just made: its name is ready to type over.
  useEffect(() => {
    if (getState().naming !== e.id) return
    setState({ naming: null })
    const t = setTimeout(() => {
      const el = view.current?.querySelector<HTMLTextAreaElement>('.doc-name')
      el?.focus(); el?.select()
    }, 0)
    return () => clearTimeout(t)
  }, [e.id])

  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const scrolled = () => {
    setPeek(null)
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const box = view.current
      if (!box || !editor || editor.isDestroyed) return
      if (box.scrollTop < 120) { spots.delete(e.id); return }
      const r = box.getBoundingClientRect(), text = editor.view.dom.getBoundingClientRect()
      const found = editor.view.posAtCoords({ left: text.left + 4, top: r.top + 90 })
      if (found) spots.set(e.id, { pos: found.pos, off: editor.view.coordsAtPos(found.pos).top - r.top })
    })
  }

  const info = useEditorState({
    editor,
    selector: ({ editor }) => {
      const headings: Heading[] = []
      editor?.state.doc.descendants((n, pos) => {
        if (n.type.name === 'heading') headings.push({ level: n.attrs.level, text: n.textContent, pos })
      })
      return { headings, empty: editor ? editor.isEmpty : false }
    },
  })

  // ---------- links ----------
  const anchor = (target: EventTarget) => (target as HTMLElement).closest?.('.ProseMirror a') as HTMLAnchorElement | null
  const click = (ev: ReactMouseEvent) => {
    const a = anchor(ev.target)
    if (!a) { if (peek?.pinned) setPeek(null); return }
    ev.preventDefault()
    const href = a.getAttribute('href') ?? ''
    const id = linkTarget(href)
    if (!id) { if (allowedHref(href)) window.open(href, '_blank', 'noopener,noreferrer'); return }
    if (!world.entities[id] || isTrashed(world, id)) return
    clearTimeout(peekTimer.current)
    if (ev.ctrlKey || ev.metaKey) setPeek({ id, rect: a.getBoundingClientRect(), pinned: true })
    else {
      // Its window gets narrower, so keep the line with the link in sight.
      if (editor) { cancelAnimationFrame(frame.current); spots.set(e.id, { pos: editor.view.posAtDOM(a, 0), off: 160 }) }
      followLink(id, e.id)
    }
  }
  const over = (ev: ReactMouseEvent) => {
    const a = anchor(ev.target)
    const id = a && linkTarget(a.getAttribute('href'))
    if (!a || !id) return
    clearTimeout(peekTimer.current)
    peekTimer.current = setTimeout(() => setPeek({ id, rect: a.getBoundingClientRect(), pinned: false }), 350)
  }
  const out = () => {
    clearTimeout(peekTimer.current)
    peekTimer.current = setTimeout(() => setPeek((p) => (p?.pinned ? p : null)), 250)
  }

  const startWith = (question: string) => {
    editor?.chain().setContent({
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: question }] }, { type: 'paragraph' }],
    }, { emitUpdate: true }).focus('end').run()
    // The command focuses a frame later; keys typed at once must not be lost.
    editor?.view.focus()
  }

  const jump = (pos: number) => {
    const dom = editor?.view.nodeDOM(pos) as HTMLElement | null
    dom?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  const linked = backlinks(world, e.id)
  const headings = info?.headings ?? []

  return (
    <div className={'view doc' + (docked ? ' docked' : '')} ref={view} onScroll={scrolled}>
      <div className="doc-top">
      {editor && <Toolbar editor={editor} startLink={() => setLinking(true)} />}
      {saver.conflict && (
        <div className="doc-conflict" role="alert">
          <span>Claude changed this page while you were writing</span>
          <button type="button" className="btn" onClick={() => void saver.keepMine()}>Keep mine</button>
          <button type="button" className="btn" onClick={() => saver.useTheirs()}>Use the new version</button>
        </div>
      )}
      </div>
      <div className="doc-layout">
        <div className="doc-main">
          <header className="doc-head">
            {!docked && <ArtView entity={e} size={72} worldId={world.id} />}
            <div className="doc-title">
              <Field multiline className="doc-name grow" aria-label="Name" value={e.name} maxLength={200}
                onCommit={(v) => { if (v.trim()) change([{ op: 'entity.update', id: e.id, patch: { name: v.trim() } }], `Renamed ${e.name}`) }} />
              <span className="type-tag" style={{ color: 'var(--text-2)' }}><TypeIcon type={e.type} size={14} />{type.label}</span>
              <Field multiline className="doc-summary grow" aria-label="Summary" placeholder="Add a one or two sentence summary"
                value={e.summary} maxLength={2000}
                onCommit={(v) => change([{ op: 'entity.update', id: e.id, patch: { summary: v } }], `Edited ${e.name}`)} />
            </div>
          </header>

          <div className="doc-text" onClick={click} onMouseOver={over} onMouseOut={out}>
            <EditorContent editor={editor} />
          </div>

          {info?.empty && type.prompts.length > 0 && (
            <ul className="doc-prompts" aria-label="Questions to start from">
              {type.prompts.map((p) => <li key={p}><button type="button" onClick={() => startWith(p)}>{p}</button></li>)}
            </ul>
          )}
        </div>

        {!docked && (headings.length > 0 || linked.length > 0) && (
          <aside className="doc-side">
            {headings.length > 0 && (
              <nav aria-label="Outline">
                <h2>On this page</h2>
                <ul>
                  {headings.map((h) => (
                    <li key={h.pos}><button type="button" style={{ paddingLeft: 6 + (h.level - 1) * 10 }} onClick={() => jump(h.pos)}>{h.text || 'Untitled heading'}</button></li>
                  ))}
                </ul>
              </nav>
            )}
            {linked.length > 0 && (
              <nav aria-label="Mentioned in">
                <h2>Mentioned in</h2>
                <ul>
                  {linked.map((m) => (
                    <li key={m.id}><button type="button" onClick={() => openEntity(m.id, 'document')}><TypeIcon type={m.type} size={14} />{m.name}</button></li>
                  ))}
                </ul>
              </nav>
            )}
          </aside>
        )}
      </div>

      <input ref={file} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/gif" onChange={(ev) => {
        const files = images(ev.target.files)
        ev.target.value = ''
        void addImages(files)
      }} />
      {editor && <Bubbles editor={editor} selfId={e.id} linking={linking} setLinking={setLinking} />}
      {menu && <SuggestList menu={menu} />}
      {peek && world.entities[peek.id] && (
        <PeekCard peek={peek} fromId={e.id} onEnter={() => clearTimeout(peekTimer.current)} onLeave={out} />
      )}
    </div>
  )
}

function place(rect: DOMRect, width: number, height: number) {
  const below = rect.bottom + 6 + height <= window.innerHeight
  return {
    left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
    ...(below ? { top: rect.bottom + 6 } : { bottom: window.innerHeight - rect.top + 6 }),
  }
}

function SuggestList({ menu }: { menu: Menu }) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [menu.index])
  if (!menu.rect) return null
  const height = Math.min(320, menu.items.length * 34 + 12)
  return createPortal(
    <div ref={list} className="menu doc-menu" role="listbox" aria-label={menu.char === '@' ? 'Link to' : 'Insert'}
      style={{ position: 'fixed', ...place(menu.rect, 320, height) }}>
      {menu.items.map((item, n) => (
        <button type="button" key={item.key} role="option" aria-selected={n === menu.index}
          onPointerDown={(e) => e.preventDefault()} onPointerMove={() => menu.hover(n)} onClick={() => menu.pick(n)}>
          {item.icon}
          <span className="doc-menu-label">{item.label}</span>
          {item.detail && <span className="doc-menu-detail">{item.detail}</span>}
        </button>
      ))}
      {!menu.items.length && <div className="menu-head">Nothing matches</div>}
    </div>,
    document.body,
  )
}

function PeekCard({ peek, fromId, onEnter, onLeave }: { peek: Peek; fromId: string; onEnter: () => void; onLeave: () => void }) {
  const world = useWorld()
  const e = world.entities[peek.id]
  if (isTrashed(world, e.id)) return null
  const excerpt = e.summary || plain(e.doc).slice(0, 160)
  return createPortal(
    <div className="doc-peek" style={place(peek.rect, 290, 150)} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <ArtView entity={e} size={48} worldId={world.id} />
      <div>
        <button type="button" onClick={() => followLink(e.id, fromId)}>{e.name}</button>
        <span className="type-tag muted"><TypeIcon type={e.type} size={12} />{entityType(e.type).label}</span>
        <p>{excerpt || 'Nothing written yet.'}</p>
        <button type="button" className="doc-peek-page" onClick={() => openEntity(e.id, 'document')}>Open its page</button>
      </div>
    </div>,
    document.body,
  )
}

function Tool({ label, on, run, children }: { label: string; on?: boolean; run: () => void; children: ReactNode }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label} aria-pressed={on}
      onMouseDown={(e) => e.preventDefault()} onClick={run}>{children}</button>
  )
}

/** Runs `fn` on the selection; with nothing selected, on the word at the cursor. */
function pickWord(editor: Editor): boolean {
  const { from, to, empty, $from } = editor.state.selection
  if (!empty) return editor.state.doc.textBetween(from, to).trim().length > 0
  if (editor.isActive('link')) return editor.chain().focus().extendMarkRange('link').run()
  const text = $from.parent.textBetween(0, $from.parent.content.size, undefined, '\ufffc'), at = $from.parentOffset
  const before = /[\p{L}\p{N}'’-]*$/u.exec(text.slice(0, at))![0].length, after = /^[\p{L}\p{N}'’-]*/u.exec(text.slice(at))![0].length
  if (!before && !after) return false
  return editor.chain().focus().setTextSelection({ from: from - before, to: from + after }).run()
}

const BLOCKS = [['p', 'Normal text'], ['1', 'Large heading'], ['2', 'Heading'], ['3', 'Small heading']] as const

function Toolbar({ editor, startLink }: { editor: Editor; startLink: () => void }) {
  const on = useEditorState({
    editor,
    selector: ({ editor }) => {
      const style = editor.getAttributes('textStyle') as { font?: string | null; size?: number | null }
      return {
        font: style.font ?? '', size: style.size ? String(style.size) : '',
        block: editor.isActive('heading') ? String(editor.getAttributes('heading').level) : 'p',
        bold: editor.isActive('bold'), italic: editor.isActive('italic'), underline: editor.isActive('underline'), strike: editor.isActive('strike'),
        link: editor.isActive('link'), quote: editor.isActive('blockquote'), list: editor.isActive('bulletList'), numbers: editor.isActive('orderedList'),
      }
    },
  })
  const chain = () => editor.chain().focus()
  const sizes = on.size && !SIZES.includes(Number(on.size)) ? [...SIZES, Number(on.size)].sort((a, b) => a - b) : SIZES
  return (
    <div className="doc-bar" role="toolbar" aria-label="Formatting">
      <select aria-label="Font" title="Font" className="doc-font" value={on.font} onChange={(ev) => chain().setMark('textStyle', { font: ev.target.value || null }).run()}>
        <option value="">Default font</option>
        {FONTS.map((f) => <option key={f} style={{ fontFamily: f }}>{f}</option>)}
      </select>
      <select aria-label="Font size" title="Font size" value={on.size} onChange={(ev) => chain().setMark('textStyle', { size: Number(ev.target.value) || null }).run()}>
        <option value="">Size</option>
        {sizes.map((n) => <option key={n}>{n}</option>)}
      </select>
      <select aria-label="Paragraph" title="Paragraph" value={on.block === '4' ? '3' : on.block}
        onChange={(ev) => { const l = Number(ev.target.value); (l ? chain().setHeading({ level: l as 1 | 2 | 3 }) : chain().setParagraph()).run() }}>
        {BLOCKS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
      <i />
      <Tool label="Bold (Ctrl+B)" on={on.bold} run={() => chain().toggleBold().run()}><Bold size={16} /></Tool>
      <Tool label="Italic (Ctrl+I)" on={on.italic} run={() => chain().toggleItalic().run()}><Italic size={16} /></Tool>
      <Tool label="Underline (Ctrl+U)" on={on.underline} run={() => chain().toggleUnderline().run()}><Underline size={16} /></Tool>
      <Tool label="Strikethrough" on={on.strike} run={() => chain().toggleStrike().run()}><Strikethrough size={16} /></Tool>
      <i />
      <Tool label="Bullet list" on={on.list} run={() => chain().toggleBulletList().run()}><List size={16} /></Tool>
      <Tool label="Numbered list" on={on.numbers} run={() => chain().toggleOrderedList().run()}><ListOrdered size={16} /></Tool>
      <Tool label="Quote" on={on.quote} run={() => chain().toggleBlockquote().run()}><Quote size={16} /></Tool>
      <i />
      <button type="button" className="btn quiet" aria-pressed={on.link} onMouseDown={(ev) => ev.preventDefault()}
        onClick={() => { if (pickWord(editor)) { editor.view.focus(); startLink() } else toast('Highlight a word first, then click Link.') }}><Link2 size={16} /> Link</button>
    </div>
  )
}

const WEB = /^([a-z][a-z0-9+.-]*:\S+|[\w-]+(\.[\w-]+)+(\/\S*)?|\S+@\S+\.\S+)$/i

/** Choose what the highlighted words lead to: something in the world, or a web address. */
function LinkPicker({ editor, selfId, close }: { editor: Editor; selfId: string; close: () => void }) {
  const world = useWorld()
  const href = editor.getAttributes('link').href as string | undefined
  const others = useMemo(() => new Set([selfId]), [selfId])
  const [q, setQ] = useState(() => {
    if (href && !linkTarget(href)) return href
    const { from, to } = editor.state.selection
    const words = editor.state.doc.textBetween(from, to, ' ').trim()
    return words.length <= 60 && matchEntities(world, words, others, 1).length ? words : ''
  })
  const [index, setIndex] = useState(0)
  const list = matchEntities(world, q, others, 8)
  const web = WEB.test(q.trim())
  const rows = list.length + (web ? 1 : 0)
  const set = (to: string) => {
    if (!allowedHref(to)) { toast('Links can go to web pages, email addresses or things in this world.', 'error'); return }
    editor.chain().focus().extendMarkRange('link').setLink({ href: to }).run()
    close()
  }
  const pick = (n: number) => {
    if (n < list.length) { if (list[n]) set(`world:${list[n].id}`); return }
    const t = q.trim()
    if (web) set(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : t.includes('@') ? `mailto:${t}` : `https://${t}`)
  }
  return (
    <div className="doc-link" role="dialog" aria-label="Link to">
      <div className="doc-link-top">
        <input className="input" autoFocus aria-label="Link to" placeholder="Find a planet, person, chapter…" value={q}
          onFocus={(ev) => ev.target.select()} onChange={(ev) => { setQ(ev.target.value); setIndex(0) }}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') { ev.preventDefault(); pick(index) }
            else if (ev.key === 'ArrowDown') { ev.preventDefault(); setIndex((i) => (i + 1) % Math.max(1, rows)) }
            else if (ev.key === 'ArrowUp') { ev.preventDefault(); setIndex((i) => (i - 1 + rows) % Math.max(1, rows)) }
            else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); editor.commands.focus() }
          }} />
        {href && <Tool label="Remove link" run={() => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); close() }}><Link2Off size={16} /></Tool>}
      </div>
      <div role="listbox" aria-label="Things to link to">
        {list.map((x, n) => (
          <button type="button" key={x.id} role="option" aria-selected={n === index} onMouseDown={(ev) => ev.preventDefault()} onMouseMove={() => setIndex(n)} onClick={() => pick(n)}>
            <TypeIcon type={x.type} size={15} /><span className="doc-menu-label">{x.name}</span><span className="doc-menu-detail">{parentPath(world, x.id)}</span>
          </button>
        ))}
        {web && <button type="button" role="option" aria-selected={index === list.length} onMouseDown={(ev) => ev.preventDefault()} onClick={() => pick(list.length)}><ExternalLink size={15} /><span className="doc-menu-label">Web address {q.trim()}</span></button>}
        {!rows && <div className="menu-head">Nothing in this world matches. A web address works too.</div>}
      </div>
    </div>
  )
}

function Bubbles({ editor, selfId, linking, setLinking }: { editor: Editor; selfId: string; linking: boolean; setLinking: (on: boolean) => void }) {
  const on = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive('bold'), italic: editor.isActive('italic'), underline: editor.isActive('underline'), link: editor.isActive('link'),
      at: `${editor.state.selection.from}-${editor.state.selection.to}`,
    }),
  })
  const chain = () => editor.chain().focus()
  // Choosing other words ends picking a link for these.
  const started = useRef('')
  useEffect(() => {
    if (!linking) started.current = ''
    else if (!started.current) started.current = on.at
    else if (started.current !== on.at) setLinking(false)
  }, [linking, on.at, setLinking])
  return (
    <>
      <BubbleMenu editor={editor} pluginKey="format" className="doc-bubble"
        shouldShow={({ editor, state }) => !state.selection.empty && !editor.isActive('codeBlock') && !editor.isActive('image')
          && state.doc.textBetween(state.selection.from, state.selection.to).length > 0}>
        {linking ? <LinkPicker key={on.at} editor={editor} selfId={selfId} close={() => setLinking(false)} /> : (
          <>
            <Tool label="Bold" on={on.bold} run={() => chain().toggleBold().run()}><Bold size={15} /></Tool>
            <Tool label="Italic" on={on.italic} run={() => chain().toggleItalic().run()}><Italic size={15} /></Tool>
            <Tool label="Underline" on={on.underline} run={() => chain().toggleUnderline().run()}><Underline size={15} /></Tool>
            <button type="button" className="btn quiet" aria-pressed={on.link} onMouseDown={(ev) => ev.preventDefault()} onClick={() => setLinking(true)}><Link2 size={15} /> Link</button>
          </>
        )}
      </BubbleMenu>
      <BubbleMenu editor={editor} pluginKey="table" className="doc-bubble" options={{ placement: 'bottom' }}
        shouldShow={({ editor, state }) => editor.isFocused && state.selection.empty && editor.isActive('table')}>
        {([
          ['Add row', () => chain().addRowAfter().run()], ['Add column', () => chain().addColumnAfter().run()],
          ['Delete row', () => chain().deleteRow().run()], ['Delete column', () => chain().deleteColumn().run()],
          ['Delete table', () => chain().deleteTable().run()],
        ] as const).map(([label, run]) => (
          <button type="button" key={label} className="btn quiet" onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
        ))}
      </BubbleMenu>
    </>
  )
}
