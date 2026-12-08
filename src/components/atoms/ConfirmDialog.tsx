import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import styled from 'styled-components'
import { motion, dialogIn } from '../../motion'
import { Button } from './Button'
import { Icon } from './Icon'

type Request = { title: string; message: string; action: string; danger?: boolean }
type Pending = Request & { resolve: (value: boolean) => void }
const Context = createContext<(request: Request) => Promise<boolean>>(async () => false)
const Dialog = styled.dialog`
  width:min(440px,calc(100% - 2rem)); max-height:85dvh; overflow:auto; padding:1.25rem;
  border:1px solid ${({theme})=>theme.border}; border-radius:${({theme})=>theme.radius.lg};
  background:${({theme})=>theme.surface}; color:${({theme})=>theme.text}; box-shadow:${({theme})=>theme.raisedShadow};
  &[open] { animation:${dialogIn} ${motion.normal}ms ${motion.ease}; }
  &::backdrop { background:#0009; animation:${dialogIn} ${motion.normal}ms ease; }
  h2 { margin:.5rem 0; font-size:1.2rem; overflow-wrap:anywhere; }
  p { color:${({theme})=>theme.muted}; overflow-wrap:anywhere; }
`
const Actions = styled.div`display:flex; flex-wrap:wrap; justify-content:flex-end; gap:.5rem;`
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending,setPending] = useState<Pending|null>(null)
  const current = useRef<Pending|null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const request = (value: Request) => new Promise<boolean>(resolve => {
    current.current?.resolve(false)
    const next = { ...value, resolve }
    current.current = next; setPending(next)
  })
  const finish = (value: boolean) => {
    current.current?.resolve(value); current.current = null
    dialog.current?.close(); setPending(null)
  }
  useEffect(() => {
    if (pending && dialog.current && !dialog.current.open) { dialog.current.showModal(); cancelButton.current?.focus() }
  },[pending])
  return <Context.Provider value={request}>
    {children}
    <Dialog ref={dialog} aria-labelledby="confirmation-title" aria-describedby="confirmation-message" onCancel={event=>{event.preventDefault();finish(false)}}>
      {pending && <>
        <Icon name={pending.danger ? 'alert' : 'check'} width="28" height="28"/>
        <h2 id="confirmation-title">{pending.title}</h2><p id="confirmation-message">{pending.message}</p>
        <Actions><Button ref={cancelButton} onClick={()=>finish(false)}>Cancelar</Button>
          <Button variant={pending.danger ? 'danger' : 'primary'} onClick={()=>finish(true)}>{pending.action}</Button></Actions>
      </>}
    </Dialog>
  </Context.Provider>
}
export const useConfirm = () => useContext(Context)
