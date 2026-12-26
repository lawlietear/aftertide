// Interpolate IK targets before solving the articulated pose. A direction
// reversal turns the whole body in 3D. It never flips an image.
import {slideArc,slideLeadRate} from '../src/odachi.ts'
import {animate,runner} from './runner.mjs'
import {render} from './raster.mjs'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(x,n=1)=>Math.max(-n,Math.min(n,x))
const mix=(a,b,k)=>a+(b-a)*k
const smooth=t=>t*t*(3-2*t)
const rad=Math.PI/180
export const density=1.25

// A cast is an upper-body gesture over the live gait. Its free hand
// leads the spell, while the weapon stays outboard and the support foot
// is still solved in world space. Attacks can take over on the next tick.
// Length, lean, twist, grip X/Y, blade pitch/yaw, free wrist X/Y/Z.
const casting=[
 [.32, 19,-24,  2,25,184,17, 22,36,-5],
 [.31,  3, 24, 13,29,179,11, 13,43,-5],
 [.48, -4, 19,  9,26,196,13, 10,51,-6],
 [.34, 24,-17,  4,28,187,17, 24,33,-4],
 [.41,  9, 32, 12,23,185,19,  4,43,-8],
 [.28, 19,-19,  4,24,180,16, 23,36,-5]
]
export class Motion {
  rig=runner()
  feet={}
  locks=[]
  reset(){
    this.action=''
    this.frame=null
    this.lastAngle=undefined
    this.rejoin=false
    this.locks=[]
    this.feet={}
    this.spin=this.swing=0
  }
  sample(p,time,dt){
    const a=p.action
    const phase=a==='idle'?(time*.91)%1:a==='run'?p.moving%1:p.phase
    if(!this.action)this.yaw=p.angle
    const lead=p.pivot===undefined?0:wrap(p.pivot-p.angle)
    const anticipates=Math.abs(lead)>.45
    const aiming=a==='dash'&&anticipates
    const target=aiming?p.pivot:p.angle+(anticipates?lead*.82:0)
    const delta=wrap(target-this.yaw)
    const walking=a==='run'||a==='glide'
    const rolling=walking&&(this.action==='run'||this.action==='glide')
    if(!rolling)this.rejoin=walking&&this.action==='skate'&&Math.abs(delta)>.58
    // Queue the shoulder turn during the dash. When running out of the cut,
    // keep the hilt and trailing edge on that same side on the way back.
    const turning=this.rejoin?-slideArc(-delta):aiming||a==='skate'&&phase<=.4?slideArc(delta):delta
    this.gait=p.gait??(a==='glide'?1:0)
    if(this.action!==a&&!rolling){
      this.settling=a==='idle'&&(this.action==='run'||this.action==='glide')
      this.pivotCut=a==='skate'&&Math.abs(turning)>.58
      this.reverseSpin=a==='split'&&Math.abs(wrap(p.angle-this.lastAngle))>1.25
      this.start=this.frame
      this.plants={...this.feet}
      this.fromSpin=this.spin||0
      this.enter=0;this.priorPhase=0
      const trailing=this.action==='skate'||this.action==='cut'||this.action==='rise'
      this.duration=a==='idle'||a==='coast'||a==='run'||a==='glide'?(trailing?.192:.151)
        :a==='dash'?.138:a==='bank'?.119:a==='load'?.102:a==='iai'?.044:a==='split'?.124:.098
      this.pickingUp=walking&&this.action==='idle'
      if(this.pickingUp)this.duration=.114
      if(this.rejoin){
        // Unwind during one airborne step. A shallow course correction
        // needs less lift than a full turn against the direction of travel.
        this.runoutRate=Math.max(15.3,Math.abs(turning)/.198)
        this.runoutHeight=4.55*Math.min(1,(Math.abs(turning)-.58)/1.59)
      }
      if(this.settling){
        this.duration=.193
        this.support=this.feet[1][1]<=this.feet[-1][1]?1:-1
      }
    }
    this.action=a
    this.enter+=dt
    // Acceleration and anticipation can overlap, but the contact key must
    // land at the intended angle, including at higher attack speeds.
    const deadline={cut:.43,rise:.39,split:.40,iai:.29,skate:.396,tide:.30,plunge:.39,wheel:.30,cross:.37,pierce:.39}[a]
    this.weight=!this.start?1:smooth(Math.min(1,Math.max(this.enter/this.duration,deadline?phase/deadline:0)))
    const rate=aiming?slideLeadRate:anticipates?19:a==='bank'?21:this.pivotCut?13.5:deadline?17.3:this.rejoin?this.runoutRate:15.3
    const step=phase-(this.priorPhase??0)
    const remaining=deadline&&phase<deadline&&step>0?(deadline-phase)/step:0
    // For a late reversal reserve the largest rotation for the sweep;
    // enter the turn while the centre of mass is still loaded.
    const catchup=deadline&&!anticipates&&(!this.pivotCut||phase>=.21)&&phase<=deadline+.11?Math.abs(turning)/(1+remaining):0
    const turn=clamp(turning,Math.max(rate*dt,catchup))
    this.priorPhase=phase
    this.lastAngle=p.angle
    this.yaw=wrap(this.yaw+turn)
    if(this.rejoin&&this.weight===1&&Math.abs(turning)<.01)this.rejoin=false
    const flight=this.rejoin?Math.min(1,this.enter/this.duration):0
    this.lift=this.rejoin?this.runoutHeight*4*flight*(1-flight):0
    this.dt=dt
    this.turn=turn
    this.swing=(this.swing??0)*Math.exp(-dt*21)+turn
    this.spell=p.gesture&&(a==='idle'||walking)?casting[p.gesture.id]:undefined
    if(this.spell){
      const t=(time-p.gesture.at)/this.spell[0]
      if(t<0||t>=1)this.spell=undefined
      else this.pulse=(walking?.7:1)*smooth(Math.min(1,.26+t*4.3))*smooth(Math.min(1,(1-t)*1.6))
    }
    animate(this.rig,a,phase,this)
    const yaw=this.yaw/rad
    const frame=render(this.rig,yaw,12,density)
    return {...frame,yaw}
  }
  posture(target){
    if(this.spell){
      const [,lean,twist,hx,hy,pitch,yaw,lx,ly,lz]=this.spell
      const weight=this.pulse,run=this.action!=='idle'
      const dx=run?target[1]+2.8:0,dy=run?target[0]-26:0
      target[2]=mix(target[2],lean+(run?12:0),weight)
      target[3]=mix(target[3],twist,weight)
      target[4]=mix(target[4],hx+dx,weight)
      target[5]=mix(target[5],hy+dy,weight)
      target[6]=mix(target[6],10.4,weight)
      target[7]=mix(target[7],pitch,weight)
      target[8]=mix(target[8],yaw,weight)
      target[9]=mix(target[9],lx+dx,weight)
      target[10]=mix(target[10],ly+dy,weight)
      target[11]=mix(target[11],lz,weight)
    }
    const w=this.weight
    if(w===1)return this.frame=target
    const from=this.start
    const f=from.map((a,i)=>mix(a,target[i],w))
    const bend=4*w*(1-w)
    // The returning blade describes an outboard arc, never a straight
    // line through the waist. Keep the hand and hilt on the same chain.
    const axes=b=>{
      const reverse=Math.cos(b[7]*rad)<0
      return [Math.asin(Math.sin(b[7]*rad))/rad,b[8]+(reverse?180:0)]
    }
    const [e0,s0]=axes(from),[e1,s1]=axes(target)
    let sweep=wrap((s1-s0)*rad)/rad
    if(Math.abs(sweep)>120&&Math.sin((s0+sweep*.5)*rad)>0)sweep-=Math.sign(sweep)*360
    const angle=s0+sweep*w
    const reverse=Math.cos(angle*rad)<0
    const height=mix(e0,e1,w)+bend*3
    f[7]=reverse?180-height:height
    f[8]=angle-(reverse?180:0)
    f[6]+=bend*Math.min(5,Math.abs(sweep)*.05)
    const lean=Math.min(1,Math.abs(this.swing)*1.33)
    f[0]-=lean*bend*.6
    if(this.settling){
      f[0]-=1.9*bend
      f[1]+=1.7*bend
      f[2]+=4.9*bend
    }
    if(this.action==='cut')f[0]-=.72*bend
    f[2]-=bend*lean*11
    f[1]*=1-bend*lean*.51
    // Move the pelvis, both wrist targets and the feet together, then
    // solve the limbs. This leaves contact, input and invulnerability alone.
    if(this.lift){
      f[0]+=this.lift
      f[5]+=this.lift
      f[10]+=this.lift
    }
    this.frame=f
    return f
  }
  foot(side,goal){
    const start=this.plants[side]
    // Lift the free heel on the first step, before the upper body leans.
    let weight=this.pickingUp&&side<0?Math.min(1,this.enter/.084):this.weight
    if(this.settling&&weight<1){
      // Land the airborne foot first. Let the supporting leg release
      // slightly later so the two boots never close on the same beat.
      const support=side===this.support
      weight=smooth(Math.min(1,Math.max(0,support?(this.enter-.044)/.149:this.enter/.121)))
    }
    const next=!start||weight===1?goal:goal.map((v,i)=>mix(start[i],v,weight))
    if(this.settling&&side===this.support)next[1]+=Math.sin(Math.PI*weight)*2.36
    // Work in the support plane so boots pass one another on a
    // curved step during a reversal instead of swapping screen sides.
    if(this.lift)next[1]+=this.lift
    const prev=this.feet[side]
    const running=this.action==='run'||this.action==='glide'
    const canStep=['bank','skate','dash','coast'].includes(this.action)
    if(prev&&this.dt&&(this.weight<1||canStep)){
      const a=this.turn,cos=Math.cos(a),sin=Math.sin(a)
      const x=prev[0]*cos+prev[2]*sin,z=-prev[0]*sin+prev[2]*cos
      const range=Math.hypot(next[0]-x,next[1]-prev[1],next[2]-z)
      const speed=this.rejoin?212:running?342:177
      const u=Math.min(1,this.dt*speed/Math.max(.001,range))
      next[0]=mix(x,next[0],u)
      next[1]=mix(prev[1],next[1],u)
      next[2]=mix(z,next[2],u)
      next[3]=mix(prev[3],next[3],Math.min(u,.48))
    }
    // Release the pivot foot progressively into the distance-driven step.
    if(this.rejoin&&this.weight>.54&&this.weight<1){
      const intoStride=smooth((this.weight-.54)/.46)
      for(let j=0;j<4;j++)next[j]=mix(next[j],goal[j]+(j===1?this.lift:0),intoStride)
    }
    this.feet[side]=next
    return next
  }
  // Each lock follows the preceding movement with a different delay.
  // Values are World yaw and pitch, bone lengths stay constant.
  trail(id,segment,angle,pitch){
    const old=this.locks[id]
    const u=Math.min(1,segment*.25)
    const k=old?1-Math.exp(-this.dt*(66-u*46)):1
    const delay=old?clamp(old[0]+this.turn/rad-angle,24+u*69):0
    const yaw=angle+delay*(1-k)
    const tilt=old?mix(old[1],pitch,k):pitch
    this.locks[id]=[yaw,tilt]
    return [yaw,tilt]
  }
}
