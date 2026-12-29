import type {Finisher} from './odachi.ts'

export interface P { x:number;y:number }
export const PI=Math.PI,TAU=PI*2, sin=Math.sin,cos=Math.cos
export const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n))
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const dir=(p:P,q:P)=>Math.atan2(q.y-p.y,q.x-p.x)
export const at=(p:P,a:number,d:number)=>({x:p.x+cos(a)*d,y:p.y+sin(a)*d})
export const cp=(p:P)=>({x:p.x,y:p.y})
export const dist=(p:P,q:P)=>Math.hypot(q.x-p.x,q.y-p.y)
export const normAngle=(a:number)=>Math.atan2(sin(a),cos(a))
export const rangeRandom=(seed:number)=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
export {separate as limit} from './blocks.ts'
export const ICE='#6dfcff',AMBER='#ff9736',PINK='#ff335a',MINT='#90ffc4'
export const ROSE='#ff2348',PEARL='#ffefd3'
export const bodySize=1.55
export const unitScale=[2.17,1.95,2.04,2.22,3.1,1.45,1.48,1.85,1.68,2.25,1.47,1.44,1.46,1.45,1.86,1.53]
// The alternate boss occupies frame group 9. Archive and loot IDs are
// species IDs, so the tenth species uses the next available group.
export const foeModel=(kind:number,changed=false)=>changed?9:kind>=9?kind+1:kind
export type Action='idle'|'run'|'dash'|'cut'|'rise'|'split'|'hurt'|'vent'|'glide'|'bank'|'coast'|'load'|'iai'|'skate'|'tide'|'salute'|Finisher
export interface Unit extends P {
  angle:number;moving:number;action:Action;phase:number;flash:number
}
export interface Foe extends Unit{
  id:number;kind:number;hp:number;max:number;radius:number;stun:number;spawn:number
  wind:number;windMax:number;intent:number;target:P;speed:number;progress:number
  recoil:P;lock:number;step:number;slow:number;since:number
  changed?:boolean;blocked?:boolean;mooring?:P
  reaction:'h'|'u'|'d';react:number;duration:number;lift:number;air:number;push:number
}
export interface Player extends Unit {
  hp:number;max:number;dash:number;inv:number;heat:number;boost:number;hurt:number;charges:number
  velocity:P;skid:number;pace:number;pivot?:number;gait?:number
  gesture?:{id:number;at:number}
}
export type Debris=P & {angle:number;kind:number;v:P;age:number;life:number;h:number;rise:number;direction:number;landed:boolean}
export type Urchin=P & {angle:number;age:number;speed:number}
export interface View{
  p:Player;foes:Foe[];time:number;outro?:number;pressure?:number;wrecks:Debris[];urchins:Urchin[]
}
export interface Glow extends P{r:number;power:number;rgb:number[]}

