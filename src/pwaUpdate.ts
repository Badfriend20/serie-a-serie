// Keep the native service-worker lifecycle separate from React so it can be tested.
export const UPDATE_TIMEOUT_MS = 60_000

function waitForInstall(worker: ServiceWorker): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeout)
      worker.removeEventListener('statechange', inspect)
    }
    const fail = (message: string) => { cleanup(); reject(new Error(message)) }
    const inspect = () => {
      if (worker.state === 'redundant') fail('No se pudo instalar la actualización.')
      else if (['installed', 'activating', 'activated'].includes(worker.state)) {
        cleanup()
        resolve()
      }
    }
    const timeout = setTimeout(() => fail('La descarga tardó demasiado. Inténtalo de nuevo.'), UPDATE_TIMEOUT_MS)
    worker.addEventListener('statechange', inspect)
    inspect()
  })
}

export async function checkForPwaUpdate(registration: ServiceWorkerRegistration): Promise<boolean> {
  if (registration.waiting) return true
  if (registration.installing) {
    await waitForInstall(registration.installing)
    if (registration.waiting) return true
  }
  let found: ServiceWorker | null = null
  const capture = () => { found = registration.installing }
  registration.addEventListener('updatefound', capture)
  try {
    await registration.update()
    const worker = registration.installing ?? found
    if (worker) await waitForInstall(worker)
    return Boolean(registration.waiting)
  } finally {
    registration.removeEventListener('updatefound', capture)
  }
}

// Workbox's prompt mode listens for SKIP_WAITING. Reload only once the new
// worker controls this page, never on a timer or while merely checking.
export function activatePwaUpdate(worker: ServiceWorker, container: ServiceWorkerContainer): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timeout)
      container.removeEventListener('controllerchange', inspect)
      worker.removeEventListener('statechange', inspect)
    }
    const fail = (error: unknown) => { cleanup(); reject(error) }
    const inspect = () => {
      if (container.controller === worker) { cleanup(); resolve() }
      else if (worker.state === 'redundant') fail(new Error('La actualización dejó de estar disponible.'))
    }
    const timeout = setTimeout(() => fail(new Error('No se pudo activar la actualización. Inténtalo de nuevo.')), UPDATE_TIMEOUT_MS)
    container.addEventListener('controllerchange', inspect)
    worker.addEventListener('statechange', inspect)
    try {
      if (container.controller !== worker) worker.postMessage({ type: 'SKIP_WAITING' })
      inspect()
    } catch (error) { fail(error) }
  })
}
