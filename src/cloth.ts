import * as T from 'three'
import type {Pose} from './assets.ts'
import atlas from '../art/anim.json' with {type:'json'}
import {clamp,mix,sin,cos,normAngle,type P} from './shared.ts'

interface Joint extends P {angle:number;velocity:number;z:number}
const N=10,C=atlas.cell
function chain():Joint[]{
  return Array.from({length:N+1},()=>({angle:2.6,velocity:0,x:0,y:0,z:0}))
}
const fabric=[[83,7,34],[182,8,45],[242,21,47],[255,79,59],[255,163,58],[255,228,185]]
// A damped angular spring per bone and forward kinematics keep lengths exact.
// Positions are screen-plane pixels. Depth is sampled against the posed mesh.
export class Streamers {
  readonly bones=[chain(),chain()]
  readonly pixels=new Uint8Array(C*C*4)
  readonly texture=new T.DataTexture(this.pixels,C,C)
  private prevX=0
  private prevY=0
  private momentum={x:0,y:0}
  private ready=false
  reset(){this.ready=false;this.momentum.x=0;this.momentum.y=0}
  update(f:Pose,p:P,t:number,dt:number,whip:number){
    const [tx,ty,z0]=f.tail!
    const x=tx*f.sign,y=ty
    const dx=p.x*.48+x,dy=p.y*.26+y
    if(this.ready&&dt>0){
      const decay=Math.exp(-dt*13)
      this.momentum.x=mix(clamp((dx-this.prevX)/dt,-350,350),this.momentum.x,decay)
      this.momentum.y=mix(clamp((dy-this.prevY)/dt,-230,230),this.momentum.y,decay)
    }
    this.prevX=dx;this.prevY=dy
    const moving=Math.hypot(this.momentum.x,this.momentum.y)
    this.pixels.fill(0)
    for(let k=0;k<2;k++){
      const s=this.bones[k],side=k===1?-1:1
      const r=f.yaw*Math.PI/180
      Object.assign(s[0],{x:atlas.axis+x,y:atlas.base+y+1+k,z:z0-k})
      const n=Math.max(1,Math.ceil(dt*120)),step=dt/n
      for(let slice=0;slice<n;slice++){
        for(let i=1;i<=N;i++){
          const joint=s[i],par=s[i-1],u=i/N
          const oscillation=sin(t*7-4.8*u+k*1.25)+.38*sin(t*12-5*u+k*2)
          const vx=-f.sign*cos(r)*(77+whip*55)-this.momentum.x*.48-14
          const vy=67*u+side*27-7-mix(2,41,clamp(moving/155))-sin(r)*35-this.momentum.y*.44
          const near=Math.atan2(-sin(r)*.67-.28,-cos(r)*f.sign)
          const aim=Math.atan2(vy,vx)+(oscillation*.34+side*.08)*(.55+u)
          let target=near+normAngle(aim-near)*clamp(u*4,.12,1)
          if(i>1)target+=normAngle(par.angle-target)*.39
          if(!this.ready){joint.angle=target;joint.velocity=0}
          const a=normAngle(target-joint.angle)
          joint.velocity+=(a*(720-240*u)-joint.velocity*(38-12*u))*step
          joint.angle+=joint.velocity*step
          if(i>1)joint.angle=par.angle+clamp(normAngle(joint.angle-par.angle),-.67,.67)
          const length=(k?3.12:4.45)*(.77+.23*Math.abs(cos(r)))
          joint.x=par.x+cos(joint.angle)*length
          joint.y=par.y+sin(joint.angle)*length
          joint.z=par.z-sin(r)*length*.8-k*.32
        }
      }
      for(let i=N;i>0;i--)this.strip(s[i-1],s[i],i,k)
    }
    this.ready=true
    this.texture.needsUpdate=true
  }
  private strip(a:Joint,b:Joint,index:number,k:number){
    const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy
    const w=(k?.93:1.92)*(.82+.21*sin(index*.88+k))*(1-.78*(index/N)**4)
    for(let y=Math.max(0,Math.floor(Math.min(a.y,b.y)-4));y<=Math.min(C-1,Math.ceil(Math.max(a.y,b.y)+4));y++){
      for(let x=Math.max(0,Math.floor(Math.min(a.x,b.x)-4));x<=Math.min(C-1,Math.ceil(Math.max(a.x,b.x)+4));x++){
        const u=clamp(((x+.5-a.x)*dx+(y+.5-a.y)*dy)/d)
        const tx=x+.5-a.x-dx*u,ty=y+.5-a.y-dy*u
        const height=Math.sqrt(tx*tx+ty*ty)
        if(height>w+.5)continue
        const z=clamp(Math.round(mix(a.z,b.z,u)*2+128),1,255)
        const o=((C-1-y)*C+x)*4
        if(this.pixels[o+3]>z)continue
        const f=index+u
        const mat=height>w-.07?0:f>8.2&&f<8.51?4:f>8&&f<=8.2?5:ty<-.55?3:(k||dy>1.75?1:2)
        const rgb=fabric[mat]
        this.pixels[o]=rgb[0];this.pixels[o+1]=rgb[1];this.pixels[o+2]=rgb[2];this.pixels[o+3]=z
      }
    }
  }
}
