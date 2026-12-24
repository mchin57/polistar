export type Theme = 'dark' | 'light' | 'system'

const KEY = 'polistar.theme'
let media: MediaQueryList | null = null

export function readTheme(): Theme {
  const t = localStorage.getItem(KEY)
  return t === 'light' || t === 'system' ? t : 'dark'
}

/** Call once on startup; also follows the system while "Match system" is chosen. */
export function applyTheme(): void {
  if (!media) {
    media = matchMedia('(prefers-color-scheme: light)')
    media.addEventListener('change', () => applyTheme())
  }
  const t = readTheme()
  document.documentElement.dataset.theme = t === 'system' ? (media.matches ? 'light' : 'dark') : t
}

export function setTheme(t: Theme): void {
  localStorage.setItem(KEY, t)
  applyTheme()
}
