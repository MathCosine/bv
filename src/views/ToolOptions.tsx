import { useMemo } from 'react'
import { strokeSvg, type SmoothingLevel } from '../ink/render'
import {
  ERASER_SIZES, HIGHLIGHT_MAX, HIGHLIGHT_MIN, HIGHLIGHT_PALETTE, LASER_COLORS, PEN_MAX, PEN_MIN, PEN_PALETTE,
  type ToolState,
} from '../ink/tools'
import type { PenStyle } from '../lib/types'

interface Props {
  tools: ToolState
  onChange: (t: ToolState) => void
}

/** A sample squiggle drawn with the current pen, so you can see what you'll get. */
function Preview({ tools }: { tools: ToolState }) {
  const d = useMemo(() => {
    const hl = tools.tool === 'highlighter'
    const pts: number[] = []
    for (let i = 0; i <= 80; i++) {
      const t = i / 80
      const x = 14 + t * 212
      const y = hl ? 30 : 30 + Math.sin(t * Math.PI * 2.2) * 13
      // press harder in the middle of the stroke, like a real one
      const p = tools.pressure ? 0.2 + 0.65 * Math.sin(t * Math.PI) : 0.5
      pts.push(x, y, p)
    }
    const size = (hl ? tools.hlSize : tools.penSize) * 1.2
    return strokeSvg({ tool: hl ? 'highlighter' : 'pen', size, style: tools.penStyle === 'fountain' ? undefined : tools.penStyle, pts })
  }, [tools.tool, tools.penSize, tools.hlSize, tools.penStyle, tools.pressure])
  const color = tools.tool === 'highlighter' ? tools.hlColor : tools.penColor
  return (
    <svg className="tool-preview" viewBox="0 0 240 60" aria-hidden>
      <path d={d} fill={color} style={tools.tool === 'highlighter' ? { mixBlendMode: 'multiply' } : undefined} />
    </svg>
  )
}

function Palette({ colors, value, onPick }: { colors: string[]; value: string; onPick: (c: string) => void }) {
  const custom = !colors.includes(value)
  return (
    <div className="palette">
      {colors.map((c) => (
        <button key={c} className={`sw${c === value ? ' on' : ''}${c === '#ffffff' ? ' light' : ''}`} style={{ background: c }} onClick={() => onPick(c)} aria-label={c} />
      ))}
      <label className={`sw sw-custom${custom ? ' on' : ''}`} style={custom ? { background: value } : undefined} title="Any colour">
        <input type="color" value={value} onChange={(e) => onPick(e.target.value)} />
      </label>
    </div>
  )
}

export function Seg<T extends string>({ value, options, onPick }: { value: T; options: { id: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="seg full">
      {options.map((o) => (
        <button key={o.id} className={value === o.id ? 'on' : ''} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="switch-row">
      <span>{children}</span>
      <input type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

const PEN_STYLES: { id: PenStyle; label: string }[] = [
  { id: 'fountain', label: 'Fountain' },
  { id: 'ballpoint', label: 'Ballpoint' },
  { id: 'felt', label: 'Felt tip' },
]

const SMOOTH: { id: SmoothingLevel; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
]

export function ToolOptions({ tools, onChange }: Props) {
  const t = tools
  const set = (p: Partial<ToolState>) => onChange({ ...t, ...p })
  if (t.tool === 'pen') {
    return (
      <div className="tool-opts">
        <Preview tools={t} />
        <Seg value={t.penStyle} options={PEN_STYLES} onPick={(penStyle) => set({ penStyle })} />
        <label className="slider">
          <span>Size</span>
          <input type="range" min={PEN_MIN} max={PEN_MAX} step={0.1} value={t.penSize} onChange={(e) => set({ penSize: Number(e.target.value) })} />
        </label>
        <Palette colors={PEN_PALETTE} value={t.penColor} onPick={(c) => set({ penColor: c })} />
        <div className="opt-group">
          <div className="opt-label">Smoothing</div>
          <Seg value={t.smoothing} options={SMOOTH} onPick={(smoothing) => set({ smoothing })} />
        </div>
        <Switch checked={t.pressure} onChange={(pressure) => set({ pressure })}>
          Pressure changes thickness
        </Switch>
      </div>
    )
  }
  if (t.tool === 'highlighter') {
    return (
      <div className="tool-opts">
        <Preview tools={t} />
        <label className="slider">
          <span>Size</span>
          <input type="range" min={HIGHLIGHT_MIN} max={HIGHLIGHT_MAX} step={1} value={t.hlSize} onChange={(e) => set({ hlSize: Number(e.target.value) })} />
        </label>
        <Palette colors={HIGHLIGHT_PALETTE} value={t.hlColor} onPick={(c) => set({ hlColor: c })} />
        <Switch checked={t.hlStraight} onChange={(hlStraight) => set({ hlStraight })}>
          Straighten when I let go
        </Switch>
      </div>
    )
  }
  if (t.tool === 'eraser') {
    return (
      <div className="tool-opts">
        <Seg
          value={t.eraserMode}
          options={[{ id: 'stroke', label: 'Whole stroke' }, { id: 'precise', label: 'Just what I rub' }]}
          onPick={(eraserMode) => set({ eraserMode })}
        />
        <Seg
          value={String(t.eraserSize)}
          options={ERASER_SIZES.map((s, i) => ({ id: String(s), label: ['Small', 'Medium', 'Large'][i] }))}
          onPick={(v) => set({ eraserSize: Number(v) })}
        />
        <Switch checked={t.eraserHighlightOnly} onChange={(eraserHighlightOnly) => set({ eraserHighlightOnly })}>
          Only erase highlighter
        </Switch>
      </div>
    )
  }
  if (t.tool === 'laser') {
    return (
      <div className="tool-opts">
        <div className="palette laser">
          {LASER_COLORS.map((c) => (
            <button key={c.value} className={`sw${t.laserColor === c.value ? ' on' : ''}`} style={{ background: c.value }} onClick={() => set({ laserColor: c.value })} aria-label={c.name} />
          ))}
        </div>
        <Seg
          value={t.laserStyle}
          options={[{ id: 'trail', label: 'Dot and trail' }, { id: 'dot', label: 'Just a dot' }]}
          onPick={(laserStyle) => set({ laserStyle })}
        />
        <p className="opt-hint">The class sees it fade away. Nothing is saved.</p>
      </div>
    )
  }
  return (
    <div className="tool-opts">
      <p className="opt-hint">
        Circle some writing to pick it up, or tap a single stroke. Drag it to move it. The round handles resize and turn it.
      </p>
    </div>
  )
}
