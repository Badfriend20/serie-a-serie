import styled from 'styled-components'
import { motion } from '../../motion'

const Circle = styled.span`
  position:relative; display:grid; place-items:center; flex:none; width:44px; height:44px; border-radius:50%;
  font-variant-numeric:tabular-nums;
`
const Count = styled(Circle)<{ $complete:boolean }>`
  background:${({theme})=>theme.elevated}; color:${({theme,$complete})=>$complete?theme.success:theme.text};
  font-size:.75rem; font-weight:750;
`
const Ring = styled.svg`position:absolute; inset:0; width:100%; height:100%; pointer-events:none;`
const RingTrack = styled.circle`fill:none; stroke:${({theme})=>theme.border}; stroke-width:3;`
const RingFill = styled.circle`
  fill:none; stroke:${({theme})=>theme.success}; stroke-width:3; stroke-linecap:round;
  transition:stroke-dashoffset ${motion.normal}ms ${motion.ease},opacity ${motion.fast}ms ease;
`

export function SetProgressRing({done,total}:{done:number;total:number}) {
  const progress=total>0?Math.max(0,Math.min(100,done/total*100)):0
  return <Count $complete={total>0&&done===total} aria-label={done+' de '+total+' series completadas'}>
    <Ring viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <RingTrack cx="22" cy="22" r="20.5"/>
      <RingFill cx="22" cy="22" r="20.5" pathLength="100" strokeDasharray="100" strokeDashoffset={100-progress} opacity={progress>0?1:0} transform="rotate(-90 22 22)"/>
    </Ring>
    {done}/{total}
  </Count>
}
