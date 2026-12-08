import { useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../store'
import { MotionPanel, Collapse } from '../components/atoms/MotionPanel'
import { motion } from '../motion'
import type { Route } from '../navigation'
import { BackButton } from '../components/atoms/BackButton'
import { Button } from '../components/atoms/Button'
import { Surface } from '../components/atoms/Surface'
import { TextField } from '../components/atoms/TextField'
import { RoutineEditor } from '../components/organisms/RoutineEditor'
import { MAX_NAME_LENGTH, MAX_ROUTINES } from '../config'

const Stack = styled(MotionPanel)`display:grid; gap:1rem; align-content:start; min-width:0;`
const Heading = styled.div`
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:.75rem;
  h1 { margin:0; font-size:1.65rem; }
`
const Note = styled.p`color:${({ theme }) => theme.muted}; margin:.2rem 0; font-size:.9rem;`
const List = styled.div`display:grid; gap:.65rem;`
const Tile = styled.button`
  display:flex; align-items:center; justify-content:space-between; gap:.8rem; width:100%;
  text-align:left; min-height:88px; padding:1rem; border:1px solid ${({ theme }) => theme.border};
  border-radius:${({ theme }) => theme.radius.lg}; background:${({ theme }) => theme.surface};
  color:${({ theme }) => theme.text}; box-shadow:${({ theme }) => theme.shadow};
  transition:border-color ${motion.fast}ms ease, transform ${motion.fast}ms ease;
  &:active { transform:scale(.985); }
  &:hover { border-color:${({ theme }) => theme.accentStrong}; }
`
const TileBody = styled.div`
  min-width:0; strong { display:block; font-size:1.05rem; overflow-wrap:anywhere; }
`
const Chevron = styled.span`flex:none; color:${({ theme }) => theme.accentStrong}; font-size:1.4rem;`
const Form = styled.form`display:grid; gap:.65rem; label { font-weight:650; } h2 { margin:0; font-size:1.1rem; }`
const Actions = styled.div`display:flex; gap:.5rem; flex-wrap:wrap;`

export function RoutinesPage({route,navigate,onBack}:{route:Extract<Route,{page:'routines'}>;navigate:(route:Route)=>void;onBack:()=>void}) {
  const [name, setName] = useState('')
  const creating=route.creating===true
  const selectedId=route.routineId
  const routines = useAppStore(state => state.routines)
  const addRoutine = useAppStore(state => state.addRoutine)
  const activeId = routines.some(routine => routine.id === selectedId) ? selectedId : null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || routines.length >= MAX_ROUTINES) return
    const before = new Set(useAppStore.getState().routines.map(routine => routine.id))
    addRoutine(trimmed)
    const created = useAppStore.getState().routines.find(routine => !before.has(routine.id))
    if (created) { navigate({page:'routines',routineId:created.id,section:'exercises'}); setName('') }
  }
  if (activeId) return <MotionPanel key={activeId}><RoutineEditor id={activeId} route={route} navigate={navigate} onBack={onBack} /></MotionPanel>
  return <Stack>
    <BackButton destination={creating||selectedId?"Mis rutinas":"Entrenar"} onClick={creating||selectedId?onBack:()=>navigate({page:'training'})}/>
    <Heading>
      <div><h1>Mis rutinas</h1><Note>{routines.length} {routines.length === 1 ? 'rutina' : 'rutinas'}</Note></div>
      <Button variant="primary" disabled={routines.length >= MAX_ROUTINES} onClick={() => navigate(creating?{page:'routines'}:{page:'routines',creating:true})}
        aria-expanded={creating}>+ Nueva rutina</Button>
    </Heading>
    <Collapse open={creating}><Surface><Form onSubmit={submit}>
      <h2>Crear rutina</h2>
      <label htmlFor="new-routine-name">Nombre</label>
      <TextField id="new-routine-name" autoFocus placeholder="Ej. Tren superior" maxLength={MAX_NAME_LENGTH} value={name} onChange={event => setName(event.target.value)} />
      <Actions><Button variant="primary" type="submit" disabled={!name.trim() || routines.length >= MAX_ROUTINES}>Crear y editar</Button>
        <Button onClick={() => { onBack(); setName('') }}>Cancelar</Button></Actions>
    </Form></Surface></Collapse>
    {!routines.length && !creating && <Surface>
      <h2>Aún no tienes rutinas</h2><Note>Crea tu primera rutina y añade los ejercicios que quieras realizar.</Note>
      <Button variant="primary" onClick={() => navigate({page:'routines',creating:true})}>Crear mi primera rutina</Button>
    </Surface>}
    <List aria-label="Mis rutinas">{routines.map(routine => {
      const blocks = routine.blocks?.filter(block => block.entryIds.length >= 2).length ?? 0
      const sets = routine.entries.reduce((total, entry) => total + entry.sets, 0)
      return <Tile key={routine.id} onClick={() => { navigate({page:'routines',routineId:routine.id,section:'exercises'}) }} aria-label={'Editar ' + routine.name}>
        <TileBody><strong>{routine.name}</strong>
          <Note>{routine.entries.length} ejercicios · {sets} series{blocks ? ' · ' + blocks + (blocks === 1 ? ' bloque' : ' bloques') : ''}</Note>
        </TileBody><Chevron aria-hidden="true">›</Chevron>
      </Tile>
    })}</List>
  </Stack>
}
