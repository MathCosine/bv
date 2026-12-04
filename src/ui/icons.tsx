import type { SVGProps } from 'react'

// Hand-drawn-ish line icons. Kept deliberately small and a bit uneven rather
// than pulled from an icon pack.

type P = SVGProps<SVGSVGElement>

const base = (p: P) => ({
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...p,
})

export const IconUndo = (p: P) => (
  <svg {...base(p)}><path d="M9 14 4.5 9.5 9 5" /><path d="M5 9.5h9.2c3.2 0 5.6 2.4 5.6 5.4S17.4 20 14.2 20H11" /></svg>
)
export const IconRedo = (p: P) => (
  <svg {...base(p)}><path d="m15 14 4.5-4.5L15 5" /><path d="M19 9.5H9.8C6.6 9.5 4.2 11.9 4.2 14.9S6.6 20 9.8 20H13" /></svg>
)
export const IconLeft = (p: P) => (
  <svg {...base(p)}><path d="M14.5 5.5 8 12l6.5 6.5" /></svg>
)
export const IconRight = (p: P) => (
  <svg {...base(p)}><path d="M9.5 5.5 16 12l-6.5 6.5" /></svg>
)
export const IconBack = (p: P) => (
  <svg {...base(p)}><path d="M10 6 4 12l6 6" /><path d="M4.5 12H20" /></svg>
)
export const IconPlus = (p: P) => (
  <svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>
)
export const IconPages = (p: P) => (
  <svg {...base(p)}><rect x="4" y="4" width="7" height="9" rx="1" /><rect x="13" y="4" width="7" height="9" rx="1" /><path d="M4 17h16M4 20.5h10" /></svg>
)
export const IconSidebar = (p: P) => (
  <svg {...base(p)}><rect x="3.5" y="4.5" width="17" height="15" rx="1.5" /><path d="M14.5 4.5v15" /><path d="M16.8 8.5h1.6M16.8 11.5h1.6" /></svg>
)
export const IconMore = (p: P) => (
  <svg {...base(p)}><circle cx="5.5" cy="12" r="1.1" fill="currentColor" /><circle cx="12" cy="12" r="1.1" fill="currentColor" /><circle cx="18.5" cy="12" r="1.1" fill="currentColor" /></svg>
)
export const IconClose = (p: P) => (
  <svg {...base(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>
)
export const IconTrash = (p: P) => (
  <svg {...base(p)}><path d="M5 7h14M10 7V4.8h4V7M7 7l.8 12.2c.1.9.8 1.6 1.7 1.6h5c.9 0 1.6-.7 1.7-1.6L17 7" /></svg>
)
export const IconCopy = (p: P) => (
  <svg {...base(p)}><rect x="8.5" y="8.5" width="11" height="11" rx="1.5" /><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></svg>
)
export const IconCheck = (p: P) => (
  <svg {...base(p)}><path d="m5 12.5 4.2 4.2L19 7" /></svg>
)
export const IconUp = (p: P) => (
  <svg {...base(p)}><path d="m6 14 6-6 6 6" /></svg>
)
export const IconDown = (p: P) => (
  <svg {...base(p)}><path d="m6 10 6 6 6-6" /></svg>
)
export const IconSliders = (p: P) => (
  <svg {...base(p)}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
)
export const IconExpand = (p: P) => (
  <svg {...base(p)}><path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" /></svg>
)
export const IconEyeOff = (p: P) => (
  <svg {...base(p)}><path d="M3 12s3.2-6 9-6c1.5 0 2.8.4 3.9 1M21 12s-3.2 6-9 6c-1.5 0-2.8-.4-3.9-1" /><path d="M4 20 20 4" /></svg>
)
export const IconPlay = (p: P) => (
  <svg {...base(p)}><path d="M8 5.5v13l10.5-6.5z" /></svg>
)
export const IconPause = (p: P) => (
  <svg {...base(p)}><path d="M8.5 5.5v13M15.5 5.5v13" /></svg>
)
export const IconReset = (p: P) => (
  <svg {...base(p)}><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4.5 4.5v4h4" /></svg>
)
export const IconUpload = (p: P) => (
  <svg {...base(p)}><path d="M12 15V4.5M7.5 9 12 4.5 16.5 9" /><path d="M4.5 15.5v2.8c0 .9.7 1.7 1.7 1.7h11.6c.9 0 1.7-.8 1.7-1.7v-2.8" /></svg>
)
export const IconProjector = (p: P) => (
  <svg {...base(p)}><rect x="3.5" y="8" width="17" height="9" rx="2" /><circle cx="15.5" cy="12.5" r="2.3" /><path d="M6.5 11.5h4M7 17v2M17 17v2" /></svg>
)
export const IconTablet = (p: P) => (
  <svg {...base(p)}><rect x="5" y="3.5" width="14" height="17" rx="2" /><path d="M11 17.5h2" /></svg>
)
export const IconCamera = (p: P) => (
  <svg {...base(p)}><path d="M4 8.5c0-1 .8-1.8 1.8-1.8h2.1l1.3-2h5.6l1.3 2h2.1c1 0 1.8.8 1.8 1.8v9c0 1-.8 1.8-1.8 1.8H5.8c-1 0-1.8-.8-1.8-1.8z" /><circle cx="12" cy="13" r="3.4" /></svg>
)
export const IconShapes = (p: P) => (
  <svg {...base(p)}><circle cx="8" cy="8" r="3.5" /><rect x="12.5" y="12.5" width="7" height="7" /><path d="M4 20l3.5-6 3.5 6z" /></svg>
)

// ---- tools

export const IconPen = (p: P) => (
  <svg {...base(p)}>
    <path d="M16.3 4.2a2.1 2.1 0 0 1 3 3L8.6 17.9 4.5 19.5l1.6-4.1z" />
    <path d="m14.6 5.9 3.5 3.5" />
  </svg>
)
export const IconHighlighter = (p: P) => (
  <svg {...base(p)}>
    <path d="m9.2 13.6 7-7a2.1 2.1 0 0 1 3 3l-7 7" />
    <path d="m9.2 13.6-2.4 2.4 3.2 3.2 2.2-2.6" />
    <path d="m6.8 16-2.3 3.5h3.8" />
  </svg>
)
export const IconEraser = (p: P) => (
  <svg {...base(p)}>
    <path d="M4.9 14.6 13.4 6a2 2 0 0 1 2.8 0l3.6 3.6a2 2 0 0 1 0 2.8l-7.2 7.2H9.9L4.9 14.6a2 2 0 0 1 0 0z" />
    <path d="m9.3 10.2 6.3 6.3" />
    <path d="M12.6 19.6h7" />
  </svg>
)
export const IconLasso = (p: P) => (
  <svg {...base(p)}>
    <ellipse cx="12" cy="10" rx="8" ry="5.6" strokeDasharray="2.6 2.6" />
    <path d="M9.4 15.4c-.6 1.9.2 3.5 2.2 4.6" />
  </svg>
)
export const IconLaser = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="2.6" fill="currentColor" />
    <path d="M12 3.5v2.4M12 18.1v2.4M3.5 12h2.4M18.1 12h2.4M6 6l1.7 1.7M16.3 16.3 18 18M6 18l1.7-1.7M16.3 7.7 18 6" />
  </svg>
)
export const IconLayers = (p: P) => (
  <svg {...base(p)}>
    <rect x="7.5" y="7.5" width="12" height="12" rx="2" />
    <path d="M4.5 15.5V6.5a2 2 0 0 1 2-2h9" />
  </svg>
)
