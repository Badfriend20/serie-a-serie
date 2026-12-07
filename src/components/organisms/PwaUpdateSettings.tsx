import styled from 'styled-components'
import { Icon } from '../atoms/Icon'
import { Button } from '../atoms/Button'
import { Surface } from '../atoms/Surface'
import type { PwaUpdates } from '../../usePwaUpdates'

const Note = styled.p`color:${({ theme }) => theme.muted}; margin:.4rem 0;`
const Group = styled.div`display:flex; flex-wrap:wrap; gap:.5rem; margin-top:.65rem;`
const Activity = styled.progress`width:100%; height:5px; accent-color:${({theme})=>theme.accentStrong};`
const Version = styled.span`overflow-wrap:anywhere;`

export function PwaUpdateSettings({ updates }: { updates: PwaUpdates }) {
  const { supported, registered, hasUpdate, isBusy, status, message, check, apply } = updates
  const description = status === 'checking' ? 'Buscando actualizaciones…' :
    status === 'applying' ? 'Instalando actualización…' :
    status === 'error' ? message :
    hasUpdate ? 'Hay una nueva versión disponible. La aplicación se recargará al actualizar.' :
    !supported ? 'Las actualizaciones están disponibles en la versión publicada de la PWA.' :
    !registered ? 'Preparando el servicio de actualizaciones…' :
    status === 'current' ? 'Estás al día.' : 'Comprueba si hay una versión nueva.'
  return <Surface>
    <h2>Actualizaciones</h2>
    <Note>Versión instalada: <Version>{import.meta.env.VITE_APP_VERSION} · {import.meta.env.VITE_APP_BUILD}</Version></Note>
    <Note role="status" aria-live="polite">{description}</Note>
    {isBusy && <Activity aria-label={status==='checking'?'Buscando actualizaciones':'Instalando actualización'}/>}
    <Group>
      <Button variant={hasUpdate ? 'primary' : 'secondary'}
        disabled={!supported || isBusy || (!registered && !hasUpdate)}
        onClick={() => void (hasUpdate ? apply() : check())}>
        <Icon name="refresh" width="18" height="18"/>{status === 'checking' ? 'Buscando…' : status === 'applying' ? 'Actualizando…' :
          hasUpdate ? 'Actualizar ahora' : 'Buscar actualizaciones'}
      </Button>
    </Group>
    <Note>Tus rutinas, pesos, series y ajustes se conservan al actualizar.</Note>
  </Surface>
}
