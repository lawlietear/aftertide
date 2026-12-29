export const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n))
export const mix=(a,b,t)=>a+(b-a)*t
export const normAngle=a=>Math.atan2(Math.sin(a),Math.cos(a))

// If the return path would take the sword through the body, use the outboard arc.
export const slideLeadRate=10
export function slideArc(delta){
  return delta< -2.17?delta+2*Math.PI:delta
}
