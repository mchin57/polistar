/** The "@" and "/" menus: Tiptap finds the trigger, React draws the list. */
import { Extension } from '@tiptap/core'
import type { Editor, Range } from '@tiptap/core'
import { PluginKey } from '@tiptap/pm/state'
import { Suggestion, exitSuggestion } from '@tiptap/suggestion'

export interface MenuState {
  char: '@' | '/'
  query: string
  rect: DOMRect | null
  index: number
  pick: (index: number) => void
  hover: (index: number) => void
}

export interface Item { key: string; run: (editor: Editor, range: Range) => void }

export function suggest<T extends Item>(
  char: '@' | '/',
  items: (query: string) => T[],
  publish: (menu: (MenuState & { items: T[] }) | null) => void,
) {
  const key = new PluginKey(`suggest${char}`)
  return Extension.create({
    name: `suggest${char}`,
    priority: 1100,
    addProseMirrorPlugins() {
      return [Suggestion<T, T>({
        pluginKey: key,
        editor: this.editor,
        char,
        allowSpaces: char === '@',
        startOfLine: char === '/',
        allowedPrefixes: [' ', '(', '"', '“', '\u00a0', '—'],
        allow: ({ state, range }) => {
          const $from = state.doc.resolve(range.from)
          if ($from.parent.type.spec.code) return false
          const text = state.doc.textBetween(range.from, range.to)
          // "/" only on an otherwise empty line.
          if (char === '/') return $from.parent.type.name === 'paragraph' && $from.parent.textContent === text
          // Names have spaces, but a sentence after "@" is not a name.
          return !/^@\s|\s\s/.test(text) && text.length <= 60 && text.split(' ').length <= 6
        },
        items: ({ query }) => items(query),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => {
          let index = 0
          let list: T[] = []
          let show: () => void = () => {}
          let pickAt: (i: number) => void = () => {}
          let view: Editor['view'] | undefined
          return {
            onStart: (p) => { index = 0; update(p) },
            onUpdate: (p) => { index = 0; update(p) },
            onExit: () => publish(null),
            onKeyDown: ({ event }) => {
              if (event.key === 'Escape') { exitSuggestion(view!, key); return true }
              if (!list.length) return false
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                index = (index + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length
                show()
                return true
              }
              if (event.key === 'Enter' || event.key === 'Tab') { pickAt(index); return true }
              return false
            },
          }
          function update(p: { items: T[]; query: string; clientRect?: (() => DOMRect | null) | null; command: (t: T) => void; editor: Editor }) {
            list = p.items
            view = p.editor.view
            pickAt = (i) => { if (list[i]) p.command(list[i]) }
            show = () => publish({
              char, query: p.query, items: list, index, rect: p.clientRect?.() ?? null,
              pick: pickAt, hover: (i) => { if (i !== index) { index = i; show() } },
            })
            show()
          }
        },
      })]
    },
  })
}
