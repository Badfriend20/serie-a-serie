import { useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../../store'
import type { Routine } from '../../model'
import { DEFAULT_REST_SECONDS, MAX_ENTRIES_PER_ROUTINE, MAX_EXERCISES, MAX_NAME_LENGTH, MAX_SETS_PER_EXERCISE } from '../../config'
import { Button } from '../atoms/Button'
import { TextField } from '../atoms/TextField'
import { RoutineEntrySettings } from '../molecules/RoutineEntrySettings'
import { EditorStack, EditorNote, EditorActions, EditorHeading, EditorPanel, EditorField, EditorSelect,
  EditorRowBody, EditorDisclosure, EditorIndex, EditorBadge, EditorDivider } from '../molecules/routineEditorStyles'

const Stepper = styled.div`
  display:flex; align-items:center; gap:.6rem;
  strong { min-width:2.5rem; text-align:center; }
`
const Form = styled.form`display:grid; gap:.65rem;`
const Controls = styled.div`display:flex; flex-wrap:wrap; justify-content:space-between; gap:.65rem; align-items:center;`
const ExerciseRow = styled.div`
  display:grid; gap:.65rem; min-width:0;
  & + & { border-top:1px solid ${({ theme }) => theme.border}; padding-top:.65rem; }
`

export function RoutineExerciseList({ routine }: { routine: Routine }) {
  const { id, entries, blocks = [] } = routine
  const exercises = useAppStore(state => state.exercises)
  const { addEntry, createExerciseInRoutine, setCount, moveEntry, removeEntry } = useAppStore.getState()
  const [expanded, setExpanded] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [source, setSource] = useState<'catalog' | 'new'>('catalog')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [name, setName] = useState('')
  const [feedback, setFeedback] = useState('')
  const full = entries.length >= MAX_ENTRIES_PER_ROUTINE
  const filtered = exercises.filter(exercise => exercise.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const exerciseName = (exerciseId: string) => exercises.find(exercise => exercise.id === exerciseId)?.name ?? 'Ejercicio eliminado'
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (full) return
    const before = entries.length
    const label = source === 'catalog' ? exerciseName(selected) : name.trim()
    if (source === 'catalog' && selected) addEntry(id, selected)
    else if (source === 'new' && name.trim() && exercises.length < MAX_EXERCISES) createExerciseInRoutine(id, name)
    const current = useAppStore.getState().routines.find(item => item.id === id)
    if (current && current.entries.length > before) {
      setFeedback(label + ' agregado.')
      setSelected(''); setName(''); setQuery('')
    }
  }
  return <EditorStack>
    <EditorHeading><h2>Ejercicios</h2><Button variant="primary" disabled={full} onClick={() => { setAdding(value => !value); setFeedback('') }} aria-expanded={adding}>+ Agregar ejercicio</Button></EditorHeading>
    {adding && <EditorPanel>
      <EditorHeading><h3>Agregar a la rutina</h3><Button variant="quiet" size="small" onClick={() => setAdding(false)}>Cerrar</Button></EditorHeading>
      <EditorActions>
        <Button size="small" variant={source === 'catalog' ? 'primary' : 'secondary'} aria-pressed={source === 'catalog'} onClick={() => setSource('catalog')}>Del catálogo</Button>
        <Button size="small" variant={source === 'new' ? 'primary' : 'secondary'} aria-pressed={source === 'new'} onClick={() => setSource('new')}>Crear nuevo</Button>
      </EditorActions>
      <Form onSubmit={submit}>
        {source === 'catalog' ? <>
          <EditorField>Buscar en el catálogo<TextField type="search" value={query} placeholder="Ej. Remo" onChange={event => { setQuery(event.target.value); setSelected('') }} /></EditorField>
          <EditorField>Ejercicio<EditorSelect value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="">Seleccionar ejercicio…</option>
            {filtered.map(exercise => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
          </EditorSelect></EditorField>
          {!filtered.length && <EditorNote>No hay coincidencias. Puedes crear un ejercicio nuevo.</EditorNote>}
        </> : <EditorField>Nombre del ejercicio<TextField value={name} maxLength={MAX_NAME_LENGTH} placeholder="Ej. Press de pecho" onChange={event => setName(event.target.value)} /></EditorField>}
        <Button variant="primary" type="submit" disabled={full || (source === 'catalog' ? !selected : !name.trim() || exercises.length >= MAX_EXERCISES)}>{source === 'catalog' ? 'Agregar a la rutina' : 'Crear y agregar'}</Button>
        <EditorNote role="status">{feedback || 'Cada ejercicio nuevo comienza con 3 series.'}</EditorNote>
      </Form>
    </EditorPanel>}
    {!entries.length && <EditorPanel><h3>Tu rutina está vacía</h3><EditorNote>Agrega ejercicios del catálogo o crea uno nuevo. Después podrás ajustar sus series y descansos.</EditorNote>
      {!adding && <Button variant="primary" onClick={() => setAdding(true)}>Agregar primer ejercicio</Button>}</EditorPanel>}
    {!!entries.length && <EditorNote>Toca un ejercicio para modificar sus series, notas, descanso u orden.</EditorNote>}
    {entries.length > 0 && <EditorPanel>{entries.map((entry, index) => {
      const open = expanded === entry.id
      const label = exerciseName(entry.exerciseId)
      const block = blocks.find(item => item.entryIds.includes(entry.id))
      return <ExerciseRow key={entry.id}>
        <EditorDisclosure aria-expanded={open} aria-controls={open ? 'entry-edit-' + entry.id : undefined} onClick={() => setExpanded(open ? null : entry.id)}>
          <EditorIndex>{index + 1}</EditorIndex>
          <EditorRowBody><strong>{label}</strong><EditorNote>{entry.sets} series · {entry.restSeconds ?? DEFAULT_REST_SECONDS} s de descanso</EditorNote>
            {entry.note && <EditorNote>{entry.note}</EditorNote>}
            {block && <EditorBadge>{block.name}</EditorBadge>}
          </EditorRowBody><span aria-hidden="true">{open ? '⌃' : '⌄'}</span>
        </EditorDisclosure>
        {open && <EditorStack id={'entry-edit-' + entry.id}>
          <EditorDivider />
          <Controls><strong>Series</strong><Stepper>
            <Button size="small" aria-label={'Quitar una serie de ' + label} disabled={entry.sets <= 1} onClick={() => setCount(id, entry.id, entry.sets - 1)}>−</Button>
            <strong aria-live="polite">{entry.sets}</strong>
            <Button size="small" aria-label={'Agregar una serie a ' + label} disabled={entry.sets >= MAX_SETS_PER_EXERCISE} onClick={() => setCount(id, entry.id, entry.sets + 1)}>+</Button>
          </Stepper></Controls>
          <RoutineEntrySettings routineId={id} entry={entry} />
          <EditorDivider />
          <EditorNote>Posición {index + 1} de {entries.length} en el entrenamiento individual.</EditorNote>
          <EditorActions>
            <Button size="small" disabled={index === 0} onClick={() => moveEntry(id, entry.id, -1)}>↑ Subir</Button>
            <Button size="small" disabled={index === entries.length - 1} onClick={() => moveEntry(id, entry.id, 1)}>↓ Bajar</Button>
            <Button size="small" variant="danger" onClick={() => {
              if (window.confirm('¿Quitar «' + label + '» de esta rutina? Se eliminarán sus series registradas y su peso de esta rutina.')) {
                removeEntry(id, entry.id); setExpanded(null)
              }
            }}>Quitar ejercicio</Button>
          </EditorActions>
        </EditorStack>}
      </ExerciseRow>
    })}</EditorPanel>}
  </EditorStack>
}
