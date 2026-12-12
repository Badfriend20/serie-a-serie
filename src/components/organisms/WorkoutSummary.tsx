import { useEffect,useId,useRef,useState } from 'react'
import styled from 'styled-components'
import { createPortal } from 'react-dom'
import type { AppData,Routine } from '../../model'
import { getRoutineProgress,getTrainingGroups } from '../../model'
import { getRoundStates } from '../../trainingPresentation'
import { workoutSummary,elapsed,restElapsed,formatDuration,cleanExerciseName } from '../../workout'
import { formatSummaryMass } from '../../summaryMass'
import { Button } from '../atoms/Button'
import { Icon,type IconName } from '../atoms/Icon'
import { SetProgressRing } from '../atoms/SetProgressRing'
import { Collapse } from '../atoms/MotionPanel'
import { motion,dialogIn } from '../../motion'
const Dialog=styled.dialog`
  background:${({theme})=>theme.background}; color:${({theme})=>theme.text}; border:0; margin:auto; width:min(640px,100%); max-width:100%; height:100dvh; max-height:100dvh; padding:0;
  &[open]{animation:${dialogIn} ${motion.normal}ms ${motion.ease};}
  &::backdrop {background:#0009;}
  @media(min-width:700px){height:auto;max-height:90dvh;border:1px solid ${({theme})=>theme.border};border-radius:20px;}
`
const Body=styled.div`display:grid; gap:1rem; padding:1rem 1rem calc(1rem + env(safe-area-inset-bottom,0px)); min-width:0;`
const Hero=styled.div`display:grid; justify-items:center; text-align:center; gap:.5rem; padding:1rem 0; h2 {margin:0;font-size:1.45rem;} span {color:${({theme})=>theme.muted};overflow-wrap:anywhere;}`
const Check=styled.div<{ $complete:boolean }>`
  position:relative; display:grid; place-items:center; width:84px; height:84px; border-radius:50%;
  background:${({theme,$complete})=>$complete?theme.successSurface:theme.elevated}; color:${({theme,$complete})=>$complete?theme.success:theme.accentStrong};
  >svg:first-child{position:absolute;inset:0;width:100%;height:100%;}
  strong{font-size:1.45rem;font-variant-numeric:tabular-nums;}
`
const Grid=styled.div`display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.65rem;`
const Metric=styled.div`min-width:0; display:grid; align-content:start; gap:.25rem; padding:.85rem; background:${({theme})=>theme.surface}; border:1px solid ${({theme})=>theme.border}; border-radius:14px; svg{color:${({theme})=>theme.accentStrong};} strong{font-size:1.25rem;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;} small{color:${({theme})=>theme.muted};font-size:.8rem;overflow-wrap:anywhere;}`
const Mass=styled.span`display:grid; gap:.1rem; min-width:0; text-align:right; max-width:42%; flex:0 1 auto; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; small{font-size:.75rem;color:${({theme})=>theme.muted};}`
const Section=styled.section`display:grid;gap:.65rem;background:${({theme})=>theme.surface};border-radius:14px;padding:1rem;border:1px solid ${({theme})=>theme.border};h3{margin:0;}`
const Row=styled.div`display:flex; align-items:center; gap:.6rem; justify-content:space-between; min-width:0; &+&{border-top:1px solid ${({theme})=>theme.border};padding-top:.65rem;} > div {min-width:0;overflow-wrap:anywhere;} strong{font-size:.9rem;} small{display:block;color:${({theme})=>theme.muted};}`
const SectionToggle=styled.button`
  display:flex; align-items:center; gap:.55rem; min-height:44px; width:100%; padding:0; border:0;
  background:transparent; color:${({theme})=>theme.text}; text-align:left;
  >svg{flex:none;color:${({theme})=>theme.accentStrong};}
  >span:first-of-type{flex:1;min-width:0;font-weight:750;overflow-wrap:anywhere;}
`
const Chevron=styled.span<{ $open:boolean }>`
  display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:50%;
  border:1px solid ${({theme})=>theme.accentStrong};background:${({theme,$open})=>$open?theme.accent:theme.elevated};
  color:${({theme,$open})=>$open?theme.onAccent:theme.accentStrong};
  svg{transform:rotate(${({$open})=>$open?180:0}deg);transition:transform ${motion.normal}ms ${motion.ease};}
`
const SectionContent=styled.div`display:grid;gap:.65rem;border-top:1px solid ${({theme})=>theme.border};padding-top:.65rem;`
const BlockMetrics=styled.div`display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;strong{font-size:1.25rem;font-variant-numeric:tabular-nums;}small{display:block;color:${({theme})=>theme.muted};}`;
const BlockTrack=styled.div`height:5px;background:${({theme})=>theme.border};border-radius:99px;overflow:hidden;>span{display:block;height:100%;background:${({theme})=>theme.success};border-radius:inherit;}`;
const ExerciseInfo=styled.div`flex:1;min-width:0;overflow-wrap:anywhere;`
const Note=styled.p`margin:0;color:${({theme})=>theme.muted};font-size:.8rem;overflow-wrap:anywhere;`
const Footer=styled.div`position:sticky; bottom:0; background:${({theme})=>theme.background}; padding:.65rem 0 0; button{width:100%;}`
const number=(n:number)=>n.toLocaleString('es-MX',{maximumFractionDigits:1})
export function WorkoutSummary({routine,data,open,onClose,unit}:{routine:Routine;data:Pick<AppData,'exercises'|'completed'|'setRecords'|'sessions'>;open:boolean;onClose:()=>void;unit:'kg'|'lb'}) {
  const ref=useRef<HTMLDialogElement>(null)
  const id=useId()
  const [detailsOpen,setDetailsOpen]=useState(false)
  const [exercisesOpen,setExercisesOpen]=useState(true)
  const [notesOpen,setNotesOpen]=useState(false)
  useEffect(()=>{
    const dialog=ref.current
    if(!open){setDetailsOpen(false);setExercisesOpen(true);setNotesOpen(false)}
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
  const finishedRounds=rounds.filter(r=>r.complete).length
  const strengthMass=mass(summary.strengthKg)
  const hasVolume=summary.strengthVolumeSets>0
  const volumeLabel=!hasVolume&&(summary.strengthMissingLoad>0||summary.unknownSets>0||summary.strengthSets>0)?'Sin dato completo':!hasVolume?'Sin carga externa':strengthMass.primary
  const volumePartial=summary.strengthMissingLoad>0||summary.unknownSets>0
  const metrics:{label:string;value:string;secondary?:string;note?:string;icon:IconName}[]=[
    {label:'Tiempo de entrenamiento',value:session?formatDuration(elapsed(session,now)):'Sin registro',note:session?.partial?'Registro parcial':undefined,icon:'timer'},
    {label:'Descanso con temporizador',value:session?formatDuration(restElapsed(session,now)):'Sin registro',icon:'timer'},
    {label:'Series completadas',value:progress.done+'/'+progress.total,icon:'check'},
    {label:'Ejercicios completados',value:finished+'/'+routine.entries.length,icon:'training'},
    {label:'Repeticiones',value:summary.reps===0&&summary.unknownSets>0?'Sin registro':number(summary.reps),note:summary.assumedSets>0?number(summary.estimatedReps)+' estimadas · '+number(summary.confirmedReps)+' confirmadas':undefined,icon:'refresh'},
    {label:'Volumen de fuerza',value:volumeLabel,secondary:hasVolume?strengthMass.secondary:undefined,note:hasVolume&&volumePartial?'Datos parciales':undefined,icon:'weight'}
  ]
  const toggle=(label:string,icon:IconName,expanded:boolean,change:()=>void,panel:string)=><SectionToggle type="button" aria-expanded={expanded} aria-controls={panel} onClick={change}><Icon name={icon}/><span>{label}</span><Chevron $open={expanded}><Icon name="chevron"/></Chevron></SectionToggle>
  return createPortal(<Dialog ref={ref} aria-labelledby={id+'-title'} onCancel={e=>{e.preventDefault();onClose()}}>
    <Body>
      <Hero>
        <Check $complete={progress.complete}>
          <svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="40" fill="none" stroke="currentColor" opacity=".2" strokeWidth="3"/><circle cx="42" cy="42" r="40" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100" strokeDasharray="100" strokeDashoffset={100-progress.percent} opacity={progress.percent>0?1:0} strokeLinecap="round" transform="rotate(-90 42 42)"/></svg>
          {progress.complete?<Icon name="check" width="44" height="44"/>:<strong>{progress.percent}%</strong>}
        </Check>
        <h2 id={id+'-title'}>{progress.complete?'¡Entrenamiento completado!':'Entrenamiento finalizado'}</h2><span>{routine.name}{groups.length?' · Bloques':''}</span>
      </Hero>
      <Grid>{metrics.map(m=><Metric key={m.label}><Icon name={m.icon}/><strong>{m.value}</strong>{m.secondary&&<small>{m.secondary}</small>}<small>{m.label}</small>{m.note&&<Note>{m.note}</Note>}</Metric>)}</Grid>
      {groups.length>0&&<Section><h3>Entrenamiento por bloques</h3><BlockMetrics><div><small>Bloques</small><strong>{finishedBlocks}/{groups.length}</strong></div><div><small>Rondas</small><strong>{finishedRounds}/{rounds.length}</strong></div></BlockMetrics><BlockTrack role="progressbar" aria-label="Rondas completadas" aria-valuemin={0} aria-valuemax={rounds.length||1} aria-valuenow={finishedRounds}><span style={{width:(rounds.length?finishedRounds/rounds.length*100:0)+'%'}}/></BlockTrack></Section>}
      <Section>{toggle('Detalle de actividad','training',detailsOpen,()=>setDetailsOpen(v=>!v),id+'-activity')}
        {!detailsOpen&&<Note>Aproximaciones, peso corporal y actividades por tiempo.</Note>}
        <Collapse open={detailsOpen} id={id+'-activity'}><SectionContent>
          <Row><div><strong>Series de fuerza efectiva</strong></div><strong>{summary.strengthSets}</strong></Row>
          {summary.warmupSets>0&&<Row><div><strong>Aproximaciones y calentamiento</strong><small>{summary.warmupSets} series registradas</small></div>{summary.warmupVolumeSets>0?massValue(summary.warmupKg):<Note>Sin volumen registrado</Note>}</Row>}
          {summary.bodyweightSets>0&&<Row><div><strong>Peso corporal</strong><small>No se imputa tu peso corporal{summary.bodyweightKg>0?'; la carga adicional se incluye en el volumen de fuerza.':'.'}</small></div><strong>{summary.bodyweightSets} series</strong></Row>}
          {summary.timedSeconds>0&&<Row><div><strong>Actividad por tiempo</strong><small>Duración programada, no medida</small></div><strong>{formatDuration(summary.timedSeconds*1000)}</strong></Row>}
        </SectionContent></Collapse>
      </Section>
      <Section>{toggle('Ejercicios de la sesión','routines',exercisesOpen,()=>setExercisesOpen(v=>!v),id+'-exercises')}
        <Collapse open={exercisesOpen} id={id+'-exercises'}><SectionContent>{summary.exercises.map(e=><Row key={e.entryId}>
          <SetProgressRing done={e.done} total={e.total}/>
          <ExerciseInfo><strong>{cleanExerciseName(data.exercises.find(x=>x.id===e.exerciseId)?.name??'Ejercicio').split(' · ')[0]}</strong>
            {e.repSets>0&&<small>{number(e.reps)} rep{e.estimatedSets>0?' · '+number(e.estimatedReps)+' estimadas':''}</small>}
            {e.timedSeconds>0&&<small>{formatDuration(e.timedSeconds*1000)} programados</small>}
            {e.missing>0&&<small>{e.missing} series sin registro</small>}
            {e.weights.length>0&&<small>{e.weights.map(kg=>{const {primary,secondary}=mass(kg);return primary+' ('+secondary+')'}).join(' · ')}</small>}
            {e.missingLoad>0&&<small>{e.missingLoad} series sin carga registrada</small>}
          </ExerciseInfo>{e.volume>0&&massValue(e.volume)}
        </Row>)}</SectionContent></Collapse>
      </Section>
      <Section>{toggle('Acerca de los cálculos','alert',notesOpen,()=>setNotesOpen(v=>!v),id+'-notes')}
        <Collapse open={notesOpen} id={id+'-notes'}><SectionContent><Note>{summary.assumedSets>0?summary.assumedSets+' series usan las repeticiones objetivo como estimación. ':''}{summary.unknownSets>0?summary.unknownSets+' series sin repeticiones o registro histórico se excluyen del cálculo correspondiente. ':''}{summary.unknownLoad>0?summary.unknownLoad+' series sin carga registrada se excluyen del volumen. ':''}El volumen de fuerza incluye la carga externa de fuerza y de peso corporal, pero excluye aproximaciones y calentamiento. Usa las cargas guardadas al marcar cada serie y la convención configurada; no equivale a trabajo mecánico ni gasto calórico.</Note></SectionContent></Collapse>
      </Section>
      <Footer><Button variant="primary" onClick={onClose}>Cerrar resumen</Button></Footer>
    </Body>
  </Dialog>,document.body)
}
