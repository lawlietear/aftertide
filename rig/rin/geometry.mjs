// Small meshes in the same 4:1 native grid as the right-facing pose study.
// +X is forward, +Y is up. Positive local Z is Rin's sword side.
export const rad=Math.PI/180,TAU=2*Math.PI
export const pt=(x,y,z)=>[x,y,z]
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
export const mag=a=>Math.sqrt(dot(a,a))
export const normal=a=>scale(a,1/(mag(a)||1))
export const mix=(a,b,k)=>a+(b-a)*k
export const lerp=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k)]
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
export const smooth=x=>(x=clamp(x),x*x*(3-2*x))
export const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
export const rotate=([x,y,z],a)=>[x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a)]
export const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
export const colors={
  line:0x2d1636,deep:0x211127,velvet:0x30213f,ink:0x3b2947,iris:0x56345b,moon:0x87709a,
  ruby:0xcb1e39,rubyShade:0x9f1537,red:0xe22b41,petal:0xee3b4b,sole:0x891c39,wine:0x681633,
  gold:0xffbb55,goldEdge:0xffea9a,brass:0xdd7d41,
  porcelain:0xffdbcd,peach:0xfabeb5,rose:0xea9497,blush:0xffc5b9,lip:0xce7676,
  sleeve:0xfbeae5,cuff:0xf4ddda,seam:0xe2c1c7,edge:0xfff6e9,
  white:0xeee6f8,pearl:0xe7dcf4,light:0xfff3fc,lilac:0xc5afe1,fade:0xa88ccf,
  navy:0x3d3260,shade:0x322348,skirt:0x463969,hem:0x20102b,
  leather:0x834341,crease:0x683337,bagEdge:0x98504b,
  steel:0xcebce4,silver:0xe9e0fb,frost:0xfff7fe,pupil:0x311635,irisTop:0x7b242d,amber:0xff933d,
}
export const parts={head:1,nose:2,fringe:3,ornament:4,pins:5,eye:6,drop:7,hair:8,fly:9,
  neck:10,body:11,jacket:12,pouch:13,skirt:14,inner:15,
  arm:20,sleeve:22,glove:24,hand:26,leg:28,shoe:30,grip:32,guard:33,blade:34}
export class Mesh {
  constructor(){this.nodes=[];this.faces=[];this.facing=[];this.part=1}
  vertex(p){return this.nodes.push(p)-1}
  tri(a,b,c,color,side=0){this.faces.push(a,b,c,color,this.part);this.facing.push(side)}
  join(a,b,color,loop=true,side=0){
    const n=loop?a.length:a.length-1
    for(let i=0;i<n;i++){
      const j=(i+1)%a.length
      const col=typeof color==='function'?color(i,a.length):color
      if(col===undefined)continue
      this.tri(a[i],b[i],b[j],col,side);this.tri(a[i],b[j],a[j],col,side)
    }
  }
}
// Ellipses along a material surface, with the first point facing +X.
const circle=[]
export function ring(m,center,front,axis,n=14,start=0,arc=TAU){
  const list=[]
  const div=arc===TAU?n:n-1
  const table=start===0&&arc===TAU?(circle[n]??=Array.from({length:n},(_,i)=>[Math.cos(TAU*i/n),Math.sin(TAU*i/n)])):null
  for(let j=0;j<n;j++){
    const c=table?table[j][0]:Math.cos(start+arc*j/div),s=table?table[j][1]:Math.sin(start+arc*j/div)
    list.push(m.vertex([center[0]+front[0]*c+axis[0]*s,center[1]+front[1]*c+axis[1]*s,center[2]+front[2]*c+axis[2]*s]))
  }
  return list
}
export function cap(m,a,point,color,side=0){
  const c=m.vertex(point)
  for(let i=0;i<a.length;i++)m.tri(c,a[i],a[(i+1)%a.length],color,side)
}
// Rows are [vertical, forward centre, half length, half width, colour below].
// The frame is usable for tilted shoes, the trunk, the head and rolled cuffs.
export function loft(m,center,rows,n=14,up=Y,front=X,side=Z){
  let last
  // The local axes can be mirrored on a shoe. Determine the orientation
  // from the actual basis and the direction of the stack.
  const sign=Math.sign((rows[0][0]-rows[1][0])*dot(cross(front,up),side))
  for(let i=0;i<rows.length;i++){
    const [y,x,rx,rz,color]=rows[i],pos=add(add(center,up,y),front,x)
    const next=ring(m,pos,scale(front,rx),scale(side,rz),n)
    if(last)m.join(last,next,rows[i-1][4],true,sign)
    else cap(m,next,pos,color,sign)
    if(i===rows.length-1)cap(m,next,pos,color??rows[i-1][4],-sign)
    last=next
  }
}
export function ball(m,o,r,h,w,color,n=10,up=Y,front=X,side=Z){
  loft(m,o,[[h*.94,0,.35*r,.35*w,color],[h*.58,0,.81*r,.81*w,color],
    [0,0,r,w,color],[-h*.58,0,.81*r,.81*w,color],[-h*.94,0,.35*r,.35*w,color]],n,up,front,side)
}
export function frame(a,b,z=Z){
  const dir=normal(sub(b,a))
  let f=cross(dir,z)
  if(dot(f,f)<.0001)f=cross(dir,X)
  f=normal(f)
  return [dir,f,cross(f,dir)]
}
export function rod(m,a,b,r,t,color,n=8){
  const [,f,s]=frame(a,b)
  const p=ring(m,a,scale(f,r),scale(s,r),n),q=ring(m,b,scale(f,t),scale(s,t),n)
  m.join(p,q,color,true,-1);cap(m,p,a,color,-1);cap(m,q,b,color,1)
}
// Sweep an elliptical section along the curve with a transported axis,
// rather than rotating every segment independently at its last sample.
export function sweep(m,spine,widths,depths,color,n=10,reference=Z,chain){
  let last,axis=reference
  for(let j=0;j<spine.length;j++){
    const a=spine[Math.max(0,j-1)],b=spine[Math.min(spine.length-1,j+1)]
    const [,v,z]=frame(a,b,axis)
    axis=z
    if(chain)m.bind?.(chain+j)
    const row=ring(m,spine[j],scale(v,widths[j]),scale(z,depths[j]),n)
    const tone=Array.isArray(color)?color[j]:color
    if(last)m.join(last,row,tone,true,-1)
    else cap(m,row,spine[j],tone,-1)
    if(j===spine.length-1)cap(m,row,spine[j],tone,1)
    last=row
  }
}
export function ribbon(m,a,b,color){
  const p=a.map(q=>m.vertex(q)),u=b.map(q=>m.vertex(q))
  m.join(p,u,color,false)
}
export function bezier(p,a,b,q,n=12){
  const path=[]
  for(let j=0;j<=n;j++){
    const t=j/n,w=1-t
    path.push([0,1,2].map(i=>w*w*w*p[i]+3*t*w*w*a[i]+3*t*t*w*b[i]+t*t*t*q[i]))
  }
  return path
}
