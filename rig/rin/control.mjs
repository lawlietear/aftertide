// Shared 120 Hz choreography for the flat study and the turning actor.
// The host supplies the already-resolved rule state. No combat decisions
// or damage clocks live here.
import {contactPhase} from '../../src/pose.ts'
import {join,track,groundLock} from './tracks.mjs'
import {clamp,mix,rad,smooth} from '../../side/ink.mjs'
import {poses,sample,rest,cycle,touch,landing,toeX,footSpan} from '../../side/poses.mjs'
import {solve,silk,spec} from '../../side/figure.mjs'

export const hz=120
const finish=kind=>poses[kind].at(-1).slice(1)
const riseHome=track([[0,...finish('rise')],[.28,4,93,25,3,-4,58,146,-61,-27,141,39,26,0,-6,-45,16,-58],
  [.62,-4,101,12,-1,-6,-36,32,-11,32,175,22,17,0,0,-36,4,-36],[1,...rest]])
const away=rest.map((a,i)=>i===9?a-360:a)
const lowHome=track([[0,...finish('cut')],[.19,8,77,32,32,5,13,37,-91,-42,-15,43,49,0,-6,-53,10,-55],
  [.46,2,88,26,13,5,-19,23,-33,5,-81,83,37,5,-17,-48,8,-49],
  [.71,-5,103,6,0,-5,-47,-16,8,40,-164,32,13,3,-6,-41,1,-45],[1,...away]])
const rollHome=name=>track([[0,...finish(name).map((v,i)=>i>=5&&i<=8?v-circular(v,0):v)],
  [.29,1,93,18,19,1,-23,27,-43,21,-48,76,27,0,0,-47,6,-37],
  [.56,-3,101,11,7,-3,-49,-6,0,39,-133,63,19,1,0,-44,3,-39],[1,...away]])
const home={cut:lowHome,rise:riseHome,skate:rollHome('skate'),iai:rollHome('iai')}
const wrap=t=>t-Math.floor(t)
const pace=({gait=0})=>gait
const onFoot=a=>a==='step'||a==='run'
function swap(q){return [...q.slice(0,11),...q.slice(14,17),...q.slice(11,14)]}
function directed(q,away){
  const out=away?swap(q):q.slice()
  return out
}
function circular(x,target){return 360*Math.round((x-target)/360)}

export class Choreography {
  constructor(){
    this.history=[]
    this.feet=[groundLock(),groundLock()]
    this.off=[90,90]
    this.tick=0;this.travel=0;this.instance=0
    this.beat=0;this.plan='idle';this.age=0
    this.q=rest.slice();this.velocity=rest.map(()=>0)
    this.mirrorFeet=false
    this.wind=.045
    this.skirt=0;this.pull=0;this.air=0
  }
  drive(p,time,dx,go,period,world){
    const {cues,queued}=world
    this.tick++
    this.travel+=dx
    const last=this.history.at(-1)
    const active=p.action
    const a=active==='glide'?'run':active==='run'?'step':active==='coast'?
      (this.plan==='dash'||this.plan==='land')&&go?'land':'brake':active
    let name=a,phase=p.phase
    // A fast sword may finish while the movement controller is still
    // decaying. A late coast must not introduce a fresh braking pose.
    const resting=a==='idle'||a==='brake'&&!go&&(this.plan==='recover'||home[this.plan])
    if(resting&&this.plan!=='recover'&&home[this.plan]){
      this.leave=this.plan;name='recover'
    }else if(resting&&this.plan==='recover'&&this.age<27)name='recover'
    const moving=onFoot(name),walked=onFoot(this.plan)
    const same=moving&&walked||name===this.plan
    const hit=world.contacts?.[0]??contactPhase[name]
    const changed=!same||!!hit&&phase<(last?.phase??0)-.01
    if(changed){
      this.fromDash=name==='brake'&&(this.plan==='dash'||this.plan==='land')
      if(name==='load')this.loadStart=time
      if(name==='iai')this.gripOnEntry=last?.bind??0
      this.instance++
      this.crossing=null
      // At the end of a skid the free ankle may already have passed
      // the support. Carry the planted leg into the next running step.
      const arriving=(this.plan==='bank'||this.plan==='land')
      const ahead=this.q[11]<this.q[14]
      const flying=walked&&this.q[11]+1.9*this.velocity[11]<this.q[14]+1.9*this.velocity[14]
      if(moving){
        const foot=arriving?(this.plan==='bank'?!this.mirrorFeet:this.mirrorFeet):ahead
        this.beat=(foot?.5:0)+clamp((landing(pace(p))-this.q[foot?14:11])/cycle(pace(p)),0,.2)
        if(world.firstBeat!==undefined)this.beat=world.firstBeat
        this.mirrorFeet=false
      }else if(walked||this.plan==='idle'){
        this.mirrorFeet=walked?flying:ahead
      }
      // Preserve leg identity when a supported lead is already ahead.
      if(name==='dash'||name==='bank'||name==='brake')this.mirrorFeet=walked?flying:ahead
      this.stillStart=!go&&Math.abs(dx)<.8
      const carryStance=moving||name==='land'||name==='rise'||name==='split'||this.plan==='idle'&&name==='cut'
      if(!carryStance)for(const f of this.feet)f.clear()
      this.age=0
    }
    this.age++
    if(moving){
      this.beat=wrap(this.beat+dx/cycle(pace(p)))
      phase=this.beat
    }else if(name==='idle')phase=wrap(time*.82)
    else if(name==='recover')phase=clamp(this.age/27)
    else if(name==='brake'&&this.fromDash)phase=.37+.63*phase
    else if(name==='land')phase=clamp(this.age/10)
    if(name==='cut'){
      if(changed)this.relax=0
      const loosen=smooth((.257-period)/.102)*smooth((phase-.704)/.296)
      const target=!go&&p.pivot===undefined?loosen:0
      this.relax+=clamp(target-this.relax,-.105,.24)
    }
    const get=(u)=>{
      if(name==='recover')return directed(home[this.leave](clamp(u)).q,this.mirrorFeet)
      const q=world.special?.(name,u)??sample(name,u,pace(p))
      if(world.leadPhase){
        const driven=world.leadPhase(u)
        if(driven!==u){
          const earlier=sample(name,driven,pace(p))
          for(let i=4;i<=10;i++)q[i]=earlier[i]
        }
      }
      if(name==='cut'&&u<.5){
        const quick=smooth((.301-period)/.149)
        const pull=quick*Math.sin(Math.PI*2*u)**2
        // At high tempo the preparatory counterturn is smaller. Keep
        // the landing, pass and original combat contact at the same tick.
        q[0]+=6*pull;q[2]+=10*pull;q[3]+=19*pull
        q[5]+=8*pull;q[6]-=31*pull;q[7]-=28*pull;q[8]-=39*pull
      }
      if(name==='load'&&u>.96){
        const breath=smooth((u-.96)/.04)*Math.sin(5.6*(time-this.loadStart))
        q[1]-=2.4*breath;q[2]+=2.6*breath;q[3]-=1.9*breath
        q[5]+=1.5*breath;q[6]-=1.4*breath;q[9]-=2.1*breath
      }
      if(name==='cut'&&u>.65&&p.pivot!==undefined){
        const t=smooth((u-.65)/.35)
        // Already committed to the rise: feed the elbow back below the
        // crest, instead of returning to the full isolated cut endpoint.
        q[0]-=4*t;q[1]-=3*t;q[5]-=21*t;q[6]-=20*t;q[9]+=3*t
      }
      if(name==='cut'&&this.relax&&u>.69){
        // In a short, unqueued recovery, bring the trailing foot and
        // cutting elbow under the centre before the next command.
        const relax=this.relax
        q[0]-=6*relax;q[1]+=10*relax
        q[2]-=9*relax;q[3]-=14*relax;q[4]-=4*relax
        q[5]-=27*relax;q[6]-=29*relax
        q[14]+=14*relax;q[15]+=6*relax
      }
      if(name==='cut'&&go&&u>.69&&p.pivot===undefined){
        const t=smooth((u-.69)/.31)
        // Already moving out: release the rear leg while the lead toe
        // still carries the weight, and start the returning arm early.
        q[14]+=22*t;q[15]+=17*t;q[16]-=20*t
        q[1]+=8*t;q[2]+=1*t;q[3]-=4*t
        q[5]-=48*t;q[6]-=30*t;q[9]-=19*t;q[10]+=51*t
      }
      world.transfer?.(q,u)
      return directed(q,this.mirrorFeet)
    }
    const desired=get(phase)
    if(changed){
      const prep=hit?Math.max(3,Math.round(hit*period*(name==='iai'?.61:.64)*hz)):0
      const duration=({idle:walked?15:9,step:12,run:12,bank:9,brake:9,dash:this.q[1]>96?9:7,land:4,recover:6,load:12,hurt:5,vent:10,salute:17})[name]??prep
      const incoming=moving?get(wrap(phase-dx/cycle(pace(p)))):get(0)
      // The auxiliary arm releases over the rear shoulder. A fresh
      // target written across +/-180 degrees must not spin the arm.
      // A separate wrap at the wrist can make it travel 360 degrees
      // against the elbow. Keep each two-bone chain on one angular branch.
      this.wraps=[]
      for(const i of [5,7]){
        const a=circular(this.q[i]+.34*(this.q[i+1]-this.q[i]),incoming[i]+.34*(incoming[i+1]-incoming[i]))
        this.wraps.push(a,a)
      }
      this.wraps.push(circular(this.q[9],incoming[9]))
      this.wraps.forEach((delta,i)=>incoming[5+i]+=delta)
      const delta=this.q.map((v,j)=>v-incoming[j])
      const tangent=this.velocity.map(v=>clamp(v,-39/duration,39/duration))
      const zero=delta.map(()=>0)
      this.joinFrom={q:this.q,v:tangent}
      // Meet the destination with the leading leg of the actual step.
      // The foot arc has its own duration. A moving target during the
      // whole blend would throw the ankle forward at the last moment.
      // A cut may hide the first half of a skid or coast. Aim the
      // joining step at the phase that will actually be shown in nine
      // ticks, never back at the middle of a skid already ending.
      const link=({dash:[10,.455],bank:[10,clamp(phase+.32)],brake:[10,clamp(phase+.364)]})[name]
      const lead=hit&&walked&&name==='cut'?[Math.max(5,Math.round(hit*period*hz)),.5]:link
      const destination=lead&&get(lead[1])
      this.path=lead&&!this.fromDash?join(this.joinFrom,()=>({q:destination,v:zero}),lead[0]):null
      this.pathEnd=lead?.[0]
      this.followLive=!hit||name==='tide'||this.plan==='dash'||this.plan==='bank'||walked||this.plan==='recover'&&!world.transfer
      // The reusable join is a Hermite correction over the live target.
      // Retain the previous correction's actual velocity on interruption.
      this.crossing=join({q:delta,v:tangent},()=>({q:zero,v:zero}),duration)
      this.blend=world.initial?0:duration
    }
    this.wraps?.forEach((delta,i)=>desired[5+i]+=delta)
    if(this.crossing&&this.age<this.blend){
      if(this.followLive){
        const from=this.joinFrom
        for(let j=0;j<desired.length;j++){
          const lag=name==='bank'?(j<2?.64:j===3?1.16:1):1
          const a=clamp(this.age/(lag*this.blend))
          desired[j]=mix(from.q[j],desired[j],smooth(a))+this.age*(1-a)**2*from.v[j]
        }
      }else{
        const w=this.crossing(this.age).q
        for(let j=0;j<w.length;j++)desired[j]+=w[j]
      }
    }
    if(this.path&&this.age<this.pathEnd){
      const legs=this.path(this.age).q
      for(let j=11;j<=16;j++)desired[j]=legs[j]
    }
    // A low return to guard is brought outside the camera plane before
    // the point can turn down. No scaled weapon sprite on a reversal.
    if(Math.cos(rad*desired[9])>-.94){
      const safety=smooth((-Math.sin(rad*desired[9])-.275)/.57)
      desired[10]=Math.max(desired[10],safety*80)
    }
    if(name==='dash'&&p.pivot!==undefined&&queued){
      const t=smooth((phase-.57)/.42)
      desired[5]+=23*t;desired[6]+=47*t;desired[9]-=29*t;desired[10]+=24*t
    }
    world.adjust?.(desired,name,phase,this.mirrorFeet,this.age)
    const support=[],sideSlip=[]
    for(const j of [0,1]){
      const at=11+3*j
      const u=wrap(this.beat+.5*j),first=this.mirrorFeet?1:0
      const gait=moving&&u<touch(pace(p))
      const lunge=j===first&&((name==='cut'&&phase>=.5&&(phase<.97||go&&p.pivot===undefined))||(name==='rise'&&(phase<=.60||phase>.94))||
        (name==='split'&&(phase<.22||phase>=.5&&phase<.81))||
        (name==='skate'&&phase>=.4&&(phase<.68||go))||(name==='iai'&&phase>=1/3&&phase<.72))
      const post=j===first&&name==='land'||j!==first&&name==='bank'&&phase>.34&&phase<.82
      const cast=j!==first&&((name==='cut'&&this.stillStart&&phase<.39)||
        (name==='split'&&phase>.17&&phase<=.52))
      const settle=j!==first&&name==='brake'&&phase>=.55
      const plantedIdle=name==='idle'&&this.age>=this.blend&&Math.abs(dx)<.001
      const hold=world.stance?.(name,phase,j===first)
      const request=(gait||post||lunge||cast||settle||plantedIdle||!!hold)&&desired[at+1]<1
      if(world.steps){
        const center=j===first?world.center:0
        const drive=world.push===j||(j===first?world.toeTurn:world.guardStep)
        const carving=name==='bank'&&j!==first&&phase>.34&&phase<.56
        const pinned=request&&(!world.free||center>.99||carving)||drive&&desired[at+1]<1.25
        const [plant,dz]=world.steps[j].solve(j,desired,pinned,world,changed,center)
        support.push(plant);sideSlip.push(dz)
        continue
      }
      const plant=request
      this.off[j]=plant?0:this.off[j]+1
      const ankle=this.feet[j].target([desired[at],0,0],[toeX(desired[at+2]),0],
        [this.travel,0,0],0,1,plant,this.off[j]/8)
      desired[at]=ankle[0]
      if(plant)desired[at+1]=0
      support.push(plant)
    }
    // Lower the pelvis by any remaining three-dimensional reach deficit.
    // Otherwise the leg solver shortens the planted stride in side turns.
    if(world.steps)for(const j of [0,1])if(support[j]){
      const at=11+j*3
      const dx=desired[0]+(j?1:-1)*desired[4]*.46-desired[at]
      const dz=Math.abs(sideSlip[j]-world.sway)+1.3
      const limit=(spec.thigh+spec.shin-.23)**2-dx*dx-dz*dz
      desired[1]=Math.min(desired[1],footSpan(desired[at+2])+Math.sqrt(Math.max(0,limit)))
    }
    this.velocity=desired.map((v,j)=>v-this.q[j])
    this.q=desired;this.plan=name
    const bind=name==='load'?smooth((phase-.62)/.31):name==='iai'?this.gripOnEntry*(1-smooth((phase-.008)/.245)):
      Math.max(0,(last?.bind??0)-.22)
    const sweep=name==='cut'?[.175,.35,.49,40]:name==='skate'?[.035,.235,.41,51]:
      name==='split'?[.22,.39,.54,43]:null
    const pass=world.leadPhase?.(phase)??phase
    const splay=sweep?sweep[3]*smooth((pass-sweep[0])/(sweep[1]-sweep[0]))*
      (1-smooth((pass-sweep[1])/(sweep[2]-sweep[1]))):0
    const f=solve(desired,support,bind,splay)
    if(world.steps)f.sideSlip=sideSlip
    const stroke=hit&&(phase>=hit*.57&&phase<=hit+.22)
    const target=clamp(Math.abs(dx)/8.1,.03,1)
    this.wind+=((name==='dash'?1:stroke?.96:Math.max(target,name==='bank'?.64:0))-this.wind)*(name==='dash'?.58:target>this.wind?.13:.053)
    const flare=(name==='bank'?24:name==='split'?28:name==='rise'?14:0)*Math.sin(Math.PI*phase)
    this.skirt+=(this.wind-this.skirt)*.14
    const push=last?dx+f.head[0]-last.head[0]:0
    const drop=last?last.head[1]-f.head[1]:0
    const stretch=Math.max(smooth((push-7.1)/11.5),smooth((drop-2.5)/10))
    this.pull+=(stretch-this.pull)*(stretch>this.pull?.32:.073)
    this.air+=(clamp(drop*.09,-1,1)-this.air)*.26
    const blink=wrap(time/3.95)
    Object.assign(f,{action:name,phase,splay,beat:this.beat,time,tick:this.tick,x:this.travel,dx,
      wind:this.wind,skirt:this.skirt,pull:this.pull,air:this.air,flare,support,instance:this.instance,cues,edgeTime:hit,age:this.age,
      blink:name==='idle'&&blink>.956?(blink>.969&&blink<.99?2:1):0})
    this.history.push(f)
    if(this.history.length>42)this.history.shift()
    Object.assign(f,silk(f,this.history,time))
    return f
  }
}
