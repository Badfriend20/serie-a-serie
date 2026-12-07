import styled from 'styled-components'
import { motion } from '../../motion'

const Track = styled.div`
  display:block; width:100%; height:7px; border:0; border-radius:999px; overflow:hidden;
  background:${({theme})=>theme.elevated};
`
const Fill = styled.div<{ $value:number }>`
  height:100%; width:${({$value})=>$value}%; background:${({theme})=>theme.success};
  border-radius:999px; transition:width ${motion.layout}ms ${motion.ease};
`
export function ProgressBar({value,label}:{value:number;label:string}) {
  const progress=Number.isFinite(value)?Math.max(0,Math.min(100,value)):0
  return <Track role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label={label}>
    <Fill $value={progress}/>
  </Track>
}
