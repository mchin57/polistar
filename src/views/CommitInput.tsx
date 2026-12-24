import type { InputHTMLAttributes } from 'react'

/** A text field that saves when you leave it or press Enter. Remounts when the saved value changes. */
export function CommitInput({ value, onCommit, ...rest }:
  { value: string; onCommit: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onBlur'>) {
  return (
    <input
      {...rest} key={value} className={'input ' + (rest.className ?? '')} defaultValue={value}
      onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v !== value) onCommit(v); e.currentTarget.value = v }}
      onKeyDown={(e) => { rest.onKeyDown?.(e); if (e.key === 'Enter') e.currentTarget.blur() }}
    />
  )
}

/** A year typed by a person: empty or not a number gives null. */
export function parseYear(s: string): number | null {
  const t = s.trim().replace(/[,\s_]/g, '').replace(/^−/, '-')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
