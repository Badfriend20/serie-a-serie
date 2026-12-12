import { useState } from 'react'
import styled from 'styled-components'
import { Collapse } from '../atoms/MotionPanel'
import { ToggleSwitch } from '../atoms/ToggleSwitch'
import { Icon } from '../atoms/Icon'
import { motion } from '../../motion'
import type { useRestTimer } from '../../useRestTimer'

type Timer=ReturnType<typeof useRestTimer>
const Shell=styled.section`
  margin-top:.8rem; border:1px solid ${({theme})=>theme.border}; border-radius:${({theme})=>theme.radius.md};
  background:${({theme})=>theme.surface}; min-width:0;
`
const Header=styled.button`
  display:flex; align-items:center; gap:.55rem; width:100%; min-height:48px; padding:.65rem .75rem;
  background:transparent; border:0; text-align:left; color:${({theme})=>theme.text}; border-radius:${({theme})=>theme.radius.md};
  >span {flex:1; min-width:0; display:grid; gap:.1rem; overflow-wrap:anywhere;}
  strong {font-size:.9rem;} small {font-size:.75rem;color:${({theme})=>theme.muted};font-weight:500;}
`
const Body=styled.div`display:grid; padding:0 .75rem .4rem; min-width:0;`
const Option=styled.div`
  display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:.4rem .65rem; padding:.65rem 0;
  border-top:1px solid ${({theme})=>theme.border}; min-width:0;
  >div {flex:1 1 100px; min-width:0; display:grid; gap:.12rem; overflow-wrap:anywhere;}
  strong {font-size:.84rem;} small {color:${({theme})=>theme.muted}; font-size:.75rem;}
  >button {margin-left:auto;}
`
const Notice=styled.p`margin:.15rem 0 .55rem; font-size:.78rem; color:${({theme})=>theme.muted}; overflow-wrap:anywhere;`
export function TrainingOptions({timer,grouped,hasBlocks,compact,showClock,showEstimate,expandRest,onExpandRest,onGrouped,onCompact,onShowClock,onShowEstimate}:{timer:Timer;grouped:boolean;hasBlocks:boolean;compact:boolean;showClock:boolean;showEstimate:boolean;expandRest:boolean;onExpandRest:(value:boolean)=>void;onShowEstimate:(value:boolean)=>void;onShowClock:(value:boolean)=>void;onGrouped:(value:boolean)=>void;onCompact:(value:boolean)=>void}){
  const [open,setOpen]=useState(false)
  return <Shell aria-label="Opciones de entrenamiento">
    <Header type="button" aria-expanded={open} aria-controls="training-options-panel" onClick={()=>setOpen(v=>!v)}>
      <Icon name="settings" width="20" height="20"/>
      <span><strong>Opciones</strong><small>{grouped&&hasBlocks?'Por bloques':'Individual'} · {compact?'Compacto':'Detallado'} · Descanso {timer.enabled?'sí':'no'}</small></span>
      <Icon name="chevron" width="18" height="18" style={{flexShrink:0,transform:open?'rotate(180deg)':undefined,transition:'transform '+motion.normal+'ms '+motion.ease}}/>
    </Header>
    <Collapse open={open} id="training-options-panel"><Body>
      <Option><div><strong>Mostrar cronómetro</strong><small>Ocultar el tiempo no detiene el registro.</small></div><ToggleSwitch left="No" right="Sí" checked={showClock} label="Mostrar tiempo de entrenamiento" onChange={onShowClock}/></Option>
      <Option><div><strong>Mostrar tiempo estimado</strong><small>Duración prevista y tiempo restante según tus series y descansos.</small></div><ToggleSwitch left="No" right="Sí" checked={showEstimate} label="Mostrar tiempo estimado" onChange={onShowEstimate}/></Option>
      <Option><div><strong>Temporizador de descanso</strong><small>Inicia el descanso automáticamente.</small></div><ToggleSwitch left="No" right="Sí" checked={timer.enabled} label="Temporizador de descanso" onChange={timer.toggle}/></Option>
      <Option><div><strong>Vista del descanso</strong><small>Abre el contador grande automáticamente o conserva la barra inferior.</small></div><ToggleSwitch left="Compacta" right="Focus" checked={expandRest} label="Vista expandida de descanso" onChange={onExpandRest}/></Option>
      <Option><div><strong>Notificaciones</strong><small>{!timer.alertsAvailable?'No disponibles en este navegador.':timer.enabled?'Avisos al terminar el descanso fuera de la app.':'Activa el temporizador para recibir avisos.'}</small></div><ToggleSwitch left="No" right="Sí" checked={timer.alertsEnabled} label="Notificaciones de descanso" disabled={timer.alertsPending||(!timer.alertsEnabled&&(!timer.alertsAvailable||!timer.enabled))} onChange={value=>void timer.setAlerts(value)}/></Option>
      {timer.alertMessage&&<Notice role="status">{timer.alertMessage}</Notice>}
      <Option><div><strong>Modalidad</strong><small>{hasBlocks?'Orden individual o alternado por rondas.':'Esta rutina no tiene bloques completos.'}</small></div><ToggleSwitch left="Individual" right="Bloques" checked={grouped&&hasBlocks} disabled={!hasBlocks} label="Entrenamiento por bloques" onChange={onGrouped}/></Option>
      <Option><div><strong>Visualización</strong><small>Reduce el espacio sin cambiar tus series.</small></div><ToggleSwitch left="Detallado" right="Compacto" checked={compact} label="Vista compacta de entrenamiento" onChange={onCompact}/></Option>
    </Body></Collapse>
  </Shell>
}
