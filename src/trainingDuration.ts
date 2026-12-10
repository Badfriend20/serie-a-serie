import { getTrainingGroups, type Routine, type RoutineEntry, type AppData } from './model'
import { DEFAULT_REST_SECONDS, ESTIMATED_SECONDS_PER_REP, ESTIMATED_UNKNOWN_SET_SECONDS,
  ESTIMATED_TRANSITION_MIN_SECONDS, ESTIMATED_TRANSITION_MAX_SECONDS } from './config'

type PlannedSet = { entry: RoutineEntry; rest: number }

export function estimateTrainingDuration(routine: Routine, completed: AppData['completed'] = {}, activeRestSeconds = 0) {
  const steps: PlannedSet[] = []
  for (const group of getTrainingGroups(routine)) {
    const block = group.entries.length >= 2 ? group.block : undefined
    const restFor = (entry: RoutineEntry) => entry.restSeconds ?? DEFAULT_REST_SECONDS
    if (!block) {
      for (const entry of group.entries) {
        for (let i = 0; i < entry.sets; i++) {
          if (!completed[entry.id]?.[i]) steps.push({entry, rest:restFor(entry)})
        }
      }
      continue
    }
    const rounds = Math.max(...group.entries.map(entry => entry.sets))
    for (let i = 0; i < rounds; i++) {
      const pending = group.entries.filter(entry => entry.sets > i && !completed[entry.id]?.[i])
      pending.forEach((entry, index) => {
        const rest = block.restMode === 'each' ? restFor(entry)
          : block.restMode === 'round' && index === pending.length - 1 ? block.restSeconds ?? DEFAULT_REST_SECONDS : 0
        steps.push({entry, rest})
      })
    }
  }
  let min = 0, max = 0
  steps.forEach(({entry, rest}, i) => {
    const target = entry.target
    const work = target?.type === 'time' ? target.seconds
      : target?.type === 'reps' ? target.count * (target.perSide ? 2 : 1) * ESTIMATED_SECONDS_PER_REP
      : ESTIMATED_UNKNOWN_SET_SECONDS
    min += work
    max += work
    const next = steps[i+1]
    if (!next) return // No rest after the final set.
    const changesExercise = next.entry.exerciseId !== entry.exerciseId
    // Setup can happen during a scheduled rest; do not charge the same time twice.
    min += Math.max(rest, changesExercise ? ESTIMATED_TRANSITION_MIN_SECONDS : 0)
    max += Math.max(rest, changesExercise ? ESTIMATED_TRANSITION_MAX_SECONDS : 0)
  })
  const pendingRest = steps.length ? Math.max(0, activeRestSeconds) : 0
  return { minSeconds:min + pendingRest, maxSeconds:max + pendingRest }
}

export function formatTrainingEstimate({minSeconds,maxSeconds}: ReturnType<typeof estimateTrainingDuration>) {
  const min = Math.ceil(minSeconds / 60), max = Math.ceil(maxSeconds / 60)
  return min === max ? '~' + min + ' min' : '~' + min + '–' + max + ' min'
}
