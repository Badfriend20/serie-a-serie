import { useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { activatePwaUpdate, checkForPwaUpdate } from './pwaUpdate'

type Status = 'idle' | 'checking' | 'current' | 'applying' | 'error'

export function usePwaUpdates() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [pending, setPending] = useState(false)
  const [reloadReady, setReloadReady] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState('')
  const busy = useRef(false)
  const supported = import.meta.env.PROD && 'serviceWorker' in navigator
  const { needRefresh: [needRefresh], offlineReady: [offlineReady, setOfflineReady] } = useRegisterSW({
    onRegisteredSW: (_url, reg) => setRegistration(reg),
    onRegisterError: () => {
      setStatus('error')
      setMessage('No se pudo preparar el servicio de actualizaciones.')
    },
    onNeedReload: () => setReloadReady(true)
  })
  const hasUpdate = pending || needRefresh || reloadReady
  const isBusy = status === 'checking' || status === 'applying'
  const check = async () => {
    if (!registration || busy.current) return
    if (hasUpdate) { setStatus('idle'); setMessage(''); return }
    busy.current = true
    setStatus('checking')
    setMessage('')
    try {
      if (!navigator.onLine && !registration.waiting) throw new Error('Sin conexión. Conéctate a internet e inténtalo de nuevo.')
      const available = await checkForPwaUpdate(registration)
      setPending(available)
      setStatus(available ? 'idle' : 'current')
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof Error && !navigator.onLine
        ? 'Sin conexión. Conéctate a internet e inténtalo de nuevo.'
        : 'No se pudo buscar la actualización. Inténtalo de nuevo.')
    } finally { busy.current = false }
  }
  const apply = async () => {
    if (busy.current || !hasUpdate) return
    busy.current = true
    setStatus('applying')
    setMessage('')
    try {
      const waiting = registration?.waiting
      if (waiting) await activatePwaUpdate(waiting, navigator.serviceWorker)
      else if (!reloadReady) throw new Error('La actualización aún no está lista. Inténtalo de nuevo.')
      window.location.reload()
    } catch (error) {
      setStatus('error')
      setMessage(error instanceof Error ? error.message : 'No se pudo actualizar. Inténtalo de nuevo.')
      busy.current = false
    }
  }
  return { supported, registered: Boolean(registration), hasUpdate, isBusy, status, message,
    offlineReady, dismissOffline: () => setOfflineReady(false), check, apply }
}

export type PwaUpdates = ReturnType<typeof usePwaUpdates>
