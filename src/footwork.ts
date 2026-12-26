import {blockAt,type Island} from './blocks.ts'
import {bodySize,clamp,cos,sin,PI,normAngle,mix,limit,type Player} from './shared.ts'

export const dashDuration=.183
export const bankDuration=.233
const coastDuration=.206
const smooth=(t:number)=>t*t*(3-2*t)
export function dashDistance(t:number){
  // Compress, cut through, run out. The last beat retains enough speed to bank.
  const u=clamp((t-.072)/.928)
  return .034*clamp(t/.072)+.966*(1-(1-u)**1.72)
}

// Locomotion is integrated at the combat rate, independently of rendering.
// The hips can already be turning while momentum still carries the feet along
// the old line. The incoming and outgoing directions meet on a shallow arc.
export class Footwork {
  private run=0
  private from=0
  private turn=0
  private entrySpeed=0
  private steer=0
  private lock=0
  private coast=0
  private heading=0
  private rail?:Island
  private tangent=0
  private intent=0
  bank=0
  primed=0
  reset(p:Player){
    this.rail=undefined
    this.coast=this.run=this.bank=this.primed=this.lock=0
    p.velocity.x=p.velocity.y=p.pace=p.skid=0
  }
  land(p:Player,back:boolean){
    this.coast=coastDuration
    this.primed=.48
    this.heading=p.angle
    this.run=.59
    const speed=back?0:456
    p.velocity.x=speed*cos(p.angle)
    p.velocity.y=speed*sin(p.angle)
    p.skid=back?.58:1
  }
  drive(p:Player,x:number,y:number,dt:number,rate:number,mobility:number){
    const going=x!==0||y!==0,v=p.velocity,speed=Math.hypot(v.x,v.y)
    const heading=speed>15?Math.atan2(v.y,v.x):this.heading
    const intent=going?Math.atan2(y,x):heading
    const inputTurn=Math.abs(normAngle(intent-this.intent))>.97
    this.intent=intent
    // A held direction into a flat foundation has no tangential component.
    // Pick one exit, then keep that side around the rounded end. Recomputing
    // the side each step can reverse it as the pointer moves behind the wall.
    const previous=this.rail
    this.rail=undefined
    if(going&&!this.bank){
      for(const q of blockAt(p).islands){
        const dy=p.y-q.y,u=p.x-q.x
        const dx=u-clamp(u,-q.span,q.span),r=Math.hypot(dx,dy)
        if(r>q.r+14+(previous===q?18:8)||r<.01)continue
        const nx=dx/r,ny=dy/r
        if(nx*x+ny*y>-.055)continue
        const tx=-ny,ty=nx,dot=x*tx+y*ty
        if(previous!==q||inputTurn){
          const shorter=Math.abs(tx)>.4?(u<0?-tx:tx):ty
          this.tangent=Math.sign(Math.abs(dot)>.15?dot:shorter)||1
        }
        this.rail=q
        x=tx*this.tangent*.995-nx*.1
        y=ty*this.tangent*.995-ny*.1
        break
      }
    }
    const direction=going?Math.atan2(y,x):heading
    let delta=normAngle(direction-heading)
    const hard=Math.abs(delta)>1.08&&speed>234&&(!this.rail&&!previous||inputTurn)
    this.lock=Math.max(0,this.lock-dt);this.primed=Math.max(0,this.primed-dt)
    this.run=going?Math.min(.87,this.run+dt):Math.max(0,this.run-dt*3.4)
    const gait=smooth(clamp((this.run-.23)/.46))
    const desired=(310+155*gait)*rate
    let started=false
    if(going&&hard&&!this.lock&&!this.bank&&mobility>.3){
      if(Math.abs(delta)>PI-.05)delta=(Math.cos(heading)>0?-1:1)*PI
      this.from=heading;this.turn=delta;this.entrySpeed=speed
      this.bank=bankDuration;this.coast=0;this.lock=.318
      this.run=.63;this.primed=.67;started=true
    }
    if(!going&&speed>353&&!this.coast&&!this.bank)this.coast=coastDuration
    if(this.bank>0){
      const t=1-this.bank/bankDuration
      // Loaded boot, carving edge, drive off. Input can shorten the exit.
      const k=smooth(clamp((t-.075)/.85))
      const a=this.from+this.turn*k
      const speed=mix(this.entrySpeed,desired,k)*(1-.32*sin(PI*t))
      const settle=smooth(clamp((t-.62)/.38))
      v.x=mix(cos(a)*speed,x*desired,settle)
      v.y=mix(sin(a)*speed,y*desired,settle)
      this.heading=this.from+this.turn*smooth(clamp((t+.035)/.8))
      this.heading+=normAngle(direction-this.heading)*settle
      this.steer=t
      p.skid=.51+.49*sin(t*PI)
      this.bank=Math.max(0,this.bank-dt)
    }else{
      this.coast=Math.max(0,this.coast-dt)
      const coast=this.coast/coastDuration
      const response=going?(hard?26:18):coast>0?16:29
      const grip=1-Math.exp(-dt*response)
      v.x=mix(v.x,x*desired,grip);v.y=mix(v.y,y*desired,grip)
      if(!going&&Math.hypot(v.x,v.y)<7)v.x=v.y=0
      if(going)this.heading=speed>28?heading+delta*.55:direction
      p.skid=Math.max(this.rail ? .54:0,coast**.8)
    }
    const beforeX=p.x,beforeY=p.y
    p.x+=v.x*dt*mobility;p.y+=v.y*dt*mobility
    limit(p,14)
    const step=Math.hypot(p.x-beforeX,p.y-beforeY)
    // A single stride from the standing step to full sprint.
    if(going&&speed<7)p.moving=Math.floor(p.moving)+.5
    p.gait=gait
    p.moving+=step/((66+38*gait)*bodySize)
    p.pace=clamp((step/Math.max(dt,.0001)-272)/177)
    return started
  }
  blocked(){return this.bank>bankDuration*.68}
  pose(p:Player,going:boolean){
    // A fast slide can finish before the dash's landing animation expires.
    // Its facing has already superseded the old exit heading.
    if(p.action==='skate')this.coast=0
    if(this.bank>0){
      p.action='bank';p.phase=this.steer;p.angle=this.heading
    }else if(this.coast>0&&(!going||this.coast>.124)){
      p.action='coast';p.phase=1-this.coast/coastDuration;p.angle=this.heading
    }else if(going&&Math.hypot(p.velocity.x,p.velocity.y)>20){
      p.action=p.pace>.49?'glide':'run';p.angle=this.heading
      p.phase=p.moving%1
    }else {p.action='idle';p.phase=0}
  }
}
