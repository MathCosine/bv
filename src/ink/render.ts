import type { PenStyle, Stroke } from '../lib/types'

// How ink gets from Pencil samples to pixels.
//
//  1. Samples are filtered as they arrive (see OneEuro below), so hand jitter
//     never reaches the stroke.
//  2. A centripetal Catmull-Rom spline is fitted through them and sampled at
//     an even spacing, so the line is a true curve, not a chain of segments.
//  3. Width comes from pressure (for pens that use it) and is smoothed along
//     the stroke, so it swells and thins gradually instead of in blips.
//  4. Even-width ink (felt tip, highlighter, snapped shapes) is drawn
//     with the browser's own round-capped line, which is as clean as it gets.
//     Pressure ink is drawn as one filled shape: the union of a circle at
//     every sample and the band joining each pair. One fill means no seams,
//     no beads and no folds at sharp turns.

type Ink = Pick<Stroke, 'tool' | 'size' | 'sim' | 'shape' | 'style' | 'pts'>

interface Geom {
  xs: Float64Array
  ys: Float64Array
  /** diameter at each sample */
  ws: Float64Array
  n: number
  /** constant width, or null when the width varies */
  even: number | null
}

/** Width as a fraction of the nominal size, from pressure, per pen style. */
function widthFactor(style: PenStyle | undefined, p: number): number {
  switch (style) {
    case 'felt':
      return 0.85
    case 'ballpoint':
      return 0.72 + 0.22 * p
    default: // fountain
      return 0.42 + 0.85 * p
  }
}

function isEven(s: Ink): boolean {
  return s.tool === 'highlighter' || !!s.shape || s.style === 'felt' || !!s.sim
}

function evenWidth(s: Ink): number {
  if (s.tool === 'highlighter') return s.size
  if (s.shape) return s.size * 0.85
  if (s.style === 'felt') return s.size * 0.85
  return s.size * widthFactor(s.style, 0.5)
}

/** Fit a smooth curve through the samples and walk along it at an even step. */
function resample(pts: number[], step: number): { xs: number[]; ys: number[]; ps: number[] } {
  // drop samples that sit on top of each other
  const x: number[] = [], y: number[] = [], p: number[] = []
  for (let i = 0; i < pts.length; i += 3) {
    const n = x.length
    if (n && Math.hypot(pts[i] - x[n - 1], pts[i + 1] - y[n - 1]) < 0.25) {
      p[n - 1] = Math.max(p[n - 1], pts[i + 2])
      continue
    }
    x.push(pts[i]); y.push(pts[i + 1]); p.push(pts[i + 2])
  }
  const n = x.length
  // One gentle pass of neighbour averaging (ends pinned): takes the last of
  // the sensor fuzz out without pulling the line behind the pencil.
  if (n >= 5) {
    const sx = x.slice(), sy = y.slice()
    for (let i = 1; i < n - 1; i++) {
      x[i] = (sx[i - 1] + 2 * sx[i] + sx[i + 1]) / 4
      y[i] = (sy[i - 1] + 2 * sy[i] + sy[i + 1]) / 4
    }
  }
  if (n < 3) {
    if (n === 2) {
      const xs: number[] = [], ys: number[] = [], ps: number[] = []
      const k = Math.max(1, Math.ceil(Math.hypot(x[1] - x[0], y[1] - y[0]) / step))
      for (let i = 0; i <= k; i++) {
        const t = i / k
        xs.push(x[0] + (x[1] - x[0]) * t); ys.push(y[0] + (y[1] - y[0]) * t); ps.push(p[0] + (p[1] - p[0]) * t)
      }
      return { xs, ys, ps }
    }
    return { xs: x, ys: y, ps: p }
  }

  const xs: number[] = [x[0]], ys: number[] = [y[0]], ps: number[] = [p[0]]
  const P = (i: number): [number, number] => {
    // mirror the ends so the curve leaves and arrives straight
    if (i < 0) return [2 * x[0] - x[1], 2 * y[0] - y[1]]
    if (i >= n) return [2 * x[n - 1] - x[n - 2], 2 * y[n - 1] - y[n - 2]]
    return [x[i], y[i]]
  }
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = P(i - 1), [x1, y1] = P(i), [x2, y2] = P(i + 1), [x3, y3] = P(i + 2)
    // centripetal parameterisation: no cusps or loops on tight corners
    const d01 = Math.max(1e-4, Math.sqrt(Math.hypot(x1 - x0, y1 - y0)))
    const d12 = Math.max(1e-4, Math.sqrt(Math.hypot(x2 - x1, y2 - y1)))
    const d23 = Math.max(1e-4, Math.sqrt(Math.hypot(x3 - x2, y3 - y2)))
    const t0 = 0, t1 = d01, t2 = t1 + d12, t3 = t2 + d23
    const seg = Math.hypot(x2 - x1, y2 - y1)
    const k = Math.max(1, Math.ceil(seg / step))
    for (let j = 1; j <= k; j++) {
      const t = t1 + ((t2 - t1) * j) / k
      const a1x = ((t1 - t) / (t1 - t0)) * x0 + ((t - t0) / (t1 - t0)) * x1
      const a1y = ((t1 - t) / (t1 - t0)) * y0 + ((t - t0) / (t1 - t0)) * y1
      const a2x = ((t2 - t) / (t2 - t1)) * x1 + ((t - t1) / (t2 - t1)) * x2
      const a2y = ((t2 - t) / (t2 - t1)) * y1 + ((t - t1) / (t2 - t1)) * y2
      const a3x = ((t3 - t) / (t3 - t2)) * x2 + ((t - t2) / (t3 - t2)) * x3
      const a3y = ((t3 - t) / (t3 - t2)) * y2 + ((t - t2) / (t3 - t2)) * y3
      const b1x = ((t2 - t) / (t2 - t0)) * a1x + ((t - t0) / (t2 - t0)) * a2x
      const b1y = ((t2 - t) / (t2 - t0)) * a1y + ((t - t0) / (t2 - t0)) * a2y
      const b2x = ((t3 - t) / (t3 - t1)) * a2x + ((t - t1) / (t3 - t1)) * a3x
      const b2y = ((t3 - t) / (t3 - t1)) * a2y + ((t - t1) / (t3 - t1)) * a3y
      xs.push(((t2 - t) / (t2 - t1)) * b1x + ((t - t1) / (t2 - t1)) * b2x)
      ys.push(((t2 - t) / (t2 - t1)) * b1y + ((t - t1) / (t2 - t1)) * b2y)
      ps.push(p[i] + ((p[i + 1] - p[i]) * j) / k)
    }
  }
  return { xs, ys, ps }
}

function geom(s: Ink): Geom {
  const even = isEven(s) ? evenWidth(s) : null
  const step = Math.min(2.2, Math.max(0.45, s.size * 0.22))
  const { xs, ys, ps } = resample(s.pts, step)
  const n = xs.length
  const ws = new Float64Array(n)
  if (even != null) {
    ws.fill(even)
  } else {
    for (let i = 0; i < n; i++) ws[i] = s.size * widthFactor(s.style, Math.min(1, Math.max(0, ps[i])))
    // smooth the width along the stroke so it changes gradually
    const r = Math.min(14, Math.max(1, Math.round((s.size * 1.6) / step)))
    const sm = new Float64Array(n)
    for (let i = 0; i < n; i++) {
      let sum = 0, c = 0
      for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) {
        sum += ws[j]
        c++
      }
      sm[i] = sum / c
    }
    // a gentle taper in and out, like a real nib (not on dots and ticks)
    const L = n > 14 ? Math.min(n / 4, (s.size * 2) / step) : 0
    for (let i = 0; i < n; i++) {
      const e = Math.min(i, n - 1 - i)
      const k = e < L ? 0.7 + 0.3 * Math.sin(((e / L) * Math.PI) / 2) : 1
      ws[i] = Math.max(0.35, sm[i] * k)
    }
  }
  return { xs: Float64Array.from(xs), ys: Float64Array.from(ys), ws, n, even }
}

export interface Drawable {
  /** even-width ink: the centreline, stroked with round ends */
  path: Path2D | null
  line: number | null
  /** pressure ink: closed outlines, each filled on its own */
  shapes: Path2D[]
}

/**
 * Split points: where the line turns tighter than the ink is wide (a sharp
 * corner), the inside edge of a single outline would fold over itself, so
 * the stroke is cut there into separate outlines that overlap at the corner.
 */
function ranges(g: Geom): [number, number][] {
  const { xs, ys, ws, n } = g
  const out: [number, number][] = []
  let start = 0
  for (let i = 1; i < n - 1; i++) {
    const ax = xs[i] - xs[i - 1], ay = ys[i] - ys[i - 1]
    const bx = xs[i + 1] - xs[i], by = ys[i + 1] - ys[i]
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by)
    if (!la || !lb) continue
    const th = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by))
    const radius = (la + lb) / 2 / Math.max(th, 1e-6)
    if (radius < (ws[i] / 2) * 1.3 || th > Math.PI * 0.4) {
      out.push([start, i])
      start = i
    }
  }
  out.push([start, n - 1])
  return out
}

/** One closed outline (flat x,y list) around samples a..b, with round ends. */
function outlinePoly(g: Geom, a: number, b: number): number[] {
  const { xs, ys, ws } = g
  const pts: number[] = []
  const arc = (cx: number, cy: number, r: number, from: number, sweep: number) => {
    const k = Math.max(6, Math.min(18, Math.ceil(r * 3)))
    for (let j = 1; j < k; j++) {
      const t = from + (sweep * j) / k
      pts.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r)
    }
  }
  if (a === b) {
    const r = ws[a] / 2
    arc(xs[a], ys[a], r, 0, Math.PI * 2)
    return pts
  }
  const nx: number[] = [], ny: number[] = []
  for (let i = a; i <= b; i++) {
    const i0 = Math.max(a, i - 1), i1 = Math.min(b, i + 1)
    let tx = xs[i1] - xs[i0], ty = ys[i1] - ys[i0]
    const l = Math.hypot(tx, ty) || 1
    tx /= l
    ty /= l
    nx.push(-ty)
    ny.push(tx)
  }
  const m = b - a
  for (let i = 0; i <= m; i++) {
    const r = ws[a + i] / 2
    pts.push(xs[a + i] + nx[i] * r, ys[a + i] + ny[i] * r)
  }
  // round end: sweep from the left edge, around the front, to the right edge
  arc(xs[b], ys[b], ws[b] / 2, Math.atan2(ny[m], nx[m]), -Math.PI)
  for (let i = m; i >= 0; i--) {
    const r = ws[a + i] / 2
    pts.push(xs[a + i] - nx[i] * r, ys[a + i] - ny[i] * r)
  }
  // round start: from the right edge, around the back, to the left edge
  arc(xs[a], ys[a], ws[a] / 2, Math.atan2(-ny[0], -nx[0]), -Math.PI)
  return pts
}

function toPath(poly: number[], into = new Path2D()): Path2D {
  if (poly.length < 6) return into
  into.moveTo(poly[0], poly[1])
  for (let k = 2; k < poly.length; k += 2) into.lineTo(poly[k], poly[k + 1])
  into.closePath()
  return into
}

function build(s: Ink): Drawable {
  const g = geom(s)
  if (g.n === 0) return { path: null, line: null, shapes: [] }
  if (g.even != null && g.n > 1) {
    const path = new Path2D()
    path.moveTo(g.xs[0], g.ys[0])
    for (let i = 1; i < g.n; i++) path.lineTo(g.xs[i], g.ys[i])
    return { path, line: g.even, shapes: [] }
  }
  return { path: null, line: null, shapes: ranges(g).map(([a, b]) => toPath(outlinePoly(g, a, b))) }
}

// Strokes are never mutated in place (edits make new objects), so a WeakMap
// keyed on the stroke is always correct.
const cache = new WeakMap<Stroke, Drawable>()

export function drawable(s: Stroke): Drawable {
  let d = cache.get(s)
  if (!d) {
    d = build(s)
    cache.set(s, d)
  }
  return d
}

function paint(ctx: CanvasRenderingContext2D, d: Drawable, color: string) {
  if (d.path && d.line != null) {
    ctx.strokeStyle = color
    ctx.lineWidth = d.line
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke(d.path)
  }
  if (d.shapes.length) {
    ctx.fillStyle = color
    // each outline is its own fill: overlapping opaque fills leave no seams
    for (const p of d.shapes) ctx.fill(p)
  }
}

/** Draw a finished stroke (cached). */
export function paintStroke(ctx: CanvasRenderingContext2D, s: Stroke, color = s.color) {
  paint(ctx, drawable(s), color)
}

/** Draw a stroke that's still being drawn (not cached). */
export function paintLive(ctx: CanvasRenderingContext2D, s: Ink & { color: string }) {
  if (!s.pts.length) return
  paint(ctx, build(s), s.color)
}

/** SVG path data for each filled piece of a stroke (PDF export, previews). */
export function strokeSvgPieces(s: Ink): string[] {
  const g = geom(s)
  if (!g.n) return []
  const f = (v: number) => (Math.round(v * 100) / 100).toString()
  const svg = (poly: number[]) => {
    let d = ''
    for (let k = 0; k < poly.length; k += 2) d += `${k ? 'L' : 'M'}${f(poly[k])} ${f(poly[k + 1])}`
    return d + 'Z'
  }
  // even-width ink is outlined the same way here, as one piece per corner run
  return ranges(g).map(([a, b]) => svg(outlinePoly(g, a, b)))
}

export function strokeSvg(s: Ink): string {
  return strokeSvgPieces(s).join('')
}

/**
 * The 1€ filter (Casiez et al.): smooths a noisy signal hard when it moves
 * slowly (hand tremor) and barely at all when it moves fast (so the ink
 * doesn't lag behind a quick stroke).
 */
export class OneEuro {
  private x: number | null = null
  private dx = 0
  private t = 0
  constructor(
    private minCutoff: number,
    private beta: number,
    private dCutoff = 1,
  ) {}

  private static alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff)
    return 1 / (1 + tau / dt)
  }

  filter(x: number, tMs: number): number {
    if (this.x == null) {
      this.x = x
      this.t = tMs
      return x
    }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000 || 1 / 120)
    this.t = tMs
    const dx = (x - this.x) / dt
    const ad = OneEuro.alpha(this.dCutoff, dt)
    this.dx = ad * dx + (1 - ad) * this.dx
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx)
    const a = OneEuro.alpha(cutoff, dt)
    this.x = a * x + (1 - a) * this.x
    return this.x
  }
}

/** Filter settings for the "smoothing" option (screen pixels and seconds). */
// Tuned so small handwriting keeps its shape: at writing speed the filter
// trails the tip by a pixel or two, while slow, shaky movement gets ironed out.
export const SMOOTHING = {
  low: { minCutoff: 14, beta: 0.08 },
  medium: { minCutoff: 7, beta: 0.05 },
  high: { minCutoff: 3.5, beta: 0.03 },
} as const
export type SmoothingLevel = keyof typeof SMOOTHING

/** A filled, variable-width band through the given centres (used for the laser tail). */
export function bandPath(xs: number[], ys: number[], ws: number[]): Path2D {
  const g: Geom = { xs: Float64Array.from(xs), ys: Float64Array.from(ys), ws: Float64Array.from(ws.map((w) => Math.max(w, 0.1))), n: xs.length, even: null }
  const path = new Path2D()
  if (!g.n) return path
  for (const [a, b] of ranges(g)) toPath(outlinePoly(g, a, b), path)
  return path
}
