import { useEffect, useRef, useState } from 'react'
import { TIMER_ALERT_GRACE_MS, TIMER_FINISHED_DISPLAY_MS, TIMER_TICK_MS } from './config'
import { readTimerEnabled, readUiState, saveUiState } from './uiState'
import { armRestChime, clearRestNotification, playRestChime, showRestNotification } from './restAlerts'

type TimerState = { routineId: string; enabled: boolean; endsAt: number | null }

const initialState = (routineId: string): TimerState => {
  const enabled = readTimerEnabled()
  try {
    const saved = JSON.parse(readUiState('timer') ?? 'null') as Partial<TimerState> | null
    if (saved?.routineId === routineId && typeof saved.enabled === 'boolean' &&
        (saved.endsAt === null || (typeof saved.endsAt === 'number' && Number.isFinite(saved.endsAt)))) {
      return { routineId, enabled,
        endsAt: enabled && saved.endsAt && saved.endsAt > Date.now() - TIMER_FINISHED_DISPLAY_MS ? saved.endsAt : null }
    }
    return { routineId, enabled, endsAt: null }
  } catch { /* Ignore an invalid saved countdown. */ }
  return { routineId, enabled, endsAt: null }
}

export function useRestTimer(routineId: string) {
  const [timer, setTimer] = useState(() => initialState(routineId))
  const [now, setNow] = useState(() => Date.now())
  const [alertsEnabled, setAlertsEnabled] = useState(() => readUiState('restAlerts') === 'true' &&
    'Notification' in window && Notification.permission === 'granted')
  const [alertMessage, setAlertMessage] = useState('')
  const alertedAt = useRef(timer.endsAt !== null && timer.endsAt <= Date.now() ? timer.endsAt : null)
  const remaining = timer.endsAt === null ? null : Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
  const update = (next: TimerState) => {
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
    const timeout = window.setTimeout(() => update({ ...timer, endsAt: null }), TIMER_FINISHED_DISPLAY_MS)
    return () => window.clearTimeout(timeout)
  }, [remaining, timer])
  return {
    enabled: timer.enabled,
    remaining,
    alertsEnabled,
    alertMessage,
    alertsAvailable: 'Notification' in window && 'serviceWorker' in navigator,
    toggleAlerts: async () => {
      if (alertsEnabled) {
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
      try {
        const permission = await Notification.requestPermission()
        const granted = permission === 'granted'
        setAlertsEnabled(granted)
        saveUiState('restAlerts', String(granted))
        setAlertMessage(granted ? 'Avisos activados. Android usará el sonido de notificación del sistema.' :
          'Permiso no concedido. Puedes cambiarlo en los ajustes de Chrome.')
      } catch {
        setAlertMessage('No se pudo activar el permiso de notificaciones.')
      }
    },
    toggle: (enabled: boolean) => {
      void clearRestNotification()
      if (enabled) armRestChime()
      saveUiState('timerEnabled', String(enabled))
      update({ routineId, enabled, endsAt: null })
    },
    start: (seconds: number) => {
      void clearRestNotification()
      if (!timer.enabled) return
      armRestChime()
      const current = Date.now()
      setNow(current)
      update({ routineId, enabled: true, endsAt: current + seconds * 1000 })
    },
    stop: () => {
      void clearRestNotification()
      if (timer.endsAt !== null) update({ ...timer, endsAt: null })
    }
  }
}
