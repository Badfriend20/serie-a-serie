import type { AppData, Routine, RoutineEntry } from './model'
import { MAX_WEIGHT_KG } from './config'

export type Target = { type:'reps'; count:number; perSide:boolean } | { type:'time'; seconds:number }
export type WorkKind = 'strength'|'warmup'|'bodyweight'|'cardio'|'timed'
export type SetRecord = { target:Target|null; reps:number|null; assumed:boolean; weightKg:number|null; loadMultiplier:1|2; kind:WorkKind }
export type SetRecords = Record<string,(SetRecord|null)[]>
export type Session = { id?:string; endedAt?:number|null; elapsedMs:number; runningSince:number|null; finished:boolean; restMs:number; restSince:number|null; restUntil:number|null; partial:boolean }
export type Sessions = Record<string,Session>
export type SessionAction = 'start'|'pause'|'resume'|'finish'|'reopen'
export const MAX_REPS=999
export const MAX_TARGET_SECONDS=86400
const record=(v:unknown):v is Record<string,unknown> => !!v&&typeof v==='object'&&!Array.isArray(v)
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max
export const isKind=(v:unknown):v is WorkKind=>typeof v==='string'&&['strength','warmup','bodyweight','cardio','timed'].includes(v)
export function isTarget(v:unknown):v is Target {
  return record(v)&&((v.type==='reps'&&integer(v.count,1,MAX_REPS)&&typeof v.perSide==='boolean')||(v.type==='time'&&integer(v.seconds,1,MAX_TARGET_SECONDS)))
}
const repPattern=/^(\d+)\s*(?:[-–—]\s*(\d+)\s*)?(?:(?:rep(?:s|eticiones)?\.?)(?:\s+por\s+(?:pierna|brazo|lado))?|por\s+(?:pierna|brazo|lado))$/i
const timePattern=/^(\d+)\s*(?:[-–—]\s*(\d+)\s*)?(min(?:utos?)?|s|seg(?:undos?)?)(?:\s+.*)?$/i
export function inferTarget(name:string):Target|null {
  for(const part of name.split('·').slice(1).map(s=>s.trim())){
    const rep=part.match(repPattern)
    if(rep){const count=Number(rep[2]??rep[1]);if(integer(count,1,MAX_REPS))return {type:'reps',count,perSide:/por\s+(pierna|brazo|lado)/i.test(part)}}
    const time=part.match(timePattern)
    if(time){const seconds=Number(time[2]??time[1])*(/^min/i.test(time[3])?60:1);if(integer(seconds,1,MAX_TARGET_SECONDS))return {type:'time',seconds}}
  }
  return null
}
export function inferKind(name:string,target:Target|null):WorkKind {
  const title=name.split('·')[0].trim()
  if(/^(aprox\.?|calentamiento|enfriamiento)/i.test(title))return 'warmup'
  if(/cardio|el[ií]ptica|escaladora|caminadora|bicicleta/i.test(title))return 'cardio'
  if(target?.type==='time')return 'timed'
  if(/levantamiento de rodillas|peso corporal|sin mancuernas/i.test(title))return 'bodyweight'
  return 'strength'
}
export function inferEntry(name:string):Pick<RoutineEntry,'target'|'kind'|'loadMultiplier'> {
  const target=inferTarget(name)
  return {target,kind:inferKind(name,target),loadMultiplier:1}
}
export function cleanExerciseName(name:string):string {
  return name.split('·').map(s=>s.trim()).map((part,i)=>{if(i===0)return part;if(repPattern.test(part))return '';return timePattern.test(part)?part.replace(/^\d+\s*(?:[-–—]\s*\d+\s*)?(?:min(?:utos?)?|s|seg(?:undos?)?)\b\s*/i,'').trim():part}).filter(Boolean).join(' · ')
}
export function targetLabel(target:Target|null|undefined):string {
  if(!target)return ''
  return target.type==='reps'?target.count+' rep'+(target.perSide?' por lado':''):target.seconds%60===0?target.seconds/60+' min':target.seconds+' s'
}
export function migrateWorkoutData<T extends Partial<AppData>>(data:T):T {
  const names=new Map((data.exercises??[]).map(e=>[e.id,e.name]))
  return {...data,...(data.routines?{routines:data.routines.map(r=>({...r,entries:r.entries.map(e=>{
    const inferred=inferEntry(names.get(e.exerciseId)??'')
    return {...e,target:e.target===undefined?inferred.target:e.target,kind:e.kind??inferred.kind,loadMultiplier:e.loadMultiplier??1}
  })}))}:{}),setRecords:data.setRecords??{},sessions:data.sessions??{}}
}
export function makeSetRecord(entry:RoutineEntry,weightKg:number|undefined,name:string):SetRecord {
  const target=entry.target===undefined?inferTarget(name):entry.target
  return {target:target??null,reps:target?.type==='reps'?target.count:null,assumed:target?.type==='reps',weightKg:weightKg??null,loadMultiplier:entry.loadMultiplier??1,kind:entry.kind??inferKind(name,target??null)}
}
export function changeReps(set:SetRecord,reps:number):SetRecord {
  return {...set,reps,assumed:false}
}
export function validSetRecord(v:unknown):v is SetRecord {
  return record(v)&&(v.target===null||isTarget(v.target))&&(v.reps===null||integer(v.reps,0,MAX_REPS))&&typeof v.assumed==='boolean'&&
    (v.weightKg===null||(typeof v.weightKg==='number'&&Number.isFinite(v.weightKg)&&v.weightKg>=0&&v.weightKg<=MAX_WEIGHT_KG))&&
    (v.loadMultiplier===1||v.loadMultiplier===2)&&isKind(v.kind)
}
export function validSession(v:unknown):v is Session {
  const ms=(x:unknown)=>integer(x,0,Number.MAX_SAFE_INTEGER)
  const nullable=(x:unknown)=>x===null||ms(x)
  return record(v)&&ms(v.elapsedMs)&&nullable(v.runningSince)&&typeof v.finished==='boolean'&&ms(v.restMs)&&nullable(v.restSince)&&nullable(v.restUntil)&&typeof v.partial==='boolean'
    && (v.id===undefined||(typeof v.id==='string'&&v.id.length>0&&v.id.length<=200))&& (v.endedAt===undefined||nullable(v.endedAt))&& (!v.finished||v.runningSince===null)&& (v.restSince===null||(v.runningSince!==null&&v.restUntil!==null&&v.restUntil>=v.restSince))
}
export function newSession(now:number,partial=false,id?:string):Session {
  return {...(id?{id}:{}),endedAt:null,elapsedMs:0,runningSince:now,finished:false,restMs:0,restSince:null,restUntil:null,partial}
}
const delta=(start:number|null,end:number)=>start===null?0:Math.max(0,end-start)
export const elapsed=(s:Session,now:number)=>s.elapsedMs+delta(s.runningSince,now)
export const restElapsed=(s:Session,now:number)=>s.restMs+delta(s.restSince,Math.min(now,s.restUntil??now))
export function sessionRest(s:Session,until:number|null,now:number):Session {
  return {...s,restMs:restElapsed(s,now),restUntil:until,restSince:s.runningSince!==null&&until!==null&&until>now?now:null}
}
export function pauseSession(s:Session,now:number,finished=false):Session {
  return {...s,elapsedMs:elapsed(s,now),runningSince:null,finished,endedAt:finished?(s.finished?s.endedAt??now:now):null,restMs:restElapsed(s,now),restSince:null,restUntil:finished?null:s.restUntil}
}
export function resumeSession(s:Session,now:number):Session {
  if(s.runningSince!==null)return s
  return {...s,finished:false,endedAt:null,runningSince:now,restSince:s.restUntil!==null&&s.restUntil>now?now:null}
}
// A finalized session is independent of the routine's current completion percentage.
export function sessionIsFinished(session:Session|undefined,complete:boolean):boolean {
  return session ? session.finished : complete
}
export function transitionSession(session:Session|undefined,action:SessionAction,progress:{done:number;complete:boolean},now:number,newId?:string):Session|undefined {
  if(action==='start')return !session&&!progress.complete?newSession(now,progress.done>0,newId):session
  if(action==='finish'){
    if(session)return session.finished?session:pauseSession(session,now,true)
    return progress.done>0?pauseSession(newSession(now,true,newId),now,true):session
  }
  if(action==='reopen'){
    if(!sessionIsFinished(session,progress.complete))return session
    return session?resumeSession(session,now):newSession(now,true,newId)
  }
  if(!session||session.finished)return session
  if(action==='pause')return session.runningSince===null?session:pauseSession(session,now)
  if(action==='resume')return resumeSession(session,now)
  return session
}
export function formatDuration(ms:number):string {
  const seconds=Math.floor(Math.max(0,ms)/1000)
  return [Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
export function workoutSummary(routine:Routine,data:Pick<AppData,'completed'|'setRecords'>) {
  let reps=0, assumedSets=0, strengthKg=0, warmupKg=0, strengthSets=0, unknownSets=0, unknownLoad=0, timedSeconds=0
  let warmupSets=0, bodyweightSets=0, bodyweightKg=0, estimatedReps=0, confirmedReps=0, strengthVolumeSets=0, warmupVolumeSets=0, strengthMissingLoad=0
  const exercises=routine.entries.map(entry=>{
    let done=0, volume=0, count=0, missing=0, weights:number[]=[], estimated=0, confirmed=0, seconds=0, missingLoad=0, repSets=0, estimatedSets=0
    for(let i=0;i<entry.sets;i++){
      if(!data.completed[entry.id]?.[i])continue
      done++
      const r=data.setRecords?.[entry.id]?.[i]
      if(!r){unknownSets++;missing++;continue}
      if(r.kind==='strength')strengthSets++
      if(r.kind==='warmup')warmupSets++
      if(r.kind==='bodyweight')bodyweightSets++
      if(r.weightKg!==null&&!weights.includes(r.weightKg))weights.push(r.weightKg)
      if(r.target?.type==='time'){timedSeconds+=r.target.seconds;seconds+=r.target.seconds;continue}
      if(r.reps===null){unknownSets++;missing++;continue}
      const n=r.reps*(r.target?.type==='reps'&&r.target.perSide?2:1)
      reps+=n;count+=n
      repSets++
      if(r.assumed){assumedSets++;estimatedSets++;estimatedReps+=n;estimated+=n}
      else {confirmedReps+=n;confirmed+=n}
      if(r.weightKg===null){if(r.kind==='strength'||r.kind==='warmup'){unknownLoad++;missingLoad++;if(r.kind==='strength')strengthMissingLoad++}continue}
      if(r.kind==='strength'||r.kind==='warmup'||r.kind==='bodyweight'){
        const kg=n*r.weightKg*r.loadMultiplier
        volume+=kg
        if(r.kind==='warmup'){warmupKg+=kg;warmupVolumeSets++}
        else {strengthKg+=kg;strengthVolumeSets++;if(r.kind==='bodyweight')bodyweightKg+=kg}
      }
    }
    return {entryId:entry.id,exerciseId:entry.exerciseId,done,total:entry.sets,reps:count,volume,weights,missing,estimatedReps:estimated,confirmedReps:confirmed,timedSeconds:seconds,missingLoad,repSets,estimatedSets}
  })
  return {reps,assumedSets,strengthKg,warmupKg,strengthSets,warmupSets,bodyweightSets,unknownSets,unknownLoad,timedSeconds,exercises,bodyweightKg,estimatedReps,confirmedReps,strengthVolumeSets,warmupVolumeSets,strengthMissingLoad}
}
