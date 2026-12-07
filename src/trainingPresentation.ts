import { getTrainingGroups, isRoundComplete, type Routine, type RoutineEntry, type AppData } from './model'

export function entryDone(entry: RoutineEntry, completed: AppData['completed']) {
  return Array.from({ length: entry.sets }, (_, i) => completed[entry.id]?.[i] === true).filter(Boolean).length
}
export function getRoundStates(entries: RoutineEntry[], completed: AppData['completed']) {
  const rounds = Math.max(0, ...entries.map(entry => entry.sets))
  return Array.from({ length: rounds }, (_, index) => ({
    index,
    complete: isRoundComplete(entries, completed, index),
    missing: entries.filter(entry => entry.sets > index && completed[entry.id]?.[index] !== true)
  }))
}
export function getSuggestedSet(routine: Routine, completed: AppData['completed'], lastEntryId?: string | null) {
  const groups = getTrainingGroups(routine)
  const preferred = groups.find(group => group.entries.some(entry => entry.id === lastEntryId))
  const ordered = preferred ? [preferred, ...groups.filter(group => group !== preferred)] : groups
  for (const group of ordered) {
    if (group.block && group.entries.length >= 2) {
      const next = getRoundStates(group.entries, completed).find(round => !round.complete)
      if (next) return { entry: next.missing[0], index: next.index }
    } else {
      const entry = group.entries[0]
      const index = Array.from({ length: entry.sets }, (_, i) => i).find(i => !completed[entry.id]?.[i])
      if (index !== undefined) return { entry, index }
    }
  }
  return null
}
