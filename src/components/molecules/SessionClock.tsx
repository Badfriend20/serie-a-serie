import { useEffect,useState } from 'react'
import styled from 'styled-components'
import { Button } from '../atoms/Button'
import { Icon } from '../atoms/Icon'
import { elapsed,formatDuration,type Session } from '../../workout'

const Clock=styled.div`display:flex; align-items:center; gap:.65rem; padding:.65rem 0 0; min-width:0; flex-wrap:wrap;`
const Value=styled.div`flex:1; min-width:112px; display:grid; line-height:1.35; strong { font-variant-numeric:tabular-nums; font-size:1.25rem; } small { color:${({theme})=>theme.muted}; font-size:.72rem; }`
const IconBox=styled.div`display:grid; place-items:center; width:34px; height:34px; border-radius:10px; color:${({theme})=>theme.accentStrong}; background:${({theme})=>theme.elevated}; flex:none;`
export function SessionClock({session,finished,showTime=true,onAction}:{session?:Session;finished:boolean;showTime?:boolean;onAction:(action:'start'|'pause'|'resume')=>void}) {
  const [now,setNow]=useState(Date.now)
  const running=session?.runningSince!==null&&session?.runningSince!==undefined
  useEffect(()=>{
    setNow(Date.now())
    if(!running||!showTime)return
    const tick=()=>setNow(Date.now())
    const timer=window.setInterval(tick,1000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
  },[running,session?.runningSince,showTime])
  if(finished&&!showTime)return null
  return <Clock>
    {showTime&&<IconBox><Icon name="timer"/></IconBox>}
    {showTime?<Value><small>{finished?'Tiempo registrado':running?'Tiempo de entrenamiento':session?'Entrenamiento en pausa':'Tiempo de entrenamiento'}</small><strong role="timer" aria-label="Tiempo de entrenamiento">{session?formatDuration(elapsed(session,now)):'00:00:00'}</strong>{session?.partial&&<small>Registro parcial</small>}</Value>:<Value><small>{running?'Entrenamiento en curso':session?'Entrenamiento en pausa':'Entrenamiento sin iniciar'}</small></Value>}
    {!finished&&<Button size="small" variant={session?'secondary':'primary'} onClick={()=>onAction(!session?'start':running?'pause':'resume')} aria-label={!session?'Iniciar entrenamiento':running?'Pausar entrenamiento':'Reanudar entrenamiento'}><Icon name={running?'pause':'play'} width="17" height="17"/>{!session?'Iniciar':running?'Pausar':'Reanudar'}</Button>}
  </Clock>
}
