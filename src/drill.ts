import {Run,type Loadout} from './run.ts'
import {branches,isFinisher} from './odachi.ts'
import {arts} from './arts.ts'
import {at,PI} from './shared.ts'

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
