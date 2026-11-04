let audio: AudioContext | null = null

export function armRestChime(): void {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch { /* Sound is optional when Web Audio is unavailable. */ }
}

export function playRestChime(): void {
  if (!audio || audio.state !== 'running') return
  const start = audio.currentTime
  for (const [offset, frequency] of [[0, 880], [0.28, 659]] as const) {
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, start + offset)
    gain.gain.exponentialRampToValueAtTime(0.16, start + offset + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.26)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(start + offset)
    oscillator.stop(start + offset + 0.27)
  }
}

export async function showRestNotification(): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !('serviceWorker' in navigator)) return
  try {
    const registration = await navigator.serviceWorker.ready
    const previous = await registration.getNotifications({ tag: 'serie-a-serie-rest' })
    previous.forEach(notification => notification.close())
    await registration.showNotification('Descanso terminado', {
      body: 'Ya puedes continuar con tu entrenamiento.',
      icon: `${import.meta.env.BASE_URL}pwa-192.png`,
      tag: 'serie-a-serie-rest'
    })
  } catch { /* The countdown remains usable if the OS blocks notifications. */ }
}
