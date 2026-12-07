export type Position = { x:number; y:number }
export function movement(before:Position, after:Position):Position|null {
  const x=before.x-after.x, y=before.y-after.y
  return Math.abs(x)<.5 && Math.abs(y)<.5 ? null : {x,y}
}
