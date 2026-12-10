import { useEffect,useRef } from 'react'
import styled from 'styled-components'
import { createPortal } from 'react-dom'
import type { AppData,Routine } from '../../model'
import { getRoutineProgress,getTrainingGroups } from '../../model'
import { getRoundStates } from '../../trainingPresentation'
import { workoutSummary,elapsed,restElapsed,formatDuration,cleanExerciseName } from '../../workout'
import { formatSummaryMass } from '../../summaryMass'
import { Button } from '../atoms/Button'
import { Icon,type IconName } from '../atoms/Icon'
import { motion,dialogIn } from '../../motion'
const Dialog=styled.dialog`
  background:${({theme})=>theme.background}; color:${({theme})=>theme.text}; border:0; margin:auto; width:min(640px,100%); max-width:100%; height:100dvh; max-height:100dvh; padding:0;
  &[open]{animation:${dialogIn} ${motion.normal}ms ${motion.ease};}
  &::backdrop {background:#0009;}
  @media(min-width:700px){height:auto;max-height:90dvh;border:1px solid ${({theme})=>theme.border};border-radius:20px;}
`
const Body=styled.div`display:grid; gap:1rem; padding:1rem 1rem calc(1rem + env(safe-area-inset-bottom,0px)); min-width:0;`
const Hero=styled.div`display:grid; justify-items:center; text-align:center; gap:.5rem; padding:1rem 0; h2 {margin:0;font-size:1.45rem;} span {color:${({theme})=>theme.muted};overflow-wrap:anywhere;}`
const Check=styled.div`display:grid; place-items:center; width:78px; height:78px; border-radius:50%; background:${({theme})=>theme.successSurface}; color:${({theme})=>theme.success}; border:2px solid ${({theme})=>theme.success};`
const Grid=styled.div`display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.65rem;`
const Metric=styled.div`min-width:0; display:grid; align-content:start; gap:.25rem; padding:.85rem; background:${({theme})=>theme.surface}; border:1px solid ${({theme})=>theme.border}; border-radius:14px; svg{color:${({theme})=>theme.accentStrong};} strong{font-size:1.25rem;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;} small{color:${({theme})=>theme.muted};font-size:.8rem;}`
const Mass=styled.span`display:grid; gap:.1rem; min-width:0; text-align:right; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; small{font-size:.75rem;color:${({theme})=>theme.muted};}`
const Section=styled.section`display:grid;gap:.65rem;background:${({theme})=>theme.surface};border-radius:14px;padding:1rem;border:1px solid ${({theme})=>theme.border};h3{margin:0;}`
const Row=styled.div`display:flex; align-items:center; gap:.6rem; justify-content:space-between; min-width:0; &+&{border-top:1px solid ${({theme})=>theme.border};padding-top:.65rem;} > div {min-width:0;overflow-wrap:anywhere;} strong{font-size:.9rem;} small{display:block;color:${({theme})=>theme.muted};} svg{flex:none;color:${({theme})=>theme.success};}`
const Note=styled.p`margin:0;color:${({theme})=>theme.muted};font-size:.8rem;overflow-wrap:anywhere;`
const Footer=styled.div`position:sticky; bottom:0; background:${({theme})=>theme.background}; padding:.65rem 0 0; button{width:100%;}`
const number=(n:number)=>n.toLocaleString('es-MX',{maximumFractionDigits:1})
export function WorkoutSummary({routine,data,open,onClose,unit}:{routine:Routine;data:Pick<AppData,'exercises'|'completed'|'setRecords'|'sessions'>;open:boolean;onClose:()=>void;unit:'kg'|'lb'}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current
    if(!dialog)return
    if(open&&!dialog.open)dialog.showModal()
    if(!open&&dialog.open)dialog.close()
  },[open])
  if(!open)return null
  const summary=workoutSummary(routine,data)
  const progress=getRoutineProgress(routine,data.completed)
  const finished=summary.exercises.filter(e=>e.done===e.total).length
  const groups=getTrainingGroups(routine).filter(g=>g.block&&g.entries.length>=2)
  const rounds=groups.flatMap(g=>getRoundStates(g.entries,data.completed))
  const finishedBlocks=groups.filter(g=>getRoundStates(g.entries,data.completed).every(r=>r.complete)).length
  const session=data.sessions?.[routine.id]
  const now=Date.now()
  const mass=(kg:number)=>formatSummaryMass(kg,unit)
  const massValue=(kg:number)=>{const {primary,secondary}=mass(kg);return <Mass><strong>{primary}</strong><small>{secondary}</small></Mass>}
  const metrics:{label:string;value:string;secondary?:string;icon:IconName}[]=[
    {label:'Cumplimiento de la rutina',value:progress.percent+'%',icon:'routines'},
    {label:'Series pendientes',value:String(progress.total-progress.done),icon:'training'},
    {label:'Tiempo registrado'+(session?.partial?' (parcial)':''),value:session?formatDuration(elapsed(session,now)):'Sin registro',icon:'timer'},
    {label:'Series completadas',value:progress.done+'/'+progress.total,icon:'check'},
    {label:'Ejercicios completados',value:finished+'/'+routine.entries.length,icon:'training'},
    {label:'Descanso con temporizador',value:session?formatDuration(restElapsed(session,now)):'Sin registro',icon:'timer'},
    {label:'Repeticiones registradas',value:summary.reps===0&&summary.unknownSets>0?'Sin registro':number(summary.reps),icon:'refresh'},
    {label:'Volumen de fuerza',...(summary.strengthKg===0&&(summary.unknownSets>0||summary.unknownLoad>0)?{value:'Sin dato completo'}:{value:mass(summary.strengthKg).primary,secondary:mass(summary.strengthKg).secondary}),icon:'weight'}
  ]
  if(groups.length){metrics.push({label:'Bloques completados',value:finishedBlocks+'/'+groups.length,icon:'exercises'},{label:'Rondas completadas',value:rounds.filter(r=>r.complete).length+'/'+rounds.length,icon:'check'})}
  return createPortal(<Dialog ref={ref} aria-labelledby="workout-summary-title" onCancel={e=>{e.preventDefault();onClose()}}>
    <Body>
      <Hero><Check>{progress.complete?<Icon name="check" width="44" height="44"/>:<strong style={{fontSize:'1.45rem'}}>{progress.percent}%</strong>}</Check><h2 id="workout-summary-title">{progress.complete?'¡Entrenamiento completado!':'Entrenamiento finalizado'}</h2><span>{routine.name}</span><span>{progress.complete?'Rutina al 100 %':'Finalización con series pendientes'}</span></Hero>
      <Grid>{metrics.map(m=><Metric key={m.label}><Icon name={m.icon}/><strong>{m.value}</strong>{m.secondary&&<small>{m.secondary}</small>}<small>{m.label}</small></Metric>)}</Grid>
      <Section><h3>Detalle de actividad</h3><Row><div><strong>Fuerza efectiva</strong><small>{summary.strengthSets} series registradas</small></div>{massValue(summary.strengthKg)}</Row><Row><div><strong>Aproximaciones y calentamiento</strong><small>{summary.warmupSets} series registradas</small></div>{massValue(summary.warmupKg)}</Row>{summary.bodyweightSets>0&&<Row><div><strong>Peso corporal</strong><small>No se imputa tu peso corporal</small></div><strong>{summary.bodyweightSets} series</strong></Row>}{summary.timedSeconds>0&&<Row><div><strong>Actividad por tiempo</strong><small>Duración programada, no medida</small></div><strong>{formatDuration(summary.timedSeconds*1000)}</strong></Row>}</Section>
      <Note>{summary.assumedSets>0?summary.assumedSets+' series usan las repeticiones objetivo como estimación. ':''}{summary.unknownSets>0?summary.unknownSets+' series sin repeticiones o registro histórico se excluyen del cálculo correspondiente. ':''}{summary.unknownLoad>0?summary.unknownLoad+' series sin carga registrada se excluyen del volumen. ':''}El volumen usa las cargas guardadas al marcar cada serie y la convención configurada; no equivale a trabajo mecánico ni gasto calórico.</Note>
      <Section><h3>Ejercicios de la sesión</h3>{summary.exercises.map(e=><Row key={e.entryId}>{e.done===e.total?<Icon name="check" width="17" height="17"/>:<span aria-hidden="true" style={{width:17,flexShrink:0,textAlign:"center"}}>{e.done===0?"○":"◐"}</span>}<div style={{flex:1}}><strong>{cleanExerciseName(data.exercises.find(x=>x.id===e.exerciseId)?.name??'Ejercicio').split(' · ')[0]}</strong><small>{e.done===0?'No realizado':e.done===e.total?'Completado':'Parcialmente realizado'} · {e.done}/{e.total} series{e.reps>0?' · '+e.reps+' rep':''}{e.missing>0?' · '+e.missing+' sin registro':''}</small><small>{e.weights.length?e.weights.map(kg=>{const {primary,secondary}=mass(kg);return primary+' ('+secondary+')'}).join(' · '):'Sin carga registrada'}</small></div>{e.volume>0&&massValue(e.volume)}</Row>)}</Section>
      <Footer><Button variant="primary" onClick={onClose}>Cerrar resumen</Button></Footer>
    </Body>
  </Dialog>,document.body)
}
