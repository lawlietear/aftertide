import meta from '../art/anim.json' with {type:'json'}
import {cos,sin,clamp} from './shared.ts'
export type Pose={id:number;sign:number;x:number;y:number;yaw:number;box:number[];tail?:number[];head:number[];hip?:number[];tip?:number[];palm?:number[];heel?:number[];soles?:number[][];stance?:number[][];footing?:number[][]}
export function pose(name:string,ratio:number,angle:number):Pose{
  const group=meta.groups[name as keyof typeof meta.groups], d=cos(angle), flip=d<0?-1:1
  const yaw=Math.atan2(sin(angle),Math.abs(d))*180/Math.PI
  let k=0
  for(let j=1;j<group.angles.length;j++)if(Math.abs(yaw-group.angles[j])<Math.abs(yaw-group.angles[k]))k=j
  let n=group.loop?Math.floor((ratio%1)*group.count):Math.round(clamp(ratio)*(group.count-1))
  // Do not show the impact posture on the last tick of the wind-up.
  const contact=contactPhase[name]
  if(contact&&ratio<contact)n=Math.min(n,Math.round(contact*(group.count-1))-1)
  const id=group.start+group.count*k+n
  return {id,sign:flip,yaw:group.angles[k],...meta.frames[id]}
}
export const atlas=meta

export const forms=['cut','rise','split'] as const
export const contactPhase:Record<string,number>={cut:.5,rise:5/11,split:.5,skate:.4,iai:1/3,tide:10/28}
export const contacts=forms.map(name=>contactPhase[name])
// Range is measured at the actual contact key, in the side-on projection.
export const range=forms.map((form,i)=>pose(form,contacts[i],0).tip![0]*2)

