import { keyframes } from 'styled-components'

export const motion = { fast: 140, normal: 220, layout: 260, ease: 'cubic-bezier(.2,.75,.25,1)' } as const
export const fadeIn = keyframes`from { opacity:.35; } to { opacity:1; }`
export const dockIn = keyframes`from { opacity:0; transform:translate(-50%,12px); } to { opacity:1; transform:translate(-50%,0); }`
export const dialogIn = keyframes`from { opacity:0; transform:translateY(8px) scale(.98); } to { opacity:1; transform:translateY(0) scale(1); }`
export const checkIn = keyframes`from { transform:scale(.82); opacity:.65; } 65% { transform:scale(1.08); } to { transform:scale(1); opacity:1; }`
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
