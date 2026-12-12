import { useState } from 'react'
import styled from 'styled-components'
import { usePwaUpdates } from '../../usePwaUpdates'
import { MotionPanel } from '../atoms/MotionPanel'
import { motion, dockIn } from '../../motion'
import { Icon } from '../atoms/Icon'
import { Button } from '../atoms/Button'
import { RoutinesPage } from '../../pages/RoutinesPage'
import { TrainingPage } from '../../pages/TrainingPage'
import { ExercisesPage } from '../../pages/ExercisesPage'
import { SettingsPage } from '../../pages/SettingsPage'
import { useNavigation } from '../../useNavigation'
import { isTrainingFocus, type Page } from '../../navigation'
import { BackButton } from '../atoms/BackButton'
import { FeedbackToast } from '../molecules/FeedbackToast'

const Frame = styled.div`
  max-width:820px; padding:1rem 1rem calc(var(--nav-bottom) + var(--rest-space, 0px) + 1.25rem); margin:auto;
  @media (min-width:1024px) { margin-left:max(220px, calc((100vw - 1040px)/2 + 220px)); margin-right:auto; padding:1.5rem 2rem calc(var(--rest-space, 0px) + 1.25rem); }
`
const Header = styled.header`padding:.4rem .15rem 1rem; display:flex; align-items:center; gap:.65rem;`
const Logo = styled.div`width:36px; height:36px; display:grid; place-items:center; background:${({ theme }) => theme.accent}; color:${({ theme }) => theme.onAccent}; border-radius:12px; font-weight:900;`
const Brand = styled.div`font-size:1.1rem; font-weight:800; letter-spacing:-.035em;`
const Nav = styled.nav`
  position:fixed; z-index:5; bottom:0; left:0; right:0; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:.1rem;
  min-height:var(--nav-bottom); padding:.45rem max(.25rem,env(safe-area-inset-right,0px)) calc(.45rem + env(safe-area-inset-bottom,0px)) max(.25rem,env(safe-area-inset-left,0px));
  background:${({theme})=>theme.surface}; border-top:1px solid ${({theme})=>theme.border}; box-shadow:${({theme})=>theme.raisedShadow};
  @media (min-width:1024px) { left:max(0px,calc((100vw - 1040px)/2)); top:0; bottom:0; right:auto; width:210px; grid-template-columns:1fr; grid-auto-rows:max-content; align-content:center; padding:1rem; border-top:0; border-right:1px solid ${({theme})=>theme.border}; box-shadow:none; }
`
const Tab = styled.button<{ $active: boolean }>`
  display:grid; justify-items:center; align-content:center; gap:.15rem; min-height:56px; min-width:0; padding:.15rem 0; border:0;
  font-size:clamp(.68rem,2.9vw,.8rem); font-weight:${({$active})=>$active?750:550}; white-space:nowrap;
  background:transparent; color:${({theme,$active})=>$active?theme.text:theme.muted};
  @media (min-width:1024px) { display:flex; justify-content:flex-start; gap:.6rem; font-size:.95rem; padding:.5rem; border-radius:14px; background:${({theme,$active})=>$active?theme.elevated:'transparent'}; }
`
const NavIcon = styled.span<{ $active:boolean }>`
  display:grid; place-items:center; width:56px; height:30px; border-radius:999px;
  color:${({theme,$active})=>$active?theme.onAccent:theme.muted}; background:${({theme,$active})=>$active?theme.accent:'transparent'};
  transition:background ${motion.fast}ms ease,color ${motion.fast}ms ease; svg { transition:transform ${motion.normal}ms ${motion.ease}; transform:scale(${({$active})=>$active?1.08:1}); }
`
const Toast = styled.div`animation:${dockIn} ${motion.normal}ms ${motion.ease}; position:fixed; z-index:7; bottom:calc(var(--nav-bottom) + var(--rest-space, 0px) + .75rem); left:50%; transform:translateX(-50%); width:min(95%,500px); padding:1rem; display:flex; align-items:center; justify-content:space-between; gap:1rem; background:${({ theme }) => theme.surface}; color:${({ theme }) => theme.text}; border:1px solid ${({ theme }) => theme.border}; border-radius:15px; box-shadow:${({ theme }) => theme.raisedShadow};`

export function AppShell() {
  const {route,navigate,back,exitNotice,returnToTraining,setTrainingFocus}=useNavigation()
  const page=route.page
  const focused=isTrainingFocus(route)
  const [trainingRevision,setTrainingRevision] = useState(0)
  const updates = usePwaUpdates()
  const [dismissed, setDismissed] = useState(false)
  const { hasUpdate, offlineReady, isBusy, status, message } = updates
  const showUpdate = hasUpdate && !dismissed
  return (
    <Frame>
      <Header hidden={focused}><Logo aria-hidden="true"><Icon name="check"/></Logo><Brand>Serie a serie</Brand></Header>
      <Nav aria-label="Secciones">
        {([['training', 'Entrenar'], ['routines', 'Rutinas'], ['exercises', 'Ejercicios'], ['settings', 'Ajustes']] as [Page, string][]).map(([value, label]) =>
          <Tab key={value} $active={page === value} aria-current={page === value ? 'page' : undefined} onClick={()=>{if(value!==page){if(value==='training')returnToTraining();else navigate({page:value})}}}><NavIcon $active={page === value}><Icon name={value}/></NavIcon><span>{label}</span></Tab>)}
      </Nav>
      <main>
        <MotionPanel hidden={page!=='training'}><TrainingPage visible={page==='training'} focused={focused} onFocusChange={setTrainingFocus} key={trainingRevision} onCreateRoutine={()=>navigate({page:'routines'})}/></MotionPanel>
        {page==='routines'&&<MotionPanel key="routines"><RoutinesPage route={route} navigate={navigate} onBack={back}/></MotionPanel>}
        {page==='exercises'&&<MotionPanel key="exercises"><ExercisesPage editId={route.editId} onEdit={id=>navigate({page:'exercises',...(id?{editId:id}:{})})} onBack={back}/></MotionPanel>}
        {page==='settings'&&<MotionPanel key="settings"><div style={{marginBottom:'.85rem'}}><BackButton destination="Entrenar" onClick={back}/></div><SettingsPage updates={updates} onImported={()=>{setTrainingFocus(false);setTrainingRevision(value=>value+1)}}/></MotionPanel>}
      </main>
      <FeedbackToast info message={exitNotice?'Pulsa Atrás nuevamente para salir.':''}/>
      {(showUpdate || (!hasUpdate && offlineReady)) && <Toast role="status">
        <span>{showUpdate ? status === 'error' ? message : 'Hay una versión nueva disponible.' : 'Lista para usar sin conexión.'}</span>
        <Button size="small" variant="primary" disabled={isBusy} onClick={() => {
          if (showUpdate) void updates.apply()
          else updates.dismissOffline()
        }}>{showUpdate ? status === 'applying' ? 'Actualizando…' : 'Actualizar' : 'Entendido'}</Button>
        {showUpdate && <Button size="small" variant="quiet" disabled={isBusy} aria-label="Cerrar aviso" onClick={() => setDismissed(true)}>×</Button>}
      </Toast>}
    </Frame>
  )
}
