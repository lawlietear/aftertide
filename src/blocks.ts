import type {P} from './shared.ts'

// Each street stays open in both directions. Art, physical footprints, camera
// and navigation all use the same district index, including west of the origin.
export const blockW=2016,blockH=1504
export const districts=[
  {name:'落日高架',hue:'#ffad69',lights:0xff732d},
  {name:'锈锚港',hue:'#ff9b47',lights:0xff7122},
  {name:'停电夜市',hue:'#ff65bd',lights:0xff2688},
  {name:'鲸骨花园',hue:'#ffb7d5',lights:0xff91bb},
  {name:'赤门遗址',hue:'#ff7856',lights:0xff4821},
  {name:'候鸟废站',hue:'#ffd59d',lights:0xffab49},
  {name:'沉没实验站',hue:'#78ecff',lights:0x47eaff},
  {name:'雾角灯塔',hue:'#caedff',lights:0x7edbff},
  {name:'坠星机坪',hue:'#c3afff',lights:0x8c98ff}
]
export type Island=P & {kind:number;width:number;span:number;r:number}
export interface Block extends P{col:number;row:number;id:number;seed:number;islands:Island[]}
const centre=[5,7,8,1,0,3,6,2,4]
export function district(col:number,row:number){
  // Three consecutive columns use disjoint sets of landmarks. Offset the
  // rows in outer wards so all nine names stay distinct on a moving chart.
  const index=(i:number)=>((i+1)%3+3)%3
  const offset=Math.floor((col+1)/3)
  return centre[index(row+offset)*3+index(col)]
}
const order=[
 [15,9,12,11,13,19],[16,0,14,11,12,17],[1,19,11,14,9,12],
 [17,2,2,21,13,2],[21,19,3,13,2,12],[4,15,8,11,13,14],
 [22,5,10,14,12,13],[6,16,10,11,13,18],[20,18,7,13,12,14]
]
const sizes=[343,372,362,350,414,369,229,385,338,226,235,217,134,137,252,338,366,347,281,322,345,363,338]
const cache=new Map<string,Block>()
export function block(col:number,row:number):Block{
  const key=col+','+row
  const hit=cache.get(key)
  if(hit)return hit
  const id=district(col,row),x=col*blockW,y=row*blockH
  const seed=(Math.imul(col,73856093)^Math.imul(row,19349663)^15679)>>>0
  let n=seed
  const next=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  const islands:Island[]=[]
  const add=(kind:number,dx:number,dy:number,scale:number)=>{
    const width=sizes[kind]*scale
    const r=kind===2||kind===6||kind===9?32:kind===13?23:kind===14?53:40
    const span=kind===2||kind===9?12:Math.max(0,width*(kind===6?.27:.433)-r)
    islands.push({kind,width,x:x+dx,y:y+dy,span,r})
  }
  const [a,b,c,d,e,f]=order[id]
  const sign=(col||row)&&next()<.5?-1:1
  add(a,-sign*(415+next()*134),-472+next()*90,1.02+next()*.17)
  add(b,sign*(416+next()*150),-467-next()*80,.82+next()*.27)
  add(c,sign*(710+next()*54),390+next()*122,.73+next()*.18)
  add(d,-sign*(628+next()*77),421+next()*104,.84+next()*.15)
  add(e,sign*855,-105+next()*91,.68)
  add(f,-sign*838,52+next()*59,.81)
  if(id===3||id===4)add(2,22,577,.73)
  if(id===5||id===6)add(12,-103,-550,1)
  const result={x,y,col,row,id,seed,islands}
  if(cache.size>=64)cache.delete(cache.keys().next().value!)
  cache.set(key,result)
  return result
}
// Steering and separation visit the same district several times per step.
let last:Block|undefined
export function blockAt(p:P){
  const col=Math.floor(p.x/blockW+.5),row=Math.floor(p.y/blockH+.5)
  if(last&&last.col===col&&last.row===row)return last
  return last=block(col,row)
}
export function localBlocks(p:P){
  const b=blockAt(p),visible:Block[]=[]
  for(let row=b.row-1;row<=b.row+1;row++)
    for(let col=b.col-1;col<=b.col+1;col++)visible.push(block(col,row))
  return visible
}
// Resolve a swept movement step against the short capsule under a landmark.
// The actor can slide around its rounded ends without snapping to a grid.
export function separate(p:P,r=0){
  for(const q of blockAt(p).islands){
    const dy=p.y-q.y,d=q.r+r
    if(Math.abs(dy)>=d||Math.abs(q.x-p.x)>=q.span+d)continue
    const centre=q.x+Math.max(-q.span,Math.min(q.span,p.x-q.x))
    const dx=p.x-centre,l2=dx*dx+dy*dy
    if(l2>=d*d)continue
    if(!l2){p.y+=d;continue}
    const s=d/Math.sqrt(l2)
    p.x=centre+dx*s;p.y=q.y+dy*s
  }
  return p
}
// A local tangent keeps enemies moving to the nearer end of a quay rather
// than pushing straight into it. Long streets and cross-streets remain clear.
export function detour(p:P,to:P,r:number,heading:number){
  for(const q of blockAt(p).islands){
    const y=p.y-q.y,x=p.x-q.x
    if(Math.abs(x)>q.span+q.r+r+29||Math.abs(y)>q.r+r+29)continue
    const edge=Math.max(-q.span,Math.min(q.span,x))
    const dx=x-edge
    if(dx*Math.cos(heading)+y*Math.sin(heading)>=-1)continue
    const along=(to.x+p.x-2*q.x>=0?1:-1)
    if(Math.abs(x)<=q.span)return along>0?0:Math.PI
    const normal=Math.atan2(y,dx)
    const delta=heading-normal
    return normal+(Math.sin(delta)>0?1:-1)*1.52
  }
  return heading
}
