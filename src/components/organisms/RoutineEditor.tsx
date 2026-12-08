import { useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../../store'
import type { Routine } from '../../model'
import { useConfirm } from '../atoms/ConfirmDialog'
import { MotionPanel } from '../atoms/MotionPanel'
import { motion } from '../../motion'
import type { Route,Section,RoutineDetail } from '../../navigation'
import { BackButton } from '../atoms/BackButton'
import { Button } from '../atoms/Button'
import { TextField } from '../atoms/TextField'
import { MAX_NAME_LENGTH } from '../../config'
import { RoutineExerciseList } from './RoutineExerciseList'
import { RoutineBlocksEditor } from './RoutineBlocksEditor'
import { EditorStack, EditorNote, EditorActions, EditorPanel, EditorField } from '../molecules/routineEditorStyles'

const Header = styled.div`
  display:grid; gap:.3rem;
  h1 { margin:0; font-size:1.65rem; line-height:1.25; overflow-wrap:anywhere; }
`
const Tabs = styled.nav`
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.25rem; padding:.3rem;
  border:1px solid ${({ theme }) => theme.border}; border-radius:${({ theme }) => theme.radius.md}; background:${({ theme }) => theme.surface};
`
const Tab = styled.button<{ $active: boolean }>`
  min-height:44px; padding:.45rem .15rem; min-width:0; border:0; border-radius:10px; font-size:.85rem; font-weight:700;
  background:${({ theme, $active }) => $active ? theme.accent : 'transparent'};
  color:${({ theme, $active }) => $active ? theme.onAccent : theme.muted};
  overflow-wrap:anywhere; transition:background ${motion.fast}ms ease,color ${motion.fast}ms ease;
`
const Form = styled.form`display:grid; gap:.65rem;`

function RoutineSettings({ routine, onBack }: { routine: Routine; onBack: () => void }) {
  const confirm = useConfirm()
  const { renameRoutine, removeRoutine } = useAppStore.getState()
  const [name, setName] = useState(routine.name)
  const [saved, setSaved] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || name.length > MAX_NAME_LENGTH) return
    renameRoutine(routine.id, name.trim()); setName(name.trim()); setSaved(true)
  }
  return <EditorStack>
    <EditorPanel><h3>Nombre de la rutina</h3>
      <Form onSubmit={submit}>
        <EditorField>Nombre<TextField maxLength={MAX_NAME_LENGTH} value={name} onChange={event => { setName(event.target.value); setSaved(false) }} /></EditorField>
        <EditorActions><Button variant="primary" type="submit" disabled={!name.trim() || name.trim() === routine.name}>Guardar nombre</Button></EditorActions>
        {saved && <EditorNote role="status">Nombre actualizado.</EditorNote>}
      </Form>
    </EditorPanel>
    <EditorPanel><h3>Eliminar rutina</h3><EditorNote>Se eliminarán sus ejercicios registrados, series, bloques y pesos. El catálogo de ejercicios y las otras rutinas no se modificarán.</EditorNote>
      <EditorActions><Button variant="danger" onClick={async () => {
        if (await confirm({title:'Eliminar rutina',message:'Se eliminará «'+routine.name+'» y todos sus registros. Esta acción no se puede deshacer.',action:'Eliminar',danger:true})) {
          removeRoutine(routine.id); onBack()
        }
      }}>Eliminar esta rutina</Button></EditorActions>
    </EditorPanel>
  </EditorStack>
}

export function RoutineEditor({ id,route,navigate,onBack }: { id:string;route:Extract<Route,{page:'routines'}>;navigate:(route:Route)=>void;onBack:()=>void }) {
  const routine = useAppStore(state => state.routines.find(item => item.id === id))
  const section=route.section??'exercises'
  const setSection=(value:Section)=>navigate({page:'routines',routineId:id,section:value})
  const setDetail=(detail?:RoutineDetail)=>navigate({page:'routines',routineId:id,section,...(detail?{detail}:{})})
  if (!routine) return null
  const blocks = routine.blocks?.filter(block => block.entryIds.length >= 2).length ?? 0
  const sets = routine.entries.reduce((total, entry) => total + entry.sets, 0)
  const sections: [Section, string][] = [['exercises', 'Ejercicios'], ['blocks', 'Bloques'], ['settings', 'Configuración']]
  return <EditorStack>
    <Header>
      <BackButton destination={route.detail?(section==='blocks'?'bloques':'ejercicios'):'Mis rutinas'} onClick={onBack}/>
      <h1>{routine.name}</h1>
      <EditorNote>{routine.entries.length} ejercicios · {sets} series · {blocks} {blocks === 1 ? 'bloque' : 'bloques'}</EditorNote>
      <EditorNote>{route.detail?.kind==='block'||route.detail?.kind==='block-new'?'Guarda los cambios del bloque antes de regresar.':'Los cambios de ejercicios se guardan automáticamente.'}</EditorNote>
    </Header>
    <Tabs aria-label="Editar rutina">
      {sections.map(([value, label]) => <Tab key={value} $active={section === value} aria-pressed={section === value}
        onClick={() => setSection(value)}>{label}</Tab>)}
    </Tabs>
    <MotionPanel key={section}>{section === 'exercises' ? <RoutineExerciseList routine={routine} detail={route.detail} onDetail={setDetail}/> :
      section === 'blocks' ? <RoutineBlocksEditor routine={routine} detail={route.detail} onDetail={setDetail} onBack={onBack}/> :
      <RoutineSettings routine={routine} onBack={()=>navigate({page:'routines'})} />}</MotionPanel>
  </EditorStack>
}
