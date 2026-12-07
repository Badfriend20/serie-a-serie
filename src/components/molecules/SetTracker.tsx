import { useEffect, useState, useSyncExternalStore } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../../store'
import type { RoutineEntry } from '../../model'
import { DEFAULT_REST_SECONDS } from '../../config'
import { readCollapseCompleted, readHaptics, subscribeUiState } from '../../uiState'
import { ExerciseWeight } from './ExerciseWeight'
import { Collapse } from '../atoms/MotionPanel'
import { motion, checkIn } from '../../motion'
import { Icon } from '../atoms/Icon'
import { ProgressBar } from '../atoms/ProgressBar'

const Shell = styled.div<{ $state:string }>`
  display:grid; gap:.7rem; min-width:0; padding:.85rem; border-radius:${({theme})=>theme.radius.md};
  border:1px solid ${({theme,$state})=>$state==='Completado'?theme.success:$state==='En progreso'||$state==='Siguiente'?theme.accentStrong:theme.border};
  background:${({theme})=>theme.surface}; transition:border-color .18s ease;
`
const Heading = styled.button`
  display:flex; align-items:center; gap:.6rem; min-width:0; width:100%; text-align:left; border:0; padding:0;
  background:transparent; color:${({theme})=>theme.text};
`
const Number = styled.span`flex:none; display:grid; place-items:center; width:30px; height:30px; border-radius:10px; background:${({theme})=>theme.elevated}; color:${({theme})=>theme.muted}; font-size:.8rem;`
const Title = styled.span`flex:1; min-width:0; display:grid; gap:.15rem; strong { font-size:1.02rem; overflow-wrap:anywhere; }`
const Details = styled.span`color:${({theme})=>theme.muted}; font-size:.78rem; font-weight:500; white-space:pre-wrap; overflow-wrap:anywhere;`
const Status = styled.span<{ $state:string }>`
  font-size:.75rem; font-weight:750; color:${({theme,$state})=>$state==='Completado'?theme.success:$state==='Pendiente'?theme.muted:theme.accentStrong};
`
const Count = styled.span`flex:none; font-variant-numeric:tabular-nums; font-weight:750; color:${({theme})=>theme.muted};`
const Content = styled.div`display:grid; gap:.7rem; min-width:0;`
const Grid = styled.div`display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.45rem;`
const SetButton = styled.button<{ $done:boolean; $next:boolean }>`
  display:grid; place-items:center; align-content:center; gap:.15rem; min-width:0; min-height:64px; padding:.4rem .15rem;
  border:1px solid ${({theme,$done,$next})=>$done?theme.success:$next?theme.accentStrong:theme.border};
  border-radius:${({theme})=>theme.radius.md}; background:${({theme,$done})=>$done?theme.successSurface:theme.elevated};
  color:${({theme,$done})=>$done?theme.success:theme.text}; font-size:.78rem; font-weight:650;
  transition:background .18s ease, border-color .18s ease, transform .12s ease;
  &:active { transform:scale(.96); }
`
const Indicator = styled.span<{ $done:boolean }>`
  display:grid; place-items:center; width:23px; height:23px; border-radius:50%; border:2px solid ${({theme,$done})=>$done?theme.success:theme.muted};
  background:${({theme,$done})=>$done?theme.success:'transparent'}; color:${({theme})=>theme.onSuccess};
  & > svg { animation:${checkIn} ${motion.normal}ms ${motion.ease}; }
`
export function SetTracker({ entry, index, onSetCompleted, onSetUncompleted, showRest = true, active=false, suggestedIndex }: {
  entry:RoutineEntry; index:number; onSetCompleted:(setIndex:number)=>void; onSetUncompleted?:()=>void;
  showRest?:boolean; active?:boolean; suggestedIndex?:number
}) {
  const marks = useAppStore(state=>state.completed[entry.id])
  const toggleSet = useAppStore(state=>state.toggleSet)
  const name = useAppStore(state=>state.exercises.find(exercise=>exercise.id===entry.exerciseId)?.name)
  const separator = name?.indexOf(' · ') ?? -1
  const title = separator>0?name!.slice(0,separator):name
  const existingDetails = separator>0?name!.slice(separator+3):''
  const done = Array.from({length:entry.sets},(_,i)=>marks?.[i]===true).filter(Boolean).length
  const complete = entry.sets>0 && done===entry.sets
  const state = complete?'Completado':active||done>0?'En progreso':suggestedIndex!==undefined?'Siguiente':'Pendiente'
  const autoCollapse = useSyncExternalStore(subscribeUiState,readCollapseCompleted)
  const [collapsed,setCollapsed] = useState(()=>complete && autoCollapse)
  useEffect(()=>{setCollapsed(complete && autoCollapse)},[complete,autoCollapse])
  return <Shell $state={state}>
    <Heading aria-expanded={!collapsed} onClick={()=>setCollapsed(value=>!value)}>
      <Number aria-hidden="true">{index}</Number><Title>
        <strong>{title??'Ejercicio eliminado'}</strong>
        <Status $state={state}>{state}</Status>
        {!collapsed && existingDetails && <Details>{existingDetails}</Details>}
        {!collapsed && entry.note?.trim() && <Details>{entry.note.trim()}</Details>}
      </Title><Count>{done}/{entry.sets}</Count>
      <Icon name={complete?'check':'chevron'} width="18" height="18" style={{flexShrink:0,transform:!complete&&!collapsed?'rotate(180deg)':undefined,transition:'transform '+motion.normal+'ms '+motion.ease}}/>
    </Heading>
    <Collapse open={!collapsed}><Content>
      <ExerciseWeight entryId={entry.id} exerciseName={name??'ejercicio'}/>
      <Grid aria-label={'Series de '+(name??'ejercicio')}>
        {Array.from({length:entry.sets},(_,setIndex)=>{
          const marked=marks?.[setIndex]===true
          return <SetButton key={setIndex} $done={marked} $next={!marked&&suggestedIndex===setIndex}
            aria-label={name+', serie '+(setIndex+1)+', '+(marked?'completada':'pendiente')} aria-pressed={marked}
            onClick={()=>{
              toggleSet(entry.id,setIndex)
              if(!marked){ if(readHaptics()) { try { navigator.vibrate?.(35) } catch {} } onSetCompleted(setIndex) }
              else onSetUncompleted?.()
            }}>
            <Indicator $done={marked} aria-hidden="true">{marked&&<Icon name="check" width="16" height="16"/>}</Indicator>
            <span>Serie {setIndex+1}</span>
          </SetButton>
        })}
      </Grid>
      <ProgressBar value={done/entry.sets*100} label={'Avance de '+(name??'ejercicio')}/>
      {showRest && <Details>Descanso: {entry.restSeconds??DEFAULT_REST_SECONDS} s</Details>}
    </Content></Collapse>
  </Shell>
}
