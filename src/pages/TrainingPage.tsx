import { useState } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../store'
import { MotionPanel } from '../components/atoms/MotionPanel'
import { Button } from '../components/atoms/Button'
import { Surface } from '../components/atoms/Surface'
import { Icon } from '../components/atoms/Icon'
import { RoutineCard } from '../components/organisms/RoutineCard'
import { RoutinePicker } from '../components/organisms/RoutinePicker'
import { clearRestNotification } from '../restAlerts'
import { readTimerEnabled,readUiState, saveUiState } from '../uiState'

const Stack = styled.div`display:grid; gap:1rem; align-content:start;`
const Note = styled.p`color:${({ theme }) => theme.muted}; margin:0;`

export function TrainingPage({onCreateRoutine,visible=true}:{onCreateRoutine:()=>void;visible?:boolean}) {
  const [selectedId, setSelectedId] = useState<string | null>(() => readUiState('routine'))
  const routines = useAppStore(state => state.routines)
  const activeId = selectedId === '' ? '' : routines.some(routine => routine.id === selectedId)
    ? selectedId! : routines[0]?.id ?? ''
  return (
    <Stack>
      <div><h1>Entrenar</h1><Note>Marca tus series a tu ritmo.</Note></div>
      {routines.length ? <>
        <RoutinePicker activeId={activeId} onSelect={id => {
          if(activeId){const state=useAppStore.getState();state.sessionAction(activeId,'pause');state.setSessionRest(activeId,null);saveUiState('timer',JSON.stringify({routineId:'',enabled:readTimerEnabled(),endsAt:null}));void clearRestNotification()}
          const nextId = activeId === id ? '' : id
          saveUiState('routine', nextId)
          setSelectedId(nextId)
        }} />
        {activeId ? <MotionPanel key={activeId}><RoutineCard id={activeId} visible={visible} /></MotionPanel> : <Note>Elige una rutina para ver sus series.</Note>}
      </> : <Surface><Icon name="training" width="34" height="34"/><h2>Tu primer entrenamiento</h2><Note>Organiza una rutina y empieza a marcar tus series.</Note><Button variant="primary" onClick={onCreateRoutine}>Crear rutina</Button></Surface>}
    </Stack>
  )
}
