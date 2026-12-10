import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../../store'
import type { RoutineEntry } from '../../model'
import { cleanExerciseName, targetLabel, MAX_REPS } from '../../workout'
import { Button } from '../atoms/Button'
import { TextField } from '../atoms/TextField'
import { DEFAULT_REST_SECONDS, KG_PER_LB } from '../../config'
import { readCollapseCompleted, readHaptics, readWeightUnit, subscribeUiState } from '../../uiState'
import { ExerciseWeight } from './ExerciseWeight'
import { Collapse } from '../atoms/MotionPanel'
import { motion, checkIn } from '../../motion'
import { Icon } from '../atoms/Icon'
import { ProgressBar } from '../atoms/ProgressBar'

const Shell = styled.div<{ $state:string; $compact:boolean }>`
  display:grid; gap:${({$compact})=>$compact?'.35rem':'.7rem'}; min-width:0; padding:${({$compact})=>$compact?'.5rem':'.85rem'}; border-radius:${({theme})=>theme.radius.md};
  border:1px solid ${({theme,$state})=>$state==='Completado'?theme.success:$state==='En progreso'||$state==='Siguiente'?theme.accentStrong:theme.border};
  background:${({theme})=>theme.surface}; transition:border-color .18s ease,padding ${motion.normal}ms ${motion.ease},gap ${motion.normal}ms ${motion.ease};
`
const Heading = styled.button`
  display:flex; align-items:center; gap:.6rem; min-width:0; width:100%; text-align:left; border:0; padding:0;
  background:transparent; color:${({theme})=>theme.text};
`
const ExerciseNumber = styled.span`flex:none; display:grid; place-items:center; width:30px; height:30px; border-radius:10px; background:${({theme})=>theme.elevated}; color:${({theme})=>theme.muted}; font-size:.8rem;`
const Title = styled.span`flex:1; min-width:0; display:grid; gap:.15rem; strong { font-size:1.02rem; overflow-wrap:anywhere; }`
const Details = styled.span`color:${({theme})=>theme.muted}; font-size:.78rem; font-weight:500; white-space:pre-wrap; overflow-wrap:anywhere;`
const Status = styled.span<{ $state:string }>`
  font-size:.75rem; font-weight:750; color:${({theme,$state})=>$state==='Completado'?theme.success:$state==='Pendiente'?theme.muted:theme.accentStrong};
`
const HeaderControls = styled.span`display:flex; flex:none; align-items:center; gap:8px;`
const HeaderCircle = styled.span`
  position:relative; display:grid; place-items:center; flex:none; width:44px; height:44px; border-radius:50%;
  font-variant-numeric:tabular-nums;
`
const Count = styled(HeaderCircle)<{ $complete:boolean }>`
  background:${({theme})=>theme.elevated}; color:${({theme,$complete})=>$complete?theme.success:theme.text};
  font-size:.75rem; font-weight:750;
`
const Ring = styled.svg`position:absolute; inset:0; width:100%; height:100%; pointer-events:none;`
const RingTrack = styled.circle`fill:none; stroke:${({theme})=>theme.border}; stroke-width:3;`
const RingFill = styled.circle`
  fill:none; stroke:${({theme})=>theme.success}; stroke-width:3; stroke-linecap:round;
  transition:stroke-dashoffset ${motion.normal}ms ${motion.ease},opacity ${motion.fast}ms ease;
`
const Disclosure = styled(HeaderCircle)<{ $expanded:boolean }>`
  background:${({theme,$expanded})=>$expanded?theme.accent:theme.elevated};
  border:1px solid ${({theme})=>theme.accentStrong};
  color:${({theme,$expanded})=>$expanded?theme.onAccent:theme.accentStrong};
  transition:background ${motion.fast}ms ease,color ${motion.fast}ms ease,transform ${motion.fast}ms ease;
  svg { transform:rotate(${({$expanded})=>$expanded?180:0}deg); transition:transform ${motion.normal}ms ${motion.ease}; }
  ${Heading}:active & { transform:scale(.94); }
  @media(hover:hover){ ${Heading}:hover & { border-width:2px; } }
`
const Content = styled.div`display:grid; gap:.55rem; min-width:0;`
const DetailsPanel=styled.div`display:grid; gap:.45rem; min-width:0; padding:.55rem; border-top:1px solid ${({theme})=>theme.border}; background:${({theme})=>theme.elevated}; border-radius:${({theme})=>theme.radius.sm};`
const Grid = styled.div`display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.45rem;`
const SetButton = styled.button<{ $done:boolean; $next:boolean; $compact:boolean }>`
  display:flex; flex-direction:${({$compact})=>$compact?'row':'column'}; justify-content:center; align-items:center; flex-wrap:wrap; gap:.25rem; min-width:0; width:100%; min-height:${({$compact})=>$compact?'44px':'64px'}; padding:.4rem .15rem; transition:min-height ${motion.normal}ms ${motion.ease};
  border:1px solid ${({theme,$done,$next})=>$done?theme.success:$next?theme.accentStrong:theme.border};
  border-radius:${({theme})=>theme.radius.md}; background:${({theme,$done})=>$done?theme.successSurface:theme.elevated};
  color:${({theme,$done})=>$done?theme.success:theme.text}; font-size:.78rem; font-weight:650;
  transition:background .18s ease, border-color .18s ease, transform .12s ease;
  &:active { transform:scale(.96); }
`
const Cell=styled.div`display:grid; gap:.2rem; min-width:0;`
const RepButton=styled.button`min-height:44px; padding:.25rem; border:0; background:transparent; color:${({theme})=>theme.muted}; font-size:.75rem; display:flex; justify-content:center; align-items:center; gap:.25rem;`
const RepEdit=styled.div`display:grid; gap:.4rem; padding:.55rem; border:1px solid ${({theme})=>theme.border}; border-radius:${({theme})=>theme.radius.sm}; background:${({theme})=>theme.elevated};`
const EditRow=styled.div`display:flex; align-items:center; gap:.35rem; flex-wrap:wrap; input {width:72px;min-width:0;}`
const Indicator = styled.span<{ $done:boolean }>`
  display:grid; place-items:center; width:23px; height:23px; border-radius:50%; border:2px solid ${({theme,$done})=>$done?theme.success:theme.muted};
  background:${({theme,$done})=>$done?theme.success:'transparent'}; color:${({theme})=>theme.onSuccess};
  & > svg { animation:${checkIn} ${motion.normal}ms ${motion.ease}; }
`
export function SetTracker({ entry, index, onSetCompleted, onSetUncompleted, showRest = true, active=false, suggestedIndex, compact=false, locked=false, onRequestReopen }: {
  entry:RoutineEntry; index:number; onSetCompleted:(setIndex:number)=>void; onSetUncompleted?:()=>void;
  showRest?:boolean; active?:boolean; suggestedIndex?:number; compact?:boolean; locked?:boolean; onRequestReopen?:()=>Promise<boolean>
}) {
  const contentId=useId()
  const detailsId=useId()
  const marks = useAppStore(state=>state.completed[entry.id])
  const records=useAppStore(state=>state.setRecords?.[entry.id])
  const weight=useAppStore(state=>state.weightsKg[entry.id])
  const unit=useSyncExternalStore(subscribeUiState,readWeightUnit)
  const setActualReps=useAppStore(state=>state.setActualReps)
  const [detailsOpen,setDetailsOpen]=useState(false)
  const [edit,setEdit]=useState<{index:number;value:string}|null>(null)
  const toggleSet = useAppStore(state=>state.toggleSet)
  const name = useAppStore(state=>state.exercises.find(exercise=>exercise.id===entry.exerciseId)?.name)
  const displayName=cleanExerciseName(name??'Ejercicio eliminado')
  const separator=displayName.indexOf(' · ')
  const title=separator>0?displayName.slice(0,separator):displayName
  const existingDetails=separator>0?displayName.slice(separator+3):''
  const target=targetLabel(entry.target)
  const weightLabel=weight===undefined?'Sin peso':(Math.round((unit==='lb'?weight/KG_PER_LB:weight)*100)/100)+' '+unit
  const done = Array.from({length:entry.sets},(_,i)=>marks?.[i]===true).filter(Boolean).length
  const complete = entry.sets>0 && done===entry.sets
  const state = complete?'Completado':active||done>0?'En progreso':suggestedIndex!==undefined?'Siguiente':'Pendiente'
  const autoCollapse = useSyncExternalStore(subscribeUiState,readCollapseCompleted)
  const [collapsed,setCollapsed] = useState(()=>complete && autoCollapse)
  useEffect(()=>{setCollapsed(complete && autoCollapse)},[complete,autoCollapse])
  const showDetails=!compact||detailsOpen
  const expanded=!collapsed&&showDetails
  const progress=entry.sets>0?done/entry.sets*100:0
  const editingRecord=edit?records?.[edit.index]:null
  return <Shell $state={state} $compact={compact}>
    <Heading type="button" aria-expanded={expanded} aria-controls={compact?contentId+' '+detailsId:contentId} onClick={()=>{if(compact){if(collapsed){setCollapsed(false);setDetailsOpen(true)}else if(complete&&detailsOpen&&autoCollapse){setCollapsed(true);setDetailsOpen(false)}else setDetailsOpen(value=>!value)}else setCollapsed(value=>!value)}}>
      <ExerciseNumber aria-hidden="true">{index}</ExerciseNumber><Title>
        <strong>{title??'Ejercicio eliminado'}</strong>
        <Status $state={state}>{state}{compact&&' · '+weightLabel}{compact&&showRest&&' · '+(entry.restSeconds??DEFAULT_REST_SECONDS)+' s'}</Status>
        {target&&<Details>{entry.sets} × {target}</Details>}
        {!collapsed && showDetails && existingDetails && <Details>{existingDetails}</Details>}
        {!collapsed && showDetails && entry.note?.trim() && <Details>{entry.note.trim()}</Details>}
      </Title><HeaderControls>
        <Count $complete={complete}>
          <Ring viewBox="0 0 44 44" aria-hidden="true" focusable="false">
            <RingTrack cx="22" cy="22" r="20.5"/>
            <RingFill cx="22" cy="22" r="20.5" pathLength="100" strokeDasharray="100" strokeDashoffset={100-progress} opacity={progress>0?1:0} transform="rotate(-90 22 22)"/>
          </Ring>
          {done}/{entry.sets}
        </Count>
        <Disclosure $expanded={expanded} aria-hidden="true"><Icon name="chevron" width="22" height="22"/></Disclosure>
      </HeaderControls>
    </Heading>
    <Collapse open={!collapsed} id={contentId}><Content>
      <Collapse open={showDetails} id={detailsId}><DetailsPanel><ExerciseWeight entryId={entry.id} exerciseName={title}/></DetailsPanel></Collapse>
      <Grid aria-label={'Series de '+(name??'ejercicio')}>
        {Array.from({length:entry.sets},(_,setIndex)=>{
          const marked=marks?.[setIndex]===true
          const row=records?.[setIndex]
          const count=marked?row?.reps:entry.target?.type==='reps'?entry.target.count:null
          return <Cell key={setIndex}><SetButton $compact={compact} $done={marked} $next={!marked&&suggestedIndex===setIndex}
            aria-label={(name??'Ejercicio')+', serie '+(setIndex+1)+', '+(marked?'completada':'pendiente')+(count!=null?', '+count+' repeticiones':'')} aria-pressed={marked}
            onClick={async()=>{
              if(locked&&(!onRequestReopen||!await onRequestReopen()))return
              const before=useAppStore.getState().completed[entry.id]?.[setIndex]===true
              toggleSet(entry.id,setIndex)
              if((useAppStore.getState().completed[entry.id]?.[setIndex]===true)===before)return
              if(!before){ if(readHaptics()) { try { navigator.vibrate?.(35) } catch {} } onSetCompleted(setIndex) }
              else {setEdit(null);onSetUncompleted?.()}
            }}>
            <Indicator $done={marked} aria-hidden="true">{marked&&<Icon name="check" width="16" height="16"/>}</Indicator>
            <span>{compact?'S':'Serie '}{setIndex+1}{compact&&count!=null?' · '+count:''}</span>
            {!compact&&count!=null&&<span>{count} rep</span>}
          </SetButton>
          {showDetails&&marked&&row&&row.target?.type!=='time'&&<RepButton aria-label={'Editar repeticiones de serie '+(setIndex+1)} onClick={async()=>{if(locked&&(!onRequestReopen||!await onRequestReopen()))return;setEdit(edit?.index===setIndex?null:{index:setIndex,value:String(row.reps??(entry.target?.type==='reps'?entry.target.count:0))})}}><Icon name="edit" width="13" height="13"/>{row.reps===null?'Registrar rep':row.assumed?'Ajustar rep':'Rep corregidas'}</RepButton>}
          </Cell>
        })}
      </Grid>
      {edit&&editingRecord&&showDetails&&<RepEdit><strong>Serie {edit.index+1} · repeticiones{editingRecord.target?.type==='reps'&&editingRecord.target.perSide?' por lado':''}</strong><EditRow><TextField type="number" aria-label="Repeticiones realizadas" min={0} max={MAX_REPS} inputMode="numeric" value={edit.value} onChange={e=>setEdit({...edit,value:e.target.value})}/><Button size="small" variant="primary" disabled={!edit.value.trim()||!Number.isInteger(Number(edit.value))||Number(edit.value)<0||Number(edit.value)>MAX_REPS} onClick={async()=>{if(locked&&(!onRequestReopen||!await onRequestReopen()))return;setActualReps(entry.id,edit.index,Number(edit.value));setEdit(null)}}>Guardar</Button><Button size="small" onClick={()=>setEdit(null)}>Cancelar</Button></EditRow></RepEdit>}
      {!compact&&<ProgressBar value={done/entry.sets*100} label={'Avance de '+(name??'ejercicio')}/>}
      {!compact&&showRest && <Details>Descanso: {entry.restSeconds??DEFAULT_REST_SECONDS} s</Details>}
    </Content></Collapse>
  </Shell>
}
