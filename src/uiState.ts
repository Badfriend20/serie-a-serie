type UiKey = 'page' | 'routine' | 'timer' | 'timerEnabled' | 'weightUnit' | 'restAlerts' | 'haptics' | 'collapseCompleted' | 'compact' | 'showSessionClock' | 'showEstimatedDuration' | 'expandRestTimer' | 'trainingFocused'

const keyFor = (key: UiKey) => `serie-a-serie:ui:${key}`

export function readUiState(key: UiKey): string | null {
  try {
    return window.localStorage.getItem(keyFor(key))
  } catch {
    return null
  }
}

export function saveUiState(key: UiKey, value: string): void {
  try {
    window.localStorage.setItem(keyFor(key), value)
    window.dispatchEvent(new Event('serie-a-serie:ui-change'))
  } catch {
    // The current view still works if browser storage is unavailable.
  }
}

export function readTimerEnabled(): boolean {
  const saved = readUiState('timerEnabled')
  if (saved === 'true' || saved === 'false') return saved === 'true'
  try {
    return JSON.parse(readUiState('timer') ?? 'null')?.enabled === true
  } catch {
    return false
  }
}

export function readWeightUnit(): 'kg' | 'lb' {
  return readUiState('weightUnit') === 'lb' ? 'lb' : 'kg'
}

export const readHaptics = () => readUiState('haptics') === 'true'
export const readCollapseCompleted = () => readUiState('collapseCompleted') === 'true'

export function subscribeUiState(listener:()=>void) {
  window.addEventListener('serie-a-serie:ui-change',listener)
  window.addEventListener('storage',listener)
  return ()=>{window.removeEventListener('serie-a-serie:ui-change',listener);window.removeEventListener('storage',listener)}
}

export const readCompact = () => readUiState('compact') === 'true'

// Existing installations keep the clock visible until the user hides it.
export const readShowSessionClock = () => readUiState('showSessionClock') !== 'false'

export const readShowEstimatedDuration = () => readUiState('showEstimatedDuration') !== 'false'

export const readExpandRestTimer = () => readUiState('expandRestTimer') !== 'false'
