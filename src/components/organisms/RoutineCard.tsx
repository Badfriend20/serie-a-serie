import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import styled, { keyframes } from 'styled-components'
import { useAppStore } from '../../store'
import { SessionClock } from '../molecules/SessionClock'
import { WorkoutSummary } from './WorkoutSummary'
import { readCompact,readShowSessionClock,readShowEstimatedDuration,readExpandRestTimer,readWeightUnit,saveUiState,subscribeUiState } from '../../uiState'
import { cleanExerciseName,sessionIsFinished } from '../../workout'
import { Button } from '../atoms/Button'
import { ProgressBar } from '../atoms/ProgressBar'
import { Surface } from '../atoms/Surface'
import { SetTracker } from '../molecules/SetTracker'
import { getRoutineProgress, getTrainingGroups, getRestAfterSet } from '../../model'
import { DEFAULT_REST_SECONDS } from '../../config'
import { useRestTimer } from '../../useRestTimer'
import { getRoundStates, getSuggestedSet, entryDone } from '../../trainingPresentation'
import { useConfirm } from '../atoms/ConfirmDialog'
import { motion, checkIn } from '../../motion'
import { Icon } from '../atoms/Icon'
import { RestTimerPlayer } from '../molecules/RestTimerPlayer'
import { TrainingOptions } from './TrainingOptions'
import { estimateTrainingDuration,formatTrainingEstimate } from '../../trainingDuration'

const Header = styled.div`display:flex; justify-content:space-between; align-items:start; gap:.65rem; >div:first-child{flex:1;min-width:0;} h1,h2 { margin:0; font-size:1.25rem; overflow-wrap:anywhere; }`
const StickySummary = styled.div`
  position: sticky; top: 0; z-index: 2; margin: -1.25rem -1.25rem 0;
  padding: 1rem 1.25rem .85rem; background: ${({ theme }) => theme.surface};
  border-bottom: 1px solid ${({ theme }) => theme.border}; border-radius: 20px 20px 0 0;
`
const Score = styled.div`display:flex; align-items:center; gap:.5rem; flex:none;`
const FocusButton=styled.button<{ $focused:boolean }>`display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:50%;border:1px solid ${({theme})=>theme.accentStrong};background:${({theme})=>theme.elevated};color:${({theme})=>theme.accentStrong};transition:transform ${motion.fast}ms ease; &:active{transform:scale(.94);}`
const Percent = styled.strong`color:${({ theme }) => theme.success}; font-size:1.7rem; line-height:1; font-variant-numeric:tabular-nums;`
const Muted = styled.p`color:${({ theme }) => theme.muted}; margin:.25rem 0 0; font-size:.88rem;`
const Progress = styled.div`margin-top:1rem;`
const Completion = styled.div`padding:.8rem 1rem; margin-top:1rem; border-radius:12px; background:${({ theme }) => theme.successSurface}; color:${({ theme }) => theme.success}; font-weight:750;`
const burst = keyframes`
  0% { opacity:0; transform:translate(-50%, -50%) scale(.4); }
  15% { opacity:1; }
  100% { opacity:0; transform:translate(calc(-50% + var(--x)), calc(-50% + var(--y))) rotate(var(--spin)); }
`
const arrive = keyframes`
  0% { opacity:0; transform:scale(.75); }
  20% { opacity:1; transform:scale(1.08); }
  35%, 75% { opacity:1; transform:scale(1); }
  100% { opacity:0; transform:scale(1); }
`
const Celebration = styled.div`
  position:fixed; inset:0; z-index:10; display:grid; place-items:center; pointer-events:none;
  @media (prefers-reduced-motion: reduce) { display:none; }
`
const FestiveBadge = styled.div`
  z-index:1; max-width:calc(100vw - 2rem); padding:1rem 1.25rem;
  border:2px solid ${({ theme }) => theme.success}; border-radius:18px;
  background:${({ theme }) => theme.surface}; color:${({ theme }) => theme.text};
  box-shadow:${({ theme }) => theme.raisedShadow}; font-size:1.2rem; font-weight:800; text-align:center;
  animation:${arrive} 1.8s ease-out both;
`
const Confetti = styled.span<{ $index: number }>`
  --x:${({ $index }) => Math.round(Math.cos($index * Math.PI / 6) * (115 + $index % 3 * 25))}px;
  --y:${({ $index }) => Math.round(Math.sin($index * Math.PI / 6) * (115 + $index % 3 * 25))}px;
  --spin:${({ $index }) => ($index % 2 ? 270 : -270)}deg;
  position:absolute; top:50%; left:50%; width:8px; height:12px; border-radius:2px;
  background:${({ theme, $index }) => $index % 2 ? theme.accent : theme.success};
  animation:${burst} 1.5s ease-out ${({ $index }) => $index % 4 * .04}s both;
`
const Actions = styled.div`display:flex; flex-wrap:wrap; gap:.45rem; margin-top:1.1rem;`
const Items = styled.div<{ $compact:boolean }>`display:grid; gap:${({$compact})=>$compact?'.55rem':'1rem'}; margin-top:.75rem; transition:gap ${motion.normal}ms ${motion.ease};`
const Item = styled.div<{ $compact?:boolean }>`min-width:0;`

const Block = styled.section<{ $compact?:boolean }>`
  display:grid; gap:${({$compact})=>$compact?'.45rem':'.75rem'}; padding:${({$compact})=>$compact?'.5rem':'.75rem'}; border:1px solid ${({ theme }) => theme.accentStrong};
  border-radius:15px; background:${({ theme }) => theme.surface};
`
const BlockTitle = styled.h3`margin:0; font-size:1rem; overflow-wrap:anywhere;`
const BlockHeader = styled.div`display:flex; align-items:center; gap:.55rem; min-width:0; svg { flex:none; color:${({theme})=>theme.accentStrong}; }`
const Rounds = styled.div`display:flex; flex-wrap:wrap; align-items:center; gap:.35rem;`
const Round = styled.span<{ $done:boolean; $current:boolean }>`
  display:grid; place-items:center; min-width:30px; height:30px; padding:0 .25rem; border-radius:999px;
  background:${({theme,$done,$current})=>$done?theme.success:$current?theme.accent:theme.elevated};
  color:${({theme,$done,$current})=>$done?theme.onSuccess:$current?theme.onAccent:theme.muted}; font-size:.78rem; font-weight:750;
  transition:background ${motion.normal}ms ease, color ${motion.normal}ms ease; & > svg { animation:${checkIn} ${motion.normal}ms ${motion.ease}; }
`
const Hint = styled.p`display:flex; align-items:center; gap:.4rem; margin:0; color:${({theme})=>theme.muted}; font-size:.83rem; overflow-wrap:anywhere; svg { flex:none; }`

export function RoutineCard({ id, visible=true,focused,onFocusChange }: { id: string;visible?:boolean;focused:boolean;onFocusChange:(focused:boolean)=>void }) {
  const session=useAppStore(state=>state.sessions?.[id])
  const sessions=useAppStore(state=>state.sessions)
  const setRecords=useAppStore(state=>state.setRecords)
  const sessionAction=useAppStore(state=>state.sessionAction)
  const compact=useSyncExternalStore(subscribeUiState,readCompact)
  const showClock=useSyncExternalStore(subscribeUiState,readShowSessionClock)
  const showEstimate=useSyncExternalStore(subscribeUiState,readShowEstimatedDuration)
  const expandRest=useSyncExternalStore(subscribeUiState,readExpandRestTimer)
  const [restExpanded,setRestExpanded]=useState(()=>readExpandRestTimer())
  const unit=useSyncExternalStore(subscribeUiState,readWeightUnit)
  const [showSummary,setShowSummary]=useState(false)
  const routines = useAppStore(state => state.routines)
  const routine = routines.find(item => item.id === id)
  const completed = useAppStore(state => state.completed)
  const weightsKg = useAppStore(state => state.weightsKg)
  const resetRoutineMarks = useAppStore(state => state.resetRoutineMarks)
  const resetRoutineWeights = useAppStore(state => state.resetRoutineWeights)
  const timer = useRestTimer(id)
  const confirm = useConfirm()
  const exercises = useAppStore(state=>state.exercises)
  const [lastEntry,setLastEntry] = useState<string|null>(null)
  const suggestion = routine ? getSuggestedSet(routine,completed,lastEntry) : null
  const nameFor = (exerciseId:string) => cleanExerciseName(exercises.find(item=>item.id===exerciseId)?.name ?? 'Ejercicio').split(' · ')[0]
  const nextLabel = suggestion ? nameFor(suggestion.entry.exerciseId)+' · Serie '+(suggestion.index+1) : null
  const finishedExercises = routine?.entries.filter(entry=>entryDone(entry,completed)===entry.sets).length ?? 0
  const setGrouped = useAppStore(state => state.setGrouped)
  const groups = routine ? getTrainingGroups(routine) : []
  const hasBlocks = routine?.blocks?.some(block => block.entryIds.length >= 2) ?? false
  const { total, done, percent, complete } = routine ? getRoutineProgress(routine, completed) : { total: 0, done: 0, percent: 0, complete: false }
  const finalized=sessionIsFinished(session,complete)
  const estimate=showEstimate&&routine&&total>0&&!finalized?formatTrainingEstimate(estimateTrainingDuration(routine,completed,timer.remaining??0)):null
  const wasComplete = useRef(complete)
  const wasFinalized=useRef(finalized)
  const [celebrating, setCelebrating] = useState(false)
  const hasWeights = routine?.entries.some(entry => weightsKg[entry.id] !== undefined) ?? false
  useEffect(() => {
    const justCompleted = complete && !wasComplete.current
    wasComplete.current = complete
    if (!justCompleted) {
      if (!finalized) {setCelebrating(false);setShowSummary(false)}
      return
    }
    if(!finalized||!visible)return
    setCelebrating(true)
    const timeout = window.setTimeout(() => {setCelebrating(false);setShowSummary(true)}, window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:1800)
    return () => window.clearTimeout(timeout)
  }, [complete,finalized,id,visible])
  useEffect(()=>{if(!visible){setShowSummary(false);setCelebrating(false)}},[visible])
  useEffect(()=>{if(finalized)timer.stop()},[finalized])
  useEffect(()=>{if(finalized&&!wasFinalized.current)onFocusChange(false);wasFinalized.current=finalized},[finalized,onFocusChange])
  const requestReopen=async()=>{
    const current=useAppStore.getState()
    const currentRoutine=current.routines.find(r=>r.id===id)
    if(!currentRoutine)return false
    if(!sessionIsFinished(current.sessions?.[id],getRoutineProgress(currentRoutine,current.completed).complete))return true
    if(!await confirm({title:'Reabrir entrenamiento',message:'Continuarás la misma sesión. Se conservarán las series, las repeticiones, las cargas registradas y el tiempo acumulado; el tiempo entre sesiones no se suma.',action:'Reabrir'}))return false
    sessionAction(id,'reopen');setShowSummary(false)
    const reopened=useAppStore.getState().sessions?.[id]?.finished===false
    if(reopened)onFocusChange(true)
    return reopened
  }
  const finishTraining=async()=>{
    if(!await confirm({title:'Finalizar entrenamiento',message:done<total?'Quedan '+(total-done)+' series pendientes. Se conservará lo realizado y podrás ver el resumen o reabrir esta sesión.':'Se cerrará esta sesión y podrás consultar su resumen.',action:'Finalizar'}))return
    timer.stop();sessionAction(id,'finish');if(useAppStore.getState().sessions?.[id]?.finished){onFocusChange(false);setShowSummary(true)}
  }
  const resetTraining=async(startNow:boolean)=>{
    const title=startNow?'Nuevo entrenamiento':'Reiniciar series'
    const message=(finalized?'Se borrará el resumen de esta sesión porque todavía no hay historial. ':'Se borrarán las marcas y repeticiones de esta sesión. ')+
      'Los pesos configurados se conservarán. '+(startNow?'Se iniciará un entrenamiento nuevo inmediatamente.':'La rutina quedará en cero, sin iniciar un entrenamiento.')
    if(!await confirm({title,message,action:startNow?'Iniciar nuevo':'Reiniciar',danger:true}))return
    timer.stop()
    resetRoutineMarks(id)
    setLastEntry(null)
    setShowSummary(false)
    setCelebrating(false)
    if(startNow)sessionAction(id,'start')
    onFocusChange(startNow)
  }
  return (
    <Surface id={`routine-${id}`} aria-label={routine?.name}>
      <StickySummary>
        <Header>
          <div>{focused?<h1>{routine?.name}</h1>:<h2>{routine?.name}</h2>}<Muted>{done} de {total} series · {finishedExercises}/{routine?.entries.length ?? 0} ejercicios{estimate&&<> · <span title="Estimación según series, descansos y cambios de equipo">{session||done>0?'Restante':'Est.'} {estimate}</span></>}</Muted></div>
          <Score><Percent>{percent}%</Percent><FocusButton type="button" $focused={focused} aria-label={focused?'Minimizar rutina':'Enfocar rutina'} title={focused?'Minimizar rutina':'Enfocar rutina'} aria-pressed={focused} onClick={()=>onFocusChange(!focused)}><Icon name={focused?'minimize':'maximize'} width="22" height="22"/></FocusButton></Score>
        </Header>
        <Progress><ProgressBar value={percent} label={`Avance de ${routine?.name}`} /></Progress>

        {total>0&&<SessionClock session={session} finished={finalized} showTime={showClock} onAction={action=>{sessionAction(id,action);if(action==='start'&&useAppStore.getState().sessions?.[id]?.runningSince!=null)onFocusChange(true)}}/>}
      </StickySummary>
      <TrainingOptions timer={timer} grouped={routine?.grouped===true} hasBlocks={hasBlocks} compact={compact} showClock={showClock} showEstimate={showEstimate} expandRest={expandRest} onExpandRest={checked=>{saveUiState('expandRestTimer',String(checked));setRestExpanded(checked)}} onShowEstimate={checked=>saveUiState('showEstimatedDuration',String(checked))} onShowClock={checked=>saveUiState('showSessionClock',String(checked))} onGrouped={checked=>{timer.stop();setGrouped(id,checked)}} onCompact={checked=>saveUiState('compact',String(checked))}/>
      {finalized?<Completion role="status">{complete?"✓ ¡Rutina completada!":"Entrenamiento finalizado"}<Muted>{done}/{total} series · {percent}% de cumplimiento</Muted><Actions style={{marginTop:".55rem"}}><Button size="small" onClick={()=>setShowSummary(true)}>Ver resumen</Button><Button size="small" onClick={()=>void requestReopen()}><Icon name="refresh" width="16" height="16"/> Reabrir entrenamiento</Button></Actions></Completion>:(session||done>0)&&<Actions style={{marginTop:".65rem"}}><Button size="small" onClick={()=>void finishTraining()}>Finalizar entrenamiento</Button></Actions>}
      {celebrating && <Celebration aria-hidden="true">
        <FestiveBadge>🎉 ¡Rutina completada!</FestiveBadge>
        {Array.from({ length: 12 }, (_, index) => <Confetti key={index} $index={index} />)}
      </Celebration>}
      {routine?.entries.length ? <><Items $compact={compact}>{groups.map(group => {
        const block = group.entries.length >= 2 ? group.block : undefined
        const rounds = getRoundStates(group.entries,completed)
        const doneRounds = rounds.filter(round=>round.complete).length
        const nextRound = rounds.find(round=>!round.complete)
        const Group = block ? Block : Item
        return <Group key={block?.id ?? group.entries[0].id} $compact={compact}>
          {block && <><BlockHeader><Icon name="exercises"/><div><BlockTitle>{block.name}</BlockTitle><Muted>{doneRounds} de {rounds.length} rondas · {block.restMode === 'round'
            ? (block.restSeconds ?? DEFAULT_REST_SECONDS) + ' s por ronda'
            : block.restMode === 'none' ? 'Sin descanso automático' : 'Descanso por serie'}</Muted></div></BlockHeader>
          <Rounds aria-label="Avance de rondas">{rounds.map(round=><Round key={round.index} $done={round.complete} $current={round.index===nextRound?.index} aria-label={'Ronda '+(round.index+1)+': '+(round.complete?'completada':'pendiente')}>{round.complete?<Icon name="check" width="17" height="17"/>:round.index+1}</Round>)}</Rounds></>}
          {group.entries.map(entry => <SetTracker key={entry.id} entry={entry} compact={compact} locked={finalized} onRequestReopen={requestReopen} index={routine.entries.indexOf(entry) + 1}
            showRest={!block || block.restMode === 'each'} active={!finalized&&lastEntry===entry.id} suggestedIndex={!finalized&&suggestion?.entry.id===entry.id?suggestion.index:undefined} onSetUncompleted={()=>{setLastEntry(entry.id);timer.stop()}}
            onSetCompleted={setIndex => {
              setLastEntry(entry.id)
              const state = useAppStore.getState()
              const current = state.routines.find(item => item.id === id)
              if(!session&&state.sessions?.[id]&&!state.sessions[id].finished)onFocusChange(true)
              const seconds = current ? getRestAfterSet(current, entry, setIndex, state.completed) : null
              if (seconds === null) timer.stop()
              else {setRestExpanded(expandRest);timer.start(seconds)}
            }} />)}
          {block && nextRound && !finalized && <Hint><Icon name="arrow" width="18" height="18"/>Falta {nextRound.missing.map(entry=>nameFor(entry.exerciseId)).join(', ')} para completar la ronda {nextRound.index+1}.</Hint>}
          {block && !nextRound && <Hint><Icon name="check" width="18" height="18"/>Bloque completado</Hint>}
        </Group>
      })}</Items></> : <Muted>Sin ejercicios. Agrégalos en la pestaña Rutinas.</Muted>}
      <Actions>
        <Button size="small" variant="quiet" disabled={!routine?.entries.length||(done===0&&!session)} onClick={()=>void resetTraining(false)}><Icon name="refresh" width="17" height="17"/> Reiniciar series</Button>
        {finalized&&<Button size="small" variant="quiet" disabled={!routine?.entries.length} onClick={()=>void resetTraining(true)}><Icon name="play" width="17" height="17"/> Nuevo entrenamiento</Button>}
        <Button size="small" variant="quiet" disabled={!hasWeights} onClick={async () => {
          if (await confirm({title:'Borrar pesos',message:'Se eliminarán los pesos configurados de esta rutina. Las series y las cargas ya registradas en esta sesión se conservarán.',action:'Borrar pesos',danger:true})) resetRoutineWeights(id)
        }}><Icon name="weight" width="17" height="17"/> Borrar pesos</Button>
      </Actions>
      {routine&&finalized&&visible&&<WorkoutSummary routine={routine} data={{exercises,completed,setRecords,sessions}} open={showSummary} onClose={()=>setShowSummary(false)} unit={unit}/>}
      {timer.enabled && timer.remaining!==null && <RestTimerPlayer timer={timer} next={nextLabel} expanded={visible&&restExpanded&&!finalized} onExpand={visible?()=>setRestExpanded(true):undefined} onMinimize={()=>setRestExpanded(false)}/>}
    </Surface>
  )
}
