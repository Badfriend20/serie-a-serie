import {useEffect,useRef,useState} from 'react'
import {HISTORY_KEY,planNavigation,readNavigationEntry,rootRoute,routeKey,parentRoute,trainingReturnRoute,isTrainingFocus,type Route} from './navigation'
import {readUiState,saveUiState} from './uiState'

const EXIT_WINDOW=2200
const installedAndroid=()=>/Android/i.test(navigator.userAgent)&&window.matchMedia('(display-mode: standalone)').matches
const entryState=(route:Route,guard=false,guarded=false)=>({...window.history.state,[HISTORY_KEY]:{version:1,route,guard,guarded}})
export function useNavigation(){
  const [route,setRoute]=useState<Route>(()=>readNavigationEntry(window.history.state)?.route??rootRoute)
  const [exitNotice,setExitNotice]=useState(false)
  const rememberedFocus=useRef(readUiState('trainingFocused')==='true')
  const rememberFocus=(value:boolean)=>{rememberedFocus.current=value;saveUiState('trainingFocused',String(value))}
  const routeRef=useRef(route)
  const pending=useRef<{replace:Route|null;push:Route[]}|null>(null)
  const exitTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
  const guarded=useRef(false)
  const clearNotice=()=>{
    if(exitTimer.current!==null){clearTimeout(exitTimer.current);exitTimer.current=null}
    setExitNotice(false)
  }
  const commit=(next:Route,scroll=true)=>{
    const changed=routeKey(next)!==routeKey(routeRef.current)
    routeRef.current=next;setRoute(next);saveUiState('page',next.page)
    if(next.page==='training')rememberFocus(isTrainingFocus(next))
    if(scroll&&changed)window.scrollTo(0,0)
  }
  const restoreRoot=()=>{
    // Only add an exit guard in an installed Android PWA after real interaction.
    if(!installedAndroid()||routeRef.current.page!=='training'||isTrainingFocus(routeRef.current)||pending.current)return
    const existing=readNavigationEntry(window.history.state)
    if(existing?.guard){
      window.history.pushState(entryState(rootRoute,false,true), '')
      guarded.current=true;clearNotice()
    }else if(!guarded.current){
      window.history.replaceState(entryState(rootRoute,true,true),'')
      window.history.pushState(entryState(rootRoute,false,true),'')
      guarded.current=true
    }
  }
  const apply=(replace:Route|null,push:Route[],fallback:Route)=>{
    if(replace)window.history.replaceState(entryState(replace,false,guarded.current),'')
    for(const next of push)window.history.pushState(entryState(next,false,guarded.current),'')
    const next=push[push.length-1]??replace??fallback
    // Inline editor panels should not jump to the top when expanded/collapsed.
    const before=routeRef.current
    const inline=(r:Route)=>r.page==='exercises'&&!!r.editId||r.page==='routines'&&(r.creating||r.detail?.kind==='entry'||r.detail?.kind==='add'||r.detail?.kind==='order'||r.detail?.kind==='block-order')
    commit(next,!(inline(before)||inline(next))||before.page!==next.page)
  }
  useEffect(()=>{
    const existing=readNavigationEntry(window.history.state)
    if(!existing)window.history.replaceState(entryState(rootRoute),'')
    // An existing root history entry may already have a guard from before reload.
    guarded.current=existing?.guarded===true
    if(!existing&&rememberedFocus.current){const next=trainingReturnRoute(true);window.history.pushState(entryState(next),'');commit(next)}
    else if(existing&&existing.route.page==='training')rememberFocus(isTrainingFocus(existing.route))
    const onInteraction=(event:Event)=>{if(event.isTrusted)restoreRoot()}
    const onPop=(event:PopStateEvent)=>{
      const target=readNavigationEntry(event.state)
      const planned=pending.current;pending.current=null
      clearNotice()
      if(planned&&target&&!target.guard){guarded.current=target.guarded===true;apply(planned.replace,planned.push,target.route);return}
      if(!target){commit(rootRoute);return}
      guarded.current=target.guarded===true
      if(!target.guard&&target.route.page==='training'&&!isTrainingFocus(target.route)&&routeRef.current.page!=='training'&&rememberedFocus.current){
        const next=trainingReturnRoute(true);window.history.pushState(entryState(next,false,guarded.current),'');commit(next);return
      }
      commit(target.route,!(routeRef.current.page===target.route.page&&
        ((routeRef.current.page==='routines'&&target.route.page==='routines'&&routeRef.current.routineId===target.route.routineId&&routeRef.current.section===target.route.section&&routeRef.current.detail?.kind!=='block'&&routeRef.current.detail?.kind!=='block-new')||target.route.page==='exercises')))
      if(target.guard&&installedAndroid()){
        // Leave the guard as the current entry: the second Back is the platform's
        // normal exit/back action, not window.close() or another history trap.
        guarded.current=true;setExitNotice(true)
        exitTimer.current=setTimeout(()=>{
          exitTimer.current=null;setExitNotice(false)
          if(document.visibilityState==='visible'&&readNavigationEntry(window.history.state)?.guard)restoreRoot()
        },EXIT_WINDOW)
      }
    }
    const onPageHide=()=>{if(exitTimer.current!==null){clearTimeout(exitTimer.current);exitTimer.current=null}}
    const previousScrollRestoration=window.history.scrollRestoration
    window.history.scrollRestoration='manual'
    window.addEventListener('popstate',onPop)
    window.addEventListener('click',onInteraction,true)
    window.addEventListener('keydown',onInteraction,true)
    window.addEventListener('pagehide',onPageHide)
    return ()=>{window.removeEventListener('popstate',onPop);window.removeEventListener('click',onInteraction,true);window.removeEventListener('keydown',onInteraction,true);window.removeEventListener('pagehide',onPageHide);onPageHide();window.history.scrollRestoration=previousScrollRestoration}
  },[])
  const navigate=(next:Route)=>{
    if(pending.current)return
    restoreRoot()
    clearNotice()
    const plan=planNavigation(routeRef.current,next)
    if(plan.back){pending.current={replace:plan.replace,push:plan.push};window.history.go(-plan.back)}
    else apply(plan.replace,plan.push,routeRef.current)
  }
  const back=()=>{const parent=parentRoute(routeRef.current);if(parent)navigate(parent.page==='training'&&routeRef.current.page!=='training'?trainingReturnRoute(rememberedFocus.current):parent)}
  const returnToTraining=()=>navigate(trainingReturnRoute(rememberedFocus.current))
  const setTrainingFocus=(focused:boolean)=>{if(routeRef.current.page==='training')navigate(trainingReturnRoute(focused));else rememberFocus(focused)}
  return {route,navigate,back,exitNotice,returnToTraining,setTrainingFocus}
}
