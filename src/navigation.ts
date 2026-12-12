export type Page='training'|'routines'|'exercises'|'settings'
export type Section='exercises'|'blocks'|'settings'
export type RoutineDetail={kind:'block'|'entry';id:string}|{kind:'add'|'order'|'block-new'|'block-order'}
export type Route={page:'training';focused?:boolean}|{page:'settings'}|{page:'exercises';editId?:string}|{page:'routines';creating?:boolean;routineId?:string;section?:Section;detail?:RoutineDetail}
export const rootRoute:Route={page:'training'}
export const focusedTrainingRoute:Route={page:'training',focused:true}
export function trainingReturnRoute(focused:boolean):Route{return focused?focusedTrainingRoute:rootRoute}
export function isTrainingFocus(route:Route):boolean{return route.page==='training'&&route.focused===true}
export function routeDepth(route:Route):number{
  if(route.page==='training')return route.focused?1:0
  if(route.page==='exercises')return route.editId?2:1
  if(route.page==='routines')return route.routineId?(route.detail?3:2):route.creating?2:1
  return 1
}
export function parentRoute(route:Route):Route|null{
  if(route.page==='training')return route.focused?rootRoute:null
  if(route.page==='routines'&&route.routineId&&route.detail)return {page:'routines',routineId:route.routineId,section:route.section??'exercises'}
  if(route.page==='routines'&&(route.routineId||route.creating))return {page:'routines'}
  if(route.page==='exercises'&&route.editId)return {page:'exercises'}
  return rootRoute
}
export function routeKey(route:Route):string{
  if(route.page==='training')return route.focused?'training:focus':'training'
  if(route.page==='routines')return JSON.stringify([route.page,route.routineId??null,route.creating===true,route.routineId?route.section??'exercises':null,route.detail?.kind??null,route.detail&&'id'in route.detail?route.detail.id:null])
  if(route.page==='exercises')return JSON.stringify([route.page,route.editId??null])
  return route.page
}
export function ancestry(route:Route):Route[]{
  const routes=[route];let parent=parentRoute(route)
  while(parent){routes.unshift(parent);parent=parentRoute(parent)}
  return routes
}
export type NavigationPlan={back:number;replace:Route|null;push:Route[]}
export function planNavigation(from:Route,to:Route):NavigationPlan{
  const a=ancestry(from),b=ancestry(to)
  let common=0
  while(common<Math.min(a.length,b.length)&&routeKey(a[common])===routeKey(b[common]))common++
  if(common===a.length&&common===b.length)return {back:0,replace:null,push:[]}
  // Tabs and sibling editors replace their level instead of growing a history of tabs.
  if(a.length===b.length&&common===a.length-1)return {back:0,replace:to,push:[]}
  return {back:a.length-common,replace:null,push:b.slice(common)}
}
export function isRoute(value:unknown):value is Route{
  if(!value||typeof value!=='object')return false
  const r=value as Record<string,unknown>
  if(r.page==='training')return r.focused===undefined||typeof r.focused==='boolean'
  if(r.page==='settings')return true
  if(r.page==='exercises')return r.editId===undefined||typeof r.editId==='string'
  if(r.page!=='routines')return false
  if(r.creating!==undefined&&typeof r.creating!=='boolean')return false
  if(r.routineId!==undefined&&typeof r.routineId!=='string')return false
  if(r.creating&&r.routineId)return false
  if(r.section!==undefined&&(!r.routineId||!['exercises','blocks','settings'].includes(String(r.section))))return false
  if(r.detail===undefined)return true
  if(!r.routineId||!r.detail||typeof r.detail!=='object')return false
  const d=r.detail as Record<string,unknown>
  if(r.section==='blocks')return d.kind==='block-new'||d.kind==='block-order'||(d.kind==='block'&&typeof d.id==='string')
  return (r.section===undefined||r.section==='exercises')&&(d.kind==='add'||d.kind==='order'||(d.kind==='entry'&&typeof d.id==='string'))
}
export const HISTORY_KEY='serie-a-serie:navigation'
export type NavigationEntry={version:1;route:Route;guard:boolean;guarded?:boolean}
export function readNavigationEntry(state:unknown):NavigationEntry|null{
  if(!state||typeof state!=='object')return null
  const entry=(state as Record<string,unknown>)[HISTORY_KEY]
  if(!entry||typeof entry!=='object')return null
  const e=entry as Record<string,unknown>
  if(e.version!==1||typeof e.guard!=='boolean'||!isRoute(e.route)||(e.guard&&routeDepth(e.route)!==0))return null
  return {version:1,route:e.route,guard:e.guard,guarded:e.guarded===true||e.guard===true}
}
