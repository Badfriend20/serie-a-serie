import { inferEntry, migrateWorkoutData, makeSetRecord, changeReps, isTarget, isKind, MAX_REPS, newSession, pauseSession, sessionRest, sessionIsFinished, transitionSession, type SessionAction, type Target, type WorkKind } from './workout'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { emptyData, getRoutineProgress, migrateWeights, pruneBlocks, getTrainingGroups, saveRoutineBlock, type RoutineBlock, type Accent, type AppData, type ThemeMode } from './model'
import { MAX_ENTRIES_PER_ROUTINE, MAX_ENTRY_NOTE_LENGTH, MAX_EXERCISES, MAX_NAME_LENGTH,
  MAX_REST_SECONDS, MAX_ROUTINES, MAX_WEIGHT_KG, MIN_REST_SECONDS } from './config'

type AppStore = AppData & {
  addExercise: (name: string) => void
  renameExercise: (id: string, name: string) => void
  removeExercise: (id: string) => void
  addRoutine: (name: string) => void
  renameRoutine: (id: string, name: string) => void
  removeRoutine: (id: string) => void
  addEntry: (routineId: string, exerciseId: string) => void
  createExerciseInRoutine: (routineId: string, name: string) => void
  removeEntry: (routineId: string, entryId: string) => void
  moveEntry: (routineId: string, entryId: string, direction: -1 | 1) => void
  setCount: (routineId: string, entryId: string, count: number) => void
  setEntryTarget: (routineId:string,entryId:string,target:Target|null,kind:WorkKind,loadMultiplier:1|2) => void
  setActualReps: (entryId:string,index:number,reps:number) => void
  sessionAction: (routineId:string,action:SessionAction) => void
  setSessionRest: (routineId:string,endsAt:number|null) => void
  setEntryNote: (routineId: string, entryId: string, note: string) => void
  setEntryRest: (routineId: string, entryId: string, seconds: number | null) => void
  setGrouped: (routineId: string, grouped: boolean) => void
  saveBlock: (routineId: string, blockId: string | null, draft: Omit<RoutineBlock, 'id'>) => void
  addBlock: (routineId: string) => void
  updateBlock: (routineId: string, blockId: string, patch: Partial<Pick<RoutineBlock, 'name' | 'restMode' | 'restSeconds'>>) => void
  removeBlock: (routineId: string, blockId: string) => void
  assignBlock: (routineId: string, entryId: string, blockId: string | null) => void
  moveGroup: (routineId: string, entryId: string, direction: -1 | 1) => void
  toggleSet: (entryId: string, index: number) => void
  setWeightKg: (entryId: string, weight: number | null) => void
  resetRoutineMarks: (routineId: string) => void
  resetRoutineWeights: (routineId: string) => void
  setMode: (mode: ThemeMode) => void
  setAccent: (accent: Accent) => void
  importData: (data: AppData) => void
}

const id = () => crypto.randomUUID()

export const useAppStore = create<AppStore>()(persist((set) => ({
  ...emptyData, setRecords:{}, sessions:{},
  addExercise: name => set(state => state.exercises.length >= MAX_EXERCISES ? state :
    ({ exercises: [...state.exercises, { id: id(), name: name.trim() }] })),
  renameExercise: (exerciseId, name) => set(state => ({ exercises: state.exercises.map(exercise =>
    exercise.id === exerciseId ? { ...exercise, name: name.trim() } : exercise) })),
  removeExercise: exerciseId => set(state => {
    const routines = state.routines.map(routine => pruneBlocks({ ...routine, entries: routine.entries.filter(entry => entry.exerciseId !== exerciseId) }))
    const retained = new Set(routines.flatMap(routine => routine.entries.map(entry => entry.id)))
    return {
      exercises: state.exercises.filter(exercise => exercise.id !== exerciseId), routines,
      completed: Object.fromEntries(Object.entries(state.completed).filter(([key]) => retained.has(key))),
      weightsKg: Object.fromEntries(Object.entries(state.weightsKg).filter(([key]) => retained.has(key))),
      setRecords:Object.fromEntries(Object.entries(state.setRecords??{}).filter(([key])=>retained.has(key)))
    }
  }),
  addRoutine: name => set(state => state.routines.length >= MAX_ROUTINES ? state :
    ({ routines: [...state.routines, { id: id(), name: name.trim(), entries: [] }] })),
  renameRoutine: (routineId, name) => set(state => ({ routines: state.routines.map(routine =>
    routine.id === routineId ? { ...routine, name: name.trim() } : routine) })),
  removeRoutine: routineId => set(state => {
    const removed = state.routines.find(routine => routine.id === routineId)
    const ids = new Set(removed?.entries.map(entry => entry.id) ?? [])
    return { routines: state.routines.filter(routine => routine.id !== routineId),
      completed: Object.fromEntries(Object.entries(state.completed).filter(([key]) => !ids.has(key))),
      weightsKg: Object.fromEntries(Object.entries(state.weightsKg).filter(([key]) => !ids.has(key))),
      setRecords:Object.fromEntries(Object.entries(state.setRecords??{}).filter(([key])=>!ids.has(key))),
      sessions:Object.fromEntries(Object.entries(state.sessions??{}).filter(([key])=>key!==routineId)) }
  }),
  addEntry: (routineId, exerciseId) => set(state => ({ routines: state.routines.map(routine =>
    routine.id === routineId && routine.entries.length < MAX_ENTRIES_PER_ROUTINE && state.exercises.some(exercise => exercise.id === exerciseId)
      ? { ...routine, entries: [...routine.entries, { id: id(), exerciseId, sets: 3, ...inferEntry(state.exercises.find(e=>e.id===exerciseId)?.name??'') }] } : routine) })),
  createExerciseInRoutine: (routineId, name) => set(state => {
    const trimmed = name.trim()
    if (!trimmed || trimmed.length > MAX_NAME_LENGTH || state.exercises.length >= MAX_EXERCISES ||
        !state.routines.some(routine => routine.id === routineId && routine.entries.length < MAX_ENTRIES_PER_ROUTINE)) return state
    const exerciseId = id()
    return { exercises: [...state.exercises, { id: exerciseId, name: trimmed }],
      routines: state.routines.map(routine => routine.id === routineId ? { ...routine,
        entries: [...routine.entries, { id: id(), exerciseId, sets: 3, ...inferEntry(trimmed) }] } : routine) }
  }),
  removeEntry: (routineId, entryId) => set(state => {
    const completed = { ...state.completed }
    const weightsKg = { ...state.weightsKg }
    delete completed[entryId]
    delete weightsKg[entryId]
    const setRecords={...state.setRecords};delete setRecords[entryId]
    return { completed, weightsKg, setRecords, routines: state.routines.map(routine => routine.id === routineId ?
      pruneBlocks({ ...routine, entries: routine.entries.filter(entry => entry.id !== entryId) }) : routine) }
  }),
  moveEntry: (routineId, entryId, direction) => set(state => ({ routines: state.routines.map(routine => {
    if (routine.id !== routineId) return routine
    const entries = [...routine.entries]
    const from = entries.findIndex(entry => entry.id === entryId)
    const to = from + direction
    if (from < 0 || to < 0 || to >= entries.length) return routine
    ;[entries[from], entries[to]] = [entries[to], entries[from]]
    return { ...routine, entries }
  }) })),
  setCount: (routineId, entryId, count) => set(state => ({
    routines: state.routines.map(routine => routine.id === routineId ? { ...routine,
      entries: routine.entries.map(entry => entry.id === entryId ? { ...entry, sets: count } : entry) } : routine),
    completed: { ...state.completed, [entryId]: Array.from({ length: count }, (_, index) => state.completed[entryId]?.[index] ?? false) },
    setRecords:{...state.setRecords,[entryId]:Array.from({length:count},(_,i)=>state.setRecords?.[entryId]?.[i]??null)}
  })),
  setEntryTarget:(routineId,entryId,target,kind,loadMultiplier)=>set(state=>{
    if((target!==null&&!isTarget(target))||!isKind(kind)||(loadMultiplier!==1&&loadMultiplier!==2))return state
    return {routines:state.routines.map(r=>r.id===routineId?{...r,entries:r.entries.map(e=>e.id===entryId?{...e,target,kind,loadMultiplier}:e)}:r)}
  }),
  setActualReps:(entryId,index,reps)=>set(state=>{
    const routine=state.routines.find(r=>r.entries.some(e=>e.id===entryId))
    if(!routine||sessionIsFinished(state.sessions?.[routine.id],getRoutineProgress(routine,state.completed).complete)||!Number.isInteger(reps)||reps<0||reps>MAX_REPS||!state.completed[entryId]?.[index])return state
    const current=state.setRecords?.[entryId]?.[index]
    if(!current||current.target?.type==='time')return state
    const records=[...(state.setRecords?.[entryId]??[])];records[index]=changeReps(current,reps)
    return {setRecords:{...state.setRecords,[entryId]:records}}
  }),
  sessionAction:(routineId,action)=>set(state=>{
    const routine=state.routines.find(r=>r.id===routineId)
    if(!routine||!routine.entries.length)return state
    const existing=state.sessions?.[routineId],now=Date.now()
    const progress=getRoutineProgress(routine,state.completed)
    const next=transitionSession(existing,action,progress,now,existing?.id?undefined:id())
    if(!next||next===existing)return state
    return {sessions:{...state.sessions,[routineId]:next.id?next:{...next,id:id()}}}
  }),
  setSessionRest:(routineId,endsAt)=>set(state=>{
    const existing=state.sessions?.[routineId]
    if(!existing||existing.finished)return state
    return {sessions:{...state.sessions,[routineId]:sessionRest(existing,endsAt,Date.now())}}
  }),
  setEntryNote: (routineId, entryId, note) => set(state => ({ routines: state.routines.map(routine =>
    routine.id === routineId ? { ...routine, entries: routine.entries.map(entry =>
      entry.id === entryId ? { ...entry, note: note.slice(0, MAX_ENTRY_NOTE_LENGTH) } : entry) } : routine) })),
  setEntryRest: (routineId, entryId, seconds) => set(state => {
    if (seconds !== null && (!Number.isInteger(seconds) || seconds < MIN_REST_SECONDS || seconds > MAX_REST_SECONDS)) return state
    return { routines: state.routines.map(routine => routine.id === routineId ? { ...routine,
      entries: routine.entries.map(entry => entry.id === entryId ? { ...entry, restSeconds: seconds ?? undefined } : entry) } : routine) }
  }),
  setGrouped: (routineId, grouped) => set(state => ({ routines: state.routines.map(routine =>
    routine.id === routineId ? { ...routine, grouped } : routine) })),
  saveBlock: (routineId, blockId, draft) => set(state => ({
    routines: state.routines.map(routine => routine.id === routineId && (blockId === null || routine.blocks?.some(block => block.id === blockId))
      ? saveRoutineBlock(routine, blockId ?? id(), draft) : routine)
  })),
  addBlock: routineId => set(state => ({ routines: state.routines.map(routine => {
    if (routine.id !== routineId || (routine.blocks?.length ?? 0) >= MAX_ENTRIES_PER_ROUTINE) return routine
    const blocks = routine.blocks ?? []
    let number = blocks.length + 1
    while (blocks.some(block => block.name === 'Bloque ' + number)) number++
    return { ...routine, blocks: [...blocks, { id: id(), name: 'Bloque ' + number, entryIds: [], restMode: 'round' }] }
  }) })),
  updateBlock: (routineId, blockId, patch) => set(state => {
    if (patch.name !== undefined && (!patch.name.trim() || patch.name.length > MAX_NAME_LENGTH)) return state
    if (patch.restMode !== undefined && !['round', 'each', 'none'].includes(patch.restMode)) return state
    if (patch.restSeconds !== undefined && (!Number.isInteger(patch.restSeconds) ||
        patch.restSeconds < MIN_REST_SECONDS || patch.restSeconds > MAX_REST_SECONDS)) return state
    return { routines: state.routines.map(routine => routine.id === routineId ? {
      ...routine, blocks: routine.blocks?.map(block => block.id === blockId ? { ...block, ...patch } : block)
    } : routine) }
  }),
  removeBlock: (routineId, blockId) => set(state => ({ routines: state.routines.map(routine =>
    routine.id === routineId ? { ...routine, blocks: routine.blocks?.filter(block => block.id !== blockId) } : routine) })),
  assignBlock: (routineId, entryId, blockId) => set(state => ({ routines: state.routines.map(routine => {
    if (routine.id !== routineId || !routine.entries.some(entry => entry.id === entryId) ||
        (blockId !== null && !routine.blocks?.some(block => block.id === blockId))) return routine
    return { ...routine, blocks: routine.blocks?.map(block => ({
      ...block, entryIds: [...block.entryIds.filter(id => id !== entryId), ...(block.id === blockId ? [entryId] : [])]
    })) }
  }) })),
  moveGroup: (routineId, entryId, direction) => set(state => ({ routines: state.routines.map(routine => {
    if (routine.id !== routineId) return routine
    const groups = getTrainingGroups(routine, true)
    const from = groups.findIndex(group => group.entries.some(entry => entry.id === entryId))
    const to = from + direction
    if (from < 0 || to < 0 || to >= groups.length) return routine
    ;[groups[from], groups[to]] = [groups[to], groups[from]]
    return { ...routine, entries: groups.flatMap(group => group.entries) }
  }) })),
  toggleSet: (entryId, index) => set(state => {
    const routine=state.routines.find(r=>r.entries.some(e=>e.id===entryId))
    const entry=routine?.entries.find(e=>e.id===entryId)
    if (!routine||!entry || !Number.isInteger(index)||index < 0 || index >= entry.sets) return state
    const previousProgress=getRoutineProgress(routine,state.completed)
    if(sessionIsFinished(state.sessions?.[routine.id],previousProgress.complete))return state
    const marks = Array.from({ length: entry.sets }, (_, n) => state.completed[entryId]?.[n] ?? false)
    marks[index] = !marks[index]
    const completed={...state.completed,[entryId]:marks}
    const name=state.exercises.find(e=>e.id===entry.exerciseId)?.name??''
    const records=Array.from({length:entry.sets},(_,i)=>state.setRecords?.[entryId]?.[i]??null)
    records[index]=marks[index]?makeSetRecord(entry,state.weightsKg[entryId],name):null
    const now=Date.now()
    let session=state.sessions?.[routine.id]
    if(marks[index]&&!session)session=newSession(now,previousProgress.done>0,id())
    if(session){
      if(!previousProgress.complete&&getRoutineProgress(routine,completed).complete&&!session.finished)session=pauseSession(session,now,true)
    }
    return {completed,setRecords:{...state.setRecords,[entryId]:records},sessions:session?{...state.sessions,[routine.id]:session}:state.sessions}

  }),
  setWeightKg: (entryId, weight) => set(state => {
    const entry = state.routines.flatMap(routine => routine.entries).find(item => item.id === entryId)
    if (!entry || (weight !== null &&
        (!Number.isFinite(weight) || weight < 0 || weight > MAX_WEIGHT_KG))) return state
    const weightsKg = { ...state.weightsKg }
    if (weight === null) delete weightsKg[entryId]
    else weightsKg[entryId] = weight
    return { weightsKg }
  }),
  resetRoutineMarks: routineId => set(state => {
    const completed = { ...state.completed }
    state.routines.find(routine => routine.id === routineId)?.entries.forEach(entry => {
      delete completed[entry.id]
    })
    const setRecords={...state.setRecords};const sessions={...state.sessions}
    state.routines.find(r=>r.id===routineId)?.entries.forEach(e=>delete setRecords[e.id]);delete sessions[routineId]
    return { completed,setRecords,sessions }
  }),
  resetRoutineWeights: routineId => set(state => {
    const weightsKg = { ...state.weightsKg }
    state.routines.find(routine => routine.id === routineId)?.entries.forEach(entry => {
      delete weightsKg[entry.id]
    })
    return { weightsKg }
  }),
  setMode: mode => set({ mode }),
  setAccent: accent => set({ accent }),
  importData: data => set(migrateWorkoutData(data))
}), { name: 'serie-a-serie:v1', version: 3,
  migrate: persisted => {
    const previous = persisted as Partial<AppData>
    const data=migrateWorkoutData({ ...emptyData, ...previous, weightsKg: migrateWeights(previous.weightsKg) })
    return {...data,setRecords:data.setRecords??{},sessions:data.sessions??{}}
  },
  partialize: state => ({ exercises: state.exercises, routines: state.routines, completed: state.completed, weightsKg: state.weightsKg,
    mode: state.mode, accent: state.accent, setRecords:state.setRecords, sessions:state.sessions })
}))
