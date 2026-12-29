// Interpolate IK targets before solving the articulated pose. A direction
// reversal turns the whole body in 3D. It never flips an image.
import {slideArc,slideLeadRate} from './turn.mjs'
import {V,absolute} from './mesh.mjs'
import {animate,runner} from './runner.mjs'
import {render} from './raster.mjs'
import {casting,rin,stepPose,turnIn} from './actions.mjs'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(x,n=1)=>Math.max(-n,Math.min(n,x))
const mix=(a,b,k)=>a+(b-a)*k
const smooth=t=>t*t*(3-2*t)
const rad=Math.PI/180
// 460 × 460 transparent tile. Standing crown-to-sole coverage exceeds
// 128 material texels. World distances, collisions and reach stay in model units.
export const density=2.5

export class Motion {
  constructor(library=rin,scale=1.55){
    this.rig=runner(library)
    this.scale=scale
    this.reset()
  }
  reset(){
    this.action=''
    this.frame=this.prior=this.balance=null
    this.pins={}
    this.dt=0
    this.lastAngle=undefined
    this.rejoin=false
    this.locks=[]
    this.feet={}
    this.offset=0
    this.landing=null
    this.leadLeg=1
    this.spin=this.swing=this.turn=0
  }
  sample(p,time,dt){
    this.pose(p,time,dt)
    return this.raster()
  }
  // Save the last solved local transforms. The displayed root can be
  // between ticks, especially at 90/144 Hz, or exactly one tick behind.
  rememberPose(){
    if(!this.joints){
      this.joints=[]
      this.rig.root.traverse(b=>{
        if(b.isBone)this.joints.push({b,from:b.position.clone(),to:b.position.clone(),
          rotation:b.quaternion.clone(),end:b.quaternion.clone()})
      })
    }
    this.savedYaw=this.yaw
    for(const j of this.joints){
      j.from.copy(j.b.position)
      j.rotation.copy(j.b.quaternion)
    }
  }
  raster(fraction=1){
    const yaw=fraction<1?this.interpolate(fraction):this.yaw/rad
    try{return {...render(this.rig,yaw,12,density),yaw}}
    finally{if(fraction<1)this.restore()}
  }
  interpolate(fraction){
    // All child offsets stay rigid. Restore the exact simulation pose
    // before the next tick, so sampling cannot affect a later interruption.
    const yaw=(this.savedYaw+wrap(this.yaw-this.savedYaw)*fraction)/rad
    for(const j of this.joints){
      j.to.copy(j.b.position)
      j.end.copy(j.b.quaternion)
      j.b.position.lerpVectors(j.from,j.to,fraction)
      const q=j.b.quaternion
      q.slerpQuaternions(j.rotation,j.end,fraction)
      if(j.b===this.rig.sword&&Math.abs(j.rotation.dot(j.end))<.5){
        // An interrupted roll can change the wrist's local half-turn
        // representation. Preserve the short direction arc through that roll.
        const axis=V(1,0,0).applyQuaternion(j.rotation).lerp(V(1,0,0).applyQuaternion(j.end),fraction).normalize()
        q.premultiply(q.clone().setFromUnitVectors(V(1,0,0).applyQuaternion(q),axis))
      }
    }
    // The carrying hand is aligned to the actor root by IK, including
    // through a change in the plane of the elbow. Keep that constraint
    // between ticks instead of adding two independent forearm rolls.
    const grip=this.rig.limbs[0].hand
    grip.parent.updateWorldMatrix(true,false)
    absolute(grip,this.rig.root.quaternion)
    this.rig.root.updateMatrixWorld(true)
    // Interpolating bent knees can slightly lengthen the vertical reach
    // between keys. Seat the pelvis on the lowest corner of either sole.
    let correction=0
    for(const {shoe} of this.rig.limbs){
      const e=shoe.matrixWorld.elements
      const low=e[13]+1.39*e[1]-2.32*e[5]-3.81*Math.abs(e[1])-.315*Math.abs(e[5])-1.515*Math.abs(e[9])
      correction=Math.max(correction,.035-low)
    }
    if(correction){
      this.rig.hip.position.y+=correction
      this.rig.hip.updateMatrixWorld(true)
    }
    return yaw
  }
  restore(){
    for(const j of this.joints){
      j.b.position.copy(j.to)
      j.b.quaternion.copy(j.end)
    }
    this.rig.root.updateMatrixWorld(true)
  }
  // Project the solved bones between screen updates without rasterizing a sprite.
  sockets(){
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw),v=Math.sin(12*rad),w=Math.cos(12*rad)
    const project=node=>{
      const e=node.matrixWorld.elements,x=e[12],y=e[13],z=e[14],d=x*s+z*c
      return [x*c-z*s,d*v-y*w,d*w+y*v]
    }
    const {heel,tip,tail}=this.rig
    return {heel:project(heel),tip:project(tip),tail:project(tail),yaw:this.yaw/rad,sign:1}
  }
  // Solve once. Low-resolution sheets and geometric checks may skip the live raster.
  pose(p,time,dt){
    const a=p.action,clip=this.rig.library.clips[a]
    let phase=a==='idle'?(time*.91)%1:a==='run'?p.moving%1:p.phase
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
    // A carving turn has already selected its side. Preserve it into a
    // cut instead of unwinding the bank and turning the long way around.
    if(a!=='skate'||this.action!=='skate')
      this.bankCut=a==='skate'&&this.action==='bank'&&this.turn*delta>0
    const turning=this.bankCut?delta:this.rejoin?-slideArc(-delta):aiming||a==='skate'&&phase<=.4?slideArc(delta):delta
    this.gait=p.gait??(a==='glide'?1:0)
    const previous=this.frame
    // Phase the next stride from the leg that actually lands. The rule
    // counter also advances in attacks, so it cannot identify that foot.
    const x=p.x/this.scale,z=p.y/this.scale
    const touching=a==='coast'&&this.action==='dash'
    const movingOut=(p.pace??1)>.76
    const braking=this.landing&&a==='coast'&&!movingOut
    if(touching&&movingOut)this.landing={x:this.rootX,z:this.rootZ,angle:this.yaw}
    if(braking||a!=='coast'&&!walking)this.landing=null
    if(!rolling){
      this.offset=0
      this.runningOut=walking&&!!this.landing
    }
    if(this.landing){
      const q=this.landing
      const d=(x-q.x)*Math.cos(q.angle)+(z-q.z)*Math.sin(q.angle)
      q.distance=Math.max(0,d)
      q.cycle=q.distance/((66+38*this.gait)*this.rig.library.legs)
      if(walking){
        this.offset=.5+Math.min(.44,q.cycle)-phase
        this.landing=null
      }
    }
    if(!rolling){
      this.replant=0
      this.startLeg=this.leadLeg
      if(walking||a==='bank'||a==='dash')this.leadLeg=1
      else if((this.action==='run'||this.action==='glide')&&(a==='cut'||a==='rise'||a==='split')){
        // Take the lunge on the leg already going forwards. A high-speed
        // follow-up may have only six ticks left before the contact.
        this.leadLeg=this.feet[-1][0]>this.feet[1][0]+.9?-1:1
      }
      if(walking&&this.action==='idle'&&this.startLeg<0)this.offset=.5
    }
    if(walking&&this.action==='bank'&&Math.abs(delta)<.38){
      this.offset=(this.inside<0?.5:0)-phase
      this.runningOut=true
    }
    if(walking&&!rolling&&!this.runningOut){
      const span=(66+38*this.gait)*this.rig.library.legs
      const d=(x-this.rootX)*Math.cos(p.angle)+(z-this.rootZ)*Math.sin(p.angle)
      if(this.rejoin){
        // The trailing leg becomes the leading leg over the airborne turn.
        // Aim for a fresh contact at the end, not the last frame of push-off.
        this.offset=1-Math.min(.60,Math.max(.25,dt>0?.175*d/(dt*span):0))-phase
      }else if(this.action==='coast'||this.action==='skate'||this.action==='cut'||this.action==='rise'||this.action==='split'){
        const right=this.feet[1],left=this.feet[-1]
        const leg=right[1]<left[1]+.1?1:-1
        if(this.feet[leg][1]<3.6&&Math.abs(turning)<.28&&this.feet[leg][0]>-9)this.replant=leg
        const mark=((8.8+5.2*this.gait)*this.rig.library.legs-this.feet[leg][0]+d)/span
        this.offset=(leg>0?.5:0)+Math.max(0,Math.min(.24,mark))-phase
      }
    }
    if(walking)phase=(1+phase+this.offset)%1
    if(braking)this.brake=this.stopOn(p,this.enter,dt)
    if(!rolling&&(this.action!==a||(!clip.loop&&phase<this.priorPhase))){
      // A second interruption takes the in-flight controls, including their
      // last measured velocity. Repeated display of a frozen key adds no sample.
      this.velocity=this.prior&&this.dt?previous.map((x,i)=>(x-this.prior[i])/this.dt):null
      this.pins={}
      const ordinary=a==='cut'||a==='rise'||a==='split'
      // A standalone seek has no elapsed wind-up from which to infer
      // attack speed. Preserve the requested phase on that first sample.
      this.period=previous&&ordinary&&phase>0&&phase<clip.contacts[0]?dt/(phase*.7):0
      this.haste=this.period?Math.max(0,Math.min(1,(.265-this.period)/.078)):0
      this.wind=(this.period||a==='iai'&&phase>0)?dt*Math.ceil(clip.contacts[0]/phase-1e-8):0
      this.release=a==='iai'&&this.action==='load'&&this.priorPhase>.94
      this.settling=a==='idle'&&(this.action==='run'||this.action==='glide')
      this.collect=a==='idle'&&(this.action==='cut'||this.action==='skate')
      // During a redirected strike both shoes must arrive before contact.
      // Fold the legs in the turn and release the speed cap progressively.
      // A rearward dodge has to face its exit before the second half
      // can anticipate a queued cut. A raised, active sword needs more room.
      this.depart=a==='dash'&&previous&&previous[5]<31&&
        Math.cos(previous[7]*rad)*Math.cos(previous[8]*rad)<-.65
      this.departRate=this.depart?Math.max(20,Math.abs(turning)/.086):0
      this.redirect=clip.deadline||this.depart
        ?Math.min(1,Math.max(0,(Math.abs(turning)-.35)/1.55)):0
      this.pivotCut=a==='skate'&&Math.abs(turning)>.58
      this.reverseSpin=a==='split'&&Math.abs(wrap(p.angle-this.lastAngle))>1.25
      this.spinEntry=a==='split'&&this.action==='rise'?this.follow:0
      this.follow=0
      this.previousBalance=this.balance
      this.start=this.frame
      this.plants={...this.feet}
      if(a==='cut'||a==='rise'){
        this.pushFrom=a==='rise'&&this.action==='cut'&&Math.abs(delta)<.1?this.receivingFoot:null
        this.driveFoot=this.receivingFoot=null
        if(previous&&Math.abs(delta)<.1){
          const rear=this.rig.limbs[this.leadLeg>0?1:0].shoe
          const u=V(5.18,-2.635,0).applyMatrix4(rear.matrixWorld)
          if(u.y<.23&&u.x<-1){
            const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
            this.driveFoot=[this.rootX+c*u.x-s*u.z,this.rootZ+s*u.x+c*u.z]
          }
        }
      }
      this.fromSpin=this.spin||0
      const priorEnter=this.enter
      this.enter=0;this.priorPhase=0
      const trailing=this.action==='skate'||this.action==='cut'||this.action==='rise'
      this.duration=trailing&&(walking||a==='coast'||a==='idle')?.192:clip.blend
      this.pickingUp=walking&&this.action==='idle'
      this.pushOff=this.pickingUp&&Math.abs(delta)<.22
      this.turnStart=this.pickingUp?Math.min(1,Math.abs(delta)/1.57):0
      if(this.pickingUp)this.duration=.114
      if(this.depart)this.duration=Math.abs(turning)<.58?.056:.071
      if(this.rejoin){
        // Unwind during one airborne step. A shallow course correction
        // needs less lift than a full turn against the direction of travel.
        this.runoutRate=Math.max(15.3,Math.abs(turning)/.198)
        this.runoutHeight=4.55*Math.min(1,(Math.abs(turning)-.58)/1.59)
      }
      if(this.runningOut)this.duration=.066
      if(touching)this.duration=.029
      if(a==='bank'){
        this.inside=Math.sign(wrap(p.angle-(this.lastAngle??p.angle)))||-1
        this.outside=Math.min(1,Math.max(0,(this.feet[-this.inside]?.[0]??0)/13))
        this.corner=null
        this.duration=.071
      }
      if(this.settling)this.duration=.193
      if(a==='idle'&&this.action==='coast'&&this.brake)this.brake.time-=priorEnter
      else this.brake=this.settling||a==='coast'&&(this.action==='run'||this.action==='glide'||touching&&!movingOut)
        ?this.stopOn(p,0,dt):null
    }
    if(a==='rise'&&p.pivot!==undefined&&phase>.6)
      this.follow=Math.min(1,this.follow+dt*14)
    this.action=a
    this.stride=phase
    this.rootX=x
    this.rootZ=z
    this.enter+=dt
    // Acceleration and anticipation can overlap, but the contact key must
    // land at the intended angle, including at higher attack speeds.
    const {deadline,contacts}=clip
    // Under 100 ms to contact the original lift and drop could collapse
    // into one frame. Ease into the wind-up sooner. Both endpoints stay
    // on the authored key and combat continues to own the original phase.
    let posePhase=phase
    // The rule pins contact to one tick. Distribute the fractional overshoot
    // over the rest of the spin instead of adding it all on the next tick.
    if(this.wind&&(a==='split'||a==='rise')){
      const peak=contacts[0]
      if(phase<peak){
        const u=Math.min(1,this.enter/this.wind)
        posePhase=peak*u*(1+(a==='split'?.55:.24)*this.haste*(1-u))
      }else if(phase>peak){
        const u=Math.min(1,Math.max(0,(this.enter-this.wind)/(this.period-this.wind)))
        posePhase=peak+(1-peak)*u*(1-(a==='split'?.27:.045)*this.haste*(1-u))
      }
    }else if(a==='iai'&&this.release&&this.wind&&phase<contacts[0]){
      const u=this.enter/this.wind
      posePhase=contacts[0]*u*(1+.29*(1-u))
    }else if(this.start&&(a==='cut'||a==='skate')&&phase>0&&phase<contacts[0]){
      const u=this.wind?this.enter/this.wind:phase/contacts[0]
      const compression=Math.min(1,Math.max(0,(.1-this.enter/u)/.05))
      const lead=a==='cut'?.45+.46*compression:.64*compression
      posePhase=contacts[0]*u*(1+lead*(1-u))
    }
    // A same-facing stroke can wind on the first step. Preserve the
    // longer steering window when the strike itself has been redirected.
    const early=a==='cut'&&!this.redirect?.31:this.spinEntry?.32:deadline
    this.blend=this.start?Math.min(1,Math.max(this.enter/this.duration,deadline?posePhase/(this.release?.175:early):0)):1
    this.weight=smooth(this.blend)
    const rate=aiming?slideLeadRate:anticipates?19+(a==='cut'?8:0)*this.haste:a==='bank'?21:a==='dash'?Math.max(this.departRate,15.3,turning?Math.abs(turning)/(p.dash+dt):0):this.pivotCut?13.5:deadline?17.3:this.rejoin?this.runoutRate:15.3
    const step=phase-(this.priorPhase??0)
    const remaining=a==='rise'&&this.wind&&phase<contacts[0]
      ?Math.max(0,(this.wind-this.enter)/dt-.42)
      :deadline&&phase<deadline&&step>0?(deadline-phase)/step:0
    // For a late reversal reserve the largest rotation for the sweep;
    // enter the turn while the centre of mass is still loaded.
    // On the short clockwise slide the blade and the turning body add up.
    // Lead with the shoulder while the steel is still behind the back.
    const clockwise=this.pivotCut&&turning<0
    const arc=clockwise?(this.bankCut?1.65:2.15):this.pivotCut&&!this.bankCut?.86+.66*smooth(Math.min(1,phase/.34)):1
    const catchup=deadline&&!anticipates&&phase<=deadline+.11
      ?Math.abs(turning)*(1-(remaining/(1+remaining))**arc):0
    let turn=clamp(turning,Math.max(rate*dt,catchup))
    if((a==='dash'||a==='tide')&&this.enter<.04&&!aiming&&turn*this.turn<0)
      turn=this.turn+clamp(turn-this.turn,dt*dt*1460)
    this.priorPhase=phase
    this.lastAngle=p.angle
    this.yaw=wrap(this.yaw+turn)
    // Gather the long stance as soon as the previous support has released.
    // The next step starts from these folded legs and the tucked wrist.
    this.gather=a==='cut'&&anticipates?Math.min(1,Math.abs(wrap(this.yaw-p.angle))/.98)*Math.min(1,Math.abs(lead)/2.1):0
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
    // A blink uses simulation time, so a pause never advances an eye independently.
    const eyeTime=Math.abs(time%4-1.2)
    this.rig.blink=a==='idle'&&this.enter>.35&&eyeTime<.075?(eyeTime<.035?2:1):0
    this.visualPhase=posePhase
    this.contacts=contacts
    animate(this.rig,a,posePhase,this)
    this.prior=previous
    return this.yaw/rad
  }
  posture(target){
    if(this.follow&&this.action==='rise'&&this.visualPhase>.65){
      const rolled=turnIn(this.visualPhase)
      const w=this.follow*smooth(Math.min(1,(this.visualPhase-.65)/.21))
      for(let i=0;i<rolled.length;i++)target[i]=mix(target[i],rolled[i],w)
    }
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
    if(this.action==='bank')target[3]*=-this.inside
    if(this.gather){
      target[0]+=1.48*this.gather
      target[2]-=4.5*this.gather
      target[4]-=5.2*this.gather
      target[6]+=1.1*this.gather
    }
    // In the low cross guard the forward shin occupies the inside return.
    // Foreshorten that wind-up before choosing the wrist arc. The two
    // contacts and the descending stroke retain their authored directions.
    if(this.action==='cross'&&this.stride<.41&&target[8]>0)target[8]*=.42
    const w=this.weight
    if(w===1)return this.frame=target
    const from=this.start
    const f=from.map((a,i)=>mix(a,target[i],w))
    // Cubic velocity correction decays to zero with zero slope at hand-off.
    // Limit incoming impulse on a cancel out of a full-speed stroke.
    if(this.velocity){
      const decay=this.enter*(1-this.blend)**2
      for(let i=0;i<f.length;i++){
        if(i===7||i===8)continue
        const cap=i<2?78:i<4?320:i===6?44:153
        f[i]+=clamp(this.velocity[i],cap)*decay
      }
    }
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
  stopOn(p,time,dt){
    // Keep a planted foot. When it is already lifting behind the pelvis,
    // continue the passing knee forward into the next (short) landing.
    const right=this.feet[1],left=this.feet[-1]
    const leg=Math.min(right[1],left[1])<3.6?(right[1]<left[1]?1:-1):(right[0]>left[0]?1:-1)
    const [x,y]=this.feet[leg]
    const land=Math.min(.066,Math.max(.012,(y-2.69)*.0055))
    const ahead=(p.x/this.scale-this.rootX)*Math.cos(this.yaw)+(p.y/this.scale-this.rootZ)*Math.sin(this.yaw)
    const tail=dt>0?Math.min(21,Math.max(0,ahead/(1-Math.exp(-(p.action==='coast'?16:29)*dt)))):0
    const reach=Math.min(1,Math.max(0,(y-3.1)/4))
    const plant=x+reach*Math.max(0,Math.min(18,tail*.67+6)-x)
    return {leg,land,plant,tail,time,rx:this.rootX,rz:this.rootZ,feet:{...this.feet}}
  }
  stopStep(side){
    const {leg,rx,rz,plant,tail,land,feet,time}=this.brake
    const r=(this.rootX-rx)*Math.cos(this.yaw)+(this.rootZ-rz)*Math.sin(this.yaw)
    const start=feet[side],t=this.enter-time
    const transfer=plant<0?.084:.107
    const ease=t=>smooth(Math.max(0,Math.min(1,t)))
    const stance=side===leg,reach=ease(t/land)
    const step=stance?ease((t-transfer)/(.192-transfer)):ease(t/transfer)
    const lift=4*step*(1-step)*(stance?3.3:2.6)
    const dx=stance?Math.max(-18,mix(start[0],plant,reach)-r):start[0]
    const down=stance?reach:step
    const standing=side*this.leadLeg*8.9*this.rig.library.legs+Math.max(0,tail-r)*(1-ease((t-.125)/.065))
    // Roll over the toe once the supporting leg trails. Preserve its
    // world contact as the boot pitches, including the sole offset.
    const rock=stance?-Math.min(55,Math.max(0,-dx-5)*4.6)*reach*(1-step):0
    const back=5.18*(1-Math.cos(rock*rad))-2.635*Math.sin(rock*rad)
    return this.feet[side]=[mix(dx,standing,step)+back,mix(start[1],2.69,down)+lift,
      mix(start[2],side*3,step),start[3]*(1-down)-lift*4.8+rock]
  }
  catchStep(side){
    const q=this.landing
    // With input still held, the supporting ankle travels backwards by
    // exactly the distance already covered. The other leg passes underneath.
    const legs=this.rig.library.legs
    const [x,y,pitch]=stepPose((q.cycle+(side<0?.5:0))%1,this.gait)
    const start=this.plants[side]
    if(side>0){
      // At full speed the heel can already be rising when coast expires.
      // Transfer the same toe pivot into the first step of the run.
      const release=smooth(Math.max(0,Math.min(1,(q.cycle-.21)/.108)))
      const d=5.18*(1-Math.cos(pitch*rad))-2.635*Math.sin(pitch*rad)
      return this.feet[side]=[mix(start[0]-q.distance,x*legs,release)+d*Math.cos(7*rad),
        2.69+(y-2.69)*legs,start[2]+d*Math.sin(7*rad),pitch]
    }
    const phase=smooth(Math.min(1,this.enter/.055))
    return this.feet[side]=[mix(start[0],x*legs,phase),
      mix(start[1],2.69+(y-2.69)*legs,phase)-3.75*Math.sin(Math.PI*Math.min(1,this.enter/.081))**2,
      mix(start[2],side*3.33,phase),mix(start[3],pitch,phase)]
  }
  pinToe(next,bootYaw,anchor,weight){
    // Keep the same point on the sole through a heel roll. Track both
    // ground axes, since a bank and a lunge use different support lines.
    const a=next[3]*rad
    const pad=5.18*Math.cos(a)+2.635*Math.sin(a)
    const dx=pad*Math.cos(bootYaw*rad),dz=-pad*Math.sin(bootYaw*rad)
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    if(!anchor)return [this.rootX+c*(next[0]+dx)-s*(next[2]+dz),this.rootZ+s*(next[0]+dx)+c*(next[2]+dz)]
    const rx=anchor[0]-this.rootX,rz=anchor[1]-this.rootZ
    next[0]=mix(next[0],c*rx+s*rz-dx,weight)
    next[2]=mix(next[2],-s*rx+c*rz-dz,weight)
    return anchor
  }
  foot(side,goal,bootYaw){
    if(this.landing)return this.catchStep(side)
    if(this.brake&&this.enter-this.brake.time<.2)return this.stopStep(side)
    const start=this.plants[side]
    if(this.collect&&side!==this.leadLeg){
      goal[0]=-8.9*this.rig.library.legs
      goal[1]=2.69;goal[3]=0
    }
    if(this.action==='bank'&&side!==this.inside&&this.stride<.5){
      // A forward outside leg has further to travel. Let the knee swing
      // around the turn instead of pulling the heel backwards through the calf.
      const u=this.outside*(1-smooth(Math.max(0,(this.stride-.14)/.36)))
      goal[0]+=14*u;goal[1]-=4.25*u;goal[3]+=21*u
    }
    // Lift the free heel on the first step, before the upper body leans.
    const weight=this.runningOut||this.replant===side?1:this.replant?Math.min(1,this.enter/.094):
      this.pickingUp&&side!==this.startLeg?Math.min(1,this.enter/.084):this.weight
    const next=!start||weight===1?goal:goal.map((v,i)=>mix(start[i],v,weight))
    // Work in the support plane so boots pass one another on a
    // curved step during a reversal instead of swapping screen sides.
    if(this.lift)next[1]+=this.lift
    if(this.collect&&side===this.leadLeg&&this.weight<1){
      const lift=4*this.weight*(1-this.weight)
      next[1]+=4.3*lift;next[3]-=15*lift
    }
    if(this.turnStart&&side===this.startLeg){
      const turn=this.turnStart*Math.sin(Math.PI*Math.min(1,this.enter/.154))
      next[1]+=5.4*turn
      next[3]-=17*turn
      next[0]*=1-.42*turn
    }
    if(this.gather){
      next[0]*=1-.5*this.gather
      next[1]+=(side>0?4.7:2.9)*this.gather
    }
    if(this.redirect&&weight<1){
      const tuck=this.redirect*4*weight*(1-weight)
      next[0]*=1-.4*tuck
      next[1]+=(side>0?5:6.4)*tuck
    }
    const prev=this.feet[side]
    const running=this.action==='run'||this.action==='glide'
    const landingSlide=this.pivotCut&&this.stride<=.4
    const canStep=!landingSlide&&['bank','skate','dash','coast'].includes(this.action)
    if(prev&&this.dt&&!this.runningOut&&(this.weight<1||canStep)){
      // Only a supported shoe resists the turn. Carry an airborne heel
      // with the pelvis, or a reversing dash drags it across the steel.
      const free=this.action==='dash'?smooth(Math.max(0,Math.min(1,(Math.min(next[1],prev[1])-2.69)/4.5))):0
      const a=this.turn*(1-free),cos=Math.cos(a),sin=Math.sin(a)
      const x=prev[0]*cos+prev[2]*sin,z=-prev[0]*sin+prev[2]*cos
      const range=Math.hypot(next[0]-x,next[1]-prev[1],next[2]-z)
      const speed=this.rejoin?212:running?342:this.action==='dash'?244:this.action==='bank'?229:177
      const landing=this.rig.library.clips[this.action].deadline&&!canStep
      const catchFoot=this.action==='dash'?smooth(Math.max(0,Math.min(1,(this.stride-.48)/.41))):
        this.action==='bank'?smooth(Math.max(0,Math.min(1,(this.stride-.075)/.32))):0
      const u=Math.min(1,Math.max(landing?Math.sqrt(weight):catchFoot,this.dt*speed/Math.max(.001,range)))
      next[0]=mix(x,next[0],u)
      next[1]=mix(prev[1],next[1],u)
      next[2]=mix(z,next[2],u)
      next[3]=mix(prev[3],next[3],landing||catchFoot?u:Math.min(u,.48))
    }
    if(this.action==='bank'&&side===this.inside&&this.stride>=.25&&this.stride<.822){
      const lock=1-smooth(Math.max(0,(this.stride-.588)/.234))
      this.corner=this.pinToe(next,bootYaw,this.corner,lock)
    }
    if(this.action==='cut'||this.action==='rise'){
      const t=this.visualPhase,first=this.action==='cut'
      if(side!==this.leadLeg&&this.driveFoot&&t<.5){
        const off=first?.36:.282
        const share=1-smooth(Math.max(0,(t-off)/(.5-off)))
        this.pinToe(next,bootYaw,this.driveFoot,share)
      }
      if(side===this.leadLeg&&this.pushFrom&&t<.32)
        this.pinToe(next,bootYaw,this.pushFrom,1-smooth(Math.max(0,(t-.15)/.17)))
      if(side===this.leadLeg&&t>=this.contacts[0]){
        if(this.turn||this.gather)this.receivingFoot=null
        else if(first||t<.665){
          const share=first?1:1-smooth(Math.max(0,(t-.556)/.109))
          this.receivingFoot=this.pinToe(next,bootYaw,this.receivingFoot,share)
        }
      }
    }
    // Release the pivot foot progressively into the distance-driven step.
    if(this.rejoin&&this.weight>.54&&this.weight<1){
      const intoStride=smooth((this.weight-.54)/.46)
      for(let j=0;j<4;j++)next[j]=mix(next[j],goal[j]+(j===1?this.lift:0),intoStride)
    }
    // The front pad supports a straight stride through phase .21. Release
    // its last correction in local space, never carry a world lock into a skid.
    if(running&&(weight===1||this.pushOff)){
      const t=(this.stride+(side>0?.5:0))%1
      const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
      if(t<=.21){
        if(weight<1&&this.pushOff&&side===this.startLeg){
          next[0]=goal[0]
          next[2]=goal[2]
        }
        const toe=5.18*Math.cos(next[3]*rad)+2.635*Math.sin(next[3]*rad)
        const x=next[0]+toe*Math.cos(bootYaw*rad),z=next[2]-toe*Math.sin(bootYaw*rad)
        const wx=this.rootX+c*x-s*z,wz=this.rootZ+s*x+c*z
        const pin=this.pins[side]??={x:wx,z:wz}
        pin.dx=c*(pin.x-wx)+s*(pin.z-wz)
        pin.dz=c*(pin.z-wz)-s*(pin.x-wx)
      }
      const pin=this.pins[side]
      if(pin){
        if(t>=.42)delete this.pins[side]
        else{
          const fade=1-smooth(Math.max(0,(t-.21)/.21))
          next[0]+=pin.dx*fade;next[2]+=pin.dz*fade
        }
      }
    }
    this.feet[side]=next
    return next
  }
  // Each lock follows the preceding movement with a different delay.
  // Values are World yaw and pitch, bone lengths stay constant.
  trail(id,segment,angle,pitch,maxYaw=Infinity){
    const old=this.locks[id]
    const u=Math.min(1,segment*.25)
    const k=old?1-Math.exp(-this.dt*(66-u*46)):1
    const delay=old?clamp(old[0]+this.turn/rad-angle,24+u*69):0
    const yaw=Math.min(maxYaw,angle+delay*(1-k))
    const tilt=old?mix(old[1],pitch,k):pitch
    this.locks[id]=[yaw,tilt]
    return [yaw,tilt]
  }
}
