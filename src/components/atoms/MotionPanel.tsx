import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import styled from 'styled-components'
import { fadeIn, motion, prefersReducedMotion } from '../../motion'

// Opacity only: no transformed containing block for sticky headers or fixed descendants.
export const MotionPanel = styled.div`
  min-width:0;
  &:not([hidden]) { animation:${fadeIn} ${motion.normal}ms ${motion.ease}; }
`
const Shell = styled.div`min-width:0;`
const Content = styled.div`min-width:0; display:flow-root;`

export function Collapse({open,children,id,className}:{open:boolean;children:ReactNode;id?:string;className?:string}) {
  const [retained,setRetained]=useState(open)
  const shell=useRef<HTMLDivElement>(null)
  const content=useRef<HTMLDivElement>(null)
  const active=useRef<Animation|null>(null)
  const previous=useRef(open)
  useLayoutEffect(()=>{
    const node=shell.current, inner=content.current
    if(!node||!inner||previous.current===open)return
    previous.current=open
    const from=active.current?node.getBoundingClientRect().height:open?0:node.getBoundingClientRect().height
    active.current?.cancel();active.current=null
    node.style.removeProperty('overflow')
    if(open){node.hidden=false;setRetained(true)}
    if(prefersReducedMotion()||typeof node.animate!=='function'){
      if(!open)setRetained(false)
      return
    }
    const to=open?inner.getBoundingClientRect().height:0
    if(Math.abs(to-from)<.5){if(!open)setRetained(false);return}
    node.style.overflow='hidden'
    const animation=node.animate([{height:from+'px',opacity:open?0.5:1},{height:to+'px',opacity:open?1:0}],
      {duration:motion.normal,easing:motion.ease,fill:'both'})
    active.current=animation
    animation.onfinish=()=>{
      if(active.current!==animation)return
      if(!open){node.hidden=true;setRetained(false)}
      animation.cancel();active.current=null;node.style.removeProperty('overflow')
    }
  },[open])
  useLayoutEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>{
      if(!media.matches||!active.current)return
      active.current.cancel();active.current=null;shell.current?.style.removeProperty('overflow')
      if(!previous.current)setRetained(false)
    }
    media.addEventListener('change',change)
    return ()=>{media.removeEventListener('change',change);active.current?.cancel();active.current=null}
  },[])
  return <Shell ref={shell} id={id} className={className} hidden={!open&&!retained} inert={!open} aria-hidden={!open}>
    <Content ref={content}>{(open||retained)&&children}</Content>
  </Shell>
}
