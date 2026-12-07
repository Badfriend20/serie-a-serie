import { useEffect, useState } from 'react'
import styled from 'styled-components'
import { DEFAULT_REST_SECONDS, MAX_NAME_LENGTH, MIN_REST_SECONDS, MAX_REST_SECONDS } from '../../config'
import type { RoutineBlock, BlockRestMode } from '../../model'
import { useAppStore } from '../../store'
import { useConfirm } from '../atoms/ConfirmDialog'
import { Button } from '../atoms/Button'
import { TextField } from '../atoms/TextField'

const Panel = styled.div`
  display:grid; gap:.65rem; margin-top:1rem; padding:.8rem;
  border:1px solid ${({ theme }) => theme.border}; border-radius:12px;
`
const Field = styled.label`display:grid; gap:.3rem; color:${({ theme }) => theme.muted}; font-size:.85rem;`
const Select = styled.select`
  min-height:44px; padding:.5rem; background:${({ theme }) => theme.elevated};
  color:${({ theme }) => theme.text}; border:1px solid ${({ theme }) => theme.border}; border-radius:10px;
`

export function RoutineBlockSettings({ routineId, block }: { routineId: string; block: RoutineBlock }) {
  const confirm = useConfirm()
  const updateBlock = useAppStore(state => state.updateBlock)
  const removeBlock = useAppStore(state => state.removeBlock)
  const [name, setName] = useState(block.name)
  const [rest, setRest] = useState(block.restSeconds === undefined ? '' : String(block.restSeconds))
  useEffect(() => setName(block.name), [block.name])
  useEffect(() => setRest(block.restSeconds === undefined ? '' : String(block.restSeconds)), [block.restSeconds])
  return <Panel>
    <Field>Nombre del bloque
      <TextField value={name} maxLength={MAX_NAME_LENGTH} onChange={event => setName(event.target.value)} onBlur={() => {
        if (name.trim()) updateBlock(routineId, block.id, { name: name.trim() })
        else setName(block.name)
      }} />
    </Field>
    <Field>Descanso del bloque
      <Select value={block.restMode} onChange={event => updateBlock(routineId, block.id, { restMode: event.target.value as BlockRestMode })}>
        <option value="round">Después de cada ronda</option>
        <option value="each">Después de cada serie (descanso individual)</option>
        <option value="none">Sin temporizador automático</option>
      </Select>
    </Field>
    {block.restMode === 'round' && <Field>Segundos por ronda (vacío: {DEFAULT_REST_SECONDS})
      <TextField type="number" min={MIN_REST_SECONDS} max={MAX_REST_SECONDS} step="1" inputMode="numeric" value={rest}
        placeholder={String(DEFAULT_REST_SECONDS)} onChange={event => setRest(event.target.value)} onBlur={() => {
          const seconds = Number(rest)
          if (!rest.trim()) updateBlock(routineId, block.id, { restSeconds: undefined })
          else if (Number.isInteger(seconds) && seconds >= MIN_REST_SECONDS && seconds <= MAX_REST_SECONDS) updateBlock(routineId, block.id, { restSeconds: seconds })
          else setRest(block.restSeconds === undefined ? '' : String(block.restSeconds))
        }} />
    </Field>}
    <Field as="div">{block.entryIds.length} ejercicios · {block.entryIds.length < 2 ? 'Asigna al menos dos para activar el bloque.' : 'Alterna las series de sus integrantes.'}</Field>
    <Button size="small" variant="danger" onClick={async () => {
      if (await confirm({title:'Eliminar bloque',message:'Los ejercicios, series y pesos se conservarán.',action:'Desagrupar'})) removeBlock(routineId, block.id)
    }}>Desagrupar y eliminar bloque</Button>
  </Panel>
}
