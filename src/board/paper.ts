import type { Paper } from '../lib/types'

// Blank page patterns, drawn in page units. `k` is device pixels per unit so
// hairlines stay one physical pixel crisp at any zoom.

const GRID = 25 // 40 squares across a page

export function drawPaper(ctx: CanvasRenderingContext2D, paper: Paper, w: number, h: number, k: number, clip: { x0: number; y0: number; x1: number; y1: number }) {
  ctx.fillStyle = '#fffefa'
  ctx.fillRect(0, 0, w, h)
  const hair = 1 / k
  const x0 = Math.max(0, clip.x0), x1 = Math.min(w, clip.x1)
  const y0 = Math.max(0, clip.y0), y1 = Math.min(h, clip.y1)

  if (paper === 'grid') {
    const minor = new Path2D()
    const major = new Path2D()
    for (let i = Math.ceil(x0 / GRID); i * GRID <= x1; i++) {
      const x = i * GRID
      const p = i % 5 === 0 ? major : minor
      p.moveTo(x, y0)
      p.lineTo(x, y1)
    }
    for (let i = Math.ceil(y0 / GRID); i * GRID <= y1; i++) {
      const y = i * GRID
      const p = i % 5 === 0 ? major : minor
      p.moveTo(x0, y)
      p.lineTo(x1, y)
    }
    ctx.lineWidth = Math.max(hair, 0.6)
    ctx.strokeStyle = 'rgba(70, 120, 170, 0.22)'
    ctx.stroke(minor)
    ctx.lineWidth = Math.max(hair * 1.5, 1)
    ctx.strokeStyle = 'rgba(70, 120, 170, 0.42)'
    ctx.stroke(major)
  } else if (paper === 'biggrid') {
    // big squares for little hands: 20 across
    const big = GRID * 2
    const lines = new Path2D()
    for (let x = Math.ceil(x0 / big) * big; x <= x1; x += big) {
      lines.moveTo(x, y0)
      lines.lineTo(x, y1)
    }
    for (let y = Math.ceil(y0 / big) * big; y <= y1; y += big) {
      lines.moveTo(x0, y)
      lines.lineTo(x1, y)
    }
    ctx.lineWidth = Math.max(hair * 1.2, 0.9)
    ctx.strokeStyle = 'rgba(70, 120, 170, 0.34)'
    ctx.stroke(lines)
  } else if (paper === 'numberline') {
    // number lines, 0 to 10, stacked down the page
    const gap = 150
    const left = 80, right = w - 80
    const step = (right - left) / 10
    for (let y = 120; y <= h - 60; y += gap) {
      if (y < y0 - 30 || y > y1 + 30) continue
      ctx.strokeStyle = 'rgba(40, 45, 60, 0.55)'
      ctx.lineWidth = Math.max(hair * 1.5, 1.6)
      ctx.beginPath()
      ctx.moveTo(left - 30, y)
      ctx.lineTo(right + 30, y)
      ctx.stroke()
      for (let i = 0; i <= 10; i++) {
        const x = left + i * step
        ctx.beginPath()
        ctx.moveTo(x, y - 14)
        ctx.lineTo(x, y + 14)
        ctx.stroke()
      }
      for (const dir of [-1, 1]) {
        const xe = dir < 0 ? left - 30 : right + 30
        ctx.beginPath()
        ctx.moveTo(xe - dir * 12, y - 9)
        ctx.lineTo(xe, y)
        ctx.lineTo(xe - dir * 12, y + 9)
        ctx.stroke()
      }
    }
  } else if (paper === 'lines') {
    const gap = 34
    const top = 90
    const lines = new Path2D()
    for (let y = top; y <= h - 20; y += gap) {
      if (y < y0 - 2 || y > y1 + 2) continue
      lines.moveTo(x0, y)
      lines.lineTo(x1, y)
    }
    ctx.lineWidth = Math.max(hair, 0.8)
    ctx.strokeStyle = 'rgba(70, 120, 170, 0.38)'
    ctx.stroke(lines)
    ctx.beginPath()
    ctx.moveTo(90, y0)
    ctx.lineTo(90, y1)
    ctx.lineWidth = Math.max(hair, 1.1)
    ctx.strokeStyle = 'rgba(200, 70, 60, 0.5)'
    ctx.stroke()
  } else if (paper === 'dots') {
    ctx.fillStyle = 'rgba(60, 60, 70, 0.35)'
    const r = Math.max(1.1, 1.6 / k)
    for (let x = Math.ceil(x0 / GRID) * GRID; x <= x1; x += GRID) {
      for (let y = Math.ceil(y0 / GRID) * GRID; y <= y1; y += GRID) {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}

export const PAPER_LABELS: Record<Paper, string> = {
  plain: 'Plain',
  grid: 'Graph',
  biggrid: 'Big grid',
  lines: 'Lined',
  dots: 'Dots',
  numberline: 'Number lines',
}
