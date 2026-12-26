import type {Stage} from './stage.ts'
import type {Combat} from './combat.ts'
import {at,clamp,cos,dir,PI,sin,type P} from './shared.ts'
import {glow} from './weather.ts'

type C=CanvasRenderingContext2D
type Point=P & {born:number;angle:number;amount:number;sweep:number;red:boolean}
const pearl='#fff6e8'

// Each sample is left on the actual road. A change of camera or direction
// cannot flip the plume to the other side of the player.
export class Skid {
  private path:Point[]=[]
  private last=-1
  private streak=0
  draw(c:C,w:Stage,g:Combat){
    const p=g.p,t=g.time
    const active=p.action==='bank'||p.action==='dash'||p.action==='coast'||p.action==='glide'
    const fast=p.action==='dash'||p.action==='bank'
    if(active&&t-this.last>(fast?.012:.027)&&Math.hypot(p.velocity.x,p.velocity.y)>38){
      const a=Math.atan2(p.velocity.y,p.velocity.x)
      const point=at(p,a+PI,fast?17:24)
      if(t-this.last>.085)this.streak++
      this.path.push({...point,born:t,angle:a,amount:fast?1:p.action==='glide'?.27:.64,
        red:p.action==='dash'&&g.returning,sweep:this.streak})
      this.last=t
    }
    if(!this.path.length)return
    this.path=this.path.filter(q=>t-q.born<.416)
    c.save()
    c.lineCap='round';c.lineJoin='round'
    for(const side of [-1,1]){
      let prev:P|undefined,last=-1
      for(const q of this.path){
        const age=(t-q.born)/.416
        const edge=at(q,q.angle+side*PI*.5,9+age*24)
        const v=w.screen(edge,1+age*3.5)
        if(prev&&q.sweep===last){
          c.globalAlpha=clamp((1-age)**1.7*(.43+q.amount*.61))
          c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(v.x,v.y)
          c.strokeStyle=q.red?'#f50b32':q.amount>.5?'#82c8ef':'#609dd5'
          c.lineWidth=1+4.3*q.amount*(1-age);c.stroke()
          c.strokeStyle=pearl;c.lineWidth=.6+q.amount*1.68*(1-age);c.stroke()
        }
        prev=v;last=q.sweep
      }
    }
    for(const q of this.path){
      const age=t-q.born,u=age/.416,f=1-u
      const j=Math.round(q.born*120)
      const amp=q.amount,noise=sin(j*8.44)
      const cell=at(q,q.angle+PI+noise*.61,(42+12*noise)*u)
      const pt=w.screen(cell,(5+35*u+noise*7)*amp)
      const scale=pt.k*(.85+.37*noise)*amp
      const d=dir(pt,w.screen(at(cell,q.angle,48),8*amp))
      if(amp>.5&&j%3!==0){
        c.save()
        c.translate(pt.x,pt.y);c.rotate(d)
        const size=(.2+Math.min(1,u*5))*(1-.44*u)
        c.scale(scale*size,scale*size)
        // Curl the leading lip up and leave torn gaps in the receding edge.
        for(const k of [0,1]){
          const x=k?2:-4,y=k?-6:1
          c.fillStyle=q.red?(k?'#ff5c61':'#ad1235'):(k?'#fff6df':'#b0cfea')
          c.globalAlpha=f*f*(k?.74:.49)
          c.beginPath();c.moveTo(x+39,y)
          c.bezierCurveTo(x+6,y-2,x+2,y-19,x-15,y-15)
          c.quadraticCurveTo(x-8,y-12,x-4,y-7)
          c.quadraticCurveTo(x-32,y-19,x-39,y+2)
          c.lineTo(x-24,y-2)
          c.quadraticCurveTo(x-21,y+8,x+22,y+3);c.fill()
        }
        c.restore()
      }
      c.globalAlpha=f*f*amp
      if(amp>.5)glow(c,pt.x,pt.y,42*pt.k,q.red?'#ff2137':'#7ec7ff',.42,13*pt.k)
      for(let i=0;i<4;i++){
        const phase=j*8.42+i*35,theta=q.angle+PI+sin(phase)*1.19
        const h=(181+127*cos(phase*3))*age*amp-514*age*age
        if(h<0)continue
        const pos=at(q,theta,(64+55*sin(phase*3))*u)
        const e=w.screen(pos,h)
        c.fillStyle=i%3?pearl:q.red?'#ff385d':'#8aceff'
        const r=pt.k*(1+amp*(i%3+1))
        c.fillRect(Math.floor(e.x),Math.floor(e.y),r*1.4,r)
      }
    }
    c.restore()
  }
}
