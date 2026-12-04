import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Board, type ViewInfo } from '../board/Board'
import { PAPER_LABELS } from '../board/paper'
import {
  DEFAULT_TOOLS, ERASER_SIZES, HIGHLIGHT_COLORS, HIGHLIGHT_SIZES, LASER_COLORS, PEN_COLORS, PEN_SIZES,
  type ToolName, type ToolState,
} from '../ink/tools'
import { transformStroke } from '../ink/stroke'
import type { Backend } from '../lib/backend'
import { pref, setPref } from '../lib/config'
import type { Hub } from '../lib/hub'
import { blankPage, fileUrl, loadImage, preparePhoto } from '../lib/lessons'
import { uid } from '../lib/ids'
import type { Session } from '../lib/session'
import type { PageRef, Paper, Rect } from '../lib/types'
import { PodColumn, type PodContext } from '../pods/Pods'
import {
  IconCamera, IconCopy, IconEraser, IconHighlighter, IconLaser, IconLasso, IconLeft, IconMore, IconPages, IconPen,
  IconPlus, IconRedo, IconRight, IconSidebar, IconTrash, IconUndo,
} from '../ui/icons'
import { useOutside, useSubscribe, useToast } from '../ui/hooks'
import { PageGrid } from './PageGrid'
import { exportPdf } from './exportPdf'
import { Switch, ToolOptions } from './ToolOptions'

interface Props {
  session: Session
  hub: Hub
  backend: Backend
  onExit: () => void
}

const TOOL_KEYS: Record<string, ToolName> = { p: 'pen', h: 'highlighter', e: 'eraser', l: 'lasso', k: 'laser' }

export function PadView({ session, hub, backend, onExit }: Props) {
  useSubscribe(useCallback((fn) => session.subscribe(fn), [session]))
  useSubscribe(useCallback((fn) => session.ink.subscribe(fn), [session]))
  useSubscribe(useCallback((fn) => hub.onChange(fn), [hub]))
  const lesson = session.lesson

  const hostRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<Board | null>(null)
  const [tools, setTools] = useState<ToolState>(() => ({ ...DEFAULT_TOOLS, ...pref<Partial<ToolState>>('tools', {}), tool: 'pen' }))
  const [showPods, setShowPods] = useState(() => pref('padPods', false))
  const [fingerDraw, setFingerDraw] = useState(() => pref('fingerDraw', false))
  const [followZoom, setFollowZoom] = useState(() => pref('followZoom', true))
  const [view, setView] = useState<ViewInfo | null>(null)
  const [sel, setSel] = useState<Rect | null>(null)
  const [pop, setPop] = useState<null | 'more' | 'add' | 'opts'>(null)
  const [grid, setGrid] = useState(false)
  const [compact, setCompact] = useState(() => window.innerWidth < 1100)
  const [toast, setToast] = useToast()
  const [, bump] = useReducer((n: number) => n + 1, 0)

  const index = view?.index ?? 0
  const pageId = lesson.pages[index]?.id ?? ''
  const slides = lesson.layout === 'slides'

  // ------------------------------------------------------------ board lifecycle
  useEffect(() => {
    const id = session.lesson.id
    const b = new Board(hostRef.current!, session.ink, true, {
      onView: (v) => {
        setView(v)
        hub.send({ t: 'view', lesson: id, v })
        setPref(`page.${id}`, v.index)
      },
      onLive: (e) => hub.send({ t: 'live', lesson: id, e }),
      onLaser: (p) => hub.send({ t: 'laser', lesson: id, p }),
      onSelMove: (s) => hub.send({ t: 'sel', lesson: id, s }),
      onSelection: setSel,
      onSwipe: (dir) => b.goTo(b.getIndex() + dir),
      onUndoGesture: () => undoRef.current(),
      onRedoGesture: () => redoRef.current(),
    })
    boardRef.current = b
    b.setPdf(session.pdf)
    b.setImageLoader((path) => fileUrl(backend, path).then(loadImage))
    b.setDocument(session.lesson.pages, session.lesson.layout, pref(`page.${id}`, 0))
    return () => {
      b.destroy()
      boardRef.current = null
    }
  }, [session, hub, backend])

  useEffect(() => {
    boardRef.current?.setDocument(lesson.pages, lesson.layout)
  }, [lesson.pages, lesson.layout])

  useEffect(() => {
    const b = boardRef.current
    if (!b) return
    b.tools = tools
    b.fingerDraw = fingerDraw
    if (tools.tool !== 'lasso') b.clearSelection()
    b.invalidate('live')
    setPref('tools', { ...tools, tool: undefined })
  }, [tools, fingerDraw])

  // the projector tells us its size so we can mark what the class can see
  const projector = hub.peer('projector', lesson.id)
  const projScreen = projector?.screen ?? null
  useEffect(() => {
    boardRef.current?.setProjectorScreen(followZoom ? projScreen : null)
  }, [projScreen?.w, projScreen?.h, projScreen?.m, followZoom])

  // messages from the projector
  useEffect(() => {
    const id = lesson.id
    return session.onRemote((m) => {
      if (m.t === 'goto') boardRef.current?.goTo(m.index)
      if (m.t === 'hello' && m.lesson === id) {
        const v = boardRef.current?.viewInfo()
        if (v) hub.send({ t: 'view', lesson: id, v: { ...v, fit: v.fit || !followZoomRef.current } })
      }
    })
  }, [session, hub, lesson.id])

  const followZoomRef = useRef(followZoom)
  useEffect(() => {
    followZoomRef.current = followZoom
    setPref('followZoom', followZoom)
    const v = boardRef.current?.viewInfo()
    if (v) hub.send({ t: 'view', lesson: lesson.id, v: { ...v, fit: v.fit || !followZoom } })
  }, [followZoom, hub, lesson.id])

  useEffect(() => {
    const r = () => setCompact(window.innerWidth < 1100)
    window.addEventListener('resize', r)
    return () => window.removeEventListener('resize', r)
  }, [])

  // ------------------------------------------------------------ actions
  const goTo = (i: number) => boardRef.current?.goTo(i)

  const undo = () => {
    boardRef.current?.clearSelection()
    session.ink.undo(slides ? pageId : undefined)
    bump()
  }
  const redo = () => {
    session.ink.redo(slides ? pageId : undefined)
    bump()
  }
  const undoRef = useRef(undo)
  const redoRef = useRef(redo)
  undoRef.current = undo
  redoRef.current = redo

  // Tap a tool to pick it; tap it again for its options (like Notability).
  const pickTool = (tool: ToolName) => {
    if (tool === tools.tool) {
      setPop((p) => (p === 'opts' ? null : 'opts'))
      return
    }
    setTools((t) => ({ ...t, tool }))
    setPop(null)
  }

  const addPage = (paper: Paper) => {
    const cur = lesson.pages[index]
    const page = blankPage(paper, cur ? { w: cur.w, h: cur.h } : undefined, lesson.layout)
    const pages = [...lesson.pages.slice(0, index + 1), page, ...lesson.pages.slice(index + 1)]
    session.setPages(pages)
    setPop(null)
    requestAnimationFrame(() => boardRef.current?.goTo(index + 1))
  }

  const addPhoto = async (file: File | undefined) => {
    if (!file) return
    setPop(null)
    setToast('Adding the photo\u2026')
    try {
      const { blob, w, h } = await preparePhoto(file)
      const path = `${lesson.id}/photo-${uid(6)}.jpg`
      await backend.putFile(path, blob)
      const at = boardRef.current?.getIndex() ?? index
      const page: PageRef = { id: uid(8), kind: 'image', path, w, h }
      const pages = session.lesson.pages
      session.setPages([...pages.slice(0, at + 1), page, ...pages.slice(at + 1)])
      setToast('')
      requestAnimationFrame(() => boardRef.current?.goTo(at + 1))
    } catch (e) {
      setToast(`Couldn\u2019t add the photo: ${(e as Error).message}`)
    }
  }

  const deletePage = (p: PageRef) => {
    if (p.kind === 'pdf' || lesson.pages.length < 2) return
    if ((p.kind === 'image' || session.ink.get(p.id).length) && !confirm('Delete this page and everything on it?')) return
    const ids = session.ink.get(p.id).map((s) => s.id)
    if (ids.length) session.ink.commit({ page: p.id, remove: ids, add: [] }, false)
    session.setPages(lesson.pages.filter((x) => x.id !== p.id))
  }

  /** A second copy of this page, ink and all, right after it. */
  const duplicatePage = () => {
    setPop(null)
    const cur = lesson.pages[index]
    if (!cur) return
    const copy: PageRef = { ...cur, id: uid(8) }
    const strokes = session.ink.get(cur.id).map((st) => transformStroke(st, [1, 0, 0, 1, 0, 0], uid()))
    session.setPages([...lesson.pages.slice(0, index + 1), copy, ...lesson.pages.slice(index + 1)])
    if (strokes.length) session.ink.commit({ page: copy.id, remove: [], add: strokes }, false)
    requestAnimationFrame(() => boardRef.current?.goTo(index + 1))
    setToast('Page duplicated')
  }

  const clearPage = () => {
    setPop(null)
    const ids = session.ink.get(pageId).map((s) => s.id)
    if (!ids.length) return
    session.ink.commit({ page: pageId, remove: ids, add: [] })
    setToast('Page cleared. Two-finger tap to undo.')
  }

  const rename = () => {
    setPop(null)
    const t = prompt('Lesson name', lesson.title)
    if (t?.trim()) session.setMeta({ title: t.trim() })
  }

  const doExport = async () => {
    setPop(null)
    setToast('Making the PDF…')
    try {
      await exportPdf(session, (path) => backend.getFile(path))
      setToast('Saved a PDF with your ink')
    } catch (e) {
      setToast(`Couldn’t export: ${(e as Error).message}`)
    }
  }

  // keyboard (for when there's a keyboard attached, or testing on a laptop)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea')) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redoRef.current()
        else undoRef.current()
        return
      }
      if (mod) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') boardRef.current?.goTo((boardRef.current?.getIndex() ?? 0) + 1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') boardRef.current?.goTo((boardRef.current?.getIndex() ?? 0) - 1)
      else if ((e.key === 'Backspace' || e.key === 'Delete') && boardRef.current?.hasSelection()) boardRef.current.deleteSelection()
      else if (TOOL_KEYS[e.key]) setTools((t) => ({ ...t, tool: TOOL_KEYS[e.key] }))
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const podCtx: PodContext = useMemo(
    () => ({
      pageId,
      pageNumber: index + 1,
      editing: false,
      controls: true,
      chime: false,
      image: (path: string) => fileUrl(backend, path),
      onChange: (p) => session.updatePod(p.id, () => p),
    }),
    [pageId, index, backend, session],
  )

  const moreRef = useRef<HTMLDivElement>(null)
  const addRef = useRef<HTMLDivElement>(null)
  const trayRef = useRef<HTMLDivElement>(null)
  const closePop = useCallback(() => setPop(null), [])
  useOutside(moreRef, pop === 'more', closePop, true)
  useOutside(addRef, pop === 'add', closePop, true)
  useOutside(trayRef, pop === 'opts', closePop, true)

  const canUndo = session.ink.canUndo(slides ? pageId : undefined)
  const canRedo = session.ink.canRedo(slides ? pageId : undefined)
  const projOnline = !!hub.peer('projector')
  const statusText =
    session.saveState === 'error'
      ? 'Not saved · retrying'
      : hub.status !== 'live'
        ? 'Offline'
        : projOnline
          ? session.cover
            ? 'Projector covered'
            : 'On the projector'
          : 'Projector not connected'

  const t = tools
  const set = (p: Partial<ToolState>) => setTools({ ...t, ...p })
  const TOOLS: { id: ToolName; label: string; key: string; Icon: typeof IconPen; ink?: string }[] = [
    { id: 'pen', label: 'Pen', key: 'P', Icon: IconPen, ink: t.penColor },
    { id: 'highlighter', label: 'Highlighter', key: 'H', Icon: IconHighlighter, ink: t.hlColor },
    { id: 'eraser', label: 'Eraser', key: 'E', Icon: IconEraser },
    { id: 'lasso', label: 'Lasso', key: 'L', Icon: IconLasso },
    { id: 'laser', label: 'Laser pointer', key: 'K', Icon: IconLaser, ink: t.laserColor },
  ]

  const dots = (colors: { name: string; value: string }[], value: string, pick: (c: string) => void) => (
    <div className="dots">
      {colors.map((c) => (
        <button key={c.value} title={c.name} aria-label={c.name} className={`dot-btn${value === c.value ? ' on' : ''}`} onClick={() => pick(c.value)}>
          <i style={{ background: c.value }} />
        </button>
      ))}
      {!colors.some((c) => c.value === value) && (
        <button title="Your colour" aria-label="Your colour" className="dot-btn on" onClick={() => setPop('opts')}>
          <i style={{ background: value }} />
        </button>
      )}
    </div>
  )
  const sizes = (list: number[], value: number, pick: (v: number) => void, color: string, tall = false) => (
    <div className="sizes">
      {list.map((sz, i) => (
        <button key={sz} className={`size-btn${Math.abs(value - sz) < 0.3 ? ' on' : ''}`} onClick={() => pick(sz)} aria-label={`Size ${i + 1}`}>
          <i style={{ width: tall ? 6 + i * 3 : 4 + i * 3.5, height: tall ? 11 + i * 3 : 4 + i * 3.5, borderRadius: tall ? 2 : 99, background: color }} />
        </button>
      ))}
    </div>
  )
  const quick =
    t.tool === 'pen' ? (
      <>
        {dots(PEN_COLORS, t.penColor, (c) => set({ penColor: c }))}
        {sizes(PEN_SIZES, t.penSize, (v) => set({ penSize: v }), t.penColor)}
      </>
    ) : t.tool === 'highlighter' ? (
      <>
        {dots(HIGHLIGHT_COLORS, t.hlColor, (c) => set({ hlColor: c }))}
        {sizes(HIGHLIGHT_SIZES, t.hlSize, (v) => set({ hlSize: v }), t.hlColor, true)}
      </>
    ) : t.tool === 'eraser' ? (
      <>
        <div className="seg small">
          <button className={t.eraserMode === 'stroke' ? 'on' : ''} onClick={() => set({ eraserMode: 'stroke' })}>Whole</button>
          <button className={t.eraserMode === 'precise' ? 'on' : ''} onClick={() => set({ eraserMode: 'precise' })}>Precise</button>
        </div>
        <div className="sizes">
          {ERASER_SIZES.map((sz, i) => (
            <button key={sz} className={`size-btn${t.eraserSize === sz ? ' on' : ''}`} onClick={() => set({ eraserSize: sz })} aria-label={`Eraser size ${i + 1}`}>
              <i className="ring" style={{ width: 6 + i * 5, height: 6 + i * 5 }} />
            </button>
          ))}
        </div>
      </>
    ) : t.tool === 'laser' ? (
      <>
        {dots(LASER_COLORS, t.laserColor, (c) => set({ laserColor: c }))}
        <div className="seg small">
          <button className={t.laserStyle === 'trail' ? 'on' : ''} onClick={() => set({ laserStyle: 'trail' })}>Trail</button>
          <button className={t.laserStyle === 'dot' ? 'on' : ''} onClick={() => set({ laserStyle: 'dot' })}>Dot</button>
        </div>
      </>
    ) : (
      <span className="quick-hint">Circle or tap ink to select it</span>
    )

  const currentInk = t.tool === 'pen' ? t.penColor : t.tool === 'highlighter' ? t.hlColor : t.tool === 'laser' ? t.laserColor : null

  return (
    <div className="pad">
      <header className="toolbar">
        <div className="tb-left">
          <button className="tb-back" onClick={onExit} aria-label="Back to lessons">
            <IconLeft />
          </button>
          <div className="tb-title">
            <b>{lesson.title}</b>
            <small>
              <i className={`status-dot ${session.saveState === 'error' || hub.status !== 'live' ? 'bad' : projOnline ? 'live' : 'warn'}`} />
              {statusText}
            </small>
          </div>
        </div>

        <div className="tb-center" ref={trayRef}>
          <div className="tools" role="toolbar" aria-label="Tools">
            {TOOLS.map(({ id, label, key, Icon, ink }) => (
              <button key={id} className={`tool${t.tool === id ? ' on' : ''}`} onClick={() => pickTool(id)} aria-label={`${label} (${key})`} title={`${label} (${key})`}>
                <Icon width={22} height={22} />
                {ink && <i className="tool-ink" style={{ background: ink }} />}
              </button>
            ))}
          </div>
          {compact ? (
            currentInk && (
              <button className="dot-btn on quick-color" onClick={() => setPop((p) => (p === 'opts' ? null : 'opts'))} aria-label="Colour and size">
                <i style={{ background: currentInk }} />
              </button>
            )
          ) : (
            <div className="quick">{quick}</div>
          )}
          {pop === 'opts' && (
            <div className="pop tool-pop">
              <ToolOptions tools={t} onChange={setTools} />
            </div>
          )}
        </div>

        <div className="tb-right">
          <button className="icon-btn" onClick={undo} disabled={!canUndo} aria-label="Undo">
            <IconUndo />
          </button>
          <button className="icon-btn" onClick={redo} disabled={!canRedo} aria-label="Redo">
            <IconRedo />
          </button>
          <span className="tb-sep" />
          <div className="page-nav">
            {slides && (
              <button className="icon-btn" onClick={() => goTo(index - 1)} disabled={index <= 0} aria-label="Previous page">
                <IconLeft />
              </button>
            )}
            <span>
              {index + 1} / {lesson.pages.length}
            </span>
            {slides && (
              <button className="icon-btn" onClick={() => goTo(index + 1)} disabled={index >= lesson.pages.length - 1} aria-label="Next page">
                <IconRight />
              </button>
            )}
          </div>
          <div className="anchor" ref={addRef}>
            <button className={`icon-btn${pop === 'add' ? ' on' : ''}`} onClick={() => setPop((p) => (p === 'add' ? null : 'add'))} aria-label="Add a page">
              <IconPlus />
            </button>
            {pop === 'add' && (
              <div className="pop add-pop">
                <h4>Add a page after this one</h4>
                <div className="paper-pick">
                  {(Object.keys(PAPER_LABELS) as Paper[]).map((p) => (
                    <button key={p} onClick={() => addPage(p)}>
                      <span className={`swatch paper-${p}`} />
                      {PAPER_LABELS[p]}
                    </button>
                  ))}
                </div>
                <label className="photo-btn">
                  <IconCamera width={20} height={20} />
                  <span>
                    <b>Photo</b>
                    <small>Take one, or pick from your photos</small>
                  </span>
                  <input type="file" accept="image/*" hidden onChange={(e) => { void addPhoto(e.target.files?.[0]); e.target.value = '' }} />
                </label>
              </div>
            )}
          </div>
          <button className="icon-btn" onClick={() => setGrid(true)} aria-label="All pages">
            <IconPages />
          </button>
          <button
            className={`icon-btn${showPods ? ' on' : ''}`}
            onClick={() => {
              setShowPods(!showPods)
              setPref('padPods', !showPods)
            }}
            aria-label={showPods ? 'Hide pods' : 'Show pods'}
          >
            <IconSidebar />
          </button>
          <div className="anchor" ref={moreRef}>
            <button className={`icon-btn${pop === 'more' ? ' on' : ''}`} onClick={() => setPop((p) => (p === 'more' ? null : 'more'))} aria-label="More">
              <IconMore />
            </button>
            {pop === 'more' && (
              <div className="menu more-menu">
                <div className="menu-section">
                  <Switch checked={session.cover} onChange={() => session.setCover(!session.cover)}>Cover the projector</Switch>
                  <Switch checked={followZoom} onChange={() => setFollowZoom(!followZoom)}>Projector zooms with me</Switch>
                  <Switch checked={tools.snap} onChange={() => setTools({ ...tools, snap: !tools.snap })}>Hold to straighten shapes</Switch>
                  <Switch
                    checked={fingerDraw}
                    onChange={() => {
                      setFingerDraw(!fingerDraw)
                      setPref('fingerDraw', !fingerDraw)
                    }}
                  >
                    Draw with finger
                  </Switch>
                </div>
                <div className="menu-label">Show as</div>
                <div className="menu-section pad-x">
                  <div className="seg full">
                    <button className={slides ? 'on' : ''} onClick={() => session.setMeta({ layout: 'slides' })}>Slides</button>
                    <button className={!slides ? 'on' : ''} onClick={() => session.setMeta({ layout: 'scroll' })}>Scroll</button>
                  </div>
                </div>
                <hr />
                <button onClick={duplicatePage}>Duplicate this page</button>
                <button onClick={rename}>Rename lesson</button>
                <button onClick={doExport}>Save as PDF with ink</button>
                <hr />
                <button className="danger" onClick={clearPage}>
                  Clear ink on this page
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="pad-main">
        <div className="board-host" ref={hostRef}>
          {sel && tools.tool === 'lasso' && (
            <div
              className={`sel-bar${sel.y < 110 ? ' below' : ''}`}
              style={{ left: sel.x + sel.w / 2, top: sel.y < 110 ? sel.y + sel.h + 22 : sel.y - 52 }}
            >
              {PEN_COLORS.slice(0, 5).map((c) => (
                <button key={c.value} className="dot-btn" onClick={() => boardRef.current?.recolorSelection(c.value)} aria-label={c.name}>
                  <i style={{ background: c.value }} />
                </button>
              ))}
              <span className="tb-sep" />
              <button className="icon-btn" onClick={() => boardRef.current?.duplicateSelection()} aria-label="Duplicate">
                <IconCopy width={20} height={20} />
              </button>
              <button className="icon-btn" onClick={() => boardRef.current?.deleteSelection()} aria-label="Delete">
                <IconTrash width={20} height={20} />
              </button>
            </div>
          )}
          {session.loadError && <div className="loading-note">{session.loadError}</div>}
        </div>
        {showPods && (
          <div className="pods-panel">
            <PodColumn pods={lesson.pods} ctx={podCtx} />
          </div>
        )}
      </div>

      {grid && (
        <PageGrid
          session={session}
          image={(path) => fileUrl(backend, path).then(loadImage)}
          current={index}
          onPick={(i) => {
            setGrid(false)
            requestAnimationFrame(() => goTo(i))
          }}
          onDelete={deletePage}
          onClose={() => setGrid(false)}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
