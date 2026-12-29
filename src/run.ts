import {branches,practiceGoals} from './odachi.ts'
import {ArtKit,arts,type ArtId} from './arts.ts'
import {refugeBonuses,type Pressure,type Refuge} from './refuge.ts'
import {Combat,onSegment,slideRadius,fullReach,hawserRadius,type Keys} from './combat.ts'
import {range} from './pose.ts'
import {blockAt,block,districts} from './blocks.ts'
import {cp,dir,dist,at,clamp,limit,TAU,ICE,AMBER,PI,PINK,rangeRandom,type P,type Foe,type Player} from './shared.ts'

// Each minute changes the formation, its leading species and the amount
// of open ground. The last minute belongs to the evacuation, even if the
// convoy's pursuer is destroyed early.
const tides=[
  {name:'日落封锁',rate:3.5,wing:1,pack:[0,0,0,1,2,3,6,8],hint:'击破渊母可强化主、副战技'},
  {name:'烛火潜行',rate:4.1,wing:11,pack:[0,1,3,6,11,11,5,8],hint:'烛脊蜈抬头时，横移避开连爆'},
  {name:'断帆潮',rate:4.8,wing:10,pack:[0,1,2,10,10,11,8,6],hint:'裂帆鳐双束之间有一条窄路'},
  {name:'灯海回生',rate:5.4,wing:12,pack:[0,1,3,11,12,12,8,6],hint:'击破引灯水母，夺回生命'},
  {name:'沉锚阵',rate:6.1,wing:13,pack:[1,3,13,13,5,8,8,12],hint:'蚀铠卫举盾时，绕背或满蓄拔刀'},
  {name:'夜蛾归巢',rate:6.6,wing:14,pack:[1,2,14,14,11,10,8,6],hint:'紫弹会折返，留意回程'},
  {name:'双岸夹击',rate:7.3,wing:6,pack:[1,5,6,11,13,10,12,8],hint:'两翼包抄，留住冲刺穿过包围'},
  {name:'裂隙回响',rate:8.1,wing:14,pack:[2,1,14,6,10,13,5,8,12],hint:'逆潮和折返都能消弹'},
  {name:'黑潮围城',rate:9.2,wing:13,pack:[1,3,6,10,11,12,13,14,8,8],hint:'截断青缆，抢下最后一只黑匣'},
  {name:'末班车队',rate:4.3,wing:8,pack:[0,1,8,11,12,6],hint:'守至撤离，击破吞城者另得 6 潮晶'}
]
export const names=tides.map(t=>t.name)
export const waveTime=60,finale=waveTime*tides.length,bossAt=finale-waveTime
export const populationLimit=152
const specialLimits=[0,18,5,10,1,4,9,2,6,5,3,6,2,5,3]
const motherTimes=[24,75,173,268,354,427,515]
export const pressures=['浅潮','暗流','极夜']
export interface Loadout{pair:[ArtId,ArtId];pressure:Pressure;refuge:Refuge}
export const timeText=(t:number)=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
export const builds=[
  {id:16,name:'三叠回澜',tag:'连斩 · 终结',action:'spin',color:'#ff9ca7',
    tip:'前两刀都命中，回旋扩大并消弹。对首领增伤 60%，削两层甲。',
    stat:'回旋半径',base:range[2],partner:0,ranks:[52,76,100]},
  {id:17,name:'一线断潮',tag:'拔刀 · 贯穿',action:'draw',color:'#ffd58d',
    tip:'蓄至金光亮起再松开，斩线延伸，沿途的敌弹一并斩断。',
    stat:'满蓄刀程',base:fullReach,partner:1,ranks:[90,124,158]},
  {id:18,name:'回身逐浪',tag:'滑斩 · 机动',action:'slide',color:'#9be7ff',
    tip:'冲刺或急转后出刀，斩击更宽。命中至少 3 人返还冲刺充能。',
    stat:'滑斩宽度',base:slideRadius,partner:9,ranks:[24,36,48],refund:[.3,.4,.5]}
] as const
const firstBuild=builds[0].id
const isBuild=(id:number)=>id>=firstBuild&&id<firstBuild+builds.length
export const oathTimes=[120,300,480]
export const oaths=[
  {id:19,name:'弦月',tag:'刀击 · 贯穿',color:'#74eaff',tip:'以连斩、滑斩或拔刀命中，积满后向出刀方向放出贯穿剑气。'},
  {id:20,name:'烬步',tag:'冲刺 · 封路',color:'#ff9765',tip:'冲刺和折返沿途留下火痕，连续灼烧经过的敌人。'},
  {id:21,name:'镜守',tag:'战技 · 反击',color:'#ceadff',tip:'施放主、副战技获得镜盾。挡下一击时碎镜反击，震退近敌。'}
] as const
export const oathHits=[4,3,2],emberPower=[29,49,72],mirrorSeconds=[1.6,2.4,3.2]
export type Wake={a:P;b:P;age:number;type:'moon'|'ember';rank:number;strikes:number}
export const cacheTimes=[16,138,254,374,496]
export const modules=[
  {name:'长刀研磨',tag:'主武器',tip:'近战范围 +12%，所有伤害 +10%。'},
  {name:'涡轮增压',tag:'主武器',tip:'出刀和蓄力速度 +18%，移动速度 +4%。'},
  {name:'弱点锁定',tag:'主武器',tip:'暴击率 +12%，暴击倍率 +0.25。'},
  {name:'热足推进',tag:'冲刺',tip:'冲刺充能加快 30%。折返后在脚下引爆冲击波。'},
  {name:'磁浮锯盘',tag:'环绕',tip:'出刀命中后锯盘旋转 1.5 秒，每阶增加一对。'},
  {name:'蜂群弹匣',tag:'追踪',tip:'出刀命中发射火箭。每阶两枚，冷却 3 秒。'},
  {name:'电弧线圈',tag:'传导',tip:'主武器与冲刺暴击时放出连锁电弧。每阶多跳两次。'},
  {name:'液氮脉冲',tag:'控场',tip:'出刀命中释放冰环，减速并伤害敌人。每阶缩短冷却。'},
  {name:'烈性燃料',tag:'爆破',tip:'击杀有 24% 几率引爆残骸。每阶额外增加 16% 几率。'},
  {name:'回收磁极',tag:'拾取',tip:'拾取半径 +55%。每 20 枚零件可回血，间隔 12 秒。'},
  {name:'复合护板',tag:'生存',tip:'生命上限 +22，立刻回复 46 点。每阶抵消 1 点受伤。'},
  {name:'高压电池',tag:'过载',tip:'储能速度 +32%。生命不满 75% 时启动过载，每阶回复 7 点。'},
  {name:'空投协议',tag:'补给',tip:'立即回收全场零件，回复 50 点生命，冲刺与过载充满。'},
  {name:'夜隼僚机',tag:'黑匣',tip:'出刀命中后僚机追射 1.5 秒。过载期间射速翻倍。'},
  {name:'相位回响',tag:'黑匣',tip:'折返后瞬间收回附近零件，追加一轮全向斩并获得 14 点储能。'},
  {name:'破釜模式',tag:'黑匣',tip:'损失 20 点生命上限，所有伤害提高 40%。'},
  ...builds,...oaths,
  {name:'救生舱',tag:'黑匣 · 救援',tip:'本局生命上限增加 16 点，并立即回复 52 点生命。'},
  {name:'引潮信标',tag:'黑匣 · 战技',tip:'立即刷新两项战技并获得一枚刀印，额外获得 2 次改装重抽。'}
] as const
const upgradeIds=modules.map((_,i)=>i).filter(i=>i<12||isBuild(i))
export const bonds=[
  {a:4,b:6,name:'导电锯盘',desc:'锯盘定期释放连锁电弧'},
  {a:5,b:8,name:'燃烧弹头',desc:'火箭爆炸范围与伤害提高 50%'},
  {a:7,b:2,name:'碎冰刃',desc:'对减速目标的主武器攻击必定暴击'},
  {a:3,b:11,name:'回流',desc:'每次折返恢复半次冲刺'},
  {a:16,b:builds[0].partner,name:'花露',desc:'回旋每消一弹回复 4 生命，每刀最多 8 点'},
  {a:17,b:builds[1].partner,name:'追光',desc:'满蓄命中后 1.2 秒内冲刺，原刀路再斩一次'},
  {a:18,b:builds[2].partner,name:'逐星',desc:'滑斩命中吸引零件，新吸到 6 枚补一格冲刺'},
  {a:19,b:20,name:'燃弦',desc:'火痕首击命中蓄一格弦月'},
  {a:19,b:21,name:'碎月',desc:'碎盾后下一刀命中放弦月'},
  {a:20,b:21,name:'返照',desc:'折返落地获得 1.2 秒镜盾'}
]
export const firstEvolution=modules.length
export type State='active'|'mod'|'cargo'|'evolve'|'oath'|'dead'|'clear'
export interface Drop extends P{value:number;time:number;pull:boolean;v:P}
export interface Rocket extends P{e:Foe;age:number;angle:number}
export type Cache=P & {t:number;capture:number;guarded?:boolean;guard?:Foe;cut?:boolean}
export class Run extends Combat{
  state:State='active'
  kits:[ArtKit,ArtKit]
  pressure:Pressure
  discoveries=new Set<number>()
  castsBySlot=[0,0]
  private artRate=1
  sealed=false
  private lastSeal=-1
  sealsUsed=0
  private elite=0
  private firstRoll=true
  private nextOath=0
  private readonly shown=modules.map(()=>0)
  readonly wakes:Wake[]=[]
  moonHits=0
  mirrorLeft=0
  get oathCount(){return this.nextOath}
  readonly practicePoints=[0,0,0]
  private practiceIndex=-1
  get testBranch(){return this.practiceIndex}
  get evolutions(){return this.evolution.filter(Boolean).length}
  // In the rehearsal only, inspect any complete branch without changing
  // a normal run, earning crystals, or writing to the equipped loadout.
  tryBranch(i:number){
    if(!this.tour)return
    const b=branches[i]
    this.practiceIndex=b?i:-1
    this.sealed=false
    for(const [k,m] of builds.entries()){
      const active=b?.school===k
      this.levels[m.id]=active?1:0
      this.evolution[k]=active?b.move:undefined
      this.practicePoints[k]=active?practiceGoals[k]:0
    }
    this.forgetFollow()
    if(this.anchor)this.anchor.tether=false
    this.emit('notice',this.p,b?.color??ICE,0,1,{word:b?b.name+'  /  '+b.command:'基础刀术'})
  }
  get breachLine(){
    const {boss,anchor,p}=this
    return !!boss&&boss.spawn>=.19&&boss.hp>0&&this.plates>0&&!p.dash&&!!anchor&&
      onSegment(boss,p,anchor)<=boss.radius+(anchor.tether?114:65)
  }
  get actions(){return this.attacks+this.draws+this.tides+this.casts+this.castsBySlot[0]+this.castsBySlot[1]+this.reverse+this.parries+this.dashCount}
  dashCount=0
  levels=modules.map(()=>0)
  offered:number[]=[]
  rerolls=2
  level=1
  xp=0
  salvage=0
  boxes=0
  cableLoot=false
  wave=0
  scrap:Drop[]=[]
  rockets:Rocket[]=[]
  caches:Cache[]=[]
  bombs:(P & {r:number;ttl:number})[]=[]
  saws:P[]=[]
  buddy:P={x:0,y:0}
  private nextBlade=new Map<number,number>()
  private nextSpawn=1.42
  private queue=0
  private nextCache=0
  private linkedUntil=0
  private connected=false
  private comboHits=0
  private comboHitAt=-2
  lastRefund=-2
  private missileCD=0
  private shockCD=0
  private cryoCD=0
  private petCD=0
  private formation=0
  private swarm=0
  private bossAlert=false
  private nextSurge=65
  private nextIntercept=0
  bossSlain=false
  private draftAt=0
  private surge=0
  enraged=false
  plates=3
  exposed=0
  private reward:()=>number
  private lead=1
  tour:boolean
  location=block(0,0)
  visited=new Set([0])
  private nextPractice=0
  private nextRecovery=0
  private practiceSet=0
  constructor(seed=Date.now()>>>0,tour=false,loadout?:Loadout){
    super(seed)
    this.reward=rangeRandom(seed^0x1175)
    this.tour=tour
    this.pressure=tour?0:loadout?.pressure??0
    const [a,b]=loadout?.pair??[0,1]
    this.kits=[new ArtKit(a),new ArtKit(b)]
    if(loadout&&!tour){
      const bonus=refugeBonuses(loadout.refuge)
      this.p.hp=this.p.max+=bonus.hp
      this.force+=bonus.force
      this.dashSpeed+=bonus.dashRate
      this.rerolls+=bonus.rerolls
      this.artRate=bonus.artCooldown
    }
    if(tour)this.p.heat=100
    else this.startPack()
  }
  remaining(slot:number){return arts[this.kits[slot].id].cooldown*this.artRate}
  update(dt:number,input:Keys){
    if(this.state!=='active'||this.p.hp<=0)return
    if(input.dash&&!this.anchor&&this.p.charges>=1)this.dashCount++
    if(input.art!==undefined&&this.ultLife<=0){
      const slot=input.art,kit=this.kits[slot]
      const a=input.artAim??input.aim??(input.x||input.y?Math.atan2(input.y,input.x):this.p.angle)
      const sealed=this.sealed
      if(kit.cast(this,a,sealed)){
        if(sealed){this.sealed=false;this.sealsUsed++}
        this.castsBySlot[slot]++
        if(this.levels[21])this.mirrorLeft=mirrorSeconds[this.levels[21]-1]
        kit.cd*=this.artRate
        this.p.gesture={id:kit.id,at:this.time}
        if(!input.x&&!input.y&&this.p.action==='idle')this.p.angle=a
        this.emit('art',this.p,arts[kit.id].color,a,1,{variant:kit.id,heavy:sealed})
      }
    }
    for(const kit of this.kits)kit.step(this,dt)
    super.update(dt,input)
  }
  practice(){
    if(!this.tour||this.time<this.nextPractice||this.foes.length>=20)return
    this.nextPractice=this.time+1.65
    const set=this.practiceSet++%3
    const pack=[[3,0,1,5,3,6,8,2],[10,11,0,13,1,14,12,8],[7,0,8,11,10,9,13,6]][set]
    for(let j=0;j<pack.length;j++)this.chooseSpawn(pack[j],this.p.angle+j*TAU/8,335+this.rand()*103)
    this.emit('notice',this.p,AMBER,0,1,{word:['猎群接近  /  再次呼叫可练新异体','新潮来客  /  横移避开回弹和连爆','混合潮群  /  优先打断精英'][set]})
  }
  get goal(){
    const n=this.level
    // Keep the first school quick. Space the next few interruptions out
    // while the weapon is learning its opening evolution.
    const early=Math.min(n-1,3)*9*clamp((12-n)/5)
    return 1+n*8+Math.floor(.33*n*n+1.42*Math.max(0,n-4)**2+early)
  }
  get magnet(){return 177*(1+this.levels[9]*.55)}
  get progress(){return Math.min(1,this.time/finale)}
  get gear(){return this.levels.map((n,i)=>n?i:-1).filter(i=>i!==-1&&i!==12&&!isBuild(i))}
  get buildGear(){return builds.filter(b=>this.levels[b.id]).map(b=>b.id)}
  get openingBuilds(){return this.state==='mod'&&this.level===1&&this.offered.length===builds.length&&this.offered.every(isBuild)}
  // A deliberately pressed dash cancels a combo at launch. A steering
  // correction does not spend the next tap on another first strike.
  get slideReady(){
    const chain=this.levels[firstBuild]&&this.combo>0&&this.comboHits>0&&this.time-this.comboHitAt<=1.05
    return super.slideReady&&!chain
  }
  get buildSpinReady(){return !!this.levels[firstBuild]&&this.combo>0&&this.comboHits===2&&this.time-this.comboHitAt<=1.05}
  paired(j:number){return !!(this.levels[bonds[j].a]&&this.levels[bonds[j].b])}
  // Each target still gives feedback, but the heat earned in a mob
  // is tapered so overdrive cannot sustain itself through its own waves.
  heat(n:number){
    if(!this.tour){
      const ramp=clamp((this.time-12)/115)
      const boosted=this.p.boost>0
      n*=this.ultLife>0?0:(boosted?.27:1)*(1-ramp*(.53+.055*this.pressure))
    }
    super.heat(n)
  }
  healthFactor(k:number){
    if(this.tour)return 1
    const t=Math.min(this.time,bossAt)
    const growth=k===4?0:k===7?t*.0022:k===0?t*.0019:Math.min(1.62,.0042*t)+this.pressure*t*.00083
    return (1+growth)*[1,1.18,1.38][this.pressure]
  }
  harm(n:number,k:number,p:P){
    for(const kit of this.kits)if(kit.onHarm(this,k,p,this.artRate)){
      this.p.gesture={id:5,at:this.time}
      this.emit('art',this.p,arts[1].color,dir(this.p,p),1,{variant:5})
      return
    }
    if(this.mirrorLeft>0&&!this.p.dash&&this.p.inv<=0&&this.p.hp>0){
      this.mirrorLeft=0
      if(this.paired(8))this.moonHits=oathHits[this.levels[19]-1]-1
      this.p.inv=.64
      const rank=this.levels[21],radius=173+rank*31
      this.area(this.p,radius,71+rank*39,'#d4a7ff','mirror',1.7)
      this.emit('arc',this.p,'#e5bbff',0,radius)
      this.emit('break',this.p,'#d4a7ff',dir(this.p,p),radius,{word:this.paired(8)?'碎月  /  下一刀释放弦月':'镜守  /  碎镜反击'})
      this.stop(.046)
      return
    }
    super.harm(Math.max(1,Math.round(n*[1,1.23,1.48][this.pressure])-this.levels[10]),k,p)
    if(this.tour)this.p.hp=this.p.max
  }
  strike(e:Foe,power:number,a:number,color:string,push=1,source='main'){
    if(e.kind===4&&e.spawn>=.19&&e.hp>0){
      const linkedSpin=source==='main'&&this.combo===2&&this.buildSpinReady
      if(linkedSpin)power*=1.6
      if(this.exposed<=0){
        if(source==='return'||source==='iai'&&this.solar)this.plates=0
        else if(linkedSpin||source==='finish'&&this.p.action==='plunge')this.plates=Math.max(0,this.plates-2)
        else if(source==='iai')this.plates=Math.max(0,this.plates-(this.power===1?2:1))
        else if(source==='urchin'||source==='main'&&(this.combo===2||this.p.action==='skate')||
                source==='ult'&&this.burst===1||source==='finish'&&(
                  this.p.action==='pierce'||(this.p.action==='wheel'||this.p.action==='cross')&&this.p.phase>.6
                ))this.plates--
        if(!this.plates){
          if(e.intent===12&&e.wind>0){
            e.wind=0;e.stun=.82;e.lock=1.28
          }
          this.exposed=this.pressure===0?6:this.pressure===1?5.5:4.6
          this.emit('break',e,AMBER,a,145,{word:'护甲剥离  /  核心易伤'})
          this.emit('arc',e,AMBER,0,137)
          this.stop(.078)
        }
      }
      power*=this.exposed>0?1.14:.42
    }
    const prev=this.crit
    if((source==='main'||source==='iai')&&e.slow>0&&this.paired(2))this.crit=1
    super.strike(e,power,a,color,push,source)
    this.crit=prev
  }
  protected afterHit(e:Foe,source:string,crit:boolean){
    // Multi-hit moves can span a cast. Only the first connected contact
    // of each distinct finisher can ever leave a seal.
    if(this.lastSeal!==this.finishes&&(source==='finish'||source==='iai'&&this.solar||source==='return'&&this.tethered)){
      this.lastSeal=this.finishes
      if(!this.sealed&&this.sealsUsed===0)this.emit('notice',this.p,AMBER,0,1,{word:'刀印就绪  /  下一次战技变招'})
      this.sealed=true
    }
    if(source==='main'||source==='iai'||source==='finish'){
      this.linkedUntil=this.time+1.5
      this.connected=true
    }
    if(source==='main'&&this.combo===1&&this.levels[firstBuild]&&this.comboHits===1&&
      this.time-this.comboHitAt<=1.05&&e.hp>0&&e.reaction==='u'&&e.react===e.duration){
      e.duration+=.10;e.react=e.duration
    }
    if(this.levels[6]&&this.shockCD<=0&&((crit&&(source==='main'||source==='iai'||source==='dash'||source==='return'))||(source==='saw'&&this.paired(0)))){
      this.shockCD=.53
      let here=e
      const seen=new Set([e.id])
      for(let i=0;i<=this.levels[6]*2;i++){
        const target=this.nearest(here,221,seen)
        if(!target)break
        seen.add(target.id)
        this.emit('zap',here,ICE,0,3,{end:cp(target),variant:1})
        this.strike(target,25+this.levels[6]*8,dir(here,target),ICE,.34,'current')
        here=target
      }
    }
    if(source==='return'&&this.hits.size===1)this.train(2,1)
    if(e.hp>0)return
    this.discoveries.add(e.kind)
    if(e.kind===4)return
    this.nextBlade.delete(e.id)
    if(this.tour)return
    if(e.kind===7){
      const kit=this.kits.find(k=>!k.rank)
      if(kit){
        kit.rank=1;kit.cd=0
        const a=arts[kit.id]
        this.emit('awaken',this.p,a.color,0,1,{variant:kit.id,word:a.name+'强化  /  '+a.upgrade.split(' · ')[0]})
      }else{this.heal(14);this.heat(27)}
    }
    if(e.kind===12&&this.p.hp<this.p.max*.6)this.heal(6)
    this.scrap.push({...cp(e),value:[1,2,2,5,0,3,3,12,3,7,3,2,5,6,3][e.kind],time:0,pull:false,v:at({x:0,y:0},this.reward()*TAU,98+this.reward()*122)})
    if(this.levels[8]&&source!=='fuel'&&this.reward()<.08+this.levels[8]*.16)
      this.bombs.push({...cp(e),r:104,ttl:.15})
  }
  afterglow?:{start:P;end:P;until:number}
  protected onDash(recall:boolean){
    const rank=this.levels[20]
    if(rank)this.wakes.push({a:cp(this.dashFrom),b:cp(this.dashTo),age:-.12,type:'ember',rank,strikes:0})
    if(recall&&this.paired(3))this.p.charges=Math.min(2,this.p.charges+.5)
    if(!this.afterglow)return
    const {start,end,until}=this.afterglow
    this.afterglow=undefined
    if(this.time>until)return
    let hits=0
    const a=dir(start,end)
    for(const e of this.foes){
      if(e.hp<=0||e.spawn<.2||onSegment(e,start,end)>57+e.radius)continue
      this.strike(e,114,a,AMBER,.58,'afterglow')
      hits++
    }
    this.emit('link',start,AMBER,a,57,{end,variant:1,value:hits,heavy:true})
    if(hits)this.stop(.046)
  }
  protected onVent(){
    if(this.levels[11]&&this.p.hp<this.p.max*.75)this.heal(7*this.levels[11])
    this.scrap.forEach(s=>s.pull=true)
  }
  protected bladeBonus(action:'spin'|'draw'|'slide'){
    const build=builds.find(b=>b.action===action)!
    const reach=build.ranks[this.levels[build.id]-1]
    if(reach&&(action!=='spin'||this.buildSpinReady))return {id:build.id,reach,color:build.color}
  }
  private train(k:number,credit:number){
    if(this.tour||!this.levels[builds[k].id]||this.evolution[k])return
    this.practicePoints[k]=Math.min(practiceGoals[k],this.practicePoints[k]+credit)
  }
  protected bladeContact(action:Player['action'],hits:number,deflected=0){
    for(const kit of this.kits)kit.onBlade(this,action,hits)
    if(deflected&&this.paired(4)){
      this.heal(Math.min(8,deflected*4))
      this.emit('link',this.p,'#ff7292',this.p.angle,168,{variant:0,value:deflected})
    }
    if(hits){
      const rank=this.levels[19]
      if(rank&&++this.moonHits>=oathHits[rank-1]){
        this.moonHits=0
        this.wakes.push({a:cp(this.p),b:at(this.p,this.p.angle,474),age:0,type:'moon',rank,strikes:0})
      }
      if(action==='iai'){
        this.train(1,this.power===1?3:1)
        if(this.power===1){
          this.offerFollowup(this.evolution[1])
          if(this.paired(5)){
            const end=at(this.p,this.p.angle,this.drawRange(1))
            this.afterglow={start:cp(this.origin),end,until:this.time+1.2}
          }
        }
      }else if(action==='skate'){
        this.train(0,1);this.train(2,3)
        if(this.paired(6)){
          let count=0
          for(const part of this.scrap){
            if(part.pull||dist(part,this.p)>562)continue
            part.pull=true
            count++
          }
          if(count>=6){
            this.p.charges=Math.min(2,this.p.charges+1)
            this.lastRefund=this.time
          }
          if(count)this.emit('link',this.p,ICE,this.p.angle,268,{variant:2,value:count})
        }
        if(this.anchor&&this.evolution[2]==='tether')this.anchor.tether=true
        this.offerFollowup(this.evolution[2])
      }else{
        this.train(0,action==='split'?3:1)
        if(action==='split')this.offerFollowup(this.evolution[0])
      }
    }
    if(action==='cut'||action==='skate')this.comboHits=hits>0?1:0
    else if(action==='rise'&&hits>0&&this.comboHits===1&&this.time-this.comboHitAt<=1.05)this.comboHits=2
    else this.comboHits=0
    this.comboHitAt=this.time
    const slide=builds[2],rank=this.levels[slide.id]
    if(action==='skate'&&rank&&hits>=3&&this.p.charges<2){
      this.p.charges=Math.min(2,this.p.charges+slide.refund[rank-1])
      this.lastRefund=this.time
    }
  }
  private roll(rare=false){
    if(!rare&&this.level===1&&this.firstRoll){
      this.firstRoll=false
      this.offered=builds.map(b=>b.id);return
    }
    const pool=rare?[13,14,15].filter(i=>!this.levels[i]):upgradeIds.filter(i=>this.levels[i]<3)
    const old=this.offered
    this.offered=[]
    if(rare){
      pool.push(12)
      if(this.boxes>=2||pool.length<3)pool.push(22,23)
    }
    while(this.offered.length<3&&pool.length){
      const fresh=pool.filter(i=>!old.includes(i))
      const list=fresh.length?fresh:pool
      const normal=list.filter(i=>!isBuild(i))
      const knives=list.filter(isBuild)
      const options=!rare&&this.offered.length===2&&knives.length?knives:normal.length?normal:list
      let index=options[Math.floor(this.reward()*options.length)]
      if(!rare&&this.offered.length===0&&this.level<=3){
        const guns=options.filter(i=>[0,1,4,5,7].includes(i))
        if(guns.length)index=guns[Math.floor(this.reward()*guns.length)]
      }
      // Leave the weapon slot free. A learned school should see its
      // missing component within two regular upgrade rounds.
      if(!rare&&!old.length&&this.offered.length===1){
        const needed=builds.filter(b=>this.levels[b.id]&&!this.levels[b.partner]&&
          normal.includes(b.partner)&&this.shown[b.partner]<=this.level-2)
        if(needed.length)index=needed.sort((a,b)=>this.shown[a.partner]-this.shown[b.partner])[0].partner
      }
      this.offered.push(index)
      if(!rare)this.shown[index]=this.level
      pool.splice(pool.indexOf(index),1)
      if(isBuild(index)&&pool.some(i=>!isBuild(i))){
        for(let i=pool.length-1;i>=0;i--)if(isBuild(pool[i]))pool.splice(i,1)
      }
    }
    if(!this.offered.length)this.offered=[12]
  }
  reroll(){
    if(this.state!=='mod'||this.rerolls<=0)return
    this.rerolls--
    this.roll()
  }
  select(slot:number){
    if(this.offered[slot]===undefined)return
    if(this.time>10)this.draftAt=this.time+3.5
    if(this.state==='evolve'){
      const item=branches[this.offered[slot]-firstEvolution]
      if(!item)return
      this.evolution[item.school]=item.move
      this.emit('awaken',this.p,item.color,0,1,{word:item.name+'  /  '+item.command,move:item.move})
      this.p.inv=Math.max(this.p.inv,.54)
      this.offered=[];this.state='active'
      return
    }
    if(this.state==='oath'){
      const id=this.offered[slot]
      if(id===undefined)return
      const oath=oaths[id-19]
      this.levels[id]++
      this.nextOath++
      if(id===19)this.moonHits=Math.min(this.moonHits,oathHits[this.levels[19]-1]-1)
      const links=this.levels[id]===1?bonds.filter((b,j)=>(b.a===id||b.b===id)&&this.paired(j)).map(b=>b.name):[]
      this.emit('awaken',this.p,oath.color,0,1,{word:oath.name+' '+['Ⅰ','Ⅱ','Ⅲ'][this.levels[id]-1]+(links.length?'  /  联动 · '+links.join('、'):'  /  潮契生效')})
      this.p.inv=Math.max(this.p.inv,.72)
      this.offered=[];this.state='active'
      return
    }
    if(this.state!=='mod'&&this.state!=='cargo')return
    const i=this.offered[slot],p=this.p
    if(i===undefined)return
    const level=this.levels
    if(i!==12&&i<22)level[i]++
    if(i===0){this.reach+=.12;this.force+=.10*(level[15]?1.4:1)}
    if(i===1){this.tempo+=.18;this.stepSpeed+=.04}
    if(i===2){this.crit+=.12;this.critPower+=.25}
    if(i===3)this.dashSpeed+=.3
    if(i===10){p.max+=22;this.heal(46)}
    if(i===11)this.heatRate+=.32
    if(i===12){p.charges=2;p.heat=100;this.scrap.forEach(s=>s.pull=true);this.heal(50)}
    if(i===22){p.max+=16;this.heal(52)}
    if(i===23){this.kits[0].cd=this.kits[1].cd=0;this.rerolls+=2;this.sealed=true}
    if(i===13)this.buddy=at(p,PI,74)
    if(i===15){p.max-=20;p.hp=Math.min(p.hp,p.max);this.force*=1.4}
    const pair=bonds.find((b,j)=>(b.a===i||b.b===i)&&this.paired(j)&&level[i]===1)
    this.emit('power',p,ICE,0,1,{word:pair?'联动 · '+pair.name:modules[i].name+'  已装配'})
    p.inv=Math.max(p.inv,.46)
    this.level=upgradeIds.reduce((sum,id)=>sum+level[id],1)
    this.offered=[];this.state='active'
  }
  // Reserve a place for the boss, including on a crowded street with
  // several unopened caches. Delayed guards can still be engaged later.
  private get spawnRoom(){
    return this.foes.length<populationLimit-(this.bossAlert?0:1)
  }
  private moor(box:Cache){
    box.guarded=false
    const a=dir(box,this.p),side=this.seed&2?1:-1
    // The box is reachable even in a narrow gap. Never put an uncuttable
    // line through a foundation just to guarantee an encounter.
    for(const turn of [.81,-.81,1.38,-1.38,2.19,-2.19,0,PI]){
      const angle=a+turn*side
      let clear=true
      for(let j=1;j<=8;j++){
        const q=at(box,angle,32*j)
        if(dist(q,limit(cp(q),57))>.001){clear=false;break}
      }
      if(!clear)continue
      const q=at(box,angle,256)
      const e=box.guard=this.spawn(q.x,q.y,9)
      e.mooring=cp(box);e.angle=dir(e,box);e.lock=.83
      this.emit('notice',box,ICE,0,1,{word:'绞索螺  /  冲刺截断青缆，直接回收'})
      break
    }
  }
  protected recoverCache(dt:number,canChoose:boolean){
    const p=this.p
    for(const box of this.caches){
      box.t+=dt
      if(box.t<1)continue
      if(box.guarded&&this.spawnRoom&&dist(box,p)<562)this.moor(box)
      const guard=box.guard
      if(guard?.mooring&&guard.hp>0&&guard.spawn>=.19&&p.dash>0&&
        onSegment(p,guard,box)<hawserRadius&&dist(p,guard)>38&&dist(p,box)>38){
        box.cut=true;box.capture=.68
        guard.mooring=undefined;guard.wind=0;guard.stun=1.93;guard.lock=2.64
        this.emit('cable',p,ICE,p.angle,1,{start:cp(guard),end:cp(box),word:'断缆  /  黑匣已夺回'})
        this.stop(.063)
      }
      if(dist(box,p)<=98)box.capture=Math.min(.68,box.capture+dt)
      if(box.capture>=.68&&canChoose){
        if(guard?.mooring){
          guard.mooring=undefined;guard.wind=0;guard.lock=.86
        }
        this.cableLoot=!!box.cut
        this.boxes++
        this.caches=this.caches.filter(b=>b!==box)
        this.emit('loot',p,AMBER)
        return true
      }
    }
    return false
  }
  private pickUp(dt:number){
    const p=this.p
    const prior=this.salvage
    for(const s of this.scrap){
      s.time+=dt
      if(s.time<.29){s.x+=s.v.x*dt;s.y+=s.v.y*dt;limit(s,4)}
      if(s.time<.11)continue
      let d=dist(s,p)
      if(d<this.magnet||s.time>17)s.pull=true
      if(!s.pull)continue
      const a=clamp((542+d*2.61)*dt/Math.max(1,d))
      s.x+=(p.x-s.x)*a;s.y+=(p.y-s.y)*a
      d=dist(s,p)
      if(d<31){
        this.xp+=s.value;this.salvage++
        if(this.levels[9]&&this.salvage%20===0&&this.time>=this.nextRecovery&&p.hp<p.max){
          this.heal(4*this.levels[9])
          this.nextRecovery=this.time+12
        }
        this.emit('collect',p,ICE)
        s.value=0
      }
    }
    if(prior!==this.salvage)this.scrap=this.scrap.filter(s=>s.value>0)
    // Let committed actions land. A fully captured crate stays ready even
    // if the dash or lunge carries the player out of its circle.
    const canChoose=this.time>=this.draftAt&&!this.swingLeft&&!p.dash&&!this.charge&&this.ultLife<=0
    if(this.recoverCache(dt,canChoose)){
      this.heal(22);this.scrap.forEach(s=>s.pull=true)
      this.state='cargo';this.roll(true);return
    }
    if(canChoose&&this.time>=oathTimes[this.nextOath]){
      this.offered=oaths.map(o=>o.id)
      this.state='oath';this.emit('evolve',p,ICE)
      return
    }
    const unlock=this.practicePoints.findIndex((amount,j)=>!this.evolution[j]&&amount>=practiceGoals[j])
    if(unlock>=0&&canChoose){
      this.offered=branches.flatMap((entry,i)=>entry.school===unlock?[firstEvolution+i]:[])
      this.state='evolve';this.emit('evolve',p,ICE);return
    }
    if(this.xp>=this.goal&&this.level<=upgradeIds.length*3&&canChoose){
      this.xp-=this.goal
      this.emit('level',p,ICE)
      this.state='mod';this.roll()
    }
  }
  private oathTick(dt:number){
    if(this.mirrorLeft>0)this.mirrorLeft=Math.max(0,this.mirrorLeft-dt)
    for(let i=this.wakes.length-1;i>=0;i--){
      const w=this.wakes[i],moon=w.type==='moon'
      w.age+=dt
      if(w.age>(moon?.38:1.04)){this.wakes.splice(i,1);continue}
      if(w.age<0||w.strikes>=(moon?1:3)||w.age<(moon?.083:w.strikes*.32))continue
      w.strikes++
      const angle=dir(w.a,w.b)
      let fed=false
      for(const e of this.foes){
        if(e.hp<=0||e.spawn<.19||onSegment(e,w.a,w.b)>e.radius+(moon?63:51))continue
        this.strike(e,moon?87+w.rank*24:emberPower[w.rank-1],angle,moon?ICE:AMBER,.5,moon?'moon':'ember')
        if(!fed&&!moon&&w.strikes===1&&this.paired(7)){
          this.moonHits=Math.min(this.moonHits+1,oathHits[this.levels[19]-1]-1)
          fed=true
        }
      }
    }
  }
  private gearTick(dt:number){
    this.oathTick(dt)
    const [,,,jet,blade,rockets,,cold]=this.levels,p=this.p
    this.missileCD-=dt;this.shockCD-=dt;this.cryoCD-=dt;this.petCD-=dt
    if(p.dash===0&&this.returning){
      this.returning=false
      if(this.paired(9))this.mirrorLeft=Math.max(this.mirrorLeft,1.2)
      if(jet){
        this.area(p,152,54+jet*29,AMBER,'jet',1.72)
        this.emit('arc',p,AMBER,0,152)
      }
      if(this.levels[14]){
        this.heat(14);this.area(p,229,105,ICE,'echo',1.73)
        this.emit('swing',p,ICE,p.angle,229,{heavy:true,variant:2})
        for(const s of this.scrap)if(dist(s,p)<691)s.pull=true
      }
    }
    const linked=this.time<this.linkedUntil
    this.saws.length=0
    if(blade&&linked){
      for(let i=0;i<blade*2;i++){
        const pos=at(p,this.time*4.18+i*TAU/(blade*2),119)
        this.saws.push(pos)
        for(const e of this.foes)if(e.hp>0&&dist(pos,e)<e.radius+23&&this.time>=(this.nextBlade.get(e.id)??0)){
          this.nextBlade.set(e.id,this.time+.31)
          this.strike(e,26,dir(p,e),ICE,.32,'saw')
        }
      }
    }
    if(cold&&this.connected&&this.cryoCD<=0&&this.nearest(p,243+cold*28)){
      this.cryoCD=6-cold*.87
      const radius=243+cold*28
      this.emit('arc',p,ICE,0,radius)
      for(const e of this.foes)if(dist(e,p)<radius+e.radius){
        e.slow=2.84;this.strike(e,24+8*cold,dir(p,e),ICE,.8,'cryo')
      }
    }
    if(rockets&&this.connected&&this.missileCD<=0){
      const targets=this.foes.filter(e=>e.hp>0&&e.spawn>.28&&dist(e,p)<614)
        .sort((a,b)=>Number(b.kind===4)-Number(a.kind===4)||dist(a,p)-dist(b,p))
      if(targets.length){
        this.missileCD=3
        for(let i=0;i<rockets*2;i++)this.rockets.push({...cp(p),age:0,angle:TAU*i/(2*rockets),e:targets[i%targets.length]})
        this.emit('shot',p,AMBER)
      }
    }
    for(const r of this.rockets){
      r.age+=dt
      if(r.e.hp<=0)r.e=this.nearest(r,570)??r.e
      const sig=dir(r,r.e),d=dist(r,r.e)
      if(r.age>.103)r.angle=sig
      const v=r.age<.11?505:934
      r.x+=Math.cos(r.angle)*dt*v;r.y+=Math.sin(r.angle)*dt*v
      if(d<r.e.radius+14&&r.age>.12||r.age>1.33){
        r.age=2
        const factor=this.paired(1)?1.5:1
        this.area(r,87*factor,61*factor,AMBER,'rocket')
        this.emit('explode',r,AMBER,0,87*factor,{variant:-1})
      }
    }
    this.rockets=this.rockets.filter(r=>r.age<2)
    this.connected=false
    if(this.levels[13]){
      const desired=at(p,this.time*1.51,82)
      this.buddy.x+=(desired.x-this.buddy.x)*dt*5.5
      this.buddy.y+=(desired.y-this.buddy.y)*dt*5.5
      if(linked&&this.petCD<=0){
        const e=this.nearest(this.buddy,471)
        if(e){
          this.petCD=p.boost>0?.147:.294
          this.emit('reel',this.buddy,'#eb89ff',0,1,{end:cp(e)})
          this.strike(e,36,dir(this.buddy,e),'#ea8dff',.4,'drone')
        }
      }
    }
    for(const b of this.bombs)if((b.ttl-=dt)<=0){
      this.emit('explode',b,AMBER,0,b.r,{variant:-1})
      this.area(b,b.r,52,PINK,'fuel',1.07)
    }
    this.bombs=this.bombs.filter(b=>b.ttl>0)
  }
  private chooseSpawn(kind:number,angle:number,range:number){
    let loc=limit(at(this.p,angle,range),52)
    if(dist(loc,this.p)<315)loc=limit(at(this.p,angle+PI,range),52)
    if(dist(loc,this.p)<307)loc=limit(at(this.p,this.p.x>0?PI:0,range),52)
    this.spawn(loc.x,loc.y,kind)
  }
  // In stronger tides the second phase tracks several successive
  // positions. Each eruption locks immediately and can be walked out of.
  private pursuingSurge(){
    const b=this.boss
    // Once a swarm fills the street, fresh flanking packs cannot enter.
    // A living broodmother can then cut off a straight run. Predict once,
    // keep the same warning footprint until impact, and allow a sidestep.
    if(!b&&!this.surge&&this.time>=this.nextIntercept&&this.time<bossAt-2&&this.foes.length>=populationLimit-12){
      this.nextIntercept=this.time+.5
      const p=this.p,v=p.velocity,speed=Math.hypot(v.x,v.y)
      if(!p.dash&&speed>246&&this.foes.some(e=>e.kind===7&&e.hp>0&&e.spawn>=.5&&e.stun<=0)){
        const spot=at(p,Math.atan2(v.y,v.x),Math.min(361,speed*.82))
        this.mark(spot,72,.82,10,undefined,7)
        this.emit('notice',p,PINK,0,1,{word:'渊母截潮  /  转向避开前方红圈'})
        this.nextIntercept=this.time+9.5
        this.nextSurge=Math.max(this.nextSurge,this.time+2)
        return
      }
    }
    if(!this.pressure||this.time<this.nextSurge)return
    if(this.pressure===1&&!this.enraged&&(this.time<300||b))return
    if(!b&&this.time>=bossAt-2)return
    if(!this.surge){
      this.surge=b?this.enraged?4:3:2
      this.emit('notice',this.p,PINK,0,1,{word:'追潮  /  持续移动避开落点'})
    }
    this.mark(cp(this.p),this.surge%2?86:72,.89,6)
    this.surge--
    this.nextSurge=this.time+(this.surge>0?.43:!b?this.pressure===1?12.4:7.4:this.pressure===2?5.4:7.6)
  }
  private formationWave(phase:number){
    const wave=tides[phase],j=this.swarm++
    const edge=Math.abs(this.p.velocity.x)>180?Math.sign(this.p.velocity.x):j%2?1:-1
    const n=this.boss?10:10+phase*3+(j%3===2?8:0)
    const pattern=(phase+j)%4
    const bearing=j*2.39
    for(let i=0;i<n&&this.foes.length<populationLimit-3;i++){
      const col=i%9,row=Math.floor(i/9)
      let pos:P
      if(pattern===0){
        // A broad front. A bat-able sac opens a lane through the middle.
        pos={x:this.p.x+edge*(482+row*64+col%2*31),y:this.p.y+(col-4)*79}
      }else if(pattern===1){
        // Split the host in two, leaving the north/south axis open.
        const side=i%2?1:-1
        pos={x:this.p.x+side*(518+Math.floor(i/16)*68),y:this.p.y+(Math.floor(i/2)%8-3.5)*81}
      }else if(pattern===2){
        // An arc with a genuine exit, rotated on every visit.
        pos=at(this.p,bearing+4.84*i/n,495+42*(i%2))
      }else{
        // Two column heads followed by a staggered train.
        pos={x:this.p.x+(col-4)*86,y:this.p.y+edge*(393+row*69+Math.abs(col-4)*31)}
      }
      const kind=i===4?8:i===1&&phase>0?wave.wing:i%7===0?1:0
      const q=limit(pos,28),mob=this.spawn(q.x,q.y,this.limited(kind))
      if(mob.kind===0||mob.kind===1)mob.speed*=1.35
    }
    if(!j)this.emit('notice',this.p,'#9ff3d2',0,1,{word:'斩飞橙色爆潮囊  /  撞入敌群引爆'})
  }
  private limited(kind:number){
    if(!kind)return 0
    let count=0
    for(const e of this.foes)if(e.kind===kind&&++count>=specialLimits[kind])return 0
    return kind
  }
  private direct(dt:number){
    const t=this.time,phase=Math.min(tides.length-1,Math.floor((t+1e-7)/waveTime))
    const wave=tides[phase],elapsed=t-phase*waveTime
    if(phase>this.wave){
      this.wave=phase;this.scrap.forEach(s=>s.pull=true)
      this.queue=0
      this.heat(12)
      if(t<bossAt-.01)this.emit('notice',this.p,ICE,0,1,{word:wave.name+'  /  '+wave.hint})
    }
    if(t>motherTimes[this.elite]&&this.spawnRoom&&this.limited(7)){
      this.chooseSpawn(7,this.elite?PI*.92:PI*.1,470)
      this.elite++
      this.emit('notice',this.p,'#ea93d7',0,1,{word:this.kits.some(k=>!k.rank)?'渊母浮现  /  击破强化战技':'渊母浮现  /  击破补充生命与储能'})
    }
    if(t>=bossAt-1e-7&&!this.bossAlert){
      this.bossAlert=true;this.surge=0;this.nextSurge=t+3.8
      this.heat(40)
      this.queue=0
      this.chooseSpawn(4,this.p.x>0?PI:0,424)
      this.emit('boss',this.p,PINK,0,1,{word:'吞城者  /  折返穿身破甲'})
      this.heal(32)
    }
    if(t>cacheTimes[this.nextCache]){
      // A run visits successive compass bearings. The route is
      // independent of combat rolls and of the order in which cards appear.
      const dirs=[[1,0],[0,-1],[-1,0],[0,1]]
      const turn=(this.seed&1)?1:3
      const [east,south]=dirs[((this.seed>>>3)+turn*this.nextCache)%4]
      const destination=block(this.location.col+east,this.location.row+south)
      const drop=limit(at(this.p,dir(this.p,destination),clamp(dist(this.p,destination)-308,963,1570)),113)
      this.caches.push({...drop,t:0,capture:0,guarded:this.nextCache>0})
      this.emit('notice',drop,AMBER,0,1,{word:'空投 · '+districts[blockAt(drop).id].name+'  /  进入黄圈回收'})
      this.nextCache++
    }
    if(t<bossAt&&this.formation<=phase&&elapsed>32){
      this.formation=phase+1
      this.lead=this.p.velocity.x>35?1:this.p.velocity.x< -35?-1:this.formation%2?1:-1
      this.queue=14+phase*3
      this.emit('notice',this.p,PINK,0,1,{word:this.lead>0?'右侧  /  猎群奔袭':'左侧  /  猎群奔袭'})
    }
    const cycle=phase*3+(elapsed>47?3:elapsed>27?2:elapsed>9?1:0)
    if(this.swarm<cycle){
      this.swarm=cycle-1
      this.formationWave(phase)
    }
    // A short lull at the minute boundary lets the player read a new
    // threat. Never store up a burst of overdue spawns at the crowd cap.
    this.nextSpawn-=dt
    if(this.nextSpawn>0)return
    if(this.foes.length>=populationLimit-4){this.nextSpawn=.15;return}
    if(this.queue>0){
      this.queue--
      const point=limit({x:this.p.x+this.lead*(608+this.rand()*125),y:this.p.y+(this.queue%7-3)*104},29)
      this.spawn(point.x,point.y,this.limited(this.queue%3===0?1:0))
      this.nextSpawn=.092
      return
    }
    const rate=(this.bossSlain?8.6:wave.rate)*(1+.085*this.pressure)*(elapsed>55||elapsed<4?.62:1)
    this.nextSpawn+=(.78+.44*this.rand())/rate
    const pack=wave.pack,d=this.rand()
    const kind=t<11?d<.78?0:1:d<.52?0:pack[Math.floor(this.rand()*pack.length)]
    const v=this.p.velocity,chase=Math.hypot(v.x,v.y)>246&&this.rand()<.61
    this.chooseSpawn(this.limited(kind),chase?Math.atan2(v.y,v.x)+(this.rand()-.5)*1.44:this.rand()*TAU,433+this.rand()*192)
  }
  protected keepFoe(e:Foe){
    if(e.hp<=0)return false
    if(e.mooring||e.kind===4)return true
    // Despawn only distant off-screen pursuers. No score or scrap.
    const dx=this.p.x-e.x,dy=this.p.y-e.y
    if(dx*dx+dy*dy<1370*1370)return true
    if(e.kind===7){
      Object.assign(e,limit(at(this.p,dir(e,this.p),635),50))
      e.spawn=0;e.wind=0;e.lock=1.1
      return true
    }
    this.nextBlade.delete(e.id);return false
  }
  protected bossPhase(dt:number){
    if(this.boss&&!this.enraged&&this.boss.hp<=this.boss.max*.5){
      this.exposed=0;this.plates=3;this.enraged=true
      const b=this.boss
      b.changed=true;b.step=0;b.lock=.92;b.stun=.55
      b.progress=b.wind=b.react=b.lift=0
      this.marks=this.marks.filter(z=>z.owner!==4)
      this.emit('morph',b,ICE,0,199,{heavy:true})
      this.emit('boss',b,PINK,0,1,{word:'裂海圣骸  /  躲到背后或破甲打断'})
      this.emit('shove',this.boss,PINK,0,185)
    }
    if(this.exposed>0){
      this.exposed=Math.max(0,this.exposed-dt)
      if(!this.exposed)this.plates=3
    }
  }
  protected extra(dt:number){
    if(this.afterglow&&this.time>this.afterglow.until)this.afterglow=undefined
    const area=blockAt(this.p)
    if(area!==this.location){
      this.location=area
      if(!this.visited.has(area.id)){
        this.visited.add(area.id)
        if(!this.tour){this.heat(14);this.heal(8)}
        this.emit('beacon',this.p,districts[area.id].hue,0,158,{word:districts[area.id].name+(this.tour?'  /  '+this.visited.size+' · 9':'  /  生命与储能补给')})
      }
    }
    if(this.tour){
      this.p.charges=Math.min(2,this.p.charges+dt*.94)
      if(!this.ultLife)this.p.heat=Math.min(100,this.p.heat+dt*30)
      if(!this.p.dash)this.returning=false
      return
    }
    if(this.p.hp<=0){this.state='dead';this.emit('lost',this.p,PINK);return}
    if(this.boss&&this.boss.hp<=0){
      this.bossSlain=true
      this.emit('break',this.boss,AMBER,this.p.angle,182,{word:'吞城者沉没  /  额外潮晶 +6',heavy:true})
      this.boss=null;this.exposed=0
      this.shots=this.shots.filter(b=>b.kind!==4)
      this.marks=this.marks.filter(z=>z.owner!==4)
      this.heal(35);this.heat(60)
    }
    if(this.time>=finale-1e-7){
      this.time=finale
      this.state='clear'
      this.emit('win',this.p,ICE,this.p.angle,182,{heavy:true})
      return
    }
    this.bossPhase(dt)
    this.gearTick(dt)
    this.pursuingSurge()
    this.direct(dt)
    this.pickUp(dt)
  }
}
