import { useState, type FormEvent } from 'react'
import styled from 'styled-components'
import type { RoutineDetail } from '../../navigation'
import { useAppStore } from '../../store'
import type { Routine } from '../../model'
import { DEFAULT_REST_SECONDS, MAX_ENTRIES_PER_ROUTINE, MAX_EXERCISES, MAX_NAME_LENGTH, MAX_SETS_PER_EXERCISE } from '../../config'
import { Collapse, MotionPanel } from '../atoms/MotionPanel'
import { useReorderMotion } from '../../useReorderMotion'
import { motion } from '../../motion'
import { useFeedback } from '../../useFeedback'
import { FeedbackToast } from '../molecules/FeedbackToast'
import { useConfirm } from '../atoms/ConfirmDialog'
import { Icon } from '../atoms/Icon'
import { Button } from '../atoms/Button'
import { TextField } from '../atoms/TextField'
import { cleanExerciseName,targetLabel } from '../../workout'
import { RoutineEntrySettings } from '../molecules/RoutineEntrySettings'
import { ExerciseWeight } from '../molecules/ExerciseWeight'
import { EditorStack, EditorNote, EditorActions, EditorHeading, EditorPanel, EditorField,
  EditorRowBody, EditorDisclosure, EditorIndex, EditorBadge, EditorDivider } from '../molecules/routineEditorStyles'

const Stepper = styled.div`
  display:flex; align-items:center; gap:.6rem;
  strong { min-width:2.5rem; text-align:center; }
`
const Form = styled.form`display:grid; gap:.65rem;`
const Results = styled.div`display:grid; gap:.4rem; max-height:20rem; overflow:auto; padding:.2rem;`
const Result = styled.div`display:flex; align-items:center; justify-content:space-between; gap:.55rem; min-width:0; padding:.55rem; border:1px solid ${({ theme }) => theme.border}; border-radius:${({ theme }) => theme.radius.sm};`
const OrderButtons = styled.div`display:flex; flex:none; gap:.25rem; button { min-width:36px; padding:.35rem; }`
const Controls = styled.div`display:flex; flex-wrap:wrap; justify-content:space-between; gap:.65rem; align-items:center; min-width:0;`
const ExerciseList = styled.div`display:grid; grid-template-columns:minmax(0,1fr); gap:.55rem; min-width:0;`
const ExerciseRow = styled.div<{ $open:boolean }>`
  display:grid; grid-template-columns:minmax(0,1fr); gap:0; min-width:0; padding:.7rem;
  border:1px solid ${({theme,$open})=>$open?theme.accentStrong:theme.border}; border-radius:${({theme})=>theme.radius.md}; background:${({theme})=>theme.surface};
  transition:border-color ${motion.fast}ms ease;
`
const EntryDetails=styled.div`display:grid; grid-template-columns:minmax(0,1fr); gap:.75rem; min-width:0; margin-top:.65rem; padding:.75rem; border-top:1px solid ${({theme})=>theme.border}; border-radius:0 0 ${({theme})=>theme.radius.sm} ${({theme})=>theme.radius.sm}; background:${({theme})=>theme.elevated};`
const DisclosureBody=styled.span`flex:1; min-width:0; display:grid; gap:.15rem; overflow-wrap:anywhere; strong{display:block;}`
const DisclosureNote=styled.span`display:block; color:${({theme})=>theme.muted}; font-size:.8rem; overflow-wrap:anywhere;`
const DetailTitle=styled.h3`margin:0; font-size:.85rem; color:${({theme})=>theme.accentStrong}; overflow-wrap:anywhere;`

export function RoutineExerciseList({routine,detail,onDetail}:{routine:Routine;detail?:RoutineDetail;onDetail:(detail?:RoutineDetail)=>void}) {
  const confirm = useConfirm()
  const reorder = useReorderMotion()
  const { id, entries, blocks = [] } = routine
  const exercises = useAppStore(state => state.exercises)
  const { addEntry, createExerciseInRoutine, setCount, moveEntry, removeEntry } = useAppStore.getState()
  const expanded=detail?.kind==='entry'?detail.id:null
  const adding=detail?.kind==='add'
  const [source, setSource] = useState<'catalog' | 'new'>('catalog')
  const [query, setQuery] = useState('')
  const ordering=detail?.kind==='order'
  const [name, setName] = useState('')
  const feedback = useFeedback()
  const full = entries.length >= MAX_ENTRIES_PER_ROUTINE
  const normalize = (value:string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase()
  const filtered = exercises.filter(exercise => normalize(exercise.name).includes(normalize(query.trim())))
  const exerciseName = (exerciseId: string) => exercises.find(exercise => exercise.id === exerciseId)?.name ?? 'Ejercicio eliminado'
  const append = (exerciseId?: string) => {
    if (full) return
    const before = entries.length
    const label = exerciseId ? exerciseName(exerciseId) : name.trim()
    if (exerciseId) addEntry(id, exerciseId)
    else if (name.trim() && exercises.length < MAX_EXERCISES) createExerciseInRoutine(id, name)
    const current = useAppStore.getState().routines.find(item => item.id === id)
    if (current && current.entries.length > before) {
      feedback.show(label + ' agregado.')
      if (!exerciseId) setName('')
    }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); append() }
  return <EditorStack>
    <EditorHeading><h2>Ejercicios</h2><Button variant="primary" disabled={full} onClick={() => { onDetail(adding?undefined:{kind:'add'}) }} aria-expanded={adding}>+ Agregar ejercicio</Button></EditorHeading>
    <Collapse open={adding}><EditorPanel>
      <EditorHeading><h3>Agregar a la rutina</h3><Button variant="quiet" size="small" onClick={() => onDetail()}>Cerrar</Button></EditorHeading>
      <EditorActions>
        <Button size="small" variant={source === 'catalog' ? 'primary' : 'secondary'} aria-pressed={source === 'catalog'} onClick={() => setSource('catalog')}>Del catálogo</Button>
        <Button size="small" variant={source === 'new' ? 'primary' : 'secondary'} aria-pressed={source === 'new'} onClick={() => setSource('new')}>Crear nuevo</Button>
      </EditorActions>
      <MotionPanel key={source}>{source === 'catalog' ? <>
        <EditorField>Buscar en el catálogo<TextField type="search" value={query} placeholder="Ej. Remo" onChange={event => setQuery(event.target.value)} /></EditorField>
        <Results aria-label="Ejercicios del catálogo">{filtered.map(exercise => <Result key={exercise.id}>
          <EditorRowBody><strong>{exercise.name}</strong></EditorRowBody>
          <Button size="small" disabled={full} aria-label={'Agregar ' + exercise.name} onClick={() => append(exercise.id)}>+ Agregar</Button>
        </Result>)}</Results>
        {!filtered.length && <EditorNote>No hay coincidencias. Puedes crear un ejercicio nuevo.</EditorNote>}
      </> : <Form onSubmit={submit}>
        <EditorField>Nombre del ejercicio<TextField value={name} maxLength={MAX_NAME_LENGTH} placeholder="Ej. Press de pecho" onChange={event => setName(event.target.value)} /></EditorField>
        <Button variant="primary" type="submit" disabled={full || !name.trim() || exercises.length >= MAX_EXERCISES}>Crear y agregar</Button>
      </Form>}</MotionPanel>
      <EditorNote role="status">Cada ejercicio nuevo comienza con 3 series.</EditorNote>
    </EditorPanel></Collapse>
    {!entries.length && <EditorPanel><h3>Tu rutina está vacía</h3><EditorNote>Agrega ejercicios del catálogo o crea uno nuevo. Después podrás ajustar su peso, series y descansos.</EditorNote>
      {!adding && <Button variant="primary" onClick={() => onDetail({kind:'add'})}>Agregar primer ejercicio</Button>}</EditorPanel>}
    {entries.length > 0 && <EditorHeading><EditorNote>{ordering ? 'Usa las flechas para cambiar el orden individual.' : 'Toca un ejercicio para modificar su peso, series, notas y descanso.'}</EditorNote><Button size="small" onClick={() => { onDetail(ordering?undefined:{kind:'order'}) }} aria-expanded={ordering}>{ordering ? 'Listo' : 'Reordenar'}</Button></EditorHeading>}
    <FeedbackToast message={feedback.message}/>
    {entries.length > 0 && <ExerciseList ref={reorder.ref}>{entries.map((entry, index) => {
      const open = expanded === entry.id
      const label = cleanExerciseName(exerciseName(entry.exerciseId))
      const block = blocks.find(item => item.entryIds.includes(entry.id))
      return <ExerciseRow key={entry.id} data-motion-row={entry.id} $open={open}>
        <Controls>
        <EditorDisclosure disabled={ordering} aria-expanded={open} aria-controls={'entry-edit-' + entry.id} onClick={() => onDetail(open?undefined:{kind:'entry',id:entry.id})}>
          <EditorIndex>{index + 1}</EditorIndex>
          <DisclosureBody><strong>{label}</strong><DisclosureNote>{entry.sets} series{entry.target?' × '+targetLabel(entry.target):''} · {entry.restSeconds ?? DEFAULT_REST_SECONDS} s de descanso</DisclosureNote>
            {entry.note && <DisclosureNote>{entry.note}</DisclosureNote>}
            {block && <EditorBadge>{block.name}</EditorBadge>}
          </DisclosureBody>{!ordering && <Icon name="chevron" width="18" height="18" style={{flexShrink:0,transform:open?'rotate(180deg)':undefined,transition:'transform '+motion.normal+'ms '+motion.ease}}/>}
        </EditorDisclosure>
        {ordering && <OrderButtons>
          <Button size="small" disabled={index === 0} aria-label={'Subir ' + label} onClick={() => reorder.move(()=>moveEntry(id, entry.id, -1))}>↑</Button>
          <Button size="small" disabled={index === entries.length - 1} aria-label={'Bajar ' + label} onClick={() => reorder.move(()=>moveEntry(id, entry.id, 1))}>↓</Button>
        </OrderButtons>}
        </Controls>
        <Collapse open={open} id={'entry-edit-' + entry.id}><EntryDetails>
          <DetailTitle>Configurar {label.split(' · ')[0]}</DetailTitle>
          <Controls><strong>Series</strong><Stepper>
            <Button size="small" aria-label={'Quitar una serie de ' + label} disabled={entry.sets <= 1} onClick={() => setCount(id, entry.id, entry.sets - 1)}>−</Button>
            <strong aria-live="polite">{entry.sets}</strong>
            <Button size="small" aria-label={'Agregar una serie a ' + label} disabled={entry.sets >= MAX_SETS_PER_EXERCISE} onClick={() => setCount(id, entry.id, entry.sets + 1)}>+</Button>
          </Stepper></Controls>
          <ExerciseWeight entryId={entry.id} exerciseName={label.split(' · ')[0]} />
          <RoutineEntrySettings routineId={id} entry={entry} />
          <EditorDivider />
          <EditorNote>Posición {index + 1} de {entries.length} en el entrenamiento individual.</EditorNote>
          <EditorActions>
            <Button size="small" disabled={index === 0} onClick={() => reorder.move(()=>moveEntry(id, entry.id, -1))}>↑ Subir</Button>
            <Button size="small" disabled={index === entries.length - 1} onClick={() => reorder.move(()=>moveEntry(id, entry.id, 1))}>↓ Bajar</Button>
            <Button size="small" variant="danger" onClick={async () => {
              if (await confirm({title:'Quitar ejercicio',message:'Se eliminarán las series registradas y el peso de «'+label+'» en esta rutina.',action:'Quitar',danger:true})) {
                removeEntry(id, entry.id); onDetail()
              }
            }}>Quitar ejercicio</Button>
          </EditorActions>
        </EntryDetails></Collapse>
      </ExerciseRow>
    })}</ExerciseList>}
  </EditorStack>
}
