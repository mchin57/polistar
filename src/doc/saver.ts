/**
 * Keeps one document and the world in step. It outlives the editor long enough
 * to finish saving, and never drops typed text: what cannot be saved is kept as
 * a draft and offered again.
 */
import { api } from '../api.ts'
import { change, getState, toast } from '../store.ts'

interface Draft { md: string; rev: number }

export class Saver {
  /** What the editor held when it last matched the world. */
  private baseline = ''
  private baseRaw = ''
  private baseRev = 0
  private latest = ''
  /** Reads the editor. Writing out a long chapter takes a while, so it waits for a pause in the typing. */
  private read: (() => string) | null = null
  private inflight = false
  private timer: ReturnType<typeof setTimeout> | undefined
  conflict = false
  closed = false
  /** Puts Markdown in the editor and returns how the editor writes it back. */
  show: (md: string) => string = (md) => md
  onChange: () => void = () => {}

  readonly worldId: string
  readonly id: string
  constructor(worldId: string, id: string) { this.worldId = worldId; this.id = id }

  private get key() { return `polistar.draft.${this.worldId}.${this.id}` }
  private entity() {
    const w = getState().world
    return w?.id === this.worldId ? w.entities[this.id] : undefined
  }
  private settle(): void {
    if (!this.read) return
    this.latest = this.read()
    this.read = null
  }
  private stash(): void {
    this.settle()
    try { localStorage.setItem(this.key, JSON.stringify({ md: this.latest, rev: this.baseRev } satisfies Draft)) } catch { /* storage full */ }
  }
  private unstash(): void { localStorage.removeItem(this.key) }
  get dirty(): boolean { this.settle(); return this.latest !== this.baseline }
  get unsaved(): boolean { return this.dirty || this.inflight || this.conflict }

  private adopt(): void {
    const e = this.entity()
    if (!e) return
    this.read = null
    this.baseline = this.latest = this.show(e.doc)
    this.baseRaw = e.doc
    this.baseRev = e.docRev
  }

  /** First load, restoring a draft that never got saved. */
  open(): void {
    this.closed = false
    let draft: Draft | null = null
    try { draft = JSON.parse(localStorage.getItem(this.key) ?? 'null') } catch { /* ignore a broken draft */ }
    this.adopt()
    if (!draft) return
    const rev = this.baseRev
    const shown = this.show(draft.md)
    if (shown === this.baseline) { this.unstash(); return }
    this.latest = shown
    if (draft.rev !== rev) { this.conflict = true; this.onChange() }
    else this.type(() => shown)
  }

  type(read: () => string): void {
    this.read = read
    clearTimeout(this.timer)
    this.timer = undefined
    this.timer = setTimeout(() => { if (this.conflict) this.stash(); else this.flush() }, 600)
  }

  flush(): void {
    clearTimeout(this.timer)
    this.timer = undefined
    if (!this.dirty) return
    // One save at a time: the next one must build on the answer to this one.
    if (this.conflict || this.inflight) { this.stash(); return }
    const before = this.entity()
    if (!before) { this.stash(); return }
    const md = this.latest
    const prev = { baseline: this.baseline, baseRaw: this.baseRaw, baseRev: this.baseRev }
    const sent = change([{ op: 'doc.set', id: this.id, markdown: md }], `Edited ${before.name}`,
      { expectDocRev: { [this.id]: this.baseRev }, quiet: true })
    if (!sent) { this.stash(); return }
    this.inflight = true
    this.baseline = md
    this.baseRaw = this.entity()?.doc ?? md
    this.baseRev = this.entity()?.docRev ?? prev.baseRev + 1
    void sent.done.then((err) => {
      this.inflight = false
      if (err) {
        Object.assign(this, prev)
        this.stash()
        if (err.status === 409) {
          this.conflict = true
          if (this.closed) toast(`${before.name} was changed while you were writing. Your text is kept: open the page to choose.`, 'error')
        } else toast(`${err.message} Your text is kept.`, 'error')
        this.onChange()
        return
      }
      this.unstash()
      if (this.dirty && (this.closed || !this.timer)) this.flush()
      if (!this.closed) this.sync()
    })
  }

  /** Call when the document in the world may have changed. */
  sync(): void {
    const e = this.entity()
    if (!e || this.inflight || this.conflict || this.closed) return
    if (e.docRev === this.baseRev && e.doc === this.baseRaw) return
    if (this.dirty) {
      clearTimeout(this.timer)
      this.conflict = true
      this.stash()
      this.onChange()
    } else this.adopt()
  }

  useTheirs(): void {
    this.conflict = false
    this.unstash()
    this.adopt()
    this.onChange()
  }

  async keepMine(): Promise<void> {
    try {
      // The change that clashed may not have reached this window yet.
      const rev = (await api.world(this.worldId)).entities[this.id]?.docRev
      for (let i = 0; i < 20 && this.entity()?.docRev !== rev; i++) await new Promise((r) => setTimeout(r, 100))
    } catch { /* offline: the save below reports it */ }
    const e = this.entity()
    if (!e) return
    this.conflict = false
    this.baseRev = e.docRev
    this.baseRaw = e.doc
    this.baseline = e.doc
    this.onChange()
    this.flush()
    if (!this.dirty && !this.inflight) this.unstash()
  }

  close(): void {
    this.closed = true
    this.flush()
    if (this.conflict) toast('Your unsaved text is kept: open the page again to choose which version stays.', 'error')
  }
}
