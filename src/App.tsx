import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Clock, FileText, LayoutDashboard, LayoutGrid, ListChecks, PanelRight, Redo2, Search, Settings, Share2, Trash2, Undo2, X, CalendarRange } from 'lucide-react'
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
import { Dock, startWidth } from './shell/Dock.tsx'
import { Documents } from './shell/Documents.tsx'
import { Library } from './shell/Library.tsx'
import { Outline } from './shell/Outline.tsx'
import type { SpaceMenu } from './shell/RowMenu.tsx'
import { closeWorld, dismissToast, getState, openEntity, openWorld, redo, select, setState, travel, undo, useStore, useWorld } from './store.ts'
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
    const last = localStorage.getItem('polistar.world')
    void (last ? openWorld(last).catch(() => localStorage.removeItem('polistar.world')) : Promise.resolve()).then(() => setReady(true))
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
  const [side, setSide] = useState<'outline' | 'documents' | 'library'>('outline')
  const docked = useStore((s) => s.docked)
  const canBack = useStore((s) => s.canBack)
  const canForward = useStore((s) => s.canForward)
  const [dockWidth, setDockWidth] = useState(startWidth)
  const here = w.entities[openId]
  const local = mode === 'board' || mode === 'document'
  const wrong = useMemo(() => runChecks(w, true).length, [w])

  useEffect(() => { document.title = `${local ? here.name : w.name} · Polistar` }, [here.name, w.name, local])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); travel(e.key === 'ArrowLeft' ? 'back' : 'forward'); return }
      if (!(e.ctrlKey || e.metaKey)) {
        if (e.key === 'Escape' && !(e.target as HTMLElement).closest('input, textarea, [contenteditable="true"], dialog') && !getState().dialog) setState({ selectedId: null, selectedItems: [], picked: [] })
        return
      }
      const k = e.key.toLowerCase()
      const typing = (e.target as HTMLElement).closest<HTMLElement>('input, textarea, [contenteditable="true"]')
      if (k === 's' && !e.shiftKey && !e.altKey) {
        // Everything saves itself. The browser would save the web page instead, and cut the connection doing it.
        e.preventDefault()
        // Fields and documents save when left.
        if (typing) { typing.blur(); typing.focus({ preventScroll: true }) }
        return
      }
      if (k === 'k') { e.preventDefault(); setState({ dialog: getState().dialog === 'search' ? null : 'search' }) }
      else if (typing) return
      else if (k === 'z') { e.preventDefault(); void (e.shiftKey ? redo() : undo()) }
      else if (k === 'y') { e.preventDefault(); void redo() }
    }
    // The side buttons of a mouse.
    const mouse = (e: MouseEvent) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); if (e.type === 'mouseup') travel(e.button === 3 ? 'back' : 'forward') } }
    document.addEventListener('keydown', key)
    document.addEventListener('mousedown', mouse)
    document.addEventListener('mouseup', mouse)
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', mouse); document.removeEventListener('mouseup', mouse) }
  }, [])

  const spaceMenu: SpaceMenu = useRef(null)
  const path = pathOf(w, openId)
  return (
    <div className={'app' + (docked ? ' with-dock' : selectedId ? ' with-inspector' : '')} style={docked ? { ['--dock' as string]: `${dockWidth}px` } : undefined}>
      <nav className="side" aria-label="World" onContextMenu={(e) => {
        const at = e.target as HTMLElement
        // A row or a menu has already dealt with its own.
        if (e.defaultPrevented || at.closest('input, textarea')) return
        e.preventDefault()
        if (!at.closest('.menu, dialog')) spaceMenu.current?.(e.clientX, e.clientY, !!at.closest('.world-name'))
      }}>
        <div className="side-top">
          <button type="button" className="icon-btn" title="All worlds" aria-label="All worlds" onClick={closeWorld}><LayoutGrid size={17} /></button>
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
          <button type="button" role="tab" aria-selected={side === 'outline'} onClick={() => { setSide('outline'); setState({ picked: [] }) }}>Outline</button>
          <button type="button" role="tab" aria-selected={side === 'documents'} onClick={() => { setSide('documents'); setState({ picked: [] }) }}>Documents</button>
          <button type="button" role="tab" aria-selected={side === 'library'} onClick={() => { setSide('library'); setState({ picked: [] }) }}>Library</button>
        </div>
        {side === 'outline' ? <Outline spaceMenu={spaceMenu} /> : side === 'documents' ? <Documents spaceMenu={spaceMenu} /> : <Library />}
        <div className="side-foot">
          <button type="button" className="btn quiet" onClick={() => setState({ dialog: 'trash' })}><Trash2 size={15} /> Trash</button>
          <span className={'save' + (offline ? ' bad' : '')} role="status">{offline ? 'Not connected' : saving ? 'Saving…' : 'Saved'}</span>
        </div>
      </nav>

      <header className="top">
        <div className="steps">
          <button type="button" className="icon-btn" title="Back to where you were (Alt+Left)" aria-label="Back" disabled={!canBack} onClick={() => travel('back')}><ArrowLeft size={17} /></button>
          <button type="button" className="icon-btn" title="Forward (Alt+Right)" aria-label="Forward" disabled={!canForward} onClick={() => travel('forward')}><ArrowRight size={17} /></button>
        </div>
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

      {(docked || (selectedId && w.entities[selectedId])) && <div className="right">
      {docked && <Dock key={docked} entityId={docked} onWidth={setDockWidth} />}
      {selectedId && w.entities[selectedId] && (
        <aside className="inspect" aria-label="Details">
          <button type="button" className="icon-btn inspect-close" aria-label="Close details" onClick={() => select(null)}><X size={16} /></button>
          <Inspector entityId={selectedId} />
        </aside>
      )}
      </div>}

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
