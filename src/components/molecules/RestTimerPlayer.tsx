import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import styled from 'styled-components'
import { motion, dockIn, fadeIn, dialogIn } from '../../motion'
import { Button } from '../atoms/Button'
import { Icon } from '../atoms/Icon'
import { MAX_REST_SECONDS } from '../../config'
import type { useRestTimer } from '../../useRestTimer'

type Timer = ReturnType<typeof useRestTimer>
const Muted = styled.span`color:${({theme})=>theme.muted}; font-size:.8rem; overflow-wrap:anywhere;`
const Dock = styled.section`
  animation:${dockIn} ${motion.normal}ms ${motion.ease};
  position:fixed; z-index:4; bottom:calc(var(--nav-bottom, 0px) + .45rem); left:50%; transform:translateX(-50%);
  width:min(620px,calc(100% - 1.1rem)); display:grid; gap:.45rem; padding:.65rem .85rem;
  border:1px solid ${({theme})=>theme.accentStrong}; border-radius:${({theme})=>theme.radius.lg};
  background:${({theme})=>theme.surface}; box-shadow:${({theme})=>theme.raisedShadow};
  @media (min-width:1024px) { left:calc(50% + 105px); }
`
const Focus = styled.dialog`
  width:min(460px,calc(100% - 1.5rem)); max-width:calc(100% - 1.5rem);
  max-height:calc(100dvh - 2rem); margin:auto; padding:clamp(.85rem,4vw,1.4rem);
  border:1px solid ${({theme})=>theme.border}; border-radius:24px;
  background:${({theme})=>theme.surface}; color:${({theme})=>theme.text};
  box-shadow:${({theme})=>theme.raisedShadow}; overflow:auto;
  &[open]{animation:${dialogIn} ${motion.normal}ms ${motion.ease};}
  &::backdrop {background:#000b;}
`
const Panel = styled.div`display:grid; gap:1rem; min-width:0;`
const Main = styled.div`display:flex; align-items:center; gap:.65rem; min-width:0;`
const Top = styled.div`display:flex; align-items:center; justify-content:space-between; gap:.4rem; flex-wrap:wrap;`
const Heading = styled.h2`margin:0; font-size:.78rem; letter-spacing:.075em; text-transform:uppercase; color:${({theme})=>theme.accentStrong};`
const Ring = styled.div<{ $large:boolean }>`
  position:relative; flex:none; display:grid; place-items:center; margin:${({$large})=>$large?'0 auto':'0'};
  width:${({$large})=>$large?'min(240px, 100%, 43dvh)':'66px'}; aspect-ratio:1;
  color:${({theme})=>theme.accentStrong};
  >svg{position:absolute; inset:0; width:100%; height:100%; overflow:visible;}
  circle{transition:stroke-dashoffset 280ms linear;}
`
const Clock = styled.div<{ $large:boolean }>`
  position:relative; text-align:center; display:grid; justify-items:center; gap:.2rem;
  color:${({theme})=>theme.text}; font-variant-numeric:tabular-nums;
  strong{font-size:${({$large})=>$large?'clamp(2rem, min(12vw, 11dvh), 3.5rem)':'1rem'}; line-height:1.1; letter-spacing:${({$large})=>$large?'-.04em':'normal'};}
  small{font-size:.72rem;color:${({theme})=>theme.muted};}
`
const TimerStatus = styled.strong`animation:${fadeIn} ${motion.normal}ms ease;`
const Info = styled.div`flex:1; min-width:0; display:grid; gap:.12rem; overflow-wrap:anywhere; strong { font-size:.95rem; }`
const Actions = styled.div<{ $large:boolean }>`
  display:grid; grid-template-columns:1fr 1.35fr 1fr; align-items:stretch; gap:.45rem;
  button { min-height:${({$large})=>$large?'54px':'40px'}; min-width:0; padding:.45rem .2rem; font-size:.85rem; }
`
const Next = styled.div`display:grid; gap:.25rem; min-width:0; background:${({theme})=>theme.elevated}; border:1px solid ${({theme})=>theme.border}; border-radius:${({theme})=>theme.radius.md}; padding:.8rem; overflow-wrap:anywhere;`
const DockButtons = styled.div`display:flex; flex-wrap:wrap; justify-content:flex-end; gap:.35rem; max-width:42%;`

export function RestTimerPlayer({ timer, next, expanded, onExpand, onMinimize }: { timer:Timer; next:string|null; expanded:boolean; onExpand?:()=>void; onMinimize:()=>void }) {
  const ref=useRef<HTMLElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const titleId=useId()
  const remaining=timer.remaining??0
  const large=expanded&&remaining>0
  useEffect(()=>{
    const node=ref.current
    if(!node||large)return
    const sync=()=>document.documentElement.style.setProperty('--rest-space', (node.getBoundingClientRect().height+16)+'px')
    sync()
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(sync):null
    observer?.observe(node); window.addEventListener('resize',sync)
    return ()=>{observer?.disconnect();window.removeEventListener('resize',sync);document.documentElement.style.removeProperty('--rest-space')}
  },[large])
  useEffect(()=>{
    const node=dialog.current
    if(!large||!node)return
    if(!node.open)node.showModal()
    return ()=>{if(node.open)node.close()}
  },[large])
  const time=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0')
  const fraction=timer.duration?Math.min(1,remaining/timer.duration):0
  const status=remaining===0?'¡Descanso terminado!':timer.paused?'Descanso en pausa':'Descansando'
  const clock=<Ring $large={large}><svg viewBox="0 0 224 224" aria-hidden="true">
    <circle cx="112" cy="112" r="101" fill="none" stroke="currentColor" opacity=".15" strokeWidth={large?9:13}/>
    <circle cx="112" cy="112" r="101" fill="none" stroke="currentColor" strokeWidth={large?9:13} strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100*(1-fraction)} opacity={remaining>0?1:0} transform="rotate(-90 112 112)"/>
  </svg><Clock $large={large} role="timer" aria-label={'Descanso restante: '+time}><strong>{time}</strong>{large&&<small>{timer.paused?'En pausa':'Tiempo restante'}</small>}{large&&<small>de {timer.duration} s</small>}</Clock></Ring>
  const actions=remaining>0&&<Actions $large={large}>
    <Button aria-label="Restar 15 segundos" onClick={()=>timer.adjust(-15)}>−15 s</Button>
    <Button variant="primary" aria-label={timer.paused?'Reanudar descanso':'Pausar descanso'} onClick={timer.pauseResume}><Icon name={timer.paused?'play':'pause'} width="18" height="18"/>{timer.paused?'Reanudar':'Pausar'}</Button>
    <Button aria-label="Agregar 15 segundos" disabled={remaining>=MAX_REST_SECONDS} onClick={()=>timer.adjust(15)}>+15 s</Button>
  </Actions>
  return createPortal(large?<Focus ref={dialog} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onMinimize()}}>
    <Panel>
      <Top><Heading id={titleId}>{timer.paused?'Descanso en pausa':'Descanso entre series'}</Heading><Button size="small" onClick={onMinimize}><Icon name="arrow" width="16" height="16" style={{transform:'rotate(45deg)'}}/>Minimizar</Button></Top>
      {clock}{actions}
      {next&&<Next><Muted>A CONTINUACIÓN</Muted><strong>{next}</strong></Next>}
      <Button onClick={timer.stop}>Omitir descanso <Icon name="arrow" width="18" height="18"/></Button>
    </Panel>
  </Focus>:<Dock ref={ref} aria-label="Temporizador de descanso">
    <Main>{clock}<Info><TimerStatus key={status}>{status}</TimerStatus>
      {remaining===0&&<Muted role="status">Ya puedes continuar.</Muted>}
      {next&&<Muted>Sugerencia: {next}</Muted>}
    </Info><DockButtons>{remaining>0&&onExpand&&<Button size="small" aria-label="Ampliar temporizador de descanso" onClick={onExpand}>Ampliar</Button>}<Button size="small" onClick={timer.stop}>{remaining===0?'Cerrar':'Omitir'}</Button></DockButtons></Main>
    {actions}
  </Dock>,document.body)
}
