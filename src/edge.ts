// Continuous steel exposure, adapted from the local blade-path study.
// Samples live in world space until draw time. The hand, never the root or
// a predicted target, is the origin of each interpolated sword direction.
import {density,type Motion} from '../rig/rin/motion.mjs'
import {type Action,type Player,type P,bodySize,clamp,mix} from './shared.ts'
import {isFinisher} from './odachi.ts'
import {atlas} from './pose.ts'
import type {Stage} from './stage.ts'

type Edge={heel:number[];tip:number[];bend:number[]}
type Mark=Edge & {x:number;y:number;t:number;phase:number;fade:number}
type Vertex={x:number;y:number;z:number;v:number;s:number;opacity:number}
const windows:Partial<Record<Action,[number,number]>>={
  cut:[.246,.607],rise:[.305,.748],split:[.244,.845],skate:[.13,.608],
  iai:[.064,.473],vent:[.387,.922],tide:[.23,.619],plunge:[.39,.61],wheel:[.255,.795],cross:[.27,.755],pierce:[.32,.58]
}
const carmine=[0x280f23,0x850c36,0xf01038,0xff3f43,0xff9b67,0xfff6de]
const pearl=[0x380f28,0xad1737,0xff3c46,0xff9961,0xffd491,0xffffef]
const amber=[0x4a182c,0xb82d22,0xf55c1b,0xffae36,0xffdfa5,0xffffef]
const ice=[0x112457,0x1051a4,0x109eca,0x44e5f8,0xadfff5,0xf8fffd]
// Keep the sweep in its original grid. Project the fragment centre into
// the denser character depth map, including the moving cloth and hair.
const grid=1.25,size=360,ox=size/2,oy=192
const cell=atlas.cell*density,axis=atlas.axis*density,base=atlas.base*density
const lifetime=.103

export class EdgeTrail{
  pulse=0
  private points:Mark[]=[]
  private live?:Edge
  private radiance=0
  private action:Action='idle'
  private canvas=document.createElement('canvas')
  private ctx=this.canvas.getContext('2d')!
  private ink=this.ctx.createImageData(size,size)
  private tone=carmine
  constructor(){this.canvas.width=this.canvas.height=size}
  reset(){this.points.length=0;this.pulse=this.radiance=0;this.live=undefined}
  sample(p:Player,t:number,motion:Motion,f:Edge){
    const {visualPhase:phase,contacts}=motion
    const a=p.action,window=windows[a],list=this.points
    this.pulse=a==='vent'?clamp((phase-.22)*6):a==='dash'?.64:a==='load'?phase
      :a==='salute'&&phase>.49?clamp((.68-phase)*8):0
    // Both passes of wheel and cross have their own bevel glint, even on a miss.
    for(const key of contacts)this.pulse=Math.max(this.pulse,clamp((isFinisher(a)?1.48:1)-Math.abs(phase-key)*4))
    this.live=f
    this.radiance=window?clamp((phase-window[0]+.052)/.123)*clamp((window[1]+.119-phase)/.138)
      :a==='load'?.85*clamp((phase-.62)/.36):0
    this.pulse=Math.max(this.pulse,this.radiance)
    if(!window)this.action=a
    if(!window){list.length=0;return}
    const last=list.at(-1)
    if(last&&(a!==this.action||phase<last.phase||t-last.t>.05||Math.hypot(p.x-last.x,p.y-last.y)>85))list.length=0
    this.action=a
    while(list.length&&t-list[0].t>lifetime)list.shift()
    if(phase<window[0]||phase>window[1]||last?.t===t)return
    list.push({x:p.x,y:p.y,t,phase,fade:0,heel:f.heel,tip:f.tip,bend:f.bend})
  }
  hold(dt:number){
    // Keep the same solved steel through hit stop. The paint can evaporate
    // without moving the weapon or reconnecting it to a later stroke.
    for(const q of this.points)q.fade+=dt*.67
  }
  height(w:Stage,target:P,center:number,lift:number){
    const m=this.points.at(-1)
    if(!m)return
    const origin=w.project(m),foot=w.project(target),unit=origin.k*bodySize
    const x=origin.x+m.heel[0]*unit,y=origin.y+m.heel[1]*unit
    const dx=(m.tip[0]-m.heel[0])*unit,dy=(m.tip[1]-m.heel[1])*unit
    const u=clamp(((foot.x-x)*dx+(foot.y-(center+lift)*foot.k-y)*dy)/Math.max(1,dx*dx+dy*dy))
    // Only offset a near-side contact along its target's vertical extent.
    // A radial hit behind the player or a ranged extension stays on the enemy.
    const apart=Math.abs(foot.x-x-u*dx)/foot.k
    const h=clamp((foot.y-y-u*dy)/foot.k-lift,center*.29,center*1.18)
    return lift+mix(h,center,clamp((apart-18)/42))
  }
  tangent(w:Stage){
    const end=this.points.at(-1),prior=this.points.at(-2)
    if(!end||!prior)return
    const point=(m:Mark)=>{
      const root=w.project(m)
      return [root.x+root.k*bodySize*mix(m.heel[0],m.tip[0],.73),
              root.y+root.k*bodySize*mix(m.heel[1],m.tip[1],.73)]
    }
    const a=point(prior),b=point(end)
    if(Math.hypot(b[1]-a[1],b[0]-a[0])>2.5)return Math.atan2(b[1]-a[1],b[0]-a[0])
  }
  draw(c:CanvasRenderingContext2D,w:Stage,p:Player,t:number,body:Uint8Array,blue:boolean){
    const list=this.points,n=list.length
    if(n<2&&!this.radiance)return
    const o=w.project(p),unit=bodySize*o.k/grid,a=this.action
    // Project every historic root through the CURRENT camera (including recoil).
    const path=list.map(q=>{
      const pos=w.project(q),k=pos.k*bodySize/unit
      const x=ox+(pos.x-o.x)/unit+q.heel[0]*k,y=oy+(pos.y-o.y)/unit+q.heel[1]*k
      const z=q.heel[2]+(q.y-p.y)*.86/bodySize
      const dx=q.tip[0]-q.heel[0],dy=q.tip[1]-q.heel[1],dz=q.tip[2]-q.heel[2]
      const len=Math.hypot(dx,dy,dz)
      return {x,y,z,k,len,bend:q.bend,dx:dx/len,dy:dy/len,dz:dz/len,tx:x+k*dx,ty:y+k*dy,t:q.t,fade:q.fade}
    })
    let span=0
    for(let j=1;j<n;j++)span+=Math.hypot(path[j].tx-path[j-1].tx,path[j].ty-path[j-1].ty)
    if(span<3&&!this.radiance)return
    this.tone=blue||a==='tide'||a==='pierce'||a==='rise'?ice:a==='iai'||a==='load'||a==='skate'||a==='cross'?amber:a==='vent'?pearl:carmine
    this.ink.data.fill(0)
    let distance=0,prev:Vertex[]|undefined
    for(let j=1;span>=3&&j<n;j++){
      const b=path[j],v=path[j-1],travel=Math.hypot(b.tx-v.tx,b.ty-v.ty)
      const theta=Math.acos(clamp(v.dx*b.dx+v.dy*b.dy+v.dz*b.dz,-1,1))
      if(theta>Math.PI*2/3){prev=undefined;continue}
      const steps=Math.max(1,Math.ceil(theta/.145),Math.ceil(travel/10))
      const sine=Math.sin(theta)
      const speed=travel/(b.len*b.k*60*(b.t-v.t))
      for(let h=prev?1:0;h<=steps;h++){
        const u=h/steps
        const left=theta<1e-4?1-u:Math.sin(theta*(1-u))/sine
        const right=theta<1e-4?u:Math.sin(theta*u)/sine
        const x=mix(v.x,b.x,u),y=mix(v.y,b.y,u),z=mix(v.z,b.z,u)
        const len=mix(v.len,b.len,u),k=mix(v.k,b.k,u)
        const dx=len*k*(v.dx*left+b.dx*right),dy=len*k*(v.dy*left+b.dy*right),dz=len*(v.dz*left+b.dz*right)
        const s=(distance+u*travel)/span,age=(t-mix(v.t,b.t,u)+mix(v.fade,b.fade,u))/lifetime
        const power=clamp((speed-.11)/.46)
        const life=clamp((1-age)*1.36)
        const tail=clamp(1.28-age*1.93)
        const weight=clamp(span/(len*k*.78))*life
        const belly=Math.sin(Math.PI*(.003+s*.88))**.65*(.24+.82*s)
        const width=clamp((.16+.9*power*tail)*weight*(.32*belly+.84*s**1.28),0,.94)
        const alpha=life*clamp((speed-.046)*7.2)*clamp(span/17)
        // The edge and its broken filament have separate widths. The
        // inner wall drops out first, exposing the physical blade again.
        const at=(r:number,q:number,opacity:number):Vertex=>{
          const bend=r*(1-clamp(r))*(17+35*r)
          return {x:x+dx*r+mix(v.bend[0],b.bend[0],u)*bend*k,
            y:y+dy*r+mix(v.bend[1],b.bend[1],u)*bend*k,
            z:z+dz*r+mix(v.bend[2],b.bend[2],u)*bend,v:q,s,opacity}
        }
        const out=1.005+.049*belly
        const lip=.048*weight*belly
        const rib=.012+.081*Math.sin(Math.PI*s)
        const ink=clamp(1.22-age*1.4)
        const fresh=[at(out-width,0,alpha),at(out,1,alpha),
          at(out+rib,.49,alpha*ink),at(out+rib+lip,1,alpha*ink),
          at(out-width*(1.25-.40*s),.5,alpha*tail),at(out-width*(1.18-.38*s),.8,alpha*tail)]
        if(prev){
          for(let b=0;b<6;b+=2){
            this.triangle(prev[b],prev[b+1],fresh[b],body)
            this.triangle(fresh[b],prev[b+1],fresh[b+1],body)
          }
        }
        prev=fresh
      }
      distance+=travel
    }
    if(this.live&&this.radiance)this.illuminate(this.live,this.radiance,body)
    this.ctx.putImageData(this.ink,0,0)
    c.drawImage(this.canvas,o.x-unit*ox,o.y-unit*oy,size*unit,size*unit)
  }
  // Emit directly from the curved, exposed steel. Use actual pixel
  // depth for every halo sample, even with the camera down the blade.
  private illuminate(frame:Edge,power:number,body:Uint8Array){
    const {heel,tip,bend}=frame,data=this.ink.data
    const dx=tip[0]-heel[0],dy=tip[1]-heel[1],dz=tip[2]-heel[2]
    const span=Math.hypot(dx,dy),samples=Math.ceil((span+8)*grid*1.55)
    const radius=(.46+.54*clamp(span/24))*4.7*grid
    const count=this.tone
    for(let j=1;j<=samples;j++){
      const u=j/samples,q=u*(1-u)*(17+35*u)
      const x=ox+(heel[0]+dx*u+bend[0]*q)*grid
      const y=oy+(heel[1]+dy*u+bend[1]*q)*grid
      const depth=128+2*(heel[2]+dz*u+bend[2]*q)
      const r=radius*(.53+.47*Math.sin(u*Math.PI)**.62)
      const l=Math.max(0,Math.floor(x-r)),end=Math.min(size,Math.ceil(x+r))
      const top=Math.max(0,Math.floor(y-r)),floor=Math.min(size,Math.ceil(y+r))
      for(let b=top;b<floor;b++)for(let a=l;a<end;a++){
        const dist=((a+.5-x)**2+(b+.5-y)**2)/(r*r)
        if(dist>1)continue
        const bx=Math.floor((a+.5-ox)*density/grid+axis),by=Math.floor((b+.5-oy)*density/grid+base)
        if(bx>=0&&by>=0&&bx<cell&&by<cell){
          const z=body[by*cell+bx]
          if(z&&z>depth+1.45)continue
        }
        const offset=(b*size+a)*4
        const band=dist<.037?5:dist<.102?4:dist<.228?3:2
        const strength=band===5?1:band===4?.99:band===3?.86:.49*(1-dist)**2
        const alpha=Math.round(255*power*strength)
        if(data[offset+3]>=alpha&&!(band===5&&power>.95))continue
        const rgb=count[band]
        data[offset]=rgb>>16;data[offset+1]=(rgb>>8)&255;data[offset+2]=rgb&255
        data[offset+3]=alpha
      }
    }
  }
  private triangle(a:Vertex,b:Vertex,c:Vertex,body:Uint8Array){
    const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,det=ux*vy-uy*vx
    if(Math.abs(det)<.001)return
    const l=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),r=Math.min(size-1,Math.floor(Math.max(a.x,b.x,c.x)))
    const top=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),floor=Math.min(size-1,Math.floor(Math.max(a.y,b.y,c.y)))
    const data=this.ink.data,inv=1/det
    for(let y=top;y<=floor;y++)for(let x=l;x<=r;x++){
      const px=x+.5-a.x,py=y+.5-a.y
      const j=(px*vy-py*vx)*inv,k=(ux*py-uy*px)*inv,i=1-j-k
      if(i<-.00001||j<-.00001||k<-.00001)continue
      const opacity=i*a.opacity+j*b.opacity+k*c.opacity
      if(opacity<.07)continue
      const bx=Math.floor((x-ox+.5)*density/grid+axis),by=Math.floor((y-oy+.5)*density/grid+base)
      if(bx>=0&&by>=0&&bx<cell&&by<cell){
        const depth=body[by*cell+bx]
        if(depth&&(a.z*i+b.z*j+c.z*k)*2+128<=depth+.8)continue
      }
      const v=i*a.v+j*b.v+k*c.v,s=i*a.s+j*b.s+k*c.s
      // Long tapered cuts into the pigment follow the arc length, not
      // the frame index. A short bright front breaks into strands behind it.
      const vein=v+.35*s-.037*Math.sin(11*s)
      if(vein<.26||vein>.37&&vein<.52-.21*s||v<.19&&s>.81)continue
      const core=.93-.31*s*s
      const band=v>core?5:v>core-.075?4:vein>.84?3:vein>.61?2:vein>.54?1:0
      const off=4*(y*size+x),alpha=opacity*(band===0?172:band===1?210:band===2?237:255)
      if(data[off+3]>alpha)continue
      const rgb=this.tone[band]
      data[off]=rgb>>16;data[off+1]=(rgb>>8)&255;data[off+2]=rgb&255;data[off+3]=alpha
    }
  }
}
