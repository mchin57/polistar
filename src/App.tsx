import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Clock, FileText, LayoutDashboard, ListChecks, PanelRight, Redo2, Search, Settings, Share2, Trash2, Undo2, X, CalendarRange } from 'lucide-react'
import { runChecks } from '../shared/checks.ts'
import { pathOf } from '../shared/ops.ts'
import { BoardView } from './board/BoardView.tsx'
import { HistoryDialog } from './dialogs/HistoryDialog.tsx'
import { SearchDialog } from './dialogs/SearchDialog.tsx'
import { SettingsDialog } from './dialogs/SettingsDialog.tsx'
import { TrashDialog } from './dialogs/TrashDialog.tsx'
import { WorldPicker } from './dialogs/WorldPicker.tsx'
import { DocumentView } from './doc/DocumentView.tsx'
import { Inspector } from './inspector/Inspector.tsx'
import { Library } from './shell/Library.tsx'
import { Outline } from './shell/Outline.tsx'
import { closeWorld, dismissToast, getState, openEntity, openWorld, redo, select, setState, undo, useStore, useWorld } from './store.ts'
import type { Mode } from './store.ts'
import { TypeIcon } from './ui/parts.tsx'
import { ChecksView } from './views/ChecksView.tsx'
import { TimelineView } from './views/TimelineView.tsx'
import { WebView } from './views/WebView.tsx'
import './shell/shell.css'

export function App() {
  const has = useStore((s) => !!s.world)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const last = localStorage.getItem('orrery.world')
    void (last ? openWorld(last).catch(() => localStorage.removeItem('orrery.world')) : Promise.resolve()).then(() => setReady(true))
  }, [])
  if (!ready) return null
  return <>{has ? <Workspace /> : <WorldPicker />}<Toasts /></>
}

const VIEWS: { mode: Mode; label: string; Icon: typeof Clock }[] = [
  { mode: 'timeline', label: 'Timeline', Icon: CalendarRange },
  { mode: 'web', label: 'Connections', Icon: Share2 },
  { mode: 'checks', label: 'Loose ends', Icon: ListChecks },
]

function Workspace() {
  const w = useWorld()
  const openId = useStore((s) => s.openId)
  const mode = useStore((s) => s.mode)
  const selectedId = useStore((s) => s.selectedId)
  const dialog = useStore((s) => s.dialog)
  const saving = useStore((s) => s.saving)
  const offline = useStore((s) => s.offline)
  const [side, setSide] = useState<'outline' | 'library'>('outline')
  const here = w.entities[openId]
  const local = mode === 'board' || mode === 'document'
  const wrong = useMemo(() => runChecks(w).filter((f) => f.kind === 'contradiction' || f.kind === 'broken').length, [w])

  useEffect(() => { document.title = `${local ? here.name : w.name} · Orrery` }, [here.name, w.name, local])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) {
        if (e.key === 'Escape' && !(e.target as HTMLElement).closest('input, textarea, [contenteditable="true"], dialog') && !getState().dialog) setState({ selectedId: null, selectedItems: [] })
        return
      }
      const k = e.key.toLowerCase()
      const typing = (e.target as HTMLElement).closest('input, textarea, [contenteditable="true"]')
      if (k === 'k') { e.preventDefault(); setState({ dialog: getState().dialog === 'search' ? null : 'search' }) }
      else if (typing) return
      else if (k === 'z') { e.preventDefault(); void (e.shiftKey ? redo() : undo()) }
      else if (k === 'y') { e.preventDefault(); void redo() }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  const path = pathOf(w, openId)
  return (
    <div className={'app' + (selectedId ? ' with-inspector' : '')}>
      <nav className="side" aria-label="World">
        <div className="side-top">
          <button type="button" className="icon-btn" title="All worlds" aria-label="All worlds" onClick={closeWorld}><ArrowLeft size={17} /></button>
          <button type="button" className="world-name" onClick={() => openEntity(w.rootId, 'board')}>{w.name}</button>
          <button type="button" className="icon-btn" title="Settings" aria-label="Settings" onClick={() => setState({ dialog: 'settings' })}><Settings size={17} /></button>
        </div>
        <div className="side-views">
          {VIEWS.map(({ mode: m, label, Icon }) => (
            <button key={m} type="button" aria-current={mode === m ? 'page' : undefined} onClick={() => setState({ mode: m, selectedItems: [], selectedId: null })}>
              <Icon size={16} /> {label}{m === 'checks' && wrong > 0 && <span className="badge" title={`${wrong} contradictions or broken links`}>{wrong}</span>}
            </button>
          ))}
        </div>
        <div className="side-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={side === 'outline'} onClick={() => setSide('outline')}>Outline</button>
          <button type="button" role="tab" aria-selected={side === 'library'} onClick={() => setSide('library')}>Library</button>
        </div>
        {side === 'outline' ? <Outline /> : <Library />}
        <div className="side-foot">
          <button type="button" className="btn quiet" onClick={() => setState({ dialog: 'trash' })}><Trash2 size={15} /> Trash</button>
          <span className={'save' + (offline ? ' bad' : '')} role="status">{offline ? 'Not connected' : saving ? 'Saving…' : 'Saved'}</span>
        </div>
      </nav>

      <header className="top">
        <ol className="crumbs" aria-label="Where you are">
          {local ? path.map((e, i) => (
            <li key={e.id}>{i < path.length - 1
              ? <button type="button" onClick={() => openEntity(e.id)}>{e.name}</button>
              : <span aria-current="page"><TypeIcon type={e.type} />{e.name}</span>}</li>
          )) : <li><span aria-current="page">{VIEWS.find((v) => v.mode === mode)?.label}</span></li>}
        </ol>
        {local && (
          <div className="switch" role="group" aria-label="View">
            <button type="button" aria-pressed={mode === 'board'} onClick={() => setState({ mode: 'board' })}><LayoutDashboard size={15} /> Board</button>
            <button type="button" aria-pressed={mode === 'document'} onClick={() => setState({ mode: 'document', selectedItems: [], selectedId: null })}><FileText size={15} /> Page</button>
          </div>
        )}
        <div className="top-end">
          <button type="button" className="btn find" onClick={() => setState({ dialog: 'search' })}><Search size={15} /> Find <kbd>Ctrl K</kbd></button>
          <button type="button" className="icon-btn" title="Undo (Ctrl+Z)" aria-label="Undo" onClick={() => void undo()}><Undo2 size={17} /></button>
          <button type="button" className="icon-btn" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" onClick={() => void redo()}><Redo2 size={17} /></button>
          <button type="button" className="icon-btn" title="History" aria-label="History" onClick={() => setState({ dialog: 'history' })}><Clock size={17} /></button>
          {local && <button type="button" className="icon-btn" title={`Details of ${here.name}`} aria-label={`Details of ${here.name}`} aria-pressed={!!selectedId} onClick={() => select(selectedId ? null : openId)}><PanelRight size={17} /></button>}
        </div>
      </header>

      <main className="main">
        {mode === 'board' && <BoardView entityId={openId} />}
        {mode === 'document' && <DocumentView entityId={openId} />}
        {mode === 'timeline' && <TimelineView />}
        {mode === 'web' && <WebView />}
        {mode === 'checks' && <ChecksView />}
      </main>

      {selectedId && w.entities[selectedId] && (
        <aside className="inspect" aria-label="Details">
          <button type="button" className="icon-btn inspect-close" aria-label="Close details" onClick={() => select(null)}><X size={16} /></button>
          <Inspector entityId={selectedId} />
        </aside>
      )}

      {dialog === 'search' && <SearchDialog />}
      {dialog === 'history' && <HistoryDialog />}
      {dialog === 'settings' && <SettingsDialog />}
      {dialog === 'trash' && <TrashDialog />}
    </div>
  )
}

function Toasts() {
  const toasts = useStore((s) => s.toasts)
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          <span>{t.text}</span>
          {t.action && <button type="button" onClick={() => { t.action!.run(); dismissToast(t.id) }}>{t.action.label}</button>}
          <button type="button" aria-label="Dismiss" onClick={() => dismissToast(t.id)}><X size={14} /></button>
        </div>
      ))}
    </div>
  )
}
