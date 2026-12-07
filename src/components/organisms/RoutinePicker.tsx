import { useState } from 'react'
import styled from 'styled-components'
import { getRoutineProgress } from '../../model'
import { useAppStore } from '../../store'
import { Collapse } from '../atoms/MotionPanel'
import { motion } from '../../motion'
import { Icon } from '../atoms/Icon'
import { ProgressBar } from '../atoms/ProgressBar'

const Shell = styled.div`display:grid; gap:.45rem; min-width:0;`
const Caption = styled.div`font-size:.8rem; color:${({theme})=>theme.muted}; font-weight:650;`
const Tile = styled.button<{ $active?:boolean }>`
  display:flex; align-items:center; gap:.75rem; width:100%; min-width:0; text-align:left; min-height:62px; padding:.7rem .8rem;
  border:1px solid ${({theme,$active})=>$active?theme.accentStrong:theme.border}; border-radius:${({theme})=>theme.radius.md};
  background:${({theme})=>theme.surface}; color:${({theme})=>theme.text};
  transition:border-color ${motion.fast}ms ease,transform ${motion.fast}ms ease;
  &:active { transform:scale(.99); }
  &:hover { border-color:${({theme})=>theme.accentStrong}; }
  svg { flex:none; }
`
const Body = styled.span`display:grid; gap:.22rem; flex:1; min-width:0; overflow-wrap:anywhere; strong { line-height:1.25; }`
const Detail = styled.span`font-size:.8rem; color:${({theme})=>theme.muted};`
const Options = styled.div`display:grid; gap:.4rem; max-height: min(50dvh, 360px); overflow:auto; padding:.2rem;`
const Percent = styled.strong`color:${({theme})=>theme.success}; font-variant-numeric:tabular-nums; flex:none;`
export function RoutinePicker({ activeId, onSelect }: { activeId: string; onSelect: (id: string) => void }) {
  const [open,setOpen] = useState(false)
  const routines = useAppStore(state=>state.routines)
  const completed = useAppStore(state=>state.completed)
  const active = routines.find(routine=>routine.id===activeId)
  const progress = active ? getRoutineProgress(active,completed) : null
  const mode = (routine: typeof routines[number]) => routine.grouped && routine.blocks?.some(block=>block.entryIds.length>=2) ? 'Por bloques' : 'Individual'
  return <Shell>
    <Caption>Rutina seleccionada</Caption>
    <Tile $active={Boolean(active)} aria-expanded={open} aria-controls="routine-options" onClick={()=>setOpen(value=>!value)}>
      <Icon name="training" width="26" height="26"/><Body><strong>{active?.name ?? 'Elegir rutina'}</strong>
      {active && progress && <Detail>{mode(active)} · {progress.done}/{progress.total} series</Detail>}</Body>
      {progress && <Percent>{progress.percent}%</Percent>}
      <Icon name="chevron" style={{transform:open?'rotate(180deg)':undefined,transition:'transform '+motion.normal+'ms '+motion.ease}}/>
    </Tile>
    <Collapse open={open} id="routine-options"><Options aria-label="Seleccionar rutina">
      {routines.map(routine=>{
        const p = getRoutineProgress(routine,completed)
        return <Tile key={routine.id} $active={routine.id===activeId} aria-pressed={routine.id===activeId} onClick={()=>{if(routine.id!==activeId)onSelect(routine.id);setOpen(false)}}>
          <Body><strong>{routine.name}</strong><Detail>{mode(routine)} · {p.done}/{p.total} series</Detail><ProgressBar value={p.percent} label={'Avance de '+routine.name}/></Body>
          <Percent>{p.percent}%</Percent>{routine.id===activeId && <Icon name="check"/>}
        </Tile>
      })}
      {active && <Tile onClick={()=>{onSelect(active.id);setOpen(false)}}>Plegar rutina <Icon name="chevron" style={{marginLeft:'auto'}}/></Tile>}
    </Options></Collapse>
  </Shell>
}
