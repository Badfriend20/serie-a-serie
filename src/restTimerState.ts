import { MAX_REST_SECONDS, TIMER_FINISHED_DISPLAY_MS } from './config'

export type TimerState = { routineId: string; enabled: boolean; endsAt: number | null; pausedSeconds: number | null; duration: number }
export const emptyTimer = (routineId: string, enabled: boolean): TimerState => ({ routineId, enabled, endsAt: null, pausedSeconds: null, duration: 0 })
export function restoreTimer(raw: unknown, routineId: string, enabled: boolean, now: number): TimerState {
  const empty = emptyTimer(routineId, enabled)
  if (!enabled || !raw || typeof raw !== 'object') return empty
  const saved = raw as Partial<TimerState>
  if (saved.routineId !== routineId) return empty
  if (typeof saved.pausedSeconds === 'number' && Number.isInteger(saved.pausedSeconds) && saved.pausedSeconds > 0 && saved.pausedSeconds <= MAX_REST_SECONDS) {
    return { ...empty, pausedSeconds: saved.pausedSeconds, duration: Math.max(saved.pausedSeconds, validDuration(saved.duration)) }
  }
  if (typeof saved.endsAt !== 'number' || !Number.isFinite(saved.endsAt) || saved.endsAt <= now - TIMER_FINISHED_DISPLAY_MS || saved.endsAt > now + MAX_REST_SECONDS * 1000) return empty
  return { ...empty, endsAt: saved.endsAt, duration: Math.max(1, validDuration(saved.duration), Math.ceil((saved.endsAt - now) / 1000)) }
}
const validDuration = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.min(MAX_REST_SECONDS, Math.ceil(value)) : 0
export function remainingTime(timer: TimerState, now: number): number | null {
  return timer.pausedSeconds ?? (timer.endsAt === null ? null : Math.max(0, Math.ceil((timer.endsAt - now) / 1000)))
}
export function startTimer(timer: TimerState, seconds: number, now: number): TimerState {
  const duration = Math.max(1, Math.min(MAX_REST_SECONDS, Math.round(seconds)))
  return { ...timer, endsAt: now + duration * 1000, pausedSeconds: null, duration }
}
export function pauseTimer(timer: TimerState, now: number): TimerState {
  const remaining = remainingTime(timer, now)
  if (timer.endsAt === null || !remaining) return timer
  return { ...timer, endsAt: null, pausedSeconds: remaining }
}
export function resumeTimer(timer: TimerState, now: number): TimerState {
  if (timer.pausedSeconds === null) return timer
  return { ...timer, endsAt: now + timer.pausedSeconds * 1000, pausedSeconds: null }
}
export function adjustTimer(timer: TimerState, delta: number, now: number): TimerState {
  const remaining = remainingTime(timer, now)
  if (remaining === null || remaining === 0) return timer
  const next = Math.max(0, Math.min(MAX_REST_SECONDS, remaining + delta))
  const duration = Math.max(1, Math.min(MAX_REST_SECONDS, timer.duration + next - remaining), next)
  if (timer.pausedSeconds !== null && next > 0) return { ...timer, pausedSeconds: next, duration }
  return { ...timer, pausedSeconds: null, endsAt: now + next * 1000, duration }
}
