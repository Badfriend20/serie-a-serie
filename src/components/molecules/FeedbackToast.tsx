import styled from 'styled-components'
import { motion, dockIn } from '../../motion'
import { Icon } from '../atoms/Icon'
const Toast = styled.div`
  animation:${dockIn} ${motion.normal}ms ${motion.ease};
  position:fixed; z-index:8; left:50%; transform:translateX(-50%);
  bottom:calc(var(--nav-bottom, 0px) + var(--rest-space, 0px) + .75rem);
  max-width:calc(100% - 2rem); width:max-content; padding:.65rem .9rem;
  display:flex; align-items:center; gap:.5rem; pointer-events:none;
  color:${({theme})=>theme.text}; background:${({theme})=>theme.surface};
  border:1px solid ${({theme})=>theme.border}; border-radius:14px; box-shadow:${({theme})=>theme.raisedShadow};
  font-size:.87rem; overflow-wrap:anywhere;
`
export function FeedbackToast({ message,info=false }: { message: string;info?:boolean }) {
  return message ? <Toast role="status"><Icon name={info?"back":"check"} width="18" height="18"/>{message}</Toast> : null
}
