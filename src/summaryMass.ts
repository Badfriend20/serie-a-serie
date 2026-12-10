import { KG_PER_LB } from './config'

// The source of truth remains kilograms; both labels are derived independently.
export function formatSummaryMass(kg:number,unit:'kg'|'lb') {
  const number=(value:number)=>value.toLocaleString('es-MX',{maximumFractionDigits:1})
  const kgLabel=number(kg)+' kg', lbLabel=number(kg/KG_PER_LB)+' lb'
  return unit==='lb'?{primary:lbLabel,secondary:kgLabel}:{primary:kgLabel,secondary:lbLabel}
}
