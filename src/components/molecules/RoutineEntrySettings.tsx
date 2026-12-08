import { useEffect, useState } from 'react'
import styled from 'styled-components'
import { DEFAULT_REST_SECONDS, MAX_ENTRY_NOTE_LENGTH, MAX_REST_SECONDS, MIN_REST_SECONDS } from '../../config'
import type { RoutineEntry } from '../../model'
import { useAppStore } from '../../store'
import { MAX_REPS, MAX_TARGET_SECONDS, type Target, type WorkKind } from '../../workout'
import { EditorSelect } from './routineEditorStyles'
import { TextField } from '../atoms/TextField'

const Fields = styled.div`display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.65rem; min-width:0; @media(max-width:480px){grid-template-columns:minmax(0,1fr);}`
const Field = styled.label<{ $compact?: boolean }>`
  display:grid; gap:.2rem; min-width:0; grid-column:${({$compact})=>$compact?'auto':'1 / -1'}; overflow-wrap:anywhere;
  color:${({ theme }) => theme.muted}; font-size:.8rem; font-weight:650;
`
const Help = styled.span`font-size:.73rem; font-weight:400;`

export function RoutineEntrySettings({ routineId, entry }: { routineId: string; entry: RoutineEntry }) {
  const setEntryTarget=useAppStore(state=>state.setEntryTarget)
  const target=entry.target??null
  const kind=entry.kind??'strength'
  const loadMultiplier=entry.loadMultiplier??1
  const [targetDraft,setTargetDraft]=useState(target?.type==='reps'?String(target.count):target?.type==='time'?String(target.seconds):'')
  useEffect(()=>setTargetDraft(target?.type==='reps'?String(target.count):target?.type==='time'?String(target.seconds):''),[target?.type,target?.type==='reps'?target.count:target?.type==='time'?target.seconds:0])
  const saveTarget=(next:Target|null,nextKind:WorkKind=kind,nextLoad:1|2=loadMultiplier)=>setEntryTarget(routineId,entry.id,next,nextKind,nextLoad)
  const commitTarget=()=>{
    const n=Number(targetDraft)
    if(target&&Number.isInteger(n)&&n>=1&&n<=(target.type==='reps'?MAX_REPS:MAX_TARGET_SECONDS))saveTarget(target.type==='reps'?{...target,count:n}:{...target,seconds:n})
    else setTargetDraft(target?.type==='reps'?String(target.count):target?.type==='time'?String(target.seconds):'')
  }
  const setEntryNote = useAppStore(state => state.setEntryNote)
  const setEntryRest = useAppStore(state => state.setEntryRest)
  const [restDraft, setRestDraft] = useState(entry.restSeconds === undefined ? '' : String(entry.restSeconds))
  useEffect(() => setRestDraft(entry.restSeconds === undefined ? '' : String(entry.restSeconds)), [entry.restSeconds])
  const commitRest = () => {
    if (!restDraft.trim()) { setEntryRest(routineId, entry.id, null); return }
    const seconds = Number(restDraft)
    if (Number.isInteger(seconds) && seconds >= MIN_REST_SECONDS && seconds <= MAX_REST_SECONDS) {
      setEntryRest(routineId, entry.id, seconds)
    } else setRestDraft(entry.restSeconds === undefined ? '' : String(entry.restSeconds))
  }
  return <Fields>
    <Field>Objetivo por serie
      <EditorSelect value={target?.type??'none'} onChange={e=>saveTarget(e.target.value==='reps'?{type:'reps',count:12,perSide:false}:e.target.value==='time'?{type:'time',seconds:30}:null)}>
        <option value="none">Sin objetivo</option><option value="reps">Repeticiones</option><option value="time">Tiempo</option>
      </EditorSelect>
    </Field>
    {target&&<Field $compact>{target.type==='reps'?'Repeticiones':'Duración (s)'}
      <TextField type="number" inputMode="numeric" min={1} max={target.type==='reps'?MAX_REPS:MAX_TARGET_SECONDS} step="1" value={targetDraft} onChange={e=>setTargetDraft(e.target.value)} onBlur={commitTarget}/>
      <Help>{target.type==='reps'?'Objetivo fijo por serie':'Tiempo programado, no medido'}</Help>
    </Field>}
    {target?.type==='reps'&&<Field>Repeticiones
      <EditorSelect value={target.perSide?'side':'total'} onChange={e=>saveTarget({...target,perSide:e.target.value==='side'})}><option value="total">Totales</option><option value="side">Por brazo o pierna</option></EditorSelect>
    </Field>}
    <Field>Tipo de ejercicio
      <EditorSelect value={kind} onChange={e=>saveTarget(target,e.target.value as WorkKind)}><option value="strength">Fuerza efectiva</option><option value="warmup">Aproximación o calentamiento</option><option value="bodyweight">Peso corporal</option><option value="cardio">Cardio</option><option value="timed">Isométrico o por tiempo</option></EditorSelect>
    </Field>
    {target?.type==='reps'&&kind!=='cardio'&&kind!=='timed'&&<Field>Convención de carga
      <EditorSelect value={loadMultiplier} onChange={e=>saveTarget(target,kind,e.target.value==='2'?2:1)}><option value="1">Peso total por repetición</option><option value="2">Peso de cada carga (dos simultáneas)</option></EditorSelect>
      <Help>Ej. dos mancuernas de 10 lb: registra 20 lb totales o 10 lb por carga. Para ejercicios por lado, no dupliques también el peso salvo que muevas dos cargas por repetición.</Help>
    </Field>}
    <Field>Nota bajo el ejercicio
      <TextField value={entry.note ?? ''} maxLength={MAX_ENTRY_NOTE_LENGTH}
        placeholder="Ej. Agarre neutro"
        onChange={event => setEntryNote(routineId, entry.id, event.target.value)} />
    </Field>
    <Field $compact>Descanso (s)
      <TextField type="number" min={MIN_REST_SECONDS} max={MAX_REST_SECONDS} step="1"
        inputMode="numeric" value={restDraft} placeholder={String(DEFAULT_REST_SECONDS)}
        onChange={event => setRestDraft(event.target.value)} onBlur={commitRest} />
      <Help>Vacío: {DEFAULT_REST_SECONDS} s</Help>
    </Field>
  </Fields>
}
