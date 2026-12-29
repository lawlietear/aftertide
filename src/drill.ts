import {Run,type Loadout} from './run.ts'
import {foeDefs} from './combat.ts'
import {branches,isFinisher} from './odachi.ts'
import {arts} from './arts.ts'
import {at,PI,cp,type Foe,type P} from './shared.ts'

// A lesson is a fresh, non-scoring tour. Only the starting positions and
// target orders differ. Contact, step windows and seals use the normal Run.
export class Drill extends Run{
  constructor(loadout:Loadout,index:number,vertical:boolean){
    super(Date.now()>>>0,true,loadout)
    this.tryBranch(index)
    this.p.angle=vertical?-PI/2:0
    const line=[[116,254],[210,345],[164,457,577]][this.move.school]
    // Stagger across the cutting line to keep the two backlit silhouettes
    // apart, especially under the foreshortened view up a narrow street.
    for(const [i,distance] of line.entries()){
      const point=at(this.p,this.p.angle,distance)
      const offset=(i%2?-1:1)*(vertical?54:19)
      const target=this.spawn(point.x+(vertical?offset:0),point.y+(vertical?0:offset),3,true)
      target.speed=0
      target.max*=5
      target.hp=target.max
    }
  }
  protected extra(dt:number){
    super.extra(dt)
    // Undertow resets the stagger timer. Keep training machines inert
    // even when pulled into melee range, retaining recoil and hit poses.
    for(const target of this.foes)target.lock=Infinity
  }
  get move(){return branches[this.testBranch]}
  get progressStep(){
    if(this.sealsUsed)return 3
    if(this.sealed)return 2
    if(this.followup||this.anchor?.tether||this.whiteFire===1||isFinisher(this.p.action)||
       this.p.action==='iai'&&this.solar||this.tethered)return 1
    return 0
  }
  instruction(touch:boolean){
    const again=touch?'点重练本式':'按 F 重练'
    if(this.sealsUsed)return touch?'连携完成　·　点更换招式试下一招':'连携完成　·　F 重练　·　B 换招'
    if(this.sealed){
      const slot=this.kits.findIndex(k=>k.canCast)
      if(slot<0)return '刀印就绪　·　等战技冷却结束'
      const a=arts[this.kits[slot].id]
      return '刀印就绪　·　'+(touch?'点':slot?'按 C 施放':'按 R 施放')+a.name+'　·　'+a.seal
    }
    if(!this.foes.length)return '靶机已离场　·　'+again
    const cut=touch?'点连斩':'按 J 或点左键'
    if(this.followup)return '追击 '+this.move.name+'　·　'+cut
    if(this.anchor?.tether)return '滑斩命中　·　'+(touch?'点折返':'按 Shift 折返')
    if(this.whiteFire===1)return '白焰已亮　·　松开拔刀'
    if(this.progressStep)return this.move.name+'　·　命中靶机蓄刀印'
    if(this.finishes&&!this.swingLeft&&!this.p.dash&&!this.charge)return '进化技未命中　·　'+again
    if(this.move.school===0){
      if(this.time-this.lastStrike<=1.05&&this.combo===2)return '上挑后接回旋　·　'+cut
      return touch?'朝靶机连续点三次连斩':'朝靶机连按三次 J 或左键'
    }
    if(this.move.school===1){
      const sun=this.move.move==='sun'
      if(this.charge===1)return sun?'金光已亮　·　继续按到白焰':'金光已亮　·　松开拔刀'
      if(this.p.action==='iai'&&this.power===1&&!this.strikeDone)return '金光已亮　·　松开拔刀'
      return (touch?'长按拔刀':'按住 K 或右键')+(sun?'　·　越过金光蓄到白焰':'　·　等刀镡亮起金光')
    }
    if(this.p.dash||this.slideReady||this.p.action==='skate'&&!this.strikeDone)return '滑步斩　·　'+cut
    if(this.anchor)return '错过滑斩　·　'+(touch?'点折返回到原位':'按 Shift 回到原位')
    return touch?'朝靶机点冲刺　·　立即接连斩':'朝靶机按空格　·　立即接 J 或左键'
  }
}

const tactics=[
  '等虫群聚拢，回旋扫开', '横移脱离红线，追击落点', '用逆潮消去三连弹',
  '绕开重砸，蓄力拔刀', '折返穿身破甲，半血后绕背', '横移躲光束，上挑打断',
  '避开合螯，绕向背后', '进入青色内圈，避开触腕', '迎面出刀，把刺囊击飞',
  '冲刺切断青缆，或站进黄圈', '走双束间隙，下一发躲正中', '横移脱离四个连续落点',
  '先斩水母，阻止绿环治疗', '绕背或蓄满拔刀，重击后追斩', '紫环收紧时，离开回弹路径'
]

// Short, non-scoring encounters reuse real attacks, including the return
// flight of scales and eruptions that can outlive the monster.
export class Duel extends Run{
  target:Foe
  injuries=0
  constructor(loadout:Loadout,kind:number,vertical:boolean){
    super(Date.now()>>>0,true,loadout)
    const a=this.p.angle=vertical?-PI/2:0
    const ahead=(d:number,side=0)=>at(at(this.p,a,d),a+PI/2,side)
    const add=(d:number,side=0,k=kind)=>{
      const q=ahead(d,side)
      return this.spawn(q.x,q.y,k,true)
    }
    const opponent=this.target=kind===9?add(150,-128):add(kind===4||kind===10?286:kind===13?163:219)
    opponent.lock=.74
    if(kind===0){add(253,66);add(253,-66)}
    if(kind===4)opponent.max=opponent.hp=2800
    if(kind===9){
      const box=ahead(150,128)
      opponent.mooring=cp(box);opponent.angle=a+PI/2
      this.caches.push({...box,guard:opponent,capture:0,t:1})
    }
    if(kind===12){
      const ally=add(210,-96,3)
      ally.hp=48
    }
  }
  harm(n:number,k:number,p:P){
    const before=this.p.hurt
    super.harm(n,k,p)
    if(this.p.hurt>before)this.injuries++
  }
  protected extra(dt:number){
    super.extra(dt)
    if(this.boss&&this.boss.hp<=0){
      this.boss=null;this.shots.length=this.marks.length=0
    }else if(this.boss)this.bossPhase(dt)
    if(this.caches.length)this.recoverCache(dt,!this.p.dash&&!this.swingLeft&&!this.charge&&this.ultLife<=0)
  }
  get subject(){return foeDefs[this.target.kind].name}
  get cleared(){
    return !this.foes.length&&!this.shots.length&&!this.marks.length&&!this.urchins.length&&!this.caches.length
  }
  instruction(touch:boolean){
    if(this.cleared)return (this.injuries?'受击 '+this.injuries+' 次':'无伤完成')+(touch?'　·　点重练再战':'　·　F 重练　·　B 换敌')
    if(this.target.kind===9&&!this.caches.length)return '黑匣已回收　·　击破绞索螺'
    if(this.target.kind===12&&this.target.hp<=0)return '治疗已中止　·　追击碎路工'
    if(!this.foes.length&&!this.caches.length)return '留意余波，继续躲避'
    return tactics[this.target.kind]
  }
}
