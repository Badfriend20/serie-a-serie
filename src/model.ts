import { migrateWorkoutData, isTarget, isKind, validSetRecord, validSession, type Target, type WorkKind, type SetRecords, type Sessions } from './workout'
import { DEFAULT_REST_SECONDS, MAX_ENTRIES_PER_ROUTINE, MAX_ENTRY_NOTE_LENGTH, MAX_EXERCISES, MAX_NAME_LENGTH,
  MAX_REST_SECONDS, MAX_ROUTINES, MAX_SETS_PER_EXERCISE, MAX_WEIGHT_KG, MIN_REST_SECONDS } from './config'

export type ThemeMode = 'system' | 'light' | 'dark'
export type Accent = 'coral' | 'mint' | 'violet'
export type Exercise = { id: string; name: string }
export type RoutineEntry = { id: string; exerciseId: string; sets: number; note?: string; restSeconds?: number; target?: Target | null; kind?: WorkKind; loadMultiplier?: 1 | 2 }
export type BlockRestMode = 'round' | 'each' | 'none'
export type RoutineBlock = { id: string; name: string; entryIds: string[]; restMode: BlockRestMode; restSeconds?: number }
export type Routine = { id: string; name: string; entries: RoutineEntry[]; blocks?: RoutineBlock[]; grouped?: boolean }
export type AppData = {
  exercises: Exercise[]
  routines: Routine[]
  completed: Record<string, boolean[]>
  weightsKg: Record<string, number>
  setRecords?: SetRecords
  sessions?: Sessions
  mode: ThemeMode
  accent: Accent
}
export type BackupSettings = { timerEnabled: boolean; weightUnit: 'kg' | 'lb'; restAlerts: boolean; haptics?: boolean; collapseCompleted?: boolean; compact?: boolean; showSessionClock?:boolean; showEstimatedDuration?:boolean; expandRestTimer?:boolean }
export type ParsedBackup = { version: 1 | 2; data: AppData; settings: BackupSettings | null }

export function createBackup(data: AppData, settings: BackupSettings) {
  return { version: 2 as const, data, settings }
}

export function prepareImport(data: AppData, current: AppData, keepCurrent: boolean): AppData {
  if (!keepCurrent) return data
  const entryIds = new Set(data.routines.flatMap(routine => routine.entries.map(entry => entry.id)))
  const retainedWeights = Object.fromEntries(Object.entries(current.weightsKg).filter(([id]) => entryIds.has(id)))
  return { ...data, weightsKg: { ...data.weightsKg, ...retainedWeights }, mode: current.mode, accent: current.accent }
}

export const emptyData: AppData = {
  exercises: [], routines: [], completed: {}, weightsKg: {}, mode: 'system', accent: 'coral'
}

export function getRoutineProgress(routine: Routine, completed: AppData['completed']) {
  const total = routine.entries.reduce((sum, entry) => sum + entry.sets, 0)
  const done = routine.entries.reduce((sum, entry) =>
    sum + (completed[entry.id]?.slice(0, entry.sets).filter(Boolean).length ?? 0), 0)
  return { total, done, percent: total ? Math.round(done / total * 100) : 0, complete: total > 0 && done === total }
}

// A block occupies the position of its first member in the original entry order.
export function getTrainingGroups(routine: Routine, grouped = routine.grouped === true) {
  const blocks = grouped ? routine.blocks ?? [] : []
  const seen = new Set<string>()
  const groups: { block?: RoutineBlock; entries: RoutineEntry[] }[] = []
  for (const entry of routine.entries) {
    const block = blocks.find(item => item.entryIds.includes(entry.id))
    if (!block) groups.push({ entries: [entry] })
    else if (!seen.has(block.id)) {
      seen.add(block.id)
      groups.push({ block, entries: routine.entries.filter(item => block.entryIds.includes(item.id)) })
    }
  }
  return groups
}

export function pruneBlocks(routine: Routine): Routine {
  if (!routine.blocks) return routine
  const ids = new Set(routine.entries.map(entry => entry.id))
  return { ...routine, blocks: routine.blocks.map(block => ({
    ...block, entryIds: block.entryIds.filter(id => ids.has(id))
  })) }
}

// The block editor must keep its own members selectable, excluding only other blocks.
export function getBlockSelection(routine:Routine,blockId?:string) {
  const occupied=new Set((routine.blocks??[]).filter(block=>block.id!==blockId).flatMap(block=>block.entryIds))
  const available=routine.entries.filter(entry=>!occupied.has(entry.id))
  const memberIds=new Set(routine.blocks?.find(block=>block.id===blockId)?.entryIds??[])
  const initialSelected=available.filter(entry=>memberIds.has(entry.id)).map(entry=>entry.id)
  return {available,occupied,initialSelected}
}

// Editing a block never changes entry identity, individual order or training records.
export function saveRoutineBlock(routine: Routine, blockId: string, draft: Omit<RoutineBlock, 'id'>): Routine {
  const blocks = routine.blocks ?? []
  const existing = blocks.find(block => block.id === blockId)
  const name = draft.name.trim()
  const selected = new Set(draft.entryIds)
  const occupied = new Set(blocks.filter(block => block.id !== blockId).flatMap(block => block.entryIds))
  if (!blockId || !name || name.length > MAX_NAME_LENGTH ||
      (!existing && (blocks.length >= MAX_ENTRIES_PER_ROUTINE || selected.size < 2)) ||
      selected.size !== draft.entryIds.length ||
      draft.entryIds.some(entryId => occupied.has(entryId) || !routine.entries.some(entry => entry.id === entryId)) ||
      !['round', 'each', 'none'].includes(draft.restMode) ||
      (draft.restSeconds !== undefined && (!Number.isInteger(draft.restSeconds) ||
        draft.restSeconds < MIN_REST_SECONDS || draft.restSeconds > MAX_REST_SECONDS))) return routine
  const next: RoutineBlock = { id: blockId, name, entryIds: routine.entries.filter(entry => selected.has(entry.id)).map(entry => entry.id),
    restMode: draft.restMode, ...(draft.restSeconds === undefined ? {} : { restSeconds: draft.restSeconds }) }
  return { ...routine, blocks: existing ? blocks.map(block => block.id === blockId ? next : block) : [...blocks, next] }
}

// Completion is derived from the same marks used in individual mode.
// Unequal set counts are allowed: only members with that round participate.
export function isRoundComplete(entries: RoutineEntry[], completed: AppData['completed'], index: number) {
  return entries.every(entry => entry.sets <= index || completed[entry.id]?.[index] === true)
}

export function getRestAfterSet(routine: Routine, entry: RoutineEntry, index: number,
  completed: AppData['completed']): number | null {
  if (getRoutineProgress(routine, completed).complete) return null
  const group = getTrainingGroups(routine).find(item => item.entries.some(member => member.id === entry.id))
  const block = group?.block
  if (!block || block.restMode === 'each' || (group?.entries.length ?? 0) < 2) return entry.restSeconds ?? DEFAULT_REST_SECONDS
  if (block.restMode === 'none' || !group || !isRoundComplete(group.entries, completed, index)) return null
  return block.restSeconds ?? DEFAULT_REST_SECONDS
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const validWeight = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_WEIGHT_KG

export function migrateWeights(weights: unknown): AppData['weightsKg'] {
  if (!isRecord(weights)) return {}
  const result: AppData['weightsKg'] = {}
  for (const [entryId, value] of Object.entries(weights)) {
    const latest = Array.isArray(value) ? [...value].reverse().find(validWeight) : value
    if (validWeight(latest)) result[entryId] = latest
  }
  return result
}

export function parseBackup(input: unknown): ParsedBackup {
  if (!isRecord(input) || (input.version !== 1 && input.version !== 2) || !isRecord(input.data)) {
    throw new Error('El archivo no tiene el formato de respaldo compatible.')
  }
  let settings: BackupSettings | null = null
  if (input.version === 2) {
    if (!isRecord(input.settings) || typeof input.settings.timerEnabled !== 'boolean' ||
        (input.settings.restAlerts !== undefined && typeof input.settings.restAlerts !== 'boolean') ||
        (input.settings.haptics !== undefined && typeof input.settings.haptics !== 'boolean') ||
        (input.settings.collapseCompleted !== undefined && typeof input.settings.collapseCompleted !== 'boolean') ||
        (input.settings.compact !== undefined && typeof input.settings.compact !== 'boolean') ||
        (input.settings.showSessionClock !== undefined && typeof input.settings.showSessionClock !== 'boolean') ||
        (input.settings.showEstimatedDuration !== undefined && typeof input.settings.showEstimatedDuration !== 'boolean') ||
        (input.settings.expandRestTimer !== undefined && typeof input.settings.expandRestTimer !== 'boolean') ||
        (input.settings.weightUnit !== 'kg' && input.settings.weightUnit !== 'lb')) {
      throw new Error('Las preferencias del respaldo son inválidas.')
    }
    settings = { timerEnabled: input.settings.timerEnabled, weightUnit: input.settings.weightUnit,
      restAlerts: input.settings.restAlerts === true,
      ...(typeof input.settings.haptics === 'boolean' ? {haptics:input.settings.haptics} : {}),
      ...(typeof input.settings.collapseCompleted === 'boolean' ? {collapseCompleted:input.settings.collapseCompleted} : {}),
      ...(typeof input.settings.compact === 'boolean' ? {compact:input.settings.compact} : {}),
      ...(typeof input.settings.showSessionClock === 'boolean' ? {showSessionClock:input.settings.showSessionClock} : {}),
      ...(typeof input.settings.showEstimatedDuration === 'boolean' ? {showEstimatedDuration:input.settings.showEstimatedDuration} : {}),
      ...(typeof input.settings.expandRestTimer === 'boolean' ? {expandRestTimer:input.settings.expandRestTimer} : {}) }
  }
  const data = input.data
  if (!Array.isArray(data.exercises) || !Array.isArray(data.routines) || !isRecord(data.completed) ||
      (input.version === 2 && !isRecord(data.weightsKg)) ||
      !['system', 'light', 'dark'].includes(String(data.mode)) ||
      !['coral', 'mint', 'violet'].includes(String(data.accent)) ||
      data.exercises.length > MAX_EXERCISES || data.routines.length > MAX_ROUTINES) {
    throw new Error('Los datos del respaldo son inválidos o demasiado grandes.')
  }
  const exercises = data.exercises.map((value: unknown) => {
    if (!isRecord(value) || typeof value.id !== 'string' || !value.id ||
        typeof value.name !== 'string' || !value.name.trim() || value.name.length > MAX_NAME_LENGTH) {
      throw new Error('Hay ejercicios inválidos en el respaldo.')
    }
    return { id: value.id, name: value.name.trim() }
  })
  const exerciseIds = new Set(exercises.map(value => value.id))
  if (exerciseIds.size !== exercises.length) throw new Error('Hay ejercicios duplicados.')
  const entryIds = new Set<string>()
  const routines = data.routines.map((value: unknown) => {
    if (!isRecord(value) || typeof value.id !== 'string' || !value.id ||
        typeof value.name !== 'string' || !value.name.trim() || value.name.length > MAX_NAME_LENGTH ||
        !Array.isArray(value.entries) || value.entries.length > MAX_ENTRIES_PER_ROUTINE) {
      throw new Error('Hay rutinas inválidas en el respaldo.')
    }
    const entries = value.entries.map((item: unknown) => {
      if (!isRecord(item) || typeof item.id !== 'string' || !item.id ||
          typeof item.exerciseId !== 'string' || !exerciseIds.has(item.exerciseId) ||
          !Number.isInteger(item.sets) || (item.sets as number) < 1 || (item.sets as number) > MAX_SETS_PER_EXERCISE ||
          (item.note !== undefined && (typeof item.note !== 'string' || item.note.length > MAX_ENTRY_NOTE_LENGTH)) ||
          (item.restSeconds !== undefined && (!Number.isInteger(item.restSeconds) ||
            (item.restSeconds as number) < MIN_REST_SECONDS || (item.restSeconds as number) > MAX_REST_SECONDS)) ||
          (item.target !== undefined && item.target !== null && !isTarget(item.target)) ||
          (item.kind !== undefined && !isKind(item.kind)) ||
          (item.loadMultiplier !== undefined && item.loadMultiplier !== 1 && item.loadMultiplier !== 2) ||
          entryIds.has(item.id)) {
        throw new Error('Hay series o referencias inválidas en el respaldo.')
      }
      entryIds.add(item.id)
      return { id: item.id, exerciseId: item.exerciseId, sets: item.sets as number,
        ...(typeof item.note === 'string' ? { note: item.note } : {}),
        ...(typeof item.restSeconds === 'number' ? { restSeconds: item.restSeconds } : {}),
        ...(item.target === null || isTarget(item.target) ? {target:item.target} : {}),
        ...(isKind(item.kind) ? {kind:item.kind} : {}),
        ...(item.loadMultiplier === 1 || item.loadMultiplier === 2 ? {loadMultiplier:item.loadMultiplier as 1|2} : {}) }
    })
    if (value.grouped !== undefined && typeof value.grouped !== 'boolean') throw new Error('Modalidad de rutina inválida.')
    const members = new Set(entries.map(entry => entry.id))
    const assigned = new Set<string>()
    const blockIds = new Set<string>()
    if (value.blocks !== undefined && (!Array.isArray(value.blocks) || value.blocks.length > MAX_ENTRIES_PER_ROUTINE)) {
      throw new Error('Bloques de rutina inválidos.')
    }
    const blocks: RoutineBlock[] = (Array.isArray(value.blocks) ? value.blocks : []).map((block: unknown) => {
      if (!isRecord(block) || typeof block.id !== 'string' || !block.id || blockIds.has(block.id) ||
          typeof block.name !== 'string' || !block.name.trim() || block.name.length > MAX_NAME_LENGTH ||
          !Array.isArray(block.entryIds) || !['round', 'each', 'none'].includes(String(block.restMode)) ||
          (block.restSeconds !== undefined && (!Number.isInteger(block.restSeconds) ||
            (block.restSeconds as number) < MIN_REST_SECONDS || (block.restSeconds as number) > MAX_REST_SECONDS))) {
        throw new Error('Hay bloques inválidos en el respaldo.')
      }
      blockIds.add(block.id)
      const entryIds = block.entryIds.map((member: unknown) => {
        if (typeof member !== 'string' || !members.has(member) || assigned.has(member)) throw new Error('Hay ejercicios duplicados o inexistentes en los bloques.')
        assigned.add(member)
        return member
      })
      return { id: block.id, name: block.name.trim(), entryIds, restMode: block.restMode as BlockRestMode,
        ...(typeof block.restSeconds === 'number' ? { restSeconds: block.restSeconds } : {}) }
    })
    return { id: value.id, name: value.name.trim(), entries,
      ...(value.blocks !== undefined ? { blocks } : {}), ...(typeof value.grouped === 'boolean' ? { grouped: value.grouped } : {}) }
  })
  if (new Set(routines.map(value => value.id)).size !== routines.length) throw new Error('Hay rutinas duplicadas.')
  const completed: Record<string, boolean[]> = {}
  const entriesById = new Map(routines.flatMap(routine => routine.entries).map(entry => [entry.id, entry]))
  for (const [key, value] of Object.entries(data.completed)) {
    const entry = entriesById.get(key)
    if (!entry || !Array.isArray(value) || value.length !== entry.sets ||
        !value.every(item => typeof item === 'boolean')) {
      throw new Error('Hay marcas de series inválidas en el respaldo.')
    }
    completed[key] = value as boolean[]
  }
  const weightsKg: AppData['weightsKg'] = {}
  if (data.weightsKg !== undefined && !isRecord(data.weightsKg)) throw new Error('Hay pesos inválidos en el respaldo.')
  for (const [key, value] of Object.entries(data.weightsKg ?? {})) {
    const entry = entriesById.get(key)
    if (!entry || !(validWeight(value) || (Array.isArray(value) && value.length === entry.sets &&
        value.every(item => item === null || validWeight(item))))) {
      throw new Error('Hay pesos inválidos en el respaldo.')
    }
    const latest = Array.isArray(value) ? [...value].reverse().find(validWeight) : value
    if (validWeight(latest)) weightsKg[key] = latest
  }
  const setRecords:SetRecords={}
  if(data.setRecords!==undefined){
    if(!isRecord(data.setRecords))throw new Error('Registros de series inválidos.')
    for(const [key,value] of Object.entries(data.setRecords)){
      const entry=entriesById.get(key)
      if(!entry||!Array.isArray(value)||value.length!==entry.sets||!value.every((item,i)=>item===null||(completed[key]?.[i]===true&&validSetRecord(item))))throw new Error('Registros de series inválidos.')
      setRecords[key]=value
    }
  }
  const sessions:Sessions={}
  if(data.sessions!==undefined){
    if(!isRecord(data.sessions))throw new Error('Sesiones inválidas.')
    for(const [key,value] of Object.entries(data.sessions)){
      if(!routines.some(r=>r.id===key)||!validSession(value))throw new Error('Sesiones inválidas.')
      sessions[key]=value
    }
  }
  return { version: input.version, settings,
    data: migrateWorkoutData({ exercises, routines, completed, weightsKg, setRecords, sessions, mode: data.mode as ThemeMode, accent: data.accent as Accent }) }
}
