import {branches,practiceGoals} from './odachi.ts'
import {ArtKit,arts,type ArtId} from './arts.ts'
import {refugeBonuses,type Pressure,type Refuge} from './refuge.ts'
import {Combat,onSegment,slideRadius,fullReach,hawserRadius,type Keys} from './combat.ts'
import {range} from './pose.ts'
import {blockAt,block,districts} from './blocks.ts'
import {cp,dir,dist,at,clamp,limit,TAU,ICE,AMBER,PI,PINK,rangeRandom,type P,type Foe,type Player} from './shared.ts'

export const finale=135
export const names=['日落封锁','深水来袭','黑潮围城','吞城者']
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
const isBuild=(id:number)=>id>=firstBuild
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
  {name:'回收磁极',tag:'拾取',tip:'拾取半径 +55%。累计每 20 枚零件回复 4 点生命。'},
  {name:'复合护板',tag:'生存',tip:'生命上限 +22，立刻回复 46 点。每阶抵消 1 点受伤。'},
  {name:'高压电池',tag:'过载',tip:'储能速度 +32%。启动过载时每阶回复 9 点生命。'},
  {name:'空投协议',tag:'补给',tip:'立即回收全场零件，回复 50 点生命，冲刺与过载充满。'},
  {name:'夜隼僚机',tag:'黑匣',tip:'出刀命中后僚机追射 1.5 秒。过载期间射速翻倍。'},
  {name:'相位回响',tag:'黑匣',tip:'折返后瞬间收回附近零件，追加一轮全向斩并获得 14 点储能。'},
  {name:'破釜模式',tag:'黑匣',tip:'损失 20 点生命上限，所有伤害提高 40%。'},
  ...builds
] as const
const upgradeIds=modules.map((_,i)=>i).filter(i=>i<12||isBuild(i))
export const bonds=[
  {a:4,b:6,name:'导电锯盘',desc:'锯盘定期释放连锁电弧'},
  {a:5,b:8,name:'燃烧弹头',desc:'火箭爆炸范围与伤害提高 50%'},
  {a:7,b:2,name:'碎冰刃',desc:'对减速目标的主武器攻击必定暴击'},
  {a:3,b:11,name:'回流',desc:'每次折返恢复半次冲刺'},
  {a:16,b:builds[0].partner,name:'花露',desc:'回旋每消一弹回复 4 生命，每刀最多 8 点'},
  {a:17,b:builds[1].partner,name:'追光',desc:'满蓄命中后 1.2 秒内冲刺，原刀路再斩一次'},
  {a:18,b:builds[2].partner,name:'逐星',desc:'滑斩命中吸引零件，新吸到 6 枚补一格冲刺'}
]
export const firstEvolution=modules.length
export type State='active'|'mod'|'cargo'|'evolve'|'dead'|'clear'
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
  private nextSurge=51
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
    for(let j=0;j<8;j++)this.chooseSpawn([3,0,1,5,3,6,8,2][j],this.p.angle+j*TAU/8,335+this.rand()*103)
    this.emit('notice',this.p,AMBER,0,1,{word:'巡游训练  /  猎群接近'})
  }
  get goal(){return 1+this.level*8+Math.floor(.33*this.level*this.level)}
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
  healthFactor(k:number){
    if(this.tour)return 1
    return (k===4?1:1+Math.min(152,this.time)*(k===7?.002:.0059))*[1,1.18,1.38][this.pressure]
  }
  harm(n:number,k:number,p:P){
    for(const kit of this.kits)if(kit.onHarm(this,k,p,this.artRate)){
      this.p.gesture={id:5,at:this.time}
      this.emit('art',this.p,arts[1].color,dir(this.p,p),1,{variant:5})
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
    this.scrap.push({...cp(e),value:[1,2,2,5,0,3,3,12,3,7][e.kind],time:0,pull:false,v:at({x:0,y:0},this.reward()*TAU,98+this.reward()*122)})
    if(this.levels[8]&&source!=='fuel'&&this.reward()<.08+this.levels[8]*.16)
      this.bombs.push({...cp(e),r:104,ttl:.15})
  }
  afterglow?:{start:P;end:P;until:number}
  protected onDash(recall:boolean){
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
    if(this.levels[11])this.heal(9*this.levels[11])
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
    if(rare)pool.push(12)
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
      this.offered.push(index)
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
    if(this.state==='evolve'){
      const item=branches[this.offered[slot]-firstEvolution]
      if(!item)return
      this.evolution[item.school]=item.move
      this.emit('awaken',this.p,item.color,0,1,{word:item.name+'  /  '+item.command,move:item.move})
      this.p.inv=Math.max(this.p.inv,.54)
      this.offered=[];this.state='active'
      return
    }
    if(this.state!=='mod'&&this.state!=='cargo')return
    const i=this.offered[slot],p=this.p
    if(i===undefined)return
    const level=this.levels
    if(i!==12)level[i]++
    if(i===0){this.reach+=.12;this.force+=.10*(level[15]?1.4:1)}
    if(i===1){this.tempo+=.18;this.stepSpeed+=.04}
    if(i===2){this.crit+=.12;this.critPower+=.25}
    if(i===3)this.dashSpeed+=.3
    if(i===10){p.max+=22;this.heal(46)}
    if(i===11)this.heatRate+=.32
    if(i===12){p.charges=2;p.heat=100;this.scrap.forEach(s=>s.pull=true);this.heal(50)}
    if(i===13)this.buddy=at(p,PI,74)
    if(i===15){p.max-=20;p.hp=Math.min(p.hp,p.max);this.force*=1.4}
    const pair=bonds.find((b,j)=>(b.a===i||b.b===i)&&this.paired(j)&&level[i]===1)
    this.emit('power',p,ICE,0,1,{word:pair?'联动 · '+pair.name:modules[i].name+'  已装配'})
    p.inv=Math.max(p.inv,.46)
    this.level=upgradeIds.reduce((sum,id)=>sum+level[id],1)
    this.offered=[];this.state='active'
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
  private pickUp(dt:number){
    const p=this.p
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
        if(this.levels[9]&&this.salvage%20===0)this.heal(4*this.levels[9])
        this.emit('collect',p,ICE)
        s.value=0
      }
    }
    this.scrap=this.scrap.filter(s=>s.value>0)
    // Let committed actions land. A fully captured crate stays ready even
    // if the dash or lunge carries the player out of its circle.
    const canChoose=!this.swingLeft&&!p.dash&&!this.charge&&this.ultLife<=0
    for(const box of this.caches){
      box.t+=dt
      if(box.t<1)continue
      if(box.guarded&&dist(box,p)<562)this.moor(box)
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
        this.heal(22);this.scrap.forEach(s=>s.pull=true)
        this.caches=this.caches.filter(b=>b!==box)
        this.emit('loot',p,AMBER)
        this.state='cargo';this.roll(true);return
      }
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
  private gearTick(dt:number){
    const [,,,jet,blade,rockets,,cold]=this.levels,p=this.p
    this.missileCD-=dt;this.shockCD-=dt;this.cryoCD-=dt;this.petCD-=dt
    if(p.dash===0&&this.returning){
      this.returning=false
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
    if(!this.pressure||this.time<this.nextSurge)return
    if(this.pressure===1&&!this.enraged)return
    if(!b&&this.time>=finale-2)return
    if(!this.surge){
      this.surge=b?this.enraged?4:3:2
      this.emit('notice',this.p,PINK,0,1,{word:'追潮  /  持续移动避开落点'})
    }
    this.mark(cp(this.p),this.surge%2?86:72,.89,6)
    this.surge--
    this.nextSurge=this.time+(this.surge>0?.43:!b?7.4:this.pressure===2?5.4:7.6)
  }
  private direct(dt:number){
    const t=this.time,phase=Math.min(3,Math.floor(t/45))
    if(phase>this.wave){
      this.wave=phase;this.scrap.forEach(s=>s.pull=true)
      if(phase<3)this.emit('notice',this.p,ICE,0,1,{word:'第 '+(phase+1)+' 波  /  '+names[phase]})
    }
    if(this.elite<2&&t>24+this.elite*51){
      this.chooseSpawn(7,this.elite?PI*.92:PI*.1,470)
      this.elite++
      this.emit('notice',this.p,'#ea93d7',0,1,{word:'渊母浮现  /  击破强化战技'})
    }
    if(t>=finale&&!this.bossAlert){
      this.bossAlert=true;this.surge=0;this.nextSurge=t+3.8
      this.heat(40)
      this.chooseSpawn(4,this.p.x>0?PI:0,424)
      this.emit('boss',this.p,PINK,0,1,{word:'吞城者  /  折返穿身破甲'})
      this.heal(32)
    }
    if(this.nextCache<3&&t>16+this.nextCache*45){
      // A run follows three different compass bearings. The route is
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
    if(this.formation<3&&t>32+45*this.formation){
      this.formation++;this.lead=this.p.velocity.x>35?1:this.p.velocity.x< -35?-1:this.formation%2?1:-1
      this.queue=11+4*phase
      this.emit('notice',this.p,PINK,0,1,{word:this.lead>0?'右侧  /  猎群奔袭':'左侧  /  猎群奔袭'})
    }
    // Rushes alternate flanks and leave a short opening to fetch a crate.
    if(phase<3&&this.swarm<9&&t>9+this.swarm*14.7){
      const side=Math.abs(this.p.velocity.x)>146?Math.sign(this.p.velocity.x):this.swarm%2?1:-1
      const depth=1+phase,rows=7+phase
      for(let i=0;i<rows*depth&&this.foes.length<90;i++){
        const col=Math.floor(i/rows),j=i%rows
        const x=this.p.x+side*(473+col*66+(j%2)*43)
        const y=this.p.y+(j-(rows-1)/2)*83+(this.rand()-.5)*52
        const point=limit({x,y},27)
        const sac=col===0&&j===Math.floor(rows/2)
        const mob=this.spawn(point.x,point.y,sac?8:0)
        if(sac&&this.swarm===0)this.emit('notice',mob,'#9ff3d2',0,1,{word:'斩飞橙色爆潮囊  /  撞入敌群引爆'})
        mob.speed*=1.32
      }
      this.swarm++
    }
    this.nextSpawn-=dt
    if(this.nextSpawn<=0&&this.foes.length<100){
      const d=this.rand()
      if(this.queue>0){
        this.queue--
        const point=limit({x:this.p.x+this.lead*(625+this.rand()*110),y:this.p.y+(this.queue%7-3)*119},29)
        this.spawn(point.x,point.y,this.queue%3===0?1:0)
        this.nextSpawn=.112;return
      }
      const rate=(phase===3?2.12:2.44+t*.033)*(1+.085*this.pressure)
      this.nextSpawn+=(.78+.44*this.rand())/rate
      const kind=d<.53?(d<.038&&t>17?8:0):d<.70?1:d<.78&&t>11?5:d<.86&&t>16?6:d<.944&&t>13?2:t>23?3:0
      const v=this.p.velocity
      const chase=Math.hypot(v.x,v.y)>246&&this.rand()<.55
      this.chooseSpawn(kind,chase?Math.atan2(v.y,v.x)+(this.rand()-.5)*1.44:this.rand()*TAU,456+this.rand()*196)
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
    // Despawn only distant off-screen pursuers. No score or scrap is awarded.
    this.foes=this.foes.filter(e=>{
      if(e.mooring||e.kind===4||dist(this.p,e)<1370)return true
      if(e.kind===7){
        Object.assign(e,limit(at(this.p,dir(e,this.p),635),50))
        e.spawn=0;e.wind=0;e.lock=1.1
        return true
      }
      this.nextBlade.delete(e.id);return false
    })
    if(this.tour){
      this.p.charges=Math.min(2,this.p.charges+dt*.94)
      if(!this.ultLife)this.p.heat=Math.min(100,this.p.heat+dt*30)
      if(!this.p.dash)this.returning=false
      return
    }
    if(this.p.hp<=0){this.state='dead';this.emit('lost',this.p,PINK);return}
    if(this.boss&&this.boss.hp<=0){
      this.state='clear'
      const body=this.wrecks.find(d=>d.kind===4||d.kind===9)
      this.emit('win',this.boss,ICE,body?.direction??this.p.angle,182,{heavy:true})
      return
    }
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
    this.gearTick(dt)
    this.pursuingSurge()
    this.direct(dt)
    this.pickUp(dt)
  }
}
