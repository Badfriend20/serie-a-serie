import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import styled from 'styled-components'
import { motion, dockIn, fadeIn } from '../../motion'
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
const Main = styled.div`display:flex; align-items:center; gap:.65rem; min-width:0;`
const Ring = styled.div`& circle { transition:stroke-dashoffset 280ms linear; } color:${({theme})=>theme.accentStrong}; position:relative; width:66px; height:66px; flex:none; display:grid; place-items:center;`
const Clock = styled.strong`position:absolute; font-size:1rem; font-variant-numeric:tabular-nums;`
const TimerStatus = styled.strong`animation:${fadeIn} ${motion.normal}ms ease;`
const Info = styled.div`flex:1; min-width:0; display:grid; gap:.12rem; overflow-wrap:anywhere; strong { font-size:.95rem; }`
const Actions = styled.div`
  display:flex; justify-content:center; align-items:center; gap:.45rem;
  button { min-height:40px; min-width:56px; }
`
export function RestTimerPlayer({ timer, next }: { timer:Timer; next:string|null }) {
  const ref=useRef<HTMLElement>(null)
  useEffect(()=>{
    const node=ref.current
    if(!node)return
    const sync=()=>document.documentElement.style.setProperty('--rest-space', (node.getBoundingClientRect().height+16)+'px')
    sync()
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(sync):null
    observer?.observe(node); window.addEventListener('resize',sync)
    return ()=>{observer?.disconnect();window.removeEventListener('resize',sync);document.documentElement.style.removeProperty('--rest-space')}
  },[])
  const remaining=timer.remaining??0
  const time=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
  const fraction=timer.duration?Math.min(1,remaining/timer.duration):0
  return createPortal(<Dock ref={ref} aria-label="Temporizador de descanso">
    <Main>
      <Ring><svg width="66" height="66" viewBox="0 0 66 66" aria-hidden="true">
        <circle cx="33" cy="33" r="29" fill="none" stroke="currentColor" opacity=".15" strokeWidth="4"/>
        <circle cx="33" cy="33" r="29" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={2*Math.PI*29} strokeDashoffset={2*Math.PI*29*(1-fraction)} transform="rotate(-90 33 33)"/>
      </svg><Clock role="timer" aria-label={'Descanso restante: '+time}>{time}</Clock></Ring>
      <Info><TimerStatus key={remaining===0?'done':timer.paused?'paused':'running'}>{remaining===0?'¡Descanso terminado!':timer.paused?'Descanso en pausa':'Descansando'}</TimerStatus>
        {remaining===0&&<Muted role="status">Ya puedes continuar.</Muted>}
        {next&&<Muted>Sugerencia: {next}</Muted>}
      </Info>
      <Button size="small" onClick={timer.stop}>{remaining===0?'Cerrar':'Omitir'}</Button>
    </Main>
    {remaining>0&&<Actions>
      <Button size="small" variant="quiet" aria-label="Restar 15 segundos" onClick={()=>timer.adjust(-15)}>−15 s</Button>
      <Button size="small" aria-label={timer.paused?'Reanudar descanso':'Pausar descanso'} onClick={timer.pauseResume}><Icon name={timer.paused?'play':'pause'}/>{timer.paused?'Reanudar':'Pausar'}</Button>
      <Button size="small" variant="quiet" aria-label="Agregar 15 segundos" disabled={remaining>=MAX_REST_SECONDS} onClick={()=>timer.adjust(15)}>+15 s</Button>
    </Actions>}
  </Dock>,document.body)
}
