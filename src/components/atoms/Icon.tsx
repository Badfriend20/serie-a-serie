import type { ComponentProps } from 'react'

const paths = {
  training: <><path d="M6 7v10m12-10v10M3 9v6m18-6v6M6 12h12M2 12h1m18 0h1"/></>,
  routines: <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6m-6 4h6m-6 4h4"/></>,
  exercises: <><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="7"/></>,
  minimize: <path d="M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6"/>,
  maximize: <path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  edit: <><path d="m14 5 5 5M4 20l5-1L20 8l-5-5L4 14v6Z"/></>,
  weight: <><path d="M5 9h14l2 11H3L5 9Z"/><circle cx="12" cy="6" r="3"/></>,
  timer: <><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6m-3 0v3"/></>,
  pause: <><path d="M9 5v14m6-14v14" strokeWidth="4"/></>,
  play: <path d="m8 5 12 7-12 7V5Z"/>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  refresh: <><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></>,
  upload: <><path d="M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5"/></>,
  alert: <><path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v4m0 4h.01"/></>,
  back: <path d="M20 12H4m6-6-6 6 6 6"/>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>
}
export type IconName = keyof typeof paths
export function Icon({ name, ...props }: ComponentProps<'svg'> & { name: IconName }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>
}
