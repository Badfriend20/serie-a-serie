import styled from 'styled-components'
import {Button} from './Button'
import {Icon} from './Icon'
const Control=styled(Button)`
  justify-self:start; align-self:start; max-width:100%; min-height:44px;
  padding:.55rem .85rem; gap:.55rem; text-align:left;
  color:${({theme})=>theme.accentStrong}; border-color:${({theme})=>theme.border};
  &:hover {border-color:${({theme})=>theme.accentStrong};}
  svg{flex:none;}
  span{overflow-wrap:anywhere;}
`
export function BackButton({destination,onClick}:{destination:string;onClick:()=>void}){
  return <Control variant="secondary" onClick={onClick} aria-label={'Volver a '+destination}><Icon name="back" width="22" height="22"/><span>Volver a {destination}</span></Control>
}
