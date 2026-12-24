import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import type { WorldInfo } from '../../shared/types.ts'
import { api } from '../api.ts'
import { toast } from '../store.ts'

export function ImportButton({ onDone, onError }: { onDone: (w: WorldInfo) => void; onError?: (message: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  async function take(file: File) {
    setBusy(true)
    try {
      onDone(await api.importWorld(file))
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (onError) onError(message)
      else toast(message, 'error')
    }
    setBusy(false)
  }
  return (
    <>
      <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}><Upload size={15} /> {busy ? 'Importing…' : 'Import'}</button>
      <input ref={input} type="file" accept=".zip,application/zip" hidden onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void take(file)
      }} />
    </>
  )
}
