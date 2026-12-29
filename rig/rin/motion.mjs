// Runtime adapter. Combat is the only source of action, phase and time.
// The flat study and the arena share all of the base pose tracks, joins,
// shoe targets, body proportions and secondary-motion clocks.
import {slideArc,slideLeadRate} from '../turn.mjs'
import {bodySize} from '../../src/shared.ts'
import {solve} from '../../side/figure.mjs'
import {Choreography} from './control.mjs'
import {contacts,gesture,rotation,special,earlyDraw} from './techniques.mjs'
import {rad,wrap,mix,smooth,clamp,lerp,Mesh,parts,scale} from './geometry.mjs'
import {Step} from './steps.mjs'
import {toeX,footSpan} from '../../side/poses.mjs'
import {skeleton} from './bones.mjs'
import {Raster,density,project} from './raster.mjs'
import {makeHead,pendants} from './crown.mjs'
import {costume} from './coat.mjs'

export {density}
export const steel=parts.blade
const heads=[0,1,2].map(makeHead)
const gait=a=>a==='run'||a==='glide'
const quick=a=>a==='cut'||a==='rise'||a==='split'
const stance=(name,t,front)=>{
  if(name==='plunge')return front?t>=.58&&t<.79:t<.16
  if(name==='wheel')return front?t>.29&&t<.39||t>.76&&t<.81:t<.27
  if(name==='pierce')return front?t>=.65&&t<.82:t<.12
  if(name==='cross')return front?t<.49||t>=.68&&t<.83:t>.16&&t<.4
  if(name==='salute')return front?t<.44:t>.93
  if(name==='vent')return front?t>=.874&&t<.92:t<.23
  return false
}
export function interpolate(a,b,t){
  if(t===0)return a
  const vector=(p,q)=>p.map((v,i)=>mix(v,q[i],t))
  const q=vector(a.q,b.q)
  // Interpolate the *resolved* support trajectory. Passing the later
  // contact flag into the earlier stance caused a pop at toe-off.
  q[1]=mix(a.hip[1],b.hip[1],t)
  const f={...b,...solve(q,[],mix(a.bind,b.bind,t),mix(a.splay,b.splay,t))}
  for(let j=0;j<2;j++){
    const u=a.legs[j],v=b.legs[j],leg=f.legs[j]
    const gap=mix(u.end[1]-footSpan(u.pitch),v.end[1]-footSpan(v.pitch),t)
    leg.end=[mix(u.end[0],v.end[0],t),footSpan(leg.pitch)+Math.max(0,gap)]
  }
  if(a.action===b.action){
    f.phase=mix(a.phase,b.phase,t)
    f.beat=a.beat+wrap(2*Math.PI*(b.beat-a.beat))*t/(2*Math.PI)
  }
  f.yaw=a.yaw+wrap(b.yaw-a.yaw)*t
  for(const key of ['time','pendant','wind','skirt','look','tilt','lean','sway','abduction','lift'])f[key]=mix(a[key],b[key],t)
  for(const key of ['sideSlip','cloth','lag'])f[key]=vector(a[key],b[key])
  f.hair=b.hair.map((points,i)=>points.map((p,j)=>vector(a.hair[i][j],p)))
  return f
}
function sockets(b,yaw,full){
  const at=p=>{
    const [x,h,z]=project(p,yaw)
    return [x/density,-h/density,z/density]
  }
  const pose={heel:at(b.blade.heel),hip:at(b.hip),tip:at(b.blade.tip),tail:at(b.hair[0][0])}
  if(!full)return {...pose,bend:at(scale(b.blade.cross,-b.blade.axis[0])),yaw:yaw/rad,sign:1}
  const footing=b.legs.map(({toe,heel})=>{
    const point=toe[1]<heel[1]-.16?toe:heel[1]<toe[1]-.16?heel:lerp(heel,toe,.48)
    return [...at(point),Math.min(toe[1],heel[1])/density]
  })
  return {...pose,head:at(b.head),palm:at(b.far.wrist),footing,
    soles:b.legs.map(l=>at(lerp(l.heel,l.toe,.48))),
    stance:b.legs.map(l=>[l.toe[0]/density,l.toe[2]/density])}
}

export class Motion{
  constructor(){
    this.canvas=new Raster()
    this.reset()
  }
  reset(){
    this.control=new Choreography()
    this.steps=[new Step(),new Step()]
    this.frame=this.previous=null
    this.action=''
    this.yaw=this.turn=this.base=this.lean=this.focus=this.sway=0;this.abduction=.24;this.lift=0
    this.gather=0
    this.profile=1;this.bias=0;this.route=this.open=0
    this.period=0
    this.rejoin=false
    this.contacts=[]
  }
  rememberPose(){this.previous=this.frame}
  sockets(){return sockets(this.bones,this.yaw,false)}
  sample(p,time,dt){
    this.pose(p,time,dt)
    return this.raster()
  }
  geometry(fraction=1){
    return this.previous&&fraction<1?skeleton(interpolate(this.previous,this.frame,fraction)):this.bones
  }
  raster(fraction=1,view='full'){
    return drawCharacter(this.canvas,this.geometry(fraction),view)
  }
  // Turn on the same side of the long blade during a skid and its exit.
  // Budget the remaining change of heading over the actual ticks before
  // contact. A preview or a stopped frame never spends that budget.
  orient(p,dt,initial){
    const a=p.action,u=p.phase,walking=gait(a)
    const tick=dt||1/120
    const hit=contacts[a]?.[0]
    const entered=a!==this.action||hit&&u<this.phase-.01
    if(initial)this.base=this.yaw=p.angle
    if(entered){
      this.base=this.yaw
      this.fromGuard=a==='rise'&&this.control.plan==='idle'&&this.steps.every(s=>s.held)
      this.shortRelease=a==='iai'&&this.action==='load'&&this.phase<.604
      if(!(gait(this.action)&&walking))this.rejoin=walking&&this.action==='skate'&&Math.abs(wrap(p.angle-this.yaw))>.58
      if(this.rejoin&&!gait(this.action))this.releaseFoot=this.control.mirrorFeet?1:0
      this.sliding=a==='skate'&&this.action==='dash'&&Math.abs(wrap(p.angle-this.yaw))>.89
      this.dodgeTurn=a==='dash'&&(this.action==='tide'||this.action==='load'||quick(this.action))?smooth((Math.abs(wrap(p.angle-this.yaw))-1.31)/1.46):0
      this.bankCut=a==='skate'&&this.action==='bank'&&this.turn*wrap(p.angle-this.yaw)>0
      this.age=0
      this.period=hit&&u>0?tick/u/(quick(a)?.7:1):0
      this.entryDelta=Math.abs(wrap(p.angle-this.yaw))
    }
    this.age+=tick
    const lead=p.pivot===undefined?0:wrap(p.pivot-p.angle)
    const anticipate=Math.abs(lead)>.45,aiming=a==='dash'&&anticipate
    const exit=wrap(Math.atan2(p.velocity.y,p.velocity.x)-p.angle)
    this.unwind=a==='skate'&&!anticipate?smooth((Math.abs(exit)-.84)/1.25)*
      smooth((Math.hypot(p.velocity.x,p.velocity.y)-172)/187):0
    const prepare=-slideArc(-exit)*.38*this.unwind*smooth((u-.738)/.262)
    // Silhouette preference only. World movement, stance anchors and
    // attack volumes are continuous. Retain a side on vertical thumb input.
    const c=Math.cos(p.angle),depth=Math.sin(p.angle)
    if(Math.abs(c)>.24)this.profile=c<0?-1:1
    const cruising=walking||a==='coast'||a==='idle'&&this.bias!==0
    const side=cruising?this.profile*depth*(.3+.23*depth*depth):0
    this.bias+=clamp((side-this.bias)*.24,-.068,.068)
    if(Math.abs(this.bias)<.0001)this.bias=0
    this.route+=((walking?this.bias:0)-this.route)*.27
    const target=p.angle+(aiming?lead:anticipate?.82*lead:cruising?-this.bias:prepare)
    const delta=wrap(target-this.base)
    const path=this.bankCut?delta:this.rejoin?-slideArc(-delta):
      aiming||a==='skate'&&u<=.4?slideArc(delta):delta
    const rate=aiming?slideLeadRate*(1+.38*smooth((Math.abs(lead)-1.52)/1.45)):anticipate?24:a==='bank'?23:
      a==='dash'?Math.max(17,this.entryDelta/(.083+.016*this.dodgeTurn)):hit?17.8:this.rejoin?17.2:16
    // Progress relative to this instance's exact contact tick. For
    // instance, a fast swing can reach .49, be latched to .50 and then
    // reach .56. Share that overshoot across recovery, never alter p.phase.
    if(entered&&hit&&u>0){
      this.wind=tick*Math.ceil(hit/u-1e-7)
    }
    this.samplePhase=u
    if(!initial&&hit&&this.wind){
      if(u<hit)this.samplePhase=hit*Math.min(1,this.age/this.wind)
      if((quick(a)||a==='tide')&&u>hit)this.samplePhase=hit+(1-hit)*clamp((this.age-this.wind)/(this.period-this.wind))
    }
    const before=hit&&!anticipate&&u<=hit+.08
    const remaining=before&&u<hit&&this.wind?Math.max(0,this.wind-this.age)/tick:0
    const catchup=before?Math.abs(path)/(1+remaining):0
    let turn=clamp(path,-Math.max(rate*tick,catchup),Math.max(rate*tick,catchup))
    if(!before&&this.age<.04&&!aiming&&(a==='dash'||a==='tide')){
      turn=this.turn+clamp(turn-this.turn,-tick*tick*1460,tick*tick*1460)
    }
    if(a==='rise'&&before&&this.entryDelta>.88&&this.wind){
      // Keep the polar speed lower while the arm is at full extension.
      // The arc catches up while the elbows pass the ribs.
      const k=clamp(this.age/this.wind)
      const fast=1-smooth((this.wind-.052)/.046)
      const arc=this.entryDelta*(1-k)*(1+k*mix(.225*(1-k),.065*(2*k-1),fast))
      const lead=Math.sign(path)*Math.max(0,Math.abs(path)-arc)
      turn=mix(turn,lead,smooth((this.entryDelta-.88)/1.79))
    }
    if(initial)turn=0
    this.base=wrap(this.base+turn)
    let spin=rotation(a,this.samplePhase)*(hit&&u<hit?1-.93*smooth(this.entryDelta/1.8):1)
    if(a==='split'&&u<.5)spin*=1-.46*smooth((.351-this.period)/.152)
    if(a==='split'&&u>=.5&&this.period>0){
      // A fast upright turn is one continuous transfer of weight; the
      // terminal correction can finish into guard if another input arrives.
      const k=clamp((this.age-this.wind)/Math.max(.16,this.period-this.wind))
      const spread=-2*Math.PI*(k+.54*k*(1-k)*(2*k-1))
      spin=mix(spin,spread,smooth((.345-this.period)/.126))
    }
    const yaw=wrap(this.base+spin)
    this.turn=wrap(yaw-this.yaw)
    this.yaw=yaw
    this.focus+=(clamp((delta-turn)*.43+this.turn*.51,-.29,.29)-this.focus)*.45
    this.lean+=(clamp(this.turn*.94,-.21,.21)-this.lean)*.31
    if(this.rejoin&&Math.abs(path)<.06)this.rejoin=false
    this.phase=u
    this.action=a
    this.contacts=contacts[a]??[]
  }
  pose(p,time,dt){
    const previous=this.frame,initial=!previous
    const dx=initial?0:p.x-this.x,dz=initial?0:p.y-this.z
    this.x=p.x;this.z=p.y
    const a=p.action
    this.orient(p,dt,initial)
    const go=gait(a)||a==='bank'||(a==='coast'?p.pace>.76:Math.hypot(p.velocity.x,p.velocity.y)>84)
    const free=Math.abs(this.turn)>.087||this.rejoin
    const push=this.unwind>0&&p.phase>.83||this.rejoin&&this.age<=.029
    // Carry the same pivot through a buffered cut -> rising strike. The
    // time of the transfer is derived from the arc already turned.
    const waiting=a==='cut'&&p.pivot!==undefined&&p.phase>.5
    if(waiting)this.gather=Math.abs(wrap(p.pivot-p.angle))
    else if(a==='rise'&&p.phase<.60)this.gather=Math.max(this.gather,this.entryDelta)
    else this.gather=0
    let rollBias=0
    // get(0) is the pose at the start of the join, one yaw increment
    // earlier. Sampling the same pivot on both sides avoids stacking
    // the outgoing correction on the next frame.
    const transfer=this.gather>.88?(q,u)=>{
      const remaining=u===0?this.turn:0
      const swing=Math.abs(wrap((waiting?p.pivot:p.angle)-this.yaw+remaining))
      const turn=clamp(1-swing/this.gather)
      const strength=smooth((this.gather-.88)/1.79)
      const pass=Math.sin(Math.PI*turn)*strength
      if(u>0)rollBias=Math.sign(this.turn)*pass*.30*(1-smooth((turn-.24)/.44))
      const uncoil=a==='rise'?smooth((u-.31)/.29):0
      const k=strength*smooth(turn/.63)*(1-uncoil)
      // At regular speed there is time to reach out again and put
      // the weight on the front boot before the blade starts to climb.
      const reach=smooth((this.period-.159)/.13)*smooth((turn-.55)/.45)
      const widen=1-reach
      const draw=(.15*pass+.85*k)*(1-reach*.48)
      // Chest and elbow fold in first. The sole rolls off the ground
      // during the pivot and closes again as the crossing foot lands.
      q[0]*=1-.84*draw
      q[1]=mix(q[1],82,draw)
      q[2]=mix(q[2],24,draw)
      q[3]=mix(q[3],17,draw)
      q[5]+=20*draw
      q[6]+=25*draw
      q[7]+=29*draw
      q[8]+=15*draw
      q[11]=mix(q[11],-4,(.23*pass+.52*k)*widen)
      q[12]=mix(q[12],11,pass)
      q[13]=mix(q[13],-31,pass)
      q[14]=mix(q[14],-37,(.36*pass+.52*k)*widen)
      q[15]=mix(q[15],13,pass)
      q[16]=mix(q[16],-61,pass)
    }:null
    const leadPhase=u=>{
      const contact=this.contacts[0]
      if(!contact||u>=contact)return u
      const ratio=u/contact
      const lead=a==='split'?.76*smooth((.382-this.period)/.191):a==='skate'?.49*smooth((.263-this.period)/.132):0
      return u*(1+lead*(1-ratio))
    }
    const center=a==='split'?smooth((this.samplePhase-.18)/.307)*(1-smooth((this.samplePhase-.81)/.17)):0
    // A rising stroke from a settled guard needs a step of its own.
    // Stay on the rear toe for a short step, or swing onto the ball
    // of the leading foot under the pelvis for a large reversal.
    const windup=this.fromGuard?this.samplePhase/contacts.rise[0]:0
    const guardStep=this.fromGuard&&windup<=1
    const around=guardStep?smooth((this.entryDelta-.10)/.53):0
    const pivotFoot=around?around*smooth((windup-.01)/.27)*(1-smooth((windup-.50)/.50)):0
    const adjust=(q,name,u,mirror,age)=>{
      const walking=name==='run'||name==='step'
      if(p.gesture&&(walking||name==='idle'))gesture(q,p.gesture,time,walking)
      if(name==='idle'&&!p.gesture){
        // Relax onto the front shoe. The back toe still brushes the floor.
        const weight=smooth(age/11)
        q[0]+=4.6*weight;q[1]-=1.92*weight;q[2]-=1.93*weight
      }
      // Draw the trailing knee under the pelvis instead of rotating a
      // wide planted stance around a single root during a reversal.
      const pivot=smooth((Math.abs(this.lean)-.05)/.15)
      if(pivot&&name!=='bank'&&name!=='idle'&&name!=='recover'){
        const k=pivot*(this.contacts.length?1-smooth((u-this.contacts[0]*.47)/(this.contacts[0]*.47)):1)
        const front=mirror?14:11,back=mirror?11:14
        const step=k*smooth(age/3)
        q[front]=mix(q[front],16,step*.41);q[back]=mix(q[back],-17,step*.45)
        q[back+1]+=step*12
        q[1]+=k*3.4
      }
      const lead=mirror?14:11,rear=mirror?11:14
      if(guardStep){
        const lift=Math.sin(Math.PI*windup)*(1-around)
        q[lead+1]+=8*lift
        q[lead+2]-=13*lift
        q[rear+1]*=mix(smooth((windup-.59)/.37),1,around)
        const step=clamp(2*windup-1)
        q[lead+2]=mix(q[lead+2],-38,pivotFoot)
        const stepX=mix(-toeX(q[lead+2]),mix(39,33,smooth((this.entryDelta-1.4)/1.2)),step)
        q[lead]=mix(q[lead],stepX,windup>.5?around*(1-smooth((windup-.87)/.13)):pivotFoot)
        q[lead+1]=mix(q[lead+1],2.6*Math.sin(Math.PI*pivotFoot)+
          2.5*Math.sin(Math.PI*step),around)
      }
      if(name==='dash'&&u<.46){
        // A dash out of a lunge may inherit the forward knee high
        // above the heel. Gather the foot low until the arm has passed,
        // then let it rise naturally into the flight pose.
        const pass=smooth(u/.18)*(1-smooth((u-.265)/.195))
        const forward=smooth((q[lead]-q[0]-8)/13)
        q[lead+1]=mix(q[lead+1],Math.min(q[lead+1],1.4),pass*forward)
        q[1]+=forward*pass*3.5
      }
      if(name==='dash'&&this.dodgeTurn){
        // On a second cancel, fold the outside knee in for the turn.
        // Roll out of the fold as the shoulders find the new direction.
        const close=this.dodgeTurn*smooth((u-.07)/.33)*(1-smooth((u-.40)/.31))
        q[rear]+=24*close;q[rear+1]+=9*close;q[rear+2]-=11*close
        q[7]-=12*close;q[8]+=6*close;q[1]+=3*close
      }
      if(name==='dash'&&p.pivot!==undefined){
        // Let the pelvis lead the reversal while the shoulder retains
        // the line of the dash. Hand off the twist to the next cut.
        q[4]+=clamp(this.lean*42,-6.3,6.3)*smooth((u-.39)/.51)
      }
      if(name==='run'){
        const stride=smooth(((p.gait??1)-.42)/.58)
        q[2]+=stride*3.2;q[3]+=stride*5.4;q[1]-=stride*2.7
        q[7]+=stride*6;q[8]+=stride*6
      }
      if(center){
        // Plant the ball of the foot under the axis of the spin. Let
        // the lifted leg orbit it; do not rotate a 130 px split stance.
        q[lead+2]=mix(q[lead+2],-35,center)
        q[lead]=mix(q[lead],-toeX(q[lead+2]),center)
        if(u<.5)q[lead+1]+=10*Math.sin(Math.PI*center)
        if(u>=.5&&u<.81)q[lead+1]=0
        q[rear]=mix(q[rear],-50,center*.62)
        q[rear+1]+=26*smooth((u-.434)/.243)*(1-smooth((u-.76)/.21))
        q[1]+=14*center
        q[0]*=1-.52*center
        q[2]-=13*center;q[3]-=12*center
      }
      if(name==='iai'&&!this.shortRelease&&u<1/3){
        // The empty elbow comes off the guard before the sword hand
        // extends. Preserve the exact contact pose at one third.
        const release=smooth((u-.09)/.11)*(1-smooth((u-.2)/.133))
        q[7]+=3*release;q[8]+=6*release
      }
      if(name==='rise'&&go&&u<5/11){
        const step=Math.sin(Math.PI*u*11/5)**2
        q[1]+=step*18;q[2]-=step*5;q[3]-=step*9
        q[lead]-=step*18;q[lead+1]+=step*11;q[lead+2]-=step*27
      }
      if(name==='skate'&&this.sliding&&u<.4){
        // Rise off the pivot before the landing. Use the original
        // contact, even under haste or when coming out of a hit stop.
        const vault=Math.sin(Math.PI*u/.4)**2*smooth((this.entryDelta-.89)/1.19)
        q[1]+=12.6*vault
        q[rear]-=7.4*vault
        q[3]-=6*vault
      }
      if(name==='skate'&&this.unwind){
        // The old trailing leg lands on the new line of travel while the
        // sword completes its arc. Push off this toe before taking flight.
        const transfer=this.unwind*smooth((u-.59)/.375)
        q[rear]=mix(q[rear],-48,transfer)
        q[rear+1]*=1-transfer
        q[rear+2]=mix(q[rear+2],-28,transfer)
        q[lead+1]+=this.unwind*20*smooth((u-.775)/.21)
        q[lead]=mix(q[lead],9,transfer*.35)
        q[1]+=5*transfer;q[2]-=8*transfer
      }
      if(walking&&this.rejoin){
        const takeoff=11+3*(1-this.releaseFoot)
        const stand=1-smooth((age-2)/4)
        q[takeoff+1]*=1-stand
        q[takeoff+2]=mix(q[takeoff+2],-27,stand)
        const lift=9*Math.sin(Math.PI*clamp((age-3)/13))**2
        q[1]+=lift;q[12]+=lift;q[15]+=lift
      }
    }
    const pushFoot=this.rejoin?1-this.releaseFoot:this.control.mirrorFeet?0:1
    const toeTurn=(guardStep&&windup===1)||(a==='rise'&&p.phase===contacts.rise[0])||(a==='dash'&&p.pivot!==undefined&&p.phase>.90)||
      (this.sliding&&this.age<.019)
    const face=Math.sin(this.yaw)
    const span=a==='dash'?6:a==='cut'||a==='rise'||a==='skate'||a==='iai'?5:0
    this.open+=(span*face*face-this.open)*.28
    const world={open:this.open,route:this.route,sway:this.sway,toeTurn,push:push?pushFoot:-1,firstBeat:this.rejoin?.63+.5*this.releaseFoot:undefined,root:[p.x*density/bodySize,p.y*density/bodySize],yaw:this.yaw,initial,
      queued:p.pivot!==undefined,contacts:this.contacts,special:this.shortRelease?(_,u)=>earlyDraw(u):special,free,adjust,transfer,stance,
      center:center||pivotFoot,guardStep,leadPhase,steps:this.steps}
    const f=this.control.drive({...p,phase:this.samplePhase},time,Math.hypot(dx,dz)*3.25/bodySize,go,this.period,world)
    f.yaw=this.yaw
    f.heading=(previous?.heading??f.yaw)+this.turn
    f.look=this.focus+(gait(a)?this.bias*.22:0)
    f.lean=this.lean-rollBias
    const sway=gait(a)?Math.cos(Math.PI*2*(f.beat-.062))*(2.55+(p.gait??0)*1.9):
      a==='idle'?(this.control.mirrorFeet?-1.8:1.8):0
    this.sway+=(sway-this.sway)*.29
    f.sway=this.sway
    const turnOut=f.action==='run'?1:f.action==='step'?.83:f.action==='dash'||f.action==='land'||f.action==='bank'?.57:
      f.action==='skate'&&this.sliding?.24+.46*(1-smooth((f.phase-.13)/.21)):.24
    this.abduction+=(turnOut-this.abduction)*.29
    f.abduction=this.abduction
    // The shock begins near the shoulder. The ends keep their upward
    // velocity while the open arm lowers and starts the next step.
    const lift=smooth((f.head[0]-f.far.elbow[0]-11)/27)*smooth((f.far.elbow[1]-f.head[1]+69)/30)
    const force=Math.max(this.contacts.length?smooth((f.phase-.11)/.245)*(1-smooth((f.phase-.78)/.22)):0,lift)
    // Preserve the arc over the sword arm when the other one takes
    // over. The free tip cannot drop a full head between two ticks.
    if(previous)this.lift=Math.max(this.lift,this.bones.carry)
    this.lift+=(force-this.lift)*(force>this.lift?.46:.072)
    f.lift=this.lift
    f.tilt=clamp(-f.chest*.00218+(f.action==='run'?.023*Math.sin(f.beat*4*Math.PI):0),-.17,.055)
    // Delayed tangents retain the old heading at the far ends of the
    // locks. Keep the first segments behind the neck through a reversal.
    const history=this.control.history
    f.lag=Array.from({length:21},(_,j)=>{
      const q=history[Math.max(0,history.length-1-Math.round(j*.71))]
      const strength=smooth(j/19)
      return Math.tanh((q.heading-f.heading)*.92)*1.22*strength*(1-.52*smooth((f.phase-.05)/.23)*(a==='load'?1:0))
    })
    this.frame=f
    this.bones=skeleton(f)
    this.visualPhase=f.phase
    return f.yaw/rad
  }
}

export function drawCharacter(canvas,b,view='full'){
  const f=b.f
  canvas.clear()
  canvas.paint(costume(b,f.yaw,view,canvas.mesh.restart()),f.yaw)
  const jewelry=new Mesh()
  pendants(jewelry,[0,0,0],f.pendant*rad-f.tilt)
  canvas.paint(heads[f.blink],f.yaw,b.head,f.look,f.tilt)
  canvas.paint(jewelry,f.yaw,b.head,f.look,f.tilt)
  return {...canvas.finish(),sockets:sockets(b,f.yaw,true),yaw:f.yaw/rad}
}
