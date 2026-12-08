import { useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../store'
import { Collapse } from '../components/atoms/MotionPanel'
import { motion } from '../motion'
import { BackButton } from '../components/atoms/BackButton'
import { Icon } from '../components/atoms/Icon'
import { useConfirm } from '../components/atoms/ConfirmDialog'
import { Button } from '../components/atoms/Button'
import { Surface } from '../components/atoms/Surface'
import { TextField } from '../components/atoms/TextField'
import { MAX_EXERCISES, MAX_NAME_LENGTH } from '../config'

const Stack = styled.div`display:grid; gap:1rem;`
const Form = styled.form`display:flex; gap:.6rem; flex-wrap:wrap; > input { flex:1 1 230px; }`
const Row = styled.div<{ $open:boolean }>`display:grid; grid-template-columns:minmax(0,1fr); gap:0; padding:.7rem; margin-bottom:.55rem; border:1px solid ${({theme,$open})=>$open?theme.accentStrong:theme.border}; border-radius:${({theme})=>theme.radius.md}; transition:border-color ${motion.fast}ms ease; &:last-child {margin-bottom:0;}`
const RowHeader=styled.div`display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:.6rem; min-width:0;`
const Actions = styled.div`display:flex; gap:.35rem;`
const Note = styled.p`color:${({ theme }) => theme.muted}; margin:.25rem 0;`
const Name = styled.strong`flex:1; min-width:0; overflow-wrap:anywhere;`
const Edit = styled.form`display:grid; grid-template-columns:minmax(0,1fr); gap:.55rem; margin-top:.65rem; padding:.65rem; border-top:1px solid ${({theme})=>theme.border}; border-radius:0 0 8px 8px; background:${({theme})=>theme.elevated}; min-width:0;`

export function ExercisesPage({editId,onEdit,onBack}:{editId?:string;onEdit:(id?:string)=>void;onBack:()=>void}) {
  const confirm = useConfirm()
  const [draft,setDraft] = useState<{id:string;name:string}|null>(null)
  const [name, setName] = useState('')
  const exercises = useAppStore(state => state.exercises)
  const addExercise = useAppStore(state => state.addExercise)
  const renameExercise = useAppStore(state => state.renameExercise)
  const removeExercise = useAppStore(state => state.removeExercise)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    addExercise(name.trim())
    setName('')
  }
  return (
    <Stack>
      <BackButton destination={editId?'ejercicios':'Entrenar'} onClick={onBack}/>
      <div><h1>Ejercicios</h1><Note>Tu catálogo se puede usar en tantas rutinas como quieras.</Note></div>
      <Form onSubmit={submit}>
        <TextField aria-label="Nombre del ejercicio" placeholder="Por ejemplo, remo" maxLength={MAX_NAME_LENGTH} value={name} onChange={event => setName(event.target.value)} />
        <Button type="submit" variant="primary" disabled={!name.trim() || exercises.length >= MAX_EXERCISES}>Agregar</Button>
      </Form>
      <Surface>
        {exercises.length ? exercises.map(exercise => {
          const open=editId===exercise.id
          const editName=draft?.id===exercise.id?draft.name:exercise.name
          return <Row key={exercise.id} $open={open}>
            <RowHeader><Name>{exercise.name}</Name><Actions>
              <Button size="small" aria-expanded={open} aria-controls={'catalog-edit-'+exercise.id} onClick={()=>{setDraft(null);onEdit(open?undefined:exercise.id)}}><Icon name="edit" width="16" height="16"/> {open?'Cerrar':'Editar'}</Button>
              <Button size="small" variant="danger" onClick={async()=>{
                if(await confirm({title:'Eliminar ejercicio del catálogo',message:'Se eliminará «'+exercise.name+'» de todas las rutinas y se borrarán sus marcas y pesos.',action:'Eliminar',danger:true})) {removeExercise(exercise.id);if(open){setDraft(null);onEdit()}}
              }}>Eliminar</Button>
            </Actions></RowHeader>
            <Collapse open={open} id={'catalog-edit-'+exercise.id}>
              <Edit onSubmit={event=>{event.preventDefault();if(open&&editName.trim()){renameExercise(exercise.id,editName.trim());setDraft(null);onEdit()}}}>
                <label htmlFor={'catalog-name-'+exercise.id}>Nuevo nombre</label>
                <TextField id={'catalog-name-'+exercise.id} maxLength={MAX_NAME_LENGTH} value={open?editName:exercise.name} onChange={event=>setDraft({id:exercise.id,name:event.target.value})}/>
                <Actions><Button variant="primary" type="submit" disabled={!open||!editName.trim()}>Guardar</Button><Button onClick={()=>{setDraft(null);onEdit()}}>Cancelar</Button></Actions>
              </Edit>
            </Collapse>
          </Row>
        }) : <Note>Tu catálogo está vacío. Empieza con un ejercicio.</Note>}
      </Surface>
    </Stack>
  )
}
