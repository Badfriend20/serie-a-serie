import { useLayoutEffect, useRef } from 'react'
import { motion, prefersReducedMotion } from './motion'
import { movement, type Position } from './layoutMotion'

// FLIP: capture visible positions before mutation; animate keyed DOM nodes
// from their old positions to the new layout, without delaying the store update.
export function useReorderMotion() {
  const ref = useRef<HTMLDivElement>(null)
  const previous = useRef<Map<string,Position>|null>(null)
  const running = useRef(new Map<HTMLElement,Animation>())
  const nodes = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('[data-motion-row]') ?? [])
  const position = (element:HTMLElement):Position => {
    const rect=element.getBoundingClientRect(), root=ref.current?.getBoundingClientRect()
    return {x:rect.left-(root?.left??0),y:rect.top-(root?.top??0)}
  }
  const cancel = () => { running.current.forEach(animation=>animation.cancel());running.current.clear() }
  const move = (change:()=>void) => {
    if (!prefersReducedMotion() && ref.current && typeof HTMLElement.prototype.animate==='function') {
      // Capture the actual on-screen location, including an interrupted animation.
      previous.current = new Map(nodes().map(node=>[node.dataset.motionRow!,position(node)]))
    } else { previous.current=null;cancel() }
    change()
  }
  useLayoutEffect(()=>{
    const before=previous.current
    if(!before)return
    previous.current=null
    cancel()
    if(prefersReducedMotion())return
    // Read all final positions before starting any animations.
    const changes=nodes().map(node=>({node,from:before.get(node.dataset.motionRow!),to:position(node)}))
    for(const {node,from,to} of changes){
      if(!from)continue
      const delta=movement(from,to)
      if(!delta)continue
      const animation=node.animate([{transform:'translate('+delta.x+'px,'+delta.y+'px)'},{transform:'translate(0,0)'}],
        {duration:motion.layout,easing:motion.ease})
      running.current.set(node,animation)
      animation.onfinish=()=>{if(running.current.get(node)===animation)running.current.delete(node)}
    }
  })
  useLayoutEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)')
    const change=()=>{if(media.matches){previous.current=null;cancel()}}
    media.addEventListener('change',change)
    return ()=>{media.removeEventListener('change',change);previous.current=null;cancel()}
  },[])
  return {ref,move}
}
