/**
 * Turns the first plain mention of a name in a Markdown page into a link.
 * Code, existing links, images and web addresses are left alone.
 */
const PROTECTED = new RegExp([
  /^[ \t]*(`{3,}|~{3,})[^\n]*(?:\n(?![ \t]*\1)[^\n]*)*(?:\n[ \t]*\1[^\n]*)?/.source, // fenced code, closed or not
  /(?<!`)(?<tick>`+)(?!`)(?:(?!\n\n)[\s\S])*?(?<!`)\k<tick>(?!`)/.source, // inline code
  /!?\[(?:\\.|\[(?:\\.|[^\]\\])*\]|[^[\]\\])*\](?:\((?:\\.|[^()\\]|\([^()]*\))*\)|\[[^\]]*\])/.source, // links, images
  /^[ \t]*\[[^\]]+\]:[^\n]*/.source, // link definitions
  /<[^<>\n]+>/.source, // autolinks and tags
  /\bhttps?:\/\/\S+/.source,
].join('|'), 'gm')

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Returns the new Markdown, or null if there is no unlinked whole-word mention. */
export function linkify(md: string, name: string, id: string): string | null {
  // The editor may write punctuation with a backslash in front.
  const body = [...name].map((c) => (/[!-/:-@[-`{-~]/.test(c) ? '\\\\?' : '') + escapeRe(c)).join('')
  const word = new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, 'u')
  let from = 0
  const spans = [...md.matchAll(PROTECTED), null]
  for (const span of spans) {
    const end = span ? span.index : md.length
    const m = word.exec(md.slice(0, end).slice(from))
    if (m) {
      const at = from + m.index
      const label = m[0].replace(/(?<!\\)[[\]]/g, '\\$&')
      return `${md.slice(0, at)}[${label}](world:${id})${md.slice(at + m[0].length)}`
    }
    if (span) from = span.index + span[0].length
  }
  return null
}
