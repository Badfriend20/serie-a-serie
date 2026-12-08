import { useRef, useState, useSyncExternalStore } from 'react'
import styled from 'styled-components'
import { useAppStore } from '../../store'
import { KG_PER_LB, MAX_WEIGHT_KG } from '../../config'
import { Collapse } from '../atoms/MotionPanel'
import { motion } from '../../motion'
import { Icon } from '../atoms/Icon'
import { useFeedback } from '../../useFeedback'
import { FeedbackToast } from './FeedbackToast'
import { ToggleSwitch } from '../atoms/ToggleSwitch'
import { readWeightUnit, saveUiState, subscribeUiState } from '../../uiState'

const Shell = styled.div`border-radius:10px; padding:.1rem .55rem; background:${({theme})=>theme.elevated};`
const Disclosure = styled.button`
  display:flex; align-items:center; justify-content:space-between; gap:.5rem; width:100%;
  min-height:44px; padding:.1rem 0; border:0; background:transparent; color:${({ theme }) => theme.text}; text-align:left;
`
const Label = styled.span`color:${({ theme }) => theme.muted}; font-size:.85rem; font-weight:650;`
const Summary = styled.span`font-size:.85rem; font-weight:650; font-variant-numeric:tabular-nums; overflow-wrap:anywhere;`
const WeightLabel = styled.span`display:flex; align-items:center; gap:.4rem; min-width:0; flex-wrap:wrap;`
const Arrow = styled.span`flex:none; color:${({ theme }) => theme.muted}; font-size:1.1rem; line-height:1;`
const Fields = styled.div`display:flex; flex-wrap:wrap; align-items:center; gap:.4rem .65rem; padding:.35rem 0 .2rem;`
const Input = styled.input`width:82px; min-height:40px; padding:.35rem .45rem; background:${({ theme }) => theme.surface}; color:${({ theme }) => theme.text}; border:1px solid ${({ theme }) => theme.border}; border-radius:9px; font-variant-numeric:tabular-nums;`
const Converted = styled.span`color:${({ theme }) => theme.muted}; font-size:.8rem; font-variant-numeric:tabular-nums; white-space:nowrap;`

const display = (value: number | null) => value === null ? '' : String(Math.round(value * 100) / 100)

export function ExerciseWeight({ entryId, exerciseName }: { entryId: string; exerciseName: string }) {
  const weight = useAppStore(state => state.weightsKg[entryId] ?? null)
  const setWeightKg = useAppStore(state => state.setWeightKg)
  const [expanded, setExpanded] = useState(false)
  const unit = useSyncExternalStore(subscribeUiState,readWeightUnit)
  const [editing, setEditing] = useState<string | null>(null)
  const feedback = useFeedback()
  const before = useRef<number|null>(null)
  const change = (value: string) => {
    setEditing(value)
    if (value === '') { setWeightKg(entryId, null); return }
    const number = Number(value)
    if (Number.isFinite(number) && number >= 0) setWeightKg(entryId, unit === 'kg' ? number : number * KG_PER_LB)
  }
  return (
    <Shell>
      <Disclosure type="button" aria-expanded={expanded} aria-controls={`weight-fields-${entryId}`}
        aria-label={`${expanded ? 'Ocultar' : 'Mostrar'} peso de ${exerciseName}`}
        onClick={() => { setExpanded(!expanded); setEditing(null) }}>
        <WeightLabel><Icon name="weight" width="18" height="18"/>
        {(expanded || weight === null) && <Label>{weight===null?'Agregar peso':'Peso'}</Label>}
        {!expanded && weight !== null && <><Summary>{display(unit==='lb'?weight/KG_PER_LB:weight)} {unit}</Summary><Label>· {display(unit==='lb'?weight:weight/KG_PER_LB)} {unit==='lb'?'kg':'lb'}</Label></>}
        </WeightLabel><Arrow><Icon name={expanded?'chevron':'edit'} width="18" height="18" style={{transform:expanded?'rotate(180deg)':undefined,transition:'transform '+motion.normal+'ms '+motion.ease}}/></Arrow>
      </Disclosure>
      <Collapse open={expanded} id={`weight-fields-${entryId}`}><Fields>
        <Input type="number" min="0" max={unit === 'kg' ? MAX_WEIGHT_KG : Math.round(MAX_WEIGHT_KG / KG_PER_LB * 100) / 100} step="any" inputMode="decimal"
          placeholder="—" aria-label={`Peso de ${exerciseName} en ${unit === 'kg' ? 'kilogramos' : 'libras'}`}
          value={editing ?? display(weight === null ? null : unit === 'kg' ? weight : weight / KG_PER_LB)}
          onFocus={()=>{before.current=weight}} onChange={event => change(event.target.value)} onBlur={() => { setEditing(null); if(before.current!== (useAppStore.getState().weightsKg[entryId]??null)) feedback.show('Peso guardado') }} />
        <ToggleSwitch left="kg" right="lb" checked={unit === 'lb'}
          label={`Unidad de peso de ${exerciseName}`}
          onChange={isLb => {
            const next = isLb ? 'lb' : 'kg'
            saveUiState('weightUnit', next)
            setEditing(null)
          }} />
        {weight !== null && <Converted>≈ {display(unit === 'kg' ? weight / KG_PER_LB : weight)} {unit === 'kg' ? 'lb' : 'kg'}</Converted>}
      </Fields></Collapse>
      <FeedbackToast message={feedback.message}/>
    </Shell>
  )
}
