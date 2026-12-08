import { useState, type FormEvent } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../../store'
import { getBlockSelection, getTrainingGroups, type Routine, type RoutineBlock, type BlockRestMode } from '../../model'
import { DEFAULT_REST_SECONDS, MAX_ENTRIES_PER_ROUTINE, MAX_NAME_LENGTH, MAX_REST_SECONDS, MIN_REST_SECONDS } from '../../config'
import { MotionPanel } from '../atoms/MotionPanel'
import { useReorderMotion } from '../../useReorderMotion'
import { motion } from '../../motion'
import { useConfirm } from '../atoms/ConfirmDialog'
import type { RoutineDetail } from '../../navigation'
import { BackButton } from '../atoms/BackButton'
import { Button } from '../atoms/Button'
import { ToggleSwitch } from '../atoms/ToggleSwitch'
import { cleanExerciseName, targetLabel } from '../../workout'
import { TextField } from '../atoms/TextField'
import { EditorStack, EditorNote, EditorActions, EditorHeading, EditorPanel, EditorField, EditorSelect,
  EditorRow, EditorRowBody, EditorIndex, EditorBadge } from '../molecules/routineEditorStyles'

const Form = styled.form`display:grid; grid-template-columns:minmax(0,1fr); gap:.85rem; min-width:0;`
const Choices = styled.div`display:grid; grid-template-columns:minmax(0,1fr); gap:.4rem; min-width:0; width:100%;`
const Choice = styled.label`
  display:grid; grid-template-columns:24px minmax(0,1fr); align-items:center; gap:.65rem; padding:.65rem; min-height:56px; width:100%; min-width:0;
  border:1px solid ${({ theme }) => theme.border}; border-radius:${({ theme }) => theme.radius.sm};
  cursor:pointer; overflow-wrap:anywhere; transition:background ${motion.fast}ms ease,border-color ${motion.fast}ms ease;
  input { margin:0; width:22px; height:22px; justify-self:center; accent-color:${({ theme }) => theme.accentStrong}; }
  &:has(input:checked) { border-color:${({ theme }) => theme.accentStrong}; background:${({ theme }) => theme.elevated}; }
`
const ChoiceBody = styled.span`display:grid; grid-template-columns:minmax(0,1fr); gap:.15rem; min-width:0; strong {font-size:.88rem; overflow-wrap:anywhere;} small {color:${({theme})=>theme.muted}; font-size:.75rem; overflow-wrap:anywhere;}`
const ErrorText = styled.p`margin:0; color:${({ theme }) => theme.danger}; font-size:.88rem;`

function BlockForm({ routine, block, onClose }: { routine: Routine; block?: RoutineBlock; onClose: () => void }) {
  const exercises = useAppStore(state => state.exercises)
  const saveBlock = useAppStore(state => state.saveBlock)
  const {available,occupied,initialSelected}=getBlockSelection(routine,block?.id)
  const suggestedName = () => {
    let number = 1
    while (routine.blocks?.some(item => item.name === 'Bloque ' + number)) number++
    return 'Bloque ' + number
  }
  const [name, setName] = useState(block?.name ?? suggestedName)
  const [selected, setSelected] = useState<string[]>(()=>initialSelected)
  const [restMode, setRestMode] = useState<BlockRestMode>(block?.restMode ?? 'round')
  const [rest, setRest] = useState(block?.restSeconds === undefined ? '' : String(block.restSeconds))
  const [error, setError] = useState('')
  const seconds = rest.trim() ? Number(rest) : undefined
  const validRest = seconds === undefined || Number.isInteger(seconds) && seconds >= MIN_REST_SECONDS && seconds <= MAX_REST_SECONDS
  const valid = Boolean(name.trim()) && (Boolean(block) || selected.length >= 2) && (restMode !== 'round' || validRest)
  const toggle = (entryId: string) => setSelected(current => current.includes(entryId) ? current.filter(id => id !== entryId) : [...current, entryId])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    const before = useAppStore.getState().routines.find(item => item.id === routine.id)
    saveBlock(routine.id, block?.id ?? null, {
      name, entryIds: selected, restMode,
      restSeconds: restMode === 'round' ? seconds : block?.restSeconds
    })
    const after = useAppStore.getState().routines.find(item => item.id === routine.id)
    if (before !== after) onClose()
    else setError('No se pudo guardar. Comprueba los ejercicios seleccionados.')
  }
  return <EditorPanel>
    <EditorHeading><h3>{block ? 'Editar bloque' : 'Crear bloque'}</h3><Button size="small" variant="quiet" onClick={onClose}>Cancelar</Button></EditorHeading>
    <Form onSubmit={submit}>
      <EditorField>Nombre del bloque<TextField maxLength={MAX_NAME_LENGTH} value={name} onChange={event => setName(event.target.value)} /></EditorField>
      <div><strong>1. Elige los ejercicios</strong><EditorNote>{selected.length} seleccionados. Se necesitan dos para alternar las series.</EditorNote></div>
      {available.length > 0 ? <Choices role="group" aria-label="Ejercicios del bloque">{available.map(entry => <Choice key={entry.id}>
        <input type="checkbox" checked={selected.includes(entry.id)} onChange={() => toggle(entry.id)} />
        <ChoiceBody><strong>{cleanExerciseName(exercises.find(item=>item.id===entry.exerciseId)?.name??'Ejercicio eliminado')}</strong>
          <small>Ejercicio {routine.entries.indexOf(entry)+1} · {entry.sets} series{entry.target?' × '+targetLabel(entry.target):''}</small></ChoiceBody>
      </Choice>)}</Choices> : <EditorNote>No hay ejercicios disponibles. Agrega ejercicios a la rutina o retíralos de otro bloque.</EditorNote>}
      {occupied.size > 0 && <EditorNote>Los ejercicios de otros bloques no aparecen. Para mover uno, retíralo de su bloque actual primero.</EditorNote>}
      <div><strong>2. Configura el descanso</strong></div>
      <EditorField>Cuándo descansar<EditorSelect value={restMode} onChange={event => setRestMode(event.target.value as BlockRestMode)}>
        <option value="round">Después de completar una ronda</option>
        <option value="each">Después de cada serie</option>
        <option value="none">Sin descanso automático</option>
      </EditorSelect></EditorField>
      {restMode === 'round' ? <EditorField>Descanso por ronda (segundos)<TextField type="number" min={MIN_REST_SECONDS} max={MAX_REST_SECONDS} step="1" inputMode="numeric"
        value={rest} placeholder={String(DEFAULT_REST_SECONDS)} onChange={event => setRest(event.target.value)} />
        <EditorNote>Si lo dejas vacío, se usan {DEFAULT_REST_SECONDS} segundos.</EditorNote></EditorField>
        : <EditorNote>{restMode === 'each' ? 'Cada ejercicio usa su propio tiempo de descanso.' : 'El temporizador no se inicia automáticamente en este bloque.'}</EditorNote>}
      {block && selected.length < 2 && <EditorNote>El bloque quedará incompleto y sus ejercicios se entrenarán individualmente hasta tener dos integrantes.</EditorNote>}
      {error && <ErrorText role="alert">{error}</ErrorText>}
      <Button variant="primary" type="submit" disabled={!valid}>{block ? 'Guardar cambios del bloque' : 'Crear bloque'}</Button>
    </Form>
  </EditorPanel>
}

export function RoutineBlocksEditor({routine,detail,onDetail,onBack}:{routine:Routine;detail?:RoutineDetail;onDetail:(detail?:RoutineDetail)=>void;onBack:()=>void}) {
  const confirm = useConfirm()
  const reorder = useReorderMotion()
  const exercises = useAppStore(state => state.exercises)
  const { setGrouped, removeBlock, moveGroup } = useAppStore.getState()
  const editing=detail?.kind==='block'?detail.id:detail?.kind==='block-new'?'new':null
  const ordering=detail?.kind==='block-order'
  const blocks = routine.blocks ?? []
  const groups = getTrainingGroups(routine, true)
  const ready = blocks.filter(block => block.entryIds.length >= 2).length
  const availableCount = routine.entries.filter(entry => !blocks.some(block => block.entryIds.includes(entry.id))).length
  const canCreate = availableCount >= 2 && blocks.length < MAX_ENTRIES_PER_ROUTINE
  const nameFor = (exerciseId: string) => exercises.find(item => item.id === exerciseId)?.name ?? 'Ejercicio eliminado'
  const active = blocks.find(block => block.id === editing)
  if (editing === 'new' || active) return <MotionPanel key="block-form"><EditorStack>
    <BackButton destination="bloques" onClick={onBack}/>
    <BlockForm key={editing} routine={routine} block={active} onClose={onBack} />
  </EditorStack></MotionPanel>
  return <MotionPanel key="block-list"><EditorStack>
    <EditorHeading><h2>Bloques</h2><Button variant="primary" disabled={!canCreate} onClick={() => onDetail({kind:'block-new'})}>+ Crear bloque</Button></EditorHeading>
    <EditorNote>Un bloque permite alternar series de varios ejercicios, en lugar de terminar todas las series de uno antes de pasar al siguiente.</EditorNote>
    <EditorPanel>
      <h3>Modalidad de entrenamiento</h3>
      <div><ToggleSwitch left="Individual" right="Bloques" checked={routine.grouped===true} disabled={!ready&&!routine.grouped} label="Entrenamiento por bloques" onChange={checked=>setGrouped(routine.id,checked)}/></div>
      <EditorNote>{routine.grouped && ready ? 'Al entrenar, se alternarán los ejercicios de cada bloque.' : 'Puedes configurar bloques sin cambiar tu entrenamiento individual.'} También puedes cambiar la modalidad desde Entrenar.</EditorNote>
    </EditorPanel>
    {!blocks.length && <EditorPanel><h3>No hay bloques todavía</h3><EditorNote>{canCreate ? 'Crea un bloque seleccionando dos o más ejercicios de esta rutina.' : 'Necesitas al menos dos ejercicios disponibles para crear un bloque.'}</EditorNote>
      {canCreate && <Button onClick={() => onDetail({kind:'block-new'})}>Crear mi primer bloque</Button>}</EditorPanel>}
    {blocks.map(block => {
      const members = routine.entries.filter(entry => block.entryIds.includes(entry.id))
      const rest = block.restMode === 'round' ? (block.restSeconds ?? DEFAULT_REST_SECONDS) + ' s por ronda' :
        block.restMode === 'each' ? 'Descanso por serie' : 'Sin descanso automático'
      return <EditorPanel key={block.id}>
        <EditorHeading><h3>{block.name}</h3><EditorBadge>{members.length} ejercicios</EditorBadge></EditorHeading>
        <EditorNote>{members.length < 2 ? 'Incompleto: necesita dos ejercicios para funcionar.' : rest}</EditorNote>
        {members.map((entry, index) => <EditorRow key={entry.id}><EditorIndex>{index + 1}</EditorIndex>
          <EditorRowBody><strong>{nameFor(entry.exerciseId)}</strong><EditorNote>{entry.sets} series</EditorNote></EditorRowBody></EditorRow>)}
        <EditorActions>
          <Button size="small" onClick={() => onDetail({kind:'block',id:block.id})}>Editar bloque</Button>
          <Button size="small" variant="danger" onClick={async () => {
            if (await confirm({title:'Desagrupar bloque',message:'Los ejercicios, pesos y series de «'+block.name+'» se conservarán.',action:'Desagrupar'})) removeBlock(routine.id, block.id)
          }}>Desagrupar</Button>
        </EditorActions>
      </EditorPanel>
    })}
    {blocks.length > 0 && !canCreate && <EditorNote>{availableCount < 2 ? 'No quedan dos ejercicios sin agrupar. Puedes editar los bloques actuales.' : 'Se alcanzó el límite de bloques.'}</EditorNote>}
    {ready > 0 && <EditorPanel ref={reorder.ref}>
      <EditorHeading><h3>Orden al entrenar por bloques</h3><Button size="small" onClick={() => onDetail(ordering?undefined:{kind:'block-order'})} aria-expanded={ordering}>{ordering ? 'Listo' : 'Reordenar'}</Button></EditorHeading>
      {ordering && <EditorNote>Mover un bloque mueve juntos sus ejercicios y también modifica el orden individual. No cambia series ni pesos.</EditorNote>}
      {groups.map((group, index) => <EditorRow key={group.block?.id ?? group.entries[0].id} data-motion-row={group.block?.id ?? group.entries[0].id}>
        <EditorIndex>{index + 1}</EditorIndex><EditorRowBody><strong>{group.entries.length >= 2 && group.block ? group.block.name : nameFor(group.entries[0].exerciseId)}</strong>
          <EditorNote>{group.entries.length >= 2 && group.block ? group.entries.length + ' ejercicios' : 'Individual'}</EditorNote></EditorRowBody>
        {ordering && <EditorActions>
          <Button size="small" aria-label={'Subir posición ' + (index + 1)} disabled={index === 0} onClick={() => reorder.move(()=>moveGroup(routine.id, group.entries[0].id, -1))}>↑</Button>
          <Button size="small" aria-label={'Bajar posición ' + (index + 1)} disabled={index === groups.length - 1} onClick={() => reorder.move(()=>moveGroup(routine.id, group.entries[0].id, 1))}>↓</Button>
        </EditorActions>}
      </EditorRow>)}
    </EditorPanel>}
  </EditorStack></MotionPanel>
}
