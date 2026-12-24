/** Font and size on a stretch of text, kept in Markdown as a small HTML span. */
import { Mark, mergeAttributes } from '@tiptap/core'

/** Shown name = what is stored. The first two come with Polistar, the rest with Windows and most other systems. */
export const FONTS = ['Literata', 'Saira', 'Arial', 'Calibri', 'Cambria', 'Courier New', 'Georgia', 'Times New Roman', 'Verdana']
export const SIZES = [9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 36, 48]
const STACK: Record<string, string> = {
  Literata: "'Literata Variable', Georgia, serif", Saira: "'Saira Variable', system-ui, sans-serif", 'Courier New': "'Courier New', monospace",
  Cambria: 'Cambria, Georgia, serif', Georgia: 'Georgia, serif', 'Times New Roman': "'Times New Roman', serif",
}

interface Attrs { font: string | null; size: number | null }

/** Only the fonts and sizes offered here, so pasted pages do not bring their own. */
function fromCss(css: string): Attrs {
  const family = /font-family:\s*([^;]+)/i.exec(css)?.[1].split(',')[0].replace(/["']|&quot;/g, '').replace(/ Variable$/, '').trim().toLowerCase()
  const size = Number(/font-size:\s*([\d.]+)pt/i.exec(css)?.[1])
  return { font: FONTS.find((f) => f.toLowerCase() === family) ?? null, size: size >= 6 && size <= 96 ? size : null }
}

const OPEN = /^<span style="([^"<>]*)">/i

export const TextStyle = Mark.create({
  name: 'textStyle',
  addAttributes() {
    return { font: { default: null, rendered: false }, size: { default: null, rendered: false } }
  },
  parseHTML() {
    return [{ tag: 'span[style]', getAttrs: (el) => { const a = fromCss(el.getAttribute('style') ?? ''); return a.font || a.size ? { ...a } : false } }]
  },
  renderHTML({ mark, HTMLAttributes }) {
    const { font, size } = mark.attrs as Attrs
    const style = [font && `font-family: ${STACK[font] ?? `${font}, sans-serif`}`, size && `font-size: ${size}pt`].filter(Boolean).join('; ')
    return ['span', mergeAttributes(HTMLAttributes, { style }), 0]
  },

  markdownTokenName: 'textStyle',
  markdownTokenizer: {
    name: 'textStyle',
    level: 'inline',
    start: (src: string) => src.search(/<span style="/i),
    tokenize(src, _tokens, lexer) {
      const open = OPEN.exec(src)
      if (!open) return undefined
      const a = fromCss(open[1])
      if (!a.font && !a.size) return undefined
      // Find the matching end, past any span inside.
      const tag = /\\[\s\S]|<span\b|<\/span>/gi
      tag.lastIndex = open[0].length
      let depth = 1
      for (let m = tag.exec(src); m; m = tag.exec(src)) {
        if (m[0].startsWith('\\')) continue
        depth += m[0].startsWith('</') ? -1 : 1
        if (depth) continue
        const text = src.slice(open[0].length, m.index)
        return { type: 'textStyle', raw: src.slice(0, tag.lastIndex), text, attrs: a, tokens: lexer.inlineTokens(text) }
      }
      return undefined
    },
  },
  parseMarkdown: (token, helpers) => helpers.applyMark('textStyle', helpers.parseInline(token.tokens || []), token.attrs),
  renderMarkdown(node, helpers) {
    const { font, size } = (node.attrs ?? {}) as Partial<Attrs>
    const style = [font && `font-family: ${font}`, size && `font-size: ${size}pt`].filter(Boolean).join('; ')
    const inner = helpers.renderChildren(node)
    return style ? `<span style="${style}">${inner}</span>` : inner
  },
})
