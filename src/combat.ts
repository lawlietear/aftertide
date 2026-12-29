import {branchFor,finishMoves,isFinisher,slideArc,slideLeadRate,type Evolution,type Finisher} from './odachi.ts'
import {pose,forms,contacts,contactPhase,range} from './pose.ts'
import {Footwork,dashDuration,dashDistance} from './footwork.ts'
import {detour} from './blocks.ts'
import {bodySize,foeModel,ROSE,PEARL,type Debris,type Urchin,type Player,type Unit,type Foe,type P,type View,cp,dist,dir,at,normAngle,clamp,mix,limit,PI,TAU,sin,cos,rangeRandom,ICE,AMBER,PINK,MINT} from './shared.ts'

export const tideCooldown=5,slideRadius=52,fullReach=358
export type DashInput={angle:number;steer:boolean}
export type Keys={x:number;y:number;dash:boolean|DashInput;fire:boolean;attack:boolean;load:boolean;release:boolean;skill:boolean;aim?:number;look?:number;art?:0|1;artAim?:number}
export const noInput=():Keys=>({x:0,y:0,dash:false,fire:false,attack:false,load:false,release:false,skill:false})
export type VisualName='hit'|'swing'|'explode'|'dash'|'back'|'damage'|'evade'|'ready'|'ult'|'storm'|'arc'|'spark'|'shove'|'spawn'|'zap'|'shot'|'collect'|'level'|'heal'|'boss'|'danger'|'reel'|'power'|'win'|'lost'|'notice'|'loot'|'land'|'wall'|'draw'|'break'|'drift'|'riposte'|'beacon'|'load'|'charged'|'cleave'|'vortex'|'sight'|'pincer'|'abyss'|'art'|'evolve'|'finish'|'awaken'|'cable'|'burst'|'rift'|'morph'|'link'
export interface Cue extends P {
  name:VisualName;color:string;angle:number;size:number;
  guarded?:boolean;build?:number;start?:P;buildReach?:number;move?:Evolution
  end?:P;value?:number;heavy?:boolean;variant?:number;word?:string;source?:string;targetId?:number;form?:number;lift?:number;critical?:boolean;normal?:number
}
export interface Mark extends P { r:number;life:number;full:number;kind:number;end?:P;owner?:number }
export interface Pellet extends P { angle:number;speed:number;r:number;kind:number;life:number;turnIn?:number }
export interface Anchor extends P { time:number;tip:P;tether?:boolean }
export const foeDefs=[
  {name:'噬锈虫',hp:26,r:18,speed:84,harm:7},
  {name:'裂轨猎犬',hp:57,r:27,speed:115,harm:12},
  {name:'蜂巢机',hp:42,r:20,speed:91,harm:10},
  {name:'碎路工',hp:168,r:37,speed:61,harm:17},
  {name:'吞城者',hp:24500,r:65,speed:103,harm:22},
  {name:'窥潮眼',hp:46,r:22,speed:102,harm:10},
  {name:'裂岸螯',hp:81,r:26,speed:142,harm:13},
  {name:'渊母',hp:855,r:43,speed:81,harm:16},
  {name:'爆潮囊',hp:32,r:22,speed:112,harm:14},
  {name:'绞索螺',hp:246,r:38,speed:73,harm:13},
  {name:'裂帆鳐',hp:66,r:24,speed:132,harm:11},
  {name:'烛脊蜈',hp:57,r:23,speed:163,harm:11},
  {name:'引灯水母',hp:119,r:29,speed:88,harm:9},
  {name:'蚀铠卫',hp:197,r:37,speed:81,harm:18},
  {name:'织夜蛾',hp:74,r:25,speed:121,harm:10}
]
export const sailWidth=23,lanternReach=216,shieldReach=174,shieldCone=1.12
export function sailLanes(e:Foe){
  const side=e.angle+PI*.5
  return [-1,1].map(h=>({a:at(e,side,h*59),b:at(e.target,side,h*59)}))
}
export function inShieldArc(e:Foe,p:P){
  return dist(e,p)<=shieldReach&&Math.abs(normAngle(dir(e,p)-e.angle))<=shieldCone
}
export const rupture={range:495,near:49,spread:.263,offset:.97}
export const burstRadius=148,hawserRadius=38
export function inRift(point:P,origin:P,angle:number){
  const distance=dist(point,origin)
  if(distance<rupture.near||distance>rupture.range)return false
  const a=Math.abs(normAngle(dir(origin,point)-angle))
  return a<=rupture.spread||Math.abs(a-rupture.offset)<=rupture.spread
}
function unit(x=0,y=0):Unit{
  return {x,y,action:'idle',angle:0,moving:0,phase:0,flash:0}
}
export function onSegment(p:P,a:P,b:P){
  const x=b.x-a.x,y=b.y-a.y
  const u=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1))
  return Math.hypot(p.x-a.x-x*u,p.y-a.y-y*u)
}
const temperatures=[ROSE,PEARL,'#ff4062']
const followWindow=1.02
export class Combat implements View {
  p:Player={...unit(),hp:115,max:115,inv:0,heat:0,boost:0,hurt:0,charges:2,dash:0,velocity:{x:0,y:0},skid:0,pace:0}
  footwork=new Footwork()
  banks=0
  counters=0
  lastCounter=-1
  attacks=0
  draws=0
  fullDraws=0
  tides=0
  skillCD=0
  charge=0
  power=0
  readonly evolution:(Evolution|undefined)[]=[]
  private follow?:Finisher
  private followUntil=0
  get followup(){return this.time<=this.followUntil?this.follow:undefined}
  get followLeft(){return clamp((this.followUntil-this.time)/followWindow)}
  finishes=0
  whiteFire=0
  solar=false
  protected tethered=false
  private winding=false
  private letGo=false
  private loadAngle=0
  private loadFacing=0
  private bladeWindup=1/3
  private cuts:number[]=[]
  private turnLead=0
  private skillBuffer=0
  protected origin:P={x:0,y:0}
  private caught=false
  foes:Foe[]=[]
  wrecks:Debris[]=[]
  private stance?:P
  private press=0
  private released=false
  time=0
  marks:Mark[]=[]
  shots:Pellet[]=[]
  cues:Cue[]=[]
  kills=0
  chain=0
  chainLeft=0
  record=0
  total=0
  biggest=0
  lastHarm=''
  parries=0
  reverse=0
  casts=0
  freeze=0
  shakeTime=-1
  seed:number
  rand:()=>number
  id=0
  anchor:Anchor|null=null
  combo=0
  swingLeft=0
  period=0
  lastStrike=-2
  strikeDone=false
  dashFrom:P={x:0,y:0}
  dashTo:P={x:0,y:0}
  returning=false
  dodge=false
  dashLock=0
  dashBuffer=0
  private dashIntent:DashInput={angle:0,steer:false}
  ultBuffer=0
  ultLife=0
  burst=0
  burstLeft=0
  hits=new Set<number>()
  force=1
  tempo=1
  reach=1
  crit=.11
  critPower=2.06
  dashSpeed=1
  heatRate=1
  stepSpeed=1
  boss:Foe|null=null
  urchins:Urchin[]=[]
  rebounds=0
  constructor(seed=Date.now()>>>0){
    this.seed=seed
    this.rand=rangeRandom(seed)
  }
  startPack(){
    for(const [x,y,kind] of [[-208,-102,1],[153,38,0],[318,91,0],[364,-191,1],[-401,126,2],[112,275,0],[-353,-240,0],[543,140,0],[-682,7,0],[49,-292,0],[-279,223,0],[222,-68,0]]){
      this.spawn(x,y,kind,true)
    }
  }
  spawn(x:number,y:number,kind:number,ready=false){
    const def=foeDefs[kind]
    const hp=Math.round(def.hp*this.healthFactor(kind))
    const e:Foe={...unit(x,y),angle:dir({x,y},this.p),id:++this.id,kind,hp,max:hp,radius:def.r,stun:0,spawn:ready?1:0,wind:0,windMax:0,intent:0,target:{x,y},moving:this.rand(),speed:def.speed*(.9+.2*this.rand()),progress:0,recoil:{x:0,y:0},lock:.48+this.rand()*1.42,step:0,slow:0,since:0,reaction:'h',react:0,duration:0,lift:0,air:0,push:0}
    this.foes.push(e)
    if(kind===4)this.boss=e
    if(!ready)this.emit('spawn',e,PINK,0,def.r)
    return e
  }
  healthFactor(_kind:number){return 1}
  emit(name:VisualName,p:P,color:string,angle=0,size=1,other:Partial<Cue>={}){
    this.cues.push({name,x:p.x,y:p.y,color,angle,size,...other})
  }
  nearest(p:P,r=Infinity,exclude?:Set<number>):Foe|undefined{
    let goal:Foe|undefined
    for(const e of this.foes){
      if(e.hp<=0||e.spawn<.25||exclude?.has(e.id))continue
      const d=dist(e,p)-e.radius
      if(d<r){r=d;goal=e}
    }
    return goal
  }
  heat(n:number){
    if(this.p.heat>=100||this.ultLife>.37)return
    this.p.heat=Math.min(100,this.p.heat+n*this.heatRate)
    if(this.p.heat>=100)this.emit('ready',this.p,ICE)
  }
  stop(sec:number){
    if(this.shakeTime>this.time&&sec<.065)return
    this.freeze=Math.max(this.freeze,sec)
    this.shakeTime=this.time+.126
  }
  strike(e:Foe,power:number,angle:number,color:string,force=1,source='main'){
    if(e.hp<=0||e.spawn<.19)return
    const crit=this.rand()<this.crit||source==='return'
    const launch=e.kind===8&&(source==='main'||source==='iai'||source==='dash'||source==='return'||source==='finish')
    // The split prow takes ordinary blade strikes on the shield. Its
    // flank stays open, and a committed smash leaves the shell exposed.
    const guarded=e.kind===13&&e.stun<=0&&Math.abs(normAngle(dir(e,this.p)-e.angle))<=shieldCone&&
      !(source==='iai'&&this.power===1||source==='return'||source==='ult'||source==='finish'||source==='urchin')
    if(guarded){
      power*=.24
      if(e.flash<=0)this.emit('spark',at(e,e.angle,e.radius),AMBER,e.angle,18)
    }
    const amount=Math.max(launch?e.hp:1,Math.round(power*this.force*(crit?this.critPower:1)*(.941+this.rand()*.118)))
    this.biggest=Math.max(amount,this.biggest)
    this.total+=Math.min(e.hp,amount)
    e.hp-=amount
    const blade=source==='main',returning=source==='return',ult=source==='ult'
    const drawn=source==='iai',tide=source==='tide'
    const direct=blade||drawn||source==='finish'||tide||returning||ult||source==='dash'||source==='echo'
    const high=blade&&this.combo===1,spin=blade&&this.combo===2
    const strong=crit||spin||source==='finish'||returning||ult||drawn&&this.power===1||blade&&this.p.action==='skate'
    const knock=direct||source==='rocket'||source==='jet'
    const k=e.kind===4?.023:e.kind===7?.19:e.kind===13?guarded?0:.37:e.kind===3||e.kind===9?.43:e.kind===6?.78:1
    const shove=(knock?(strong?591:427):148)*force*k
    const axis=drawn||returning||source==='dash'?this.p.angle:blade&&!spin?this.p.angle+normAngle(angle-this.p.angle)*.42:angle
    e.recoil.x+=cos(axis)*shove;e.recoil.y+=sin(axis)*shove
    e.flash=Math.max(e.flash,direct?(strong?.116:.084):.042)
    const interrupt=!guarded&&e.kind!==4&&(e.kind!==7||ult||drawn&&this.power===1||returning)&&(tide||drawn&&this.power===1||(e.wind<=0||returning||ult||spin||high)&&(e.progress<=0||returning||ult))
    if(interrupt){
      e.stun=Math.max(e.stun,knock?(high?.326:strong?.214:.137):.032)
      if(e.wind>0||e.progress>0){e.wind=0;e.progress=0;e.lock=.78}
    }
    const elev=e.lift
    if(knock&&(!guarded||e.hp<=0)&&(e.react<=0||direct&&e.reaction!=='u')){
      e.push=axis
      e.reaction=high&&interrupt?'u':spin&&interrupt?'d':'h'
      e.react=e.duration=e.reaction==='u'?.32:e.reaction==='d'?.23:strong?.221:.172
      e.air=e.reaction==='u'?(e.kind===3?32:63):0
    }
    // Hit sparks originate at the near surface. Damage numbers use the same event.
    const stopped=guarded&&e.hp>0
    const point=stopped?at(e,e.angle,e.radius):at(e,angle,-Math.min(e.radius*(e.kind===4?.62:.42),dist(e,this.p)*.44))
    const contact={variant:e.kind,source,form:blade?this.combo:drawn?3:tide?4:undefined,targetId:e.id,heavy:strong,critical:crit,lift:elev,normal:axis}
    this.emit('hit',point,stopped?AMBER:color,angle,force,stopped?{...contact,value:amount,guarded:true,normal:e.angle}:{...contact,value:amount})
    if(blade||drawn||source==='dash'){
      this.heat(e.kind===4?4:crit?2.42:1.42)
      if(crit)this.stop(.075)
    }
    if(e.hp<=0){
      this.kills++;this.chain++
      this.record=Math.max(this.record,this.chain)
      this.chainLeft=2.28
      this.heat(e.kind===3?5:1.10)
      if(e.kind===8){
        const heading=spin||source==='finish'&&this.p.action!=='pierce'?angle:this.p.angle
        if(launch)this.rebounds++
        this.urchins.push({...cp(e),angle:heading,age:0,speed:launch?969:0})
        this.emit('spark',e,MINT,heading,27,{source:'urchin'})
      }else{
        this.emit('explode',e,AMBER,axis,e.radius,contact)
        const speed=(high?314:direct?strong?650:472:242)*(e.kind===4?.055:e.kind===7?.32:e.kind===3?.68:1)
        this.wrecks.push({...cp(e),kind:foeModel(e.kind,e.changed),v:at({x:0,y:0},axis,speed),age:0,life:high?.55:strong?.419:.34,h:elev,rise:e.kind===4?9:high?104:strong?58:24,angle:e.angle,direction:axis,landed:false})
      }
      if(this.chain%20===0){this.heat(7);this.emit('power',e,ICE,0,this.chain)}
    }
    this.afterHit(e,source,crit,amount)
  }
  protected afterHit(_e:Foe,_source:string,_crit:boolean,_amount:number){}

  protected onDash(_recall:boolean){}
  protected onVent(){}
  protected bladeBonus(_action:'spin'|'draw'|'slide'):{id:number;reach:number;color:string}|undefined{return undefined}
  protected bladeContact(_action:Player['action'],_hits:number,_deflected=0){}
  area(center:P,r:number,power:number,color:string,source:string,force=1.1){
    for(const e of this.foes)if(dist(e,center)<r+e.radius)this.strike(e,power,dir(center,e),color,force,source)
  }
  harm(amount:number,kind:number,where:P){
    const p=this.p
    if(p.dash>0){
      if(!this.dodge){
        this.dodge=true;this.parries++
        this.heat(22);p.charges=Math.min(2,p.charges+.52)
        this.emit('evade',p,ICE,dir(p,where))
      }
      return
    }
    if(p.inv>0||p.hp<=0)return
    this.chain=0;this.chainLeft=0
    p.hurt=.34;p.inv=.91;p.flash=.146
    p.hp=Math.max(0,p.hp-amount)
    this.lastHarm=kind===4&&this.boss?.changed?'裂海圣骸':foeDefs[kind].name
    this.emit('damage',p,PINK,dir(where,p),1,{value:amount})
    this.stop(.07)
    this.heat(5)
    for(const e of this.foes)if(e.kind!==4&&dist(p,e)<82+e.radius){
      const a=dir(p,e)
      e.recoil.x+=cos(a)*231;e.recoil.y+=sin(a)*231
    }
  }
  heal(amount:number){
    const gain=Math.min(amount,this.p.max-this.p.hp)
    this.p.hp+=gain
    if(gain>0)this.emit('heal',this.p,MINT,0,1,{value:gain})
  }
  // One press starts one stroke. Only explicit follow-ups are held across
  // hit-stop, the preceding stroke or the first part of a drift.
  cancelInput(){
    this.cuts.length=0
    this.dashBuffer=this.ultBuffer=this.skillBuffer=0
    this.cancelCharge()
  }
  cancelCharge(){
    this.winding=this.letGo=false
    this.charge=this.whiteFire=0
  }
  private startMove(action:Player['action'],angle:number,duration:number){
    this.p.action=action;this.p.angle=angle;this.p.phase=0
    this.swingLeft=this.period=duration
    this.strikeDone=this.released=false
    this.stance=undefined
    this.origin=cp(this.p)
  }
  protected forgetFollow(){this.follow=undefined;this.whiteFire=0}
  protected offerFollowup(move:Evolution|undefined){
    if(!move||move==='tether'||move==='sun')return
    this.follow=move
    this.followUntil=this.time+followWindow
  }
  private readyFinish(action:Finisher,angle:number){
    this.follow=undefined
    this.combo=0;this.footwork.primed=0
    const timing=finishMoves[action]
    this.startMove(action,angle,timing.duration/Math.sqrt(this.tempo*(this.p.boost>0?1.33:1)))
    this.press=timing.step
    this.attacks++;this.finishes++
    if(action==='plunge'||action==='pierce')this.p.inv=Math.max(this.p.inv,this.period*.77)
    this.emit('draw',this.p,branchFor(action).color,angle,1,{form:2,move:action})
  }
  private finishHit(action:Finisher,second:boolean){
    const p=this.p,a=p.angle,b=branchFor(action)
    const radius=finishMoves[action].reach*this.reach*(second&&action==='wheel'?.61:1)
    const power=finishMoves[action].power*(p.boost>0?1.28:1)
    const eye=at(p,a,radius*.79)
    const axis=a+(second?1:-1)*.79
    const line=action==='pierce'||action==='cross'
    const start=action==='cross'?at(eye,axis,-radius):this.origin
    const end=action==='cross'?at(eye,axis,radius):at(p,a,radius)
    const width=action==='pierce'?59:48
    let count=0
    for(const e of this.foes){
      if(e.hp<=0||e.spawn<.2)continue
      if(line?onSegment(e,start,end)>width+e.radius:dist(e,p)>radius+e.radius)continue
      const d=dir(p,e)
      const pull=action==='wheel'&&!second
      this.strike(e,power*(action==='wheel'&&second?1.64:1),d,b.color,pull?.12:action==='cross'?.46:1.43,'finish')
      count++
      if(e.hp<=0||e.kind===4)continue
      if(pull&&e.kind!==7){
        const v=clamp((dist(e,p)-65)*11,0,2440)
        e.recoil.x=-cos(d)*v;e.recoil.y=-sin(d)*v;e.progress=e.wind=0
        e.stun=Math.max(.51,e.stun)
      }else if(action==='plunge'&&e.kind!==7){
        e.wind=e.progress=0;e.lock=Math.max(e.lock,.78)
        e.react=e.duration=.31;e.air=0;e.lift=0;e.reaction='d'
        e.stun=Math.max(.51,e.stun)
      }
    }
    if(action==='wheel'&&!second&&count)p.inv=Math.max(p.inv,this.period*.42)
    // Only a connected landing sends a shock through incoming projectiles.
    // The area is sampled at impact, never on takeoff or during recovery.
    if(action==='pierce'||action==='wheel'&&second||action==='plunge'&&count)this.shots=this.shots.filter(ball=>{
      const cut=line?onSegment(ball,start,end)<=ball.r+width:dist(ball,p)<radius
      if(cut)this.emit('spark',ball,b.color,ball.angle,16)
      return !cut
    })
    this.emit('finish',p,b.color,action==='cross'?axis:a,radius,{move:action,start:cp(start),end,variant:+second,value:count,heavy:!line})
    if(count){this.stop(action==='plunge'?.089:line?.049:.056);this.heat(Math.min(9,2+count))}
  }
  private finishFrame(action:Finisher,dt:number){
    const p=this.p,s=finishMoves[action]
    const old=p.phase
    this.swingLeft=Math.max(0,this.swingLeft-dt)
    const next=1-this.swingLeft/this.period
    const contact2=action==='wheel'?.76:action==='cross'?.68:2
    p.phase=!this.strikeDone&&next>=s.contact?s.contact:!this.released&&next>=contact2?contact2:next
    const walk=(phase:number)=>clamp((phase-.09)/(s.contact-.09))**1.43
    const d=(walk(p.phase)-walk(old))*this.press
    p.x+=cos(p.angle)*d;p.y+=sin(p.angle)*d;limit(p,14)
    if(!this.strikeDone&&p.phase>=s.contact){
      this.strikeDone=true;this.finishHit(action,false)
    }
    if(!this.released&&p.phase>=contact2){
      this.released=true;this.finishHit(action,true)
    }
  }
  get slideReady(){return this.footwork.primed>0&&!this.followup}
  private readySlash(angle:number){
    const p=this.p
    if(this.followup){this.readyFinish(this.followup,angle);return}
    this.follow=undefined
    const sliding=this.slideReady
    if(sliding||this.time-this.lastStrike>1.05)this.combo=0
    this.footwork.primed=0
    const rate=this.tempo*(p.boost>0?1.33:1)
    if(sliding){
      // Only the last part of a dash can anticipate a queued reversal.
      // Keep the fast recovery even when the turn needs a longer wind-up.
      const buffered=p.action==='dash',turn=normAngle(angle-p.angle)
      const base=(!buffered&&Math.abs(turn)>2.17?.337:.255)/rate
      const windup=base*contactPhase.skate
      const lead=Math.min(.087,this.turnLead)*slideLeadRate
      const extra=buffered?Math.max(0,(Math.abs(slideArc(turn))-lead)/24-windup):0
      this.bladeWindup=(windup+extra)/(base+extra)
      this.startMove('skate',angle,base+extra)
    }else this.startMove(forms[this.combo],angle,[.31,.29,.398][this.combo]/rate)
    this.press=sliding?90:this.combo===2?7:16
    this.attacks++
  }

  private strokeStep(old:number,phase:number){
    const p=this.p,idx=this.combo,peak=contacts[idx]
    if(!this.released&&phase>=peak-.041/this.period){
      this.released=true
      this.emit('draw',p,temperatures[idx],p.angle,1,{form:idx})
    }
    // Rear foot drives the approach. On contact pin the forward boot to
    // the deck, compensating for its displacement in the sampled IK pose.
    if(idx!==2&&phase>=peak&&phase<(idx===0?.76:.56)){
      const boot=pose(forms[idx],phase,0).stance![0]
      const lateral=boot[1]
      const dx=(cos(p.angle)*boot[0]-sin(p.angle)*lateral)*bodySize
      const dy=(sin(p.angle)*boot[0]+cos(p.angle)*lateral)*bodySize
      if(this.stance){p.x=this.stance.x-dx;p.y=this.stance.y-dy}
      else this.stance={x:p.x+dx,y:p.y+dy}
    }else if(phase<peak){
      const advance=(t:number)=>clamp((t-.25)/(peak-.25))**1.84
      const lunge=(advance(phase)-advance(old))*this.press
      p.x+=cos(p.angle)*lunge;p.y+=sin(p.angle)*lunge
    }
    limit(p,14)
  }
  private slash(){
    const p=this.p,idx=this.combo,isSpin=idx===2,sliding=p.action==='skate'
    const spin=isSpin?this.bladeBonus('spin'):undefined
    const slide=sliding?this.bladeBonus('slide'):undefined
    const width=slideRadius+(slide?.reach??0)
    const reach=(range[idx]+(spin?.reach??0))*this.reach
    const color=(slide??spin)?.color??(sliding?'#ffe58f':p.boost>0?'#ff5672':temperatures[idx])
    let hit=0
    for(const e of this.foes){
      if(e.hp<=0||e.spawn<.2)continue
      const r=dist(p,e),a=dir(p,e)
      const crossed=sliding&&onSegment(e,this.origin,p)<e.radius+width
      if(!crossed&&(r>reach+e.radius||(!isSpin&&Math.abs(normAngle(a-p.angle))>1.18+Math.asin(Math.min(1,e.radius/Math.max(1,r))))))continue
      hit++
      this.strike(e,[39,46,79][idx]*(p.boost>0?1.38:1)*(sliding?1.68:1),a,color,isSpin?1.68:sliding?1.29:.81,'main')
      if(spin&&e.hp>0&&e.reaction==='u'&&e.lift>0){
        // Resume at the apex of a shorter arc, at the enemy's current height.
        e.reaction='d';e.air=e.lift;e.duration=.18;e.react=e.duration/2;e.push=a
      }
    }
    const pellets=this.shots.length
    if(spin)this.shots=this.shots.filter(ball=>{
      if(dist(p,ball)>reach+ball.r)return true
      this.emit('spark',ball,spin.color,ball.angle,21)
      return false
    })
    if(sliding){
      const trail=slide?{source:'build',build:slide.id,start:cp(this.origin),buildReach:width}:{}
      this.emit('riposte',p,slide?.color??'#ffd18c',p.angle,reach,{end:at(p,p.angle,reach),heavy:!!hit,value:hit,...trail})
      if(hit){this.counters++;this.lastCounter=this.time;this.heat(7)}
    }else this.emit('swing',p,color,p.angle,reach,{variant:idx,heavy:isSpin,value:hit,...(spin?{source:'build',build:spin.id}:{})})
    this.bladeContact(p.action,hit,pellets-this.shots.length)
    if(hit)this.stop(isSpin?(hit>=3?.094:.078):sliding?.054:idx===1?.042:.034)
    this.lastStrike=this.time
  }

  drawRange(power:number){
    const further=power===1?(this.bladeBonus('draw')?.reach??0):0
    const solar=this.p.action==='load'?this.whiteFire===1:this.solar
    return (mix(174,fullReach,power)+further+(solar&&power===1?197:0))*this.reach
  }
  drawStep(power:number){return 28+power*64}
  private drawCut(){
    const p=this.p,k=this.power,full=k===1
    const bonus=full?this.bladeBonus('draw'):undefined
    const reach=this.drawRange(k)
    const end=at(p,p.angle,reach),width=46+51*k+(this.solar?20:0)
    const length=reach+dist(this.origin,p),x=cos(p.angle),y=sin(p.angle)
    const crosses=(target:P,radius:number)=>{
      const along=(target.x-this.origin.x)*x+(target.y-this.origin.y)*y
      return along>=-radius&&along<=length+radius&&onSegment(target,this.origin,end)<=radius+width
    }
    if(this.solar)this.finishes++
    let hits=0
    for(const e of this.foes){
      if(e.hp<=0||e.spawn<.2||!crosses(e,e.radius))continue
      this.strike(e,(48+k*93+(full?62:0)+(this.solar?155:0))*(p.boost>0?1.38:1),dir(p,e),full?'#fff5bb':PEARL,full?1.92:1.19,'iai')
      hits++
    }
    if(bonus)this.shots=this.shots.filter(b=>{
      if(!crosses(b,b.r))return true
      this.emit('spark',b,bonus.color,b.angle,18)
      return false
    })
    if(this.solar){
      this.emit('finish',p,PEARL,p.angle,reach,{move:'sun',start:this.origin,end,value:hits,heavy:true})
    }
    this.emit('cleave',this.origin,bonus?.color??(full?'#ffba41':ROSE),p.angle,width,{end,value:hits,heavy:full,...(bonus?{source:'build',build:bonus.id}:{})})
    this.bladeContact(p.action,hits)
    if(hits)this.stop(full?(hits>=3?.116:.098):.048)
  }
  private undertow(){
    const p=this.p,r=318*this.reach
    let caught=0
    this.shots=this.shots.filter(b=>{
      if(dist(b,p)>r)return true
      this.emit('spark',b,ICE,b.angle,17);caught++
      return false
    })
    for(const e of this.foes){
      if(e.hp<=0||e.spawn<.2||dist(e,p)>r+e.radius)continue
      const a=dir(p,e)
      this.strike(e,47,a,ICE,.25,'tide')
      if(e.kind!==4&&e.kind!==7&&e.hp>0){
        const speed=clamp((dist(e,p)-89)*9.55,0,2200)
        e.recoil.x=-cos(a)*speed;e.recoil.y=-sin(a)*speed
        e.stun=Math.max(e.stun,.61);e.progress=e.wind=0;e.lock=.87
      }
      caught++
    }
    this.emit('vortex',p,ICE,p.angle,r,{value:caught})
    if(caught){this.stop(.055);this.heat(Math.min(12,caught*2))}
  }
  private advanceBlade(dt:number){
    const p=this.p,action=p.action
    if(isFinisher(action)){this.finishFrame(action,dt);return}
    const slide=action==='skate',draw=action==='iai',skill=action==='tide'
    const peak=contactPhase[action]
    // Attack on the leading third of each click, leaving time to read the
    // contact and queue the next cut. Both simulation and art use this phase.
    const windup=draw||slide?this.bladeWindup:skill?peak:peak*.7
    const progress=(t:number)=>t<windup?t*peak/windup:peak+(t-windup)*(1-peak)/(1-windup)
    const old=p.phase
    this.swingLeft=Math.max(0,this.swingLeft-dt)
    const next=progress(1-this.swingLeft/this.period)
    // Hold the real contact key on the striking tick, even if haste would
    // have stepped past it. The clock and total move duration are unchanged.
    p.phase=!this.strikeDone&&next>=peak?peak:next
    if(slide||draw){
      const drive=(f:number)=>clamp((f-.055)/(peak-.055))**1.38
      const step=(drive(p.phase)-drive(old))*this.press
      p.x+=cos(p.angle)*step;p.y+=sin(p.angle)*step;limit(p,14)
    }else if(!skill)this.strokeStep(old,p.phase)
    if(!this.strikeDone&&p.phase>=peak){
      if(skill)this.undertow()
      else if(draw)this.drawCut()
      else this.slash()
      this.strikeDone=true
    }
    if(!this.swingLeft)this.combo=draw||skill?0:(this.combo+1)%3
  }
  private returnMark(){
    const {angle,steer}=this.dashIntent
    // A fresh movement vector spends a charge. Shift and the return
    // button can recall the mark even while changing directions.
    if(this.anchor&&steer&&this.p.charges>=1&&Math.abs(normAngle(angle-dir(this.anchor,this.anchor.tip)))>1.04)return null
    return this.anchor
  }
  private launchDash(){
    const {angle}=this.dashIntent
    this.dashBuffer=0
    const p=this.p
    const snap=this.returnMark()
    if(!snap&&p.charges<1)return
    this.tethered=!!snap?.tether
    if(this.tethered)this.finishes++
    this.follow=undefined;this.whiteFire=0
    this.returning=!!snap;this.dodge=false;this.hits.clear()
    this.caught=false
    this.footwork.reset(p)
    this.dashFrom=cp(p)
    this.dashTo=snap?cp(snap):limit(at(p,angle,331),15)
    if(!snap){
      p.charges--;this.anchor={...cp(p),tip:cp(this.dashTo),time:1.23}
    }else{
      this.reverse++;this.anchor=null
    }
    this.swingLeft=0;this.combo=0
    this.cuts.length=0;this.charge=0;this.winding=this.letGo=false
    p.angle=dir(p,this.dashTo);p.dash=dashDuration;p.inv=Math.max(p.inv,.29)
    this.dashLock=.20
    this.emit(snap?'back':'dash',p,snap?ROSE:PEARL,p.angle,1,{end:cp(this.dashTo),source:'player'})
    if(snap){
      this.shots=this.shots.filter(b=>{
        if(onSegment(b,this.dashFrom,this.dashTo)>(this.tethered?114:68))return true
        this.emit('spark',b,PEARL,b.angle,21)
        return false
      })
    }
    this.onDash(!!snap)
  }
  private travel(dt:number){
    const p=this.p,prior=cp(p)
    p.dash=Math.max(0,p.dash-dt)
    p.action='dash';p.phase=1-p.dash/dashDuration
    const t=dashDistance(p.phase)
    p.x=mix(this.dashFrom.x,this.dashTo.x,t)
    p.y=mix(this.dashFrom.y,this.dashTo.y,t)
    const snap=this.returning
    p.skid=1;p.pace=1
    p.velocity.x=cos(p.angle)*627;p.velocity.y=sin(p.angle)*627
    for(const e of this.foes){
      if(e.hp<=0||e.spawn<.19||this.hits.has(e.id)||onSegment(e,prior,p)>e.radius+(this.tethered?114:snap?65:41))continue
      this.hits.add(e.id)
      if(!this.caught){
        this.caught=true
        this.stop(snap?.067:.029)
      }
      this.strike(e,this.tethered?95:snap?55:34,dir(p,e),snap?ROSE:PEARL,snap?1.49:.46,snap?'return':'dash')
    }
    if(p.dash<=0){
      if(this.hits.size)this.emit('shove',p,snap?AMBER:ICE,p.angle,snap?83:49)
      this.footwork.land(p,snap)
      if(this.tethered){
        this.tethered=false
        const r=188*this.reach,color=branchFor('tether').color
        this.area(p,r,106,color,'finish',1.28)
        this.emit('finish',p,color,p.angle,r,{start:cp(this.dashFrom),end:cp(p),move:'tether',value:this.hits.size})
        if(this.hits.size)this.stop(.064)
      }
      if(snap&&this.hits.size)this.heat(Math.min(18,3*this.hits.size))
    }
  }
  private unleash(){
    const p=this.p
    this.ultBuffer=0
    if(p.heat<100){this.emit('notice',p,ICE,0,1,{word:'储能 '+Math.floor(p.heat)+' / 100'});return}
    this.footwork.reset(p)
    this.cancelInput()
    this.follow=undefined
    this.casts++;p.heat=0;p.boost=5;p.inv=1.38;p.charges=2
    this.anchor=null;this.swingLeft=0;this.combo=0
    this.ultLife=.87;this.burst=0;this.burstLeft=.39
    this.emit('ult',p,PEARL,p.angle)
    this.shots.length=0;this.marks.length=0
    this.onVent()
  }
  private overdrive(dt:number){
    const p=this.p
    this.ultLife=Math.max(0,this.ultLife-dt)
    p.phase=1-this.ultLife/.87;p.action='vent'
    this.burstLeft-=dt
    if(this.burstLeft>0||this.burst>=5)return
    const wave=this.burst++
    this.burstLeft=.086
    const color=wave%2===0?ROSE:PEARL
    const a=wave*2.4+p.angle
    this.emit('storm',p,color,a,605,{variant:wave})
    if(wave===0){this.stop(.083);this.shots.length=0}
    for(const e of this.foes)if(e.hp>0&&dist(e,p)<662){
      const away=dir(p,e)
      if(wave===0||wave===4||Math.cos((away-a)*2)>.1)
        this.strike(e,wave===4?158:95,away,color,wave===4?2.1:.24,'ult')
    }
  }
  private player(dt:number,input:Keys){
    const p=this.p
    p.inv=Math.max(0,p.inv-dt);p.flash=Math.max(0,p.flash-dt);p.hurt=Math.max(0,p.hurt-dt)
    p.boost=Math.max(0,p.boost-dt);this.dashLock-=dt
    this.skillCD=Math.max(0,this.skillCD-dt)
    p.charges=Math.min(2,p.charges+dt*this.dashSpeed/2.52)
    if(this.anchor&&(this.anchor.time-=dt)<=0)this.anchor=null
    const length=Math.hypot(input.x,input.y)
    const x=input.x/(length||1),y=input.y/(length||1)
    const aim=input.aim??(length?Math.atan2(y,x):p.angle)
    if(this.ultLife>0){this.overdrive(dt);return}
    // A second press can arrive before the first dash's recovery.
    this.dashBuffer=input.dash?Math.max(.16,this.dashLock+2*dt):this.dashBuffer-dt
    this.ultBuffer=input.fire?.25:this.ultBuffer-dt
    if(input.dash)this.dashIntent=input.dash===true?{angle:length?Math.atan2(y,x):aim,steer:!!length}:input.dash
    const committed=(this.winding&&input.release&&this.charge===1)||
      (p.action==='iai'&&this.power===1&&this.swingLeft>0&&!this.strikeDone)
    if(this.dashBuffer>0&&this.dashLock<=0){
      if(committed)p.inv=Math.max(p.inv,.12)
      else this.launchDash()
    }
    if(input.skill&&this.skillCD<=.2)this.skillBuffer=.26
    else this.skillBuffer=Math.max(0,this.skillBuffer-dt)
    if(input.load){
      this.follow=undefined;this.whiteFire=0;this.solar=false
      this.winding=true;this.letGo=false;this.loadAngle=aim;this.loadFacing=p.angle;this.cuts.length=0
    }
    if(this.winding&&!this.letGo){
      this.loadAngle=aim
      if(input.release)this.letGo=true
    }
    if(input.attack&&!this.winding&&this.cuts.length<2){
      if(!this.cuts.length)this.turnLead=p.dash
      this.cuts.push(aim)
    }
    if(p.dash>0){this.travel(dt);return}
    if(this.ultBuffer>0){this.unleash();if(this.ultLife>0){this.overdrive(dt);return}}
    if(this.skillBuffer>0&&this.skillCD<=0){
      this.cancelInput()
      this.follow=undefined
      this.skillCD=tideCooldown;this.tides++
      p.inv=Math.max(p.inv,.365)
      this.footwork.reset(p)
      this.startMove('tide',aim,.4)
    }
    const stepping=isFinisher(p.action)||p.action==='iai'||p.action==='skate'||p.action==='tide'
    // Continue carving the approach during a buffered sliding cut.
    const carving=p.action==='skate'&&this.footwork.bank&&!this.strikeDone
    const free=this.swingLeft<=0?1:carving?.92:stepping?clamp((p.phase-.62)*3):p.phase<.24?.78:p.phase<.47?.39:p.phase<.55?0:clamp((p.phase-(this.combo===0?.76:.56))*6)
    const speed=this.stepSpeed*(p.boost>0?1.12:1)
    if(this.footwork.drive(p,x,y,dt,this.charge>0?.32*speed:speed,free)){
      this.banks++
      this.emit('drift',p,PEARL,Math.atan2(p.velocity.y,p.velocity.x),Math.hypot(p.velocity.x,p.velocity.y))
    }
    if(!this.swingLeft&&this.winding){
      if(this.charge===0)this.emit('load',p,PEARL,this.loadAngle)
      const old=this.charge
      this.charge=clamp(old+dt*this.tempo/.56)
      if(old<1&&this.charge===1)this.emit('charged',p,AMBER,this.loadAngle)
      if(old===1&&this.evolution[1]==='sun'&&this.whiteFire<1){
        this.whiteFire=clamp(this.whiteFire+dt/.36)
        if(this.whiteFire===1)this.emit('charged',p,PEARL,this.loadAngle,1,{move:'sun'})
      }
      p.action='load';p.angle=this.loadAngle;p.phase=1-(1-this.charge)**3
      if(!this.letGo||this.charge<.14){
        this.loadFacing+=clamp(normAngle(this.loadAngle-this.loadFacing),-15.3*dt,15.3*dt)
        return
      }
      this.solar=this.whiteFire===1;this.whiteFire=0
      this.power=this.charge
      this.winding=this.letGo=false;this.charge=0;this.combo=0
      this.press=this.drawStep(this.power)
      this.draws++;if(this.power===1)this.fullDraws++
      // A last-instant reversal shares the lunge with the turn. Haste
      // still accelerates the follow-through without skipping the pivot.
      const duration=.34/(this.tempo*(p.boost>0?1.33:1))
      const lead=this.power===1?.235:contactPhase.iai
      const extra=Math.max(0,Math.abs(normAngle(p.angle-this.loadFacing))/27-duration*lead)
      this.bladeWindup=(duration*lead+extra)/(duration+extra)
      this.startMove('iai',p.angle,duration+extra)
    }
    if(!this.swingLeft&&this.cuts.length&&!this.footwork.blocked())this.readySlash(this.cuts.shift()!)
    if(this.swingLeft>0)this.advanceBlade(dt)
    else if(p.hurt>.136){
      p.action='hurt';p.phase=(.34-p.hurt)/.204
    }else{
      this.footwork.pose(p,!!length)
      if(p.action==='idle'&&input.look!==undefined)p.angle=input.look
    }
  }

  private walkFoe(e:Foe,dt:number){
    const p=this.p,d=dist(p,e),a=dir(e,p),k=e.kind
    const slow=e.slow>0?.48:1
    const step=dt*e.speed*slow*((k===4||k===7)&&d>540?clamp((d-540)/88+1,1,5.73):1)
    const move=(theta:number,len:number)=>{
      e.x+=cos(theta)*len;e.y+=sin(theta)*len
      e.moving+=len/(k===4?143:k===1?125:k===3?89:57)
    }
    if(k===2||k===5||k===7||k===8||k>=9&&k!==11&&k!==13)e.moving+=dt*(k===7?.51:.86)
    if(e.progress>0){
      const prev=cp(e)
      const speed=k===1?637:k===6?724:558
      const len=Math.min(speed*dt,e.progress)
      e.progress-=len;move(e.angle,len)
      if(k!==6&&onSegment(p,prev,e)<e.radius+18)this.harm(foeDefs[k].harm+3,k,e)
      if(e.progress<=0)this.endRush(e)
      return
    }
    if(e.wind>0){
      e.wind=Math.max(0,e.wind-dt*slow)
      if(!e.wind)this.resolveFoe(e)
      return
    }
    if(e.stun>0)return
    if(e.mooring){
      e.angle=dir(e,e.mooring)
      if(e.lock<=0&&d<545)this.windup(e,13,1.16)
      return
    }
    if(k===13){
      // Turn slowly enough that a correctly timed sidestep reaches the back.
      e.angle+=clamp(normAngle(a-e.angle),-dt*2.18,dt*2.18)
      if(d>107)move(detour(e,p,16,e.angle),step)
      if(e.lock<=0&&d<158&&Math.abs(normAngle(a-e.angle))<.54)this.windup(e,17,.84)
      return
    }
    e.angle=a
    if(k>=10){
      const side=e.id%2?1:-1
      if(k===11){
        if(d>102)move(detour(e,p,10,a+side*.2),step)
        else move(a+side*PI*.58,step*.71)
        if(e.lock<=0&&d<292)this.windup(e,15,.58)
      }else{
        const near=k===12?128:k===14?224:279
        if(d>near+117)move(a,step)
        else if(d<near)move(a+PI,step*.71)
        else move(a+PI*.5*side,step*(k===10?1.14:.7))
        if(e.lock<=0&&d<509){
          if(k===10)this.windup(e,e.step++%2?7:14,.97)
          else if(k===14)this.windup(e,18,.92)
          else if(k===12)this.windup(e,e.step++%2?2:16,1.13)
        }
      }
      return
    }
    const melee=k===0
    if(k===5){
      // The gaze locks the line at wind-up. Sliding sideways leaves it.
      if(d>391)move(a,step)
      else if(d<240)move(a+PI,step*.85)
      else move(a+PI*.5*(e.id%2?1:-1),step*.79)
    }else if(k===6){
      const flank=(e.id%2?1:-1)*(d>204?.52:1.26)
      move(detour(e,p,11,a+flank),step*.97)
    }else if(k===2||k===9){
      if(d>318)move(a,step)
      else if(d<206)move(a+PI,step*.66)
      else move(a+PI*.5*(e.id%2?1:-1),step*.61)
    }else if(d>e.radius+9){
      const turn=k===1?.18*sin(e.id+e.since*3.8):.066*sin(e.id+e.since*4)
      move(detour(e,p,e.radius*.42,a+turn),step)
    }
    if(e.lock>0)return
    if(melee&&d<48)this.windup(e,0,.32)
    if(k===1&&d<324)this.windup(e,1,.62)
    if((k===2||k===9)&&d<509)this.windup(e,2,k===9?.78:.55)
    if(k===3&&d<154)this.windup(e,3,.82)
    if(k===5&&d<564)this.windup(e,7,.86)
    if(k===6&&d<194)this.windup(e,8,.51)
    if(k===8&&d<124)this.windup(e,11,.93)
    if(k===7&&d<475){
      if(d<272&&e.step++%2===0)this.windup(e,9,1.06)
      else this.windup(e,10,.69)
    }
    if(k===4){
      const second=e.hp<=e.max*.5
      if(d>628)return
      const pattern=e.changed?[12,4,6,1,12,5,4,6]:[5,1,6,4]
      const action=pattern[e.step%pattern.length]
      this.windup(e,action,action===12?1.08:action===1?.88:.71)
      if(action===6){
        const n=second?6:4
        for(let i=0;i<n;i++){
          const target=i===0?cp(p):limit(at(p,TAU*i/n+e.since,120+i%2*64))
          this.mark(target,76,1.01+i*.115,6)
        }
      }
      e.step++
    }
  }
  private endRush(e:Foe){
    if(e.intent===8){this.clampClaw(e);return}
    const boss=e.kind===4
    if(e.blocked){
      // Lure the charge into wreckage to cancel the radial volley.
      e.stun=boss?1.28:.82
      this.emit('wall',e,AMBER,e.angle,e.radius*2.13,{variant:e.kind,heavy:boss,
        word:boss?'撞上残骸  /  首领失衡，趁机破甲':undefined})
      return
    }
    e.stun=boss?.55:.37
    this.emit('shove',e,PINK,e.angle,e.radius*2.13)
    if(boss)this.volley(e,12,TAU,176)
  }
  private clampClaw(e:Foe){
    const d=dist(this.p,e),a=normAngle(dir(e,this.p)-e.angle)
    if(d<=113&&(d<23||Math.abs(a)<=1.05))this.harm(foeDefs[6].harm,6,e)
    this.emit('pincer',e,'#ff5f6c',e.angle,113)
    e.stun=.39
  }
  private windup(e:Foe,what:number,duration:number){
    limit(e,e.radius*.42)
    e.intent=what;e.wind=duration;e.windMax=duration
    e.target=cp(e.mooring??this.p);e.angle=dir(e,e.target)
    if(what===7||what===14)e.target=at(e,e.angle,672)
    if(what===15)e.target=at(e,e.angle,Math.min(395,dist(e,this.p)+87))
    if(what===1||what===8){
      // Clip the whole route on the near side of wreckage. Both the
      // warning and the moving body use this same locked segment.
      const d=dist(this.p,e)
      const length=what===8?clamp(d-45,0,102):Math.min(e.kind===4?649:426,d+125)
      e.target=cp(e);e.blocked=false
      for(let i=1,n=Math.ceil(length/4);i<=n;i++){
        const probe=at(e,e.angle,length*i/n)
        if(dist(probe,limit(cp(probe),e.radius*.42))>.0001){e.blocked=true;break}
        e.target=probe
      }
    }
    if(what>0)this.emit('danger',e,PINK,e.angle,e.radius,e.kind>=10?{variant:e.kind,value:what}:{variant:e.kind})
  }
  mark(pos:P,r:number,delay:number,kind:number,end?:P,owner=4){
    this.marks.push({...cp(pos),r,life:delay,full:delay,kind,end,owner})
  }
  volley(e:Foe,n:number,width:number,speed:number){
    for(let i=0;i<n;i++){
      const angle=e.angle+(width===TAU?i*TAU/n:width*(i/(n-1)-.5))
      const origin=at(e,angle,e.radius)
      const b:Pellet={...origin,angle,speed,r:e.kind===4?9:7,kind:e.kind,life:4.8}
      if(e.kind===14){b.turnIn=1.22;b.life=2.54}
      this.shots.push(b)
    }
    this.emit('shot',e,PINK,e.angle,e.radius,e.kind>=10?{variant:e.kind}:undefined)
  }
  private resolveFoe(e:Foe){
    const k=e.kind,strong=k===4&&e.hp<e.max*.5
    e.lock=[1.12,2.48,2.58,1.72,strong?.93:1.41,2.67,1.85,2.21,1.2,2.02,3.23,2.85,2.3,2.68,3.35][k]
    if(e.intent===0){
      this.emit('shove',e,PINK,e.angle,42)
      if(dist(this.p,e)<51)this.harm(7,k,e)
    }else if(e.intent===1||e.intent===8){
      e.progress=dist(e,e.target)
      if(!e.progress)this.endRush(e)
      else if(e.intent===1)this.emit('dash',e,PINK,e.angle,1,{end:cp(e.target)})
    }else if(e.intent===7){
      if(onSegment(this.p,e,e.target)<32)this.harm(foeDefs[k].harm,k,e)
      this.emit('sight',e,'#ff5196',e.angle,18,{end:cp(e.target)})
    }else if(e.intent===9){
      // The inside of the ring stays safe: getting close is a valid answer.
      const d=dist(this.p,e)
      if(d>86&&d<248)this.harm(foeDefs[k].harm,k,e)
      this.emit('abyss',e,'#e358b6',e.angle,248)
    }else if(e.intent===10){
      for(let j=-1;j<=1;j++){
        const spot=at(e.target,e.angle+PI*.5,j*119)
        this.mark(spot,56,.88+Math.abs(j)*.21,10,undefined,7)
      }
      this.volley(e,5,1.92,172)
    }else if(e.intent===11){
      if(dist(this.p,e)<burstRadius)this.harm(foeDefs[8].harm,8,e)
      e.hp=0
      this.emit('burst',e,PINK,e.angle,burstRadius,{variant:8,source:'foe'})
    }else if(e.intent===12){
      if(inRift(this.p,e,e.angle))this.harm(22,4,e)
      this.emit('rift',e,'#f23772',e.angle,rupture.range,{heavy:true})
    }else if(e.intent===13){
      if(onSegment(this.p,e,e.target)<hawserRadius)this.harm(foeDefs[k].harm,k,e)
      this.emit('sight',e,PINK,e.angle,hawserRadius,{end:cp(e.target),variant:k})
    }else if(e.intent===14){
      for(const {a,b} of sailLanes(e)){
        if(onSegment(this.p,a,b)<sailWidth)this.harm(foeDefs[k].harm,k,e)
        this.emit('sight',a,'#ff618e',e.angle,sailWidth,{end:b,variant:k})
      }
    }else if(e.intent===15){
      // The line locks first. Each patch then has its own readable
      // expanding footprint and resolves in order, even if the worm dies.
      for(let j=1;j<=4;j++){
        const q={x:mix(e.x,e.target.x,j/4),y:mix(e.y,e.target.y,j/4)}
        this.mark(q,42,.36+j*.155,15,undefined,k)
      }
    }else if(e.intent===16){
      for(const ally of this.foes){
        if(ally===e||ally.kind===4||ally.kind===7||ally.kind===12||ally.hp<=0||ally.hp>=ally.max||dist(ally,e)>lanternReach)continue
        ally.hp=Math.min(ally.max,ally.hp+Math.ceil(ally.max*.4))
        this.emit('reel',e,'#b1f077',dir(e,ally),1,{end:cp(ally)})
      }
      this.emit('arc',e,'#a3ea81',0,lanternReach)
    }else if(e.intent===17){
      if(inShieldArc(e,this.p))this.harm(foeDefs[k].harm,k,e)
      this.emit('pincer',e,'#ff9359',e.angle,shieldReach,{variant:k})
      e.stun=1.18
    }else if(e.intent===18)this.volley(e,5,1.28,305)
    else if(e.intent===2)this.volley(e,k===9?5:3,k===9?.87:.44,214)
    else if(e.intent===3){
      this.emit('explode',e,PINK,e.angle,41,{variant:-1})
      this.emit('shove',e,PINK,e.angle,156)
      if(dist(this.p,e)<156)this.harm(foeDefs[k].harm,k,e)
    }else if(e.intent===4){
      this.volley(e,strong?19:14,TAU,strong?210:161)
      if(strong)this.volley(e,5,.9,285)
    }else if(e.intent===5){
      const n=strong?6:4,a=e.angle
      for(let i=0;i<n;i++){
        const b=a+i*PI/n
        this.mark(at(e,b,-745),28,.87+i*.035,5,at(e,b,745))
      }
    }
  }
  // A direct stroke bats the sac along the cut. A secondary hit instead
  // primes it in place. Newly ignited sacs wait until the following tick.
  private reboundsStep(dt:number){
    const active=this.urchins.length
    for(let j=active-1;j>=0;j--){
      const u=this.urchins[j],prior=cp(u)
      u.age+=dt
      const x=u.x+cos(u.angle)*u.speed*dt,y=u.y+sin(u.angle)*u.speed*dt
      u.x=x;u.y=y;limit(u,12)
      const wall=x!==u.x||y!==u.y
      const contact=u.speed>0&&this.foes.some(e=>e.hp>0&&e.spawn>=.2&&onSegment(e,prior,u)<=e.radius+16)
      if(!wall&&!contact&&u.age<(u.speed?.52:.118))continue
      this.urchins.splice(j,1)
      this.emit('burst',u,MINT,u.angle,burstRadius,{variant:8,source:'urchin',heavy:!!u.speed})
      this.area(u,burstRadius,u.speed?168:89,MINT,'urchin',1.67)
      if(contact)this.stop(.053)
    }
  }
  private hazards(dt:number){
    if(this.urchins.length)this.reboundsStep(dt)
    const p=this.p
    for(const z of this.marks){
      z.life-=dt
      if(z.life>0)continue
      this.emit(z.end?'zap':'explode',z,PINK,0,z.r,{end:z.end,variant:-1,heavy:true})
      if((z.end?onSegment(p,z,z.end):dist(p,z))<z.r+11)this.harm(z.owner===7?14:z.owner===11?foeDefs[11].harm:18,z.owner??4,z)
    }
    this.marks=this.marks.filter(z=>z.life>0)
    for(const b of this.shots){
      if(b.turnIn!==undefined&&(b.turnIn-=dt)<=0){
        b.angle+=PI;b.speed=355;b.turnIn=undefined
        this.emit('spark',b,'#d692ff',b.angle,8)
      }
      b.x+=dt*b.speed*cos(b.angle);b.y+=dt*b.speed*sin(b.angle);b.life-=dt
      if(dist(b,p)<b.r+16){
        this.harm(foeDefs[b.kind].harm,b.kind,b)
        b.life=0
        this.emit('spark',b,PINK,b.angle,8)
      }
    }
    this.shots=this.shots.filter(b=>b.life>0&&dist(b,p)<1360)
  }
  private fallout(dt:number){
    for(const d of this.wrecks){
      d.age+=dt
      const fly=d.life*.74
      const x=d.x+d.v.x*dt,y=d.y+d.v.y*dt
      d.x=x;d.y=y
      limit(d,7)
      if((x!==d.x||y!==d.y)&&!d.landed&&Math.hypot(d.v.x,d.v.y)>180){
        this.emit('wall',d,AMBER,d.direction,44,{variant:d.kind})
        if(x!==d.x)d.v.x*=-.27
        if(y!==d.y)d.v.y*=-.27
      }
      const drag=Math.exp(-dt*(d.landed?26:4.27))
      d.v.x*=drag;d.v.y*=drag
      if(!d.landed&&d.age>=fly){
        d.landed=true
        this.emit('land',d,AMBER,d.direction,d.rise>40?53:31,{variant:d.kind})
      }
    }
    this.wrecks=this.wrecks.filter(d=>d.age<d.life)
  }
  // Presentation continues after the final hit. The scored clock stays frozen.
  outro=0
  settle(dt:number){
    if(this.p.hp>0)this.outro+=dt
    this.fallout(dt);this.cancelInput()
    for(const e of this.foes){
      e.flash=Math.max(0,e.flash-dt)
      e.wind=0
    }
    const p=this.p
    p.flash=Math.max(0,p.flash-dt)
    p.hurt=Math.max(0,p.hurt-dt)
    p.inv=0;p.boost=0;this.ultLife=0;this.footwork.reset(p)
    this.marks.length=0;this.shots.length=0;this.urchins.length=0
    this.anchor=null
    p.dash=0;p.pivot=undefined;p.gesture=undefined
    if(!p.hp){
      if(p.action!=='hurt'){p.action='hurt';p.phase=0}
      p.phase=Math.min(.42,p.phase+dt*2.9)
    }else if(this.outro>=.34){
      p.action='salute';p.phase=clamp((this.outro-.34)/1.04)
      const rest=cos(p.angle)>=0?.25:PI-.25
      p.angle+=normAngle(rest-p.angle)*(1-Math.exp(-dt*7.6))
    }else if(p.action!=='idle'){
      p.phase=Math.min(1,p.phase+dt*2.3)
      if(p.phase===1)p.action='idle'
    }
  }
  protected keepFoe(e:Foe){return e.hp>0}
  protected extra(_dt:number){}
  update(dt:number,input:Keys){
    if(this.p.hp<=0)return
    this.time+=dt
    this.fallout(dt)
    this.chainLeft=Math.max(0,this.chainLeft-dt)
    if(!this.chainLeft)this.chain=0
    this.player(dt,input)
    const p=this.p
    // Once a hit has cleared the forward support, the shoulders can lead
    // the next queued direction. Never rotate a live damage volume.
    const leaving=this.strikeDone&&['cut','rise','skate'].includes(p.action)&&p.phase>(p.action==='cut'?.76:.60)
    p.pivot=(leaving||p.action==='dash'&&p.phase>.46)?this.cuts[0]:undefined
    if(this.dashBuffer>0&&(p.action==='dash'&&p.phase>.5||p.action==='coast')){
      const next=this.returnMark()
      p.pivot=next?dir(p,next):this.dashIntent.angle
    }
    this.hazards(dt)
    const drag=Math.exp(-dt*9.7)
    for(let i=0;i<this.foes.length;i++){
      const e=this.foes[i]
      e.spawn+=dt;e.since+=dt
      e.flash=Math.max(0,e.flash-dt);e.lock-=dt;e.stun-=dt;e.slow-=dt
      if(e.hp<=0||e.spawn<.37)continue
      if(e.react>0){
        e.react=Math.max(0,e.react-dt)
        const t=1-e.react/e.duration
        e.lift=e.air*4*t*(1-t)
        if(!e.react&&e.air>0){
          this.emit('land',e,AMBER,e.push,42,{variant:e.kind})
          e.air=0
        }
      }
      // An interrupt clears wind/progress before we get here. A glancing
      // hit can flash the body, but must not drag a committed warning.
      if(e.mooring||e.wind>0||e.progress>0)e.recoil.x=e.recoil.y=0
      e.x+=dt*e.recoil.x;e.y+=dt*e.recoil.y;e.recoil.x*=drag;e.recoil.y*=drag
      this.walkFoe(e,dt)
      if(!e.mooring&&!e.progress&&!e.wind){
        for(let j=0;j<i;j++){
          const q=this.foes[j]
          const dx=q.x-e.x,min=(q.radius+e.radius)*.94
          if(Math.abs(dx)>min)continue
          const dy=q.y-e.y
          if(Math.abs(dy)>min||q.hp<=0||q.spawn<.31||q.progress>0)continue
          const d=Math.hypot(dx,dy)||.01
          if(d>=min)continue
          const v=(min-d)*.31/d,weight=q.wind||q.mooring?1:q.radius/(q.radius+e.radius)
          e.x-=dx*v*weight;e.y-=dy*v*weight
          q.x+=dx*v*(1-weight);q.y+=dy*v*(1-weight)
        }
      }
      const x=e.x,y=e.y
      limit(e,e.radius*.42)
      if(e.react>0&&(e.x!==x||e.y!==y)&&Math.hypot(e.recoil.x,e.recoil.y)>150){
        if(e.x!==x)e.recoil.x*=-.28
        if(e.y!==y)e.recoil.y*=-.28
        this.emit('wall',e,AMBER,e.push,61,{variant:e.kind})
      }
    }
    // Compact only after the complete interaction pass, preserving update order.
    let kept=0
    for(const e of this.foes)if(this.keepFoe(e))this.foes[kept++]=e
    this.foes.length=kept
    this.extra(dt)
  }
}
