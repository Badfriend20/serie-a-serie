import { useEffect, useRef, useState } from 'react'
export function useFeedback() {
  const [message,setMessage] = useState('')
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(()=>()=>{ if(timeout.current !== null) clearTimeout(timeout.current) },[])
  return { message, show: (value:string) => {
    if(timeout.current !== null) clearTimeout(timeout.current)
    setMessage(value)
    timeout.current = setTimeout(()=>setMessage(''), 2200)
  }}
}
