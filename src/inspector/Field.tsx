/** A text box that saves itself: on blur, on Enter, or shortly after typing stops. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { InputHTMLAttributes } from 'react'

type Extra = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur' | 'onFocus' | 'onKeyDown'>

interface Props extends Extra {
  value: string
  /** Called once per change, and only when the text differs from `value`. */
  onCommit: (v: string) => void
  multiline?: boolean
}

export function Field({ value, onCommit, multiline, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  // The latest props, so a commit on unmount still goes to the thing it was typed for.
  const live = useRef({ value, onCommit })
  const typed = useRef<string | null>(null)
  const atFocus = useRef(value)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const area = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => { live.current = { value, onCommit } })

  const commit = () => {
    clearTimeout(timer.current)
    const t = typed.current
    typed.current = null
    if (t !== null && t !== live.current.value) {
      live.current.onCommit(t)
      live.current.value = t
    }
  }
  const commitRef = useRef(commit)
  commitRef.current = commit
  useEffect(() => () => commitRef.current(), [])

  const shown = draft ?? value
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const fit = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px` }
    fit()
    let width = el.clientWidth
    const watch = new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; fit() } })
    watch.observe(el)
    void document.fonts.ready.then(() => { if (el.isConnected) fit() })
    return () => watch.disconnect()
  }, [shown])

  const props = {
    ...rest,
    value: shown,
    onFocus: () => { atFocus.current = value },
    onBlur: () => { commit(); setDraft(null) },
    onChange: (e: { target: { value: string } }) => {
      const v = e.target.value
      typed.current = v
      setDraft(v)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => commitRef.current(), 700)
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.nativeEvent.isComposing) return
      if (e.key === 'Enter' && !(multiline && e.shiftKey)) {
        e.preventDefault()
        commit()
        setDraft(null)
      } else if (e.key === 'Escape' && draft !== null) {
        e.stopPropagation()
        typed.current = atFocus.current
        commit()
        setDraft(null)
      }
    },
  }
  return multiline
    ? <textarea ref={area} rows={1} {...(props as object)} />
    : <input {...props} />
}
