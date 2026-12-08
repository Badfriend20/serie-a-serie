import { useAppStore } from './store'
import { useEffect, useRef, useState } from 'react'
import { TIMER_ALERT_GRACE_MS, TIMER_FINISHED_DISPLAY_MS, TIMER_TICK_MS } from './config'
import { readTimerEnabled, readUiState, saveUiState } from './uiState'
import { emptyTimer, restoreTimer, remainingTime, startTimer, pauseTimer, resumeTimer, adjustTimer, type TimerState } from './restTimerState'
import { armRestChime, clearRestNotification, playRestChime, showRestNotification } from './restAlerts'

const initialState = (routineId: string): TimerState => {
  const enabled = readTimerEnabled()
  try { return restoreTimer(JSON.parse(readUiState('timer') ?? 'null'), routineId, enabled, Date.now()) }
  catch { return emptyTimer(routineId, enabled) }
}

export function useRestTimer(routineId: string) {
  const [timer, setTimer] = useState(() => initialState(routineId))
  const [now, setNow] = useState(() => Date.now())
  const [alertsEnabled, setAlertsEnabled] = useState(() => readUiState('restAlerts') === 'true' &&
    'Notification' in window && Notification.permission === 'granted')
  const [alertsPending,setAlertsPending]=useState(false)
  const [alertMessage, setAlertMessage] = useState('')
  const alertedAt = useRef(timer.endsAt !== null && timer.endsAt <= Date.now() ? timer.endsAt : null)
  const remaining = remainingTime(timer, now)
  const update = (next: TimerState) => {
    useAppStore.getState().setSessionRest(routineId,next.enabled?next.endsAt:null)
    setTimer(next)
    saveUiState('timer', JSON.stringify(next))
  }
  useEffect(() => {
    if (!timer.enabled || timer.endsAt === null) return
    const interval = window.setInterval(() => setNow(Date.now()), TIMER_TICK_MS)
    const refresh = () => setNow(Date.now())
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [timer.enabled, timer.endsAt])
  useEffect(() => {
    if (remaining !== 0 || timer.endsAt === null || alertedAt.current === timer.endsAt) return
    alertedAt.current = timer.endsAt
    if (Date.now() - timer.endsAt > TIMER_ALERT_GRACE_MS) return
    if (document.visibilityState === 'visible') playRestChime()
    else if (alertsEnabled) void showRestNotification()
  }, [remaining, timer.endsAt, alertsEnabled])
  useEffect(() => {
    if (remaining !== 0 || timer.endsAt === null) return
    const timeout = window.setTimeout(() => update(emptyTimer(routineId, timer.enabled)), TIMER_FINISHED_DISPLAY_MS)
    return () => window.clearTimeout(timeout)
  }, [remaining, timer])
  return {
    enabled: timer.enabled,
    remaining,
    paused: timer.pausedSeconds !== null,
    duration: timer.duration,
    pauseResume: () => {
      const current = Date.now(); setNow(current)
      if (timer.pausedSeconds !== null) { armRestChime(); update(resumeTimer(timer, current)) }
      else { void clearRestNotification(); update(pauseTimer(timer, current)) }
    },
    adjust: (delta: number) => {
      const current = Date.now(); setNow(current)
      update(adjustTimer(timer, delta, current))
    },
    alertsEnabled,
    alertMessage,
    alertsAvailable: 'Notification' in window && 'serviceWorker' in navigator,
    alertsPending,
    setAlerts: async (enabled:boolean) => {
      if(alertsPending)return
      if (!enabled) {
        void clearRestNotification()
        setAlertsEnabled(false)
        saveUiState('restAlerts', 'false')
        setAlertMessage('Avisos desactivados.')
        return
      }
      if (!('Notification' in window) || !('serviceWorker' in navigator)) {
        setAlertMessage('Este navegador no permite avisos de la PWA.')
        return
      }
      setAlertsPending(true)
      try {
        const permission = await Notification.requestPermission()
        const granted = permission === 'granted'
        setAlertsEnabled(granted)
        saveUiState('restAlerts', String(granted))
        setAlertMessage(granted ? 'Avisos activados. Android usará el sonido de notificación del sistema.' :
          'Permiso no concedido. Puedes cambiarlo en los ajustes de Chrome.')
      } catch {
        setAlertMessage('No se pudo activar el permiso de notificaciones.')
      } finally {setAlertsPending(false)}
    },
    toggle: (enabled: boolean) => {
      void clearRestNotification()
      if (enabled) armRestChime()
      saveUiState('timerEnabled', String(enabled))
      update(emptyTimer(routineId, enabled))
    },
    start: (seconds: number) => {
      void clearRestNotification()
      if (!timer.enabled) return
      armRestChime()
      const current = Date.now()
      setNow(current)
      update(startTimer(emptyTimer(routineId, true), seconds, current))
    },
    stop: () => {
      void clearRestNotification()
      if (timer.endsAt !== null || timer.pausedSeconds !== null) update(emptyTimer(routineId, timer.enabled))
    }
  }
}
