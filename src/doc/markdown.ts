/** The editor's schema and its Markdown in and out. */
import { Extension } from '@tiptap/core'
import type { Editor, Extensions, JSONContent } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { renderTableToMarkdown, Table, TableKit } from '@tiptap/extension-table'
import { Markdown } from '@tiptap/markdown'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { isTrashed } from '../../shared/ops.ts'
import { entityType } from '../../shared/entityTypes.ts'
import { assetUrl } from '../api.ts'
import { getState } from '../store.ts'
import { TextStyle } from './textStyle.ts'

export const worldId = (href: string | null | undefined) => /^world:([a-z0-9][a-z0-9-]*)$/.exec(href ?? '')?.[1] ?? null
export const allowedHref = (href: string) => /^(https?:\/\/|mailto:)/i.test(href) || worldId(href) !== null

/** Pictures are written `asset:name` on disk and fetched from the server on screen. */
const AssetImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      src: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute('data-src') ?? el.getAttribute('src'),
        renderHTML: (a: { src?: string }) => {
          const w = getState().world
          const src = a.src ?? ''
          return { src: src.startsWith('asset:') && w ? assetUrl(w.id, src.slice(6)) : src, 'data-src': src }
        },
      },
    }
  },
})

/** Typing after a link must not make the link longer. */
const PlainLink = Link.extend({ inclusive: false })

/** The stock table adds blank lines around itself, which would read back as empty paragraphs. */
const TidyTable = Table.extend({ renderMarkdown: (node, h) => renderTableToMarkdown(node, h).trim() })

/** Colours links to entities by the target's type, and strikes through broken ones. */
const Mentions = Extension.create({
  name: 'mentions',
  addProseMirrorPlugins() {
    return [new Plugin({
      key: new PluginKey('mentions'),
      props: {
        decorations(state) {
          const w = getState().world
          if (!w) return null
          const out: Decoration[] = []
          let prev = { id: '', end: -1 }
          state.doc.descendants((node, pos) => {
            if (!node.isText) return
            const id = worldId(node.marks.find((m) => m.type.name === 'link')?.attrs.href)
            if (!id) return
            const e = w.entities[id]
            const broken = !e || isTrashed(w, id)
            const first = prev.id !== id || prev.end !== pos
            prev = { id, end: pos + node.nodeSize }
            out.push(Decoration.inline(pos, pos + node.nodeSize, {
              class: `mention${first ? ' first' : ''}${broken ? ' broken' : ''}`,
              ...(broken
                ? { title: e ? `${e.name} is in the trash` : 'This link leads to something that no longer exists' }
                : { style: `--mention: ${entityType(e.type).color}` }),
            }))
          })
          return DecorationSet.create(state.doc, out)
        },
      },
    })]
  },
})

export function schemaExtensions(): Extensions {
  return [
    // Underline, font and size have no Markdown form: they are written as <u> and <span>.
    TextStyle,
    StarterKit.configure({ link: false, heading: { levels: [1, 2, 3, 4] } }),
    PlainLink.configure({ openOnClick: false, isAllowedUri: (url) => allowedHref(url), HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' } }),
    AssetImage.configure({ inline: true }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TidyTable.configure({ resizable: false }),
    TableKit.configure({ table: false }),
    Markdown.configure({ indentation: { style: 'space', size: 4 } }),
    Mentions,
  ]
}

/**
 * The serializer writes "&", "<" and ">" as HTML entities. Undo that wherever
 * the plain character reads back the same, so files stay easy to read.
 */
export function tidyEntities(editor: Editor): void {
  const manager = editor.markdown as unknown as { encodeTextForMarkdown: (text: string, ...rest: unknown[]) => string; tidied?: boolean }
  if (!manager || manager.tidied) return
  manager.tidied = true
  const original = manager.encodeTextForMarkdown.bind(manager)
  manager.encodeTextForMarkdown = (text, ...rest) => {
    const out = original(text, ...rest)
    if (out === text) return out
    return out
      .replace(/(?<=\S *)&gt;/g, '>')
      .replace(/&lt;(?=[\s\d=]|$)/g, '<')
      .replace(/&amp;(?!(#\d+|#x[\da-f]+|[a-z]+\d*);)/gi, '&')
  }
}

/** Pictures are inline in this schema, so one standing alone needs a paragraph around it. */
function wrapInline(node: JSONContent): JSONContent {
  if (!node.content) return node
  const blocks = ['doc', 'blockquote', 'listItem', 'taskItem', 'tableCell', 'tableHeader'].includes(node.type ?? '')
  return {
    ...node,
    content: node.content.map((c) => (blocks && (c.type === 'image' || c.type === 'text') ? { type: 'paragraph', content: [c] } : wrapInline(c))),
  }
}

export function parseMarkdown(editor: Editor, md: string): JSONContent {
  const doc = wrapInline(editor.markdown!.parse(md))
  return doc.content?.length ? doc : { type: 'doc', content: [{ type: 'paragraph' }] }
}

export function toMarkdown(editor: Editor): string {
  // Empty lines at the end are the editor's, not the writer's.
  return editor.getMarkdown().replace(/(\s|&nbsp;)+$/, '')
}
