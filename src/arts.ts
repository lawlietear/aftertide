import type {Combat} from './combat.ts'
import {at,clamp,cos,cp,dir,dist,normAngle,PI,sin,type Action,type Foe,type P} from './shared.ts'

export const arts=[
  {name:'飞燕',seal:'五刃齐发',color:'#a8f2ff',cooldown:6.4,tip:'向前掷出三刃，收刀时追随你的走位并切掉沿途敌弹。',
    upgrade:'疾返 · 去程也能切弹，回刃加宽。'},
  {name:'胧镜',seal:'招架后反击四周',color:'#ffe4a2',cooldown:7.4,tip:'短暂招架一次来袭，迎击近敌或沿原路线反射敌弹。成功缩短冷却。',
    upgrade:'破镜 · 招架窗口延长，近身反击加宽，反射扩为三束。'},
  {name:'霜庭',seal:'脚下追加冰域',color:'#a8d3ff',cooldown:8.5,tip:'在瞄准方向建立冰域，迟滞敌人，连续三次破冰。',
    upgrade:'长霜 · 冰域更大，多一次破裂，离开冰域仍短暂减速。'},
  {name:'雷织',seal:'回击首个目标',color:'#e7b6ff',cooldown:6.8,tip:'向前扇面找寻落雷点，再向相邻敌人跳跃。独中首领时伤害提高。',
    upgrade:'贯雷 · 电弧可多跳两次，跳跃距离提高。'},
  {name:'残照',seal:'每刀复演两次',color:'#ff9cae',cooldown:9,tip:'留下一道剑影，短时间内从原地复演接下来三次手动斩击。',
    upgrade:'叠影 · 多复演一次，剑影的满蓄拔刀也能切弹。'}
] as const
export type ArtId=0|1|2|3|4
type BladeAct='cut'|'rise'|'split'|'iai'|'skate'
export type ArtCueKind='blade'|'guard'|'counter'|'bolt'|'frost'|'shard'|'link'|'shade'|'copy'
export interface ArtCue{
  kind:ArtCueKind;age:number;life:number;start:P;end?:P;radius:number;angle:number
  color:string;rank:number;sealed?:boolean;returning?:boolean;action?:Action;value?:number
}
interface Flight{
  cue:ArtCue
  point:P
  forward:P
  hit:Set<number>
  returnHit?:Set<number>
  power:number
}
interface Frost{
  cue:ArtCue
  pulse:number
}
interface Copy{
  at:number;point:P;angle:number;action:BladeAct;power:number;rank:number
}

function segment(p:P,a:P,b:P){
  const x=b.x-a.x,y=b.y-a.y
  const t=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1))
  return Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y)
}
const ready=(e:Foe)=>e.hp>0&&e.spawn>=.2
function sector(p:P,q:P,a:number,r:number,spread:number,body=0){
  const d=dist(p,q)
  return d<=r+body&&Math.abs(normAngle(dir(p,q)-a))<=spread+Math.asin(Math.min(1,body/Math.max(1,d)))
}
function corridor(p:P,a:P,b:P,angle:number,width:number,r:number){
  const d=(p.x-a.x)*cos(angle)+(p.y-a.y)*sin(angle)
  return d>=-r&&d<=dist(a,b)+r&&segment(p,a,b)<=width+r
}

// These values also drive the touch previews. Picking a route reads
// the current enemies without consuming a cast or a random number.
export const flightRange=354,frostDistance=231,echoRadius=106
export const frostRadius=(rank:number)=>rank?159:135
export const fanOffsets=(sealed:boolean)=>sealed?[-.48,-.24,0,.24,.48]:[-.24,0,.24]
export const stormRange=304,stormSpread=.87
export function lightningRoute(g:Combat,angle:number,rank:number){
  const p=g.p
  const score=(e:Foe)=>dist(p,e)+75*Math.abs(normAngle(dir(p,e)-angle))
  let best=Infinity,first:Foe|undefined
  for(const e of g.foes){
    if(!ready(e)||!sector(p,e,angle,stormRange,stormSpread,e.radius))continue
    const v=score(e)
    if(v<best){best=v;first=e}
  }
  if(!first)return []
  const route=[first],seen=new Set([first.id]),hopRange=rank?245:202
  while(route.length<(rank?6:4)){
    const from=route[route.length-1]
    const to=g.nearest(from,hopRange,seen)
    if(!to)break
    route.push(to);seen.add(to.id)
  }
  return route
}

export class ArtKit{
  readonly id:ArtId
  rank:number
  cd=0
  visuals:ArtCue[]=[]
  private flights:Flight[]=[]
  private guard?:ArtCue
  private fields:Frost[]=[]
  private shade?:ArtCue
  private copies:Copy[]=[]
  constructor(id:ArtId,rank=0){this.id=id;this.rank=rank}
  get canCast(){return this.cd<=0}
  private cue(kind:ArtCueKind,start:P,angle:number,radius:number,life:number,end?:P,rank=this.rank){
    const e:ArtCue={kind,age:0,life,start:cp(start),angle,radius,color:arts[this.id].color,rank}
    if(end)e.end=cp(end)
    this.visuals.push(e)
    return e
  }
  private dismiss(e:ArtCue){e.life=e.age}
  cast(g:Combat,angle:number,sealed=false){
    if(!this.canCast||g.p.hp<=0)return false
    this.cd=arts[this.id].cooldown
    const p=g.p,rank=this.rank
    if(this.id===0){
      const hit=new Set<number>(),returnHit=new Set<number>()
      for(const offset of fanOffsets(sealed)){
        const a=angle+offset
        const cue=this.cue('blade',p,a,22,1.32,p)
        this.flights.push({cue,point:cp(p),forward:at(p,a,flightRange),hit,returnHit,power:56})
      }
    }else if(this.id===1){
      this.guard=this.cue('guard',p,angle,53,rank?.37:.27)
      this.guard.sealed=sealed
    }else if(this.id===2){
      const zone=(center:P,r:number)=>this.fields.push({cue:this.cue('frost',center,angle,r,rank?2.31:1.77),pulse:0})
      zone(at(p,angle,frostDistance),frostRadius(rank))
      if(sealed)zone(p,echoRadius)
    }else if(this.id===3){
      this.lightning(g,angle,sealed)
    }else{
      this.shade=this.cue('shade',p,angle,32,rank?5.1:4.25)
      this.shade.value=rank?4:3
      this.shade.sealed=sealed
    }
    return true
  }
  private cutShots(g:Combat,collide:(p:P,r:number)=>boolean){
    g.shots=g.shots.filter(b=>{
      if(!collide(b,b.r))return true
      g.emit('spark',b,arts[this.id].color,b.angle,14,{source:'art'})
      return false
    })
  }
  private fly(g:Combat,b:Flight,dt:number){
    const cue=b.cue,point=b.point
    const target=cue.returning?g.p:b.forward
    const angle=dir(point,target),before=cp(point),gap=dist(point,target)
    const travel=Math.min(gap,dt*(cue.returning?1240:b.returnHit?1040:1540))
    point.x+=cos(angle)*travel;point.y+=sin(angle)*travel
    cue.start=before;cue.end=cp(point);cue.angle=angle
    const touched=(p:P,r:number)=>segment(p,before,point)<=r+cue.radius
    const hit=cue.returning?b.returnHit!:b.hit
    const targets=g.foes.filter(e=>ready(e)&&!hit.has(e.id)&&touched(e,e.radius))
    if(b.returnHit){
      for(const e of targets){
        hit.add(e.id)
        g.strike(e,cue.returning?71:b.power,angle,cue.color,.84,'art')
      }
      if(cue.returning||cue.rank)this.cutShots(g,touched)
      if(travel<gap)return true
      if(!cue.returning){
        cue.returning=true
        cue.radius=cue.rank?30:22
        return true
      }
    }else{
      const first=targets.reduce<Foe|undefined>((nearest,e)=>
        !nearest||dist(before,e)-e.radius<dist(before,nearest)-nearest.radius?e:nearest,undefined)
      if(first){
        hit.add(first.id)
        g.strike(first,b.power,angle,cue.color,1.16,'mirror')
      }else if(travel<gap)return true
    }
    this.dismiss(cue)
    return false
  }
  onHarm(g:Combat,_kind:number,from:P,rate=1){
    const guard=this.guard,p=g.p
    if(!guard||guard.age>=guard.life||p.inv>0||p.dash>0||p.hp<=0)return false
    this.guard=undefined
    this.dismiss(guard)
    this.cd=Math.min(this.cd,5.65*rate)
    p.inv=Math.max(p.inv,.18)
    g.heat(7)
    g.stop(.067)
    const missile=g.shots.find(b=>b===from)
    const angle=missile?missile.angle+PI:dist(p,from)>1?dir(p,from):guard.angle
    const rank=guard.rank
    this.cue('counter',p,angle,missile&&!guard.sealed?67:191,.36,undefined,rank)
    if(missile){
      const hit=new Set<number>()
      for(const offset of rank?[0,-.26,.26]:[0]){
        const a=angle+offset
        const cue=this.cue('bolt',from,a,13,.43,from,rank)
        this.flights.push({cue,point:cp(from),forward:at(from,a,545),hit,power:offset?75:132})
      }
    }
    if(!missile||guard.sealed){
      for(const e of g.foes){
        if(!ready(e)||!sector(p,e,angle,191,guard.sealed?PI:rank?1.40:1.02,e.radius))continue
        if(e.kind!==4){e.stun=Math.max(e.stun,.28);e.progress=e.wind=0}
        g.strike(e,e===from?127:88,dir(p,e),guard.color,1.5,'mirror')
      }
    }
    return true
  }
  private chill(g:Combat,zone:Frost){
    const e=zone.cue,center=e.start
    const timing=e.rank?[.24,.76,1.29,1.94]:[.26,.81,1.41]
    const targets=g.foes.filter(f=>ready(f)&&dist(center,f)<=e.radius+f.radius)
    for(const f of targets)if(f.kind!==4)f.slow=Math.max(f.slow,e.rank?.51:.15)
    while(zone.pulse<timing.length&&e.age>=timing[zone.pulse]){
      const i=zone.pulse++
      const hit=this.cue('shard',center,e.angle,e.radius,.38,undefined,e.rank)
      hit.value=i+1
      for(const f of targets)g.strike(f,[29,36,51,57][i],dir(center,f),e.color,.51,'frost')
    }
  }
  private lightning(g:Combat,angle:number,sealed:boolean){
    const p=g.p,rank=this.rank
    const route=lightningRoute(g,angle,rank),first=route[0]
    const color=arts[this.id].color
    if(!first){this.cue('link',p,angle,9,.21,at(p,angle,128));return}
    route.forEach((e,i)=>{
      const from=i?route[i-1]:p,a=dir(from,e)
      const beam=this.cue('link',from,a,i?13:19,.30+i*.028,e)
      beam.value=i
      if(e.kind!==4)e.stun=Math.max(e.stun,.13)
      g.strike(e,route.length===1&&e.kind===4?(rank?242:207):Math.max(39,107-i*17),a,color,.64,'weave')
    })
    if(sealed&&first.hp>0){
      const last=route.at(-1)!
      const from=last===first?at(first,angle+PI/2,126):last
      this.cue('link',from,dir(from,first),17,.47,first).value=route.length
      g.strike(first,83,angle,color,.46,'weave')
    }
    g.stop(.050)
  }
  onBlade(g:Combat,action:Action,_hits:number){
    const shade=this.shade
    if(!shade||shade.age>=shade.life||!shade.value||g.p.hp<=0)return
    if(action!=='cut'&&action!=='rise'&&action!=='split'&&action!=='iai'&&action!=='skate')return
    const angle=g.p.angle
    const copy={at:g.time+.11,point:cp(shade.start),angle,action,power:g.power,rank:shade.rank}
    this.copies.push(copy)
    if(shade.sealed)this.copies.push({...copy,at:g.time+.29})
    shade.angle=angle
    shade.value--
    if(!shade.value)shade.life=Math.min(shade.life,shade.age+(shade.sealed?.48:.30))
  }
  private echo(g:Combat,echo:Copy){
    const {point,angle,action,power,rank}=echo,draw=action==='iai',spin=action==='split'
    const line=draw||action==='skate'
    const reach=draw?174+power*161:action==='skate'?168:spin?171:156
    const width=draw?31+33*power:40,end=at(point,angle,reach)
    const cue=this.cue('copy',point,angle,line?width:reach,.34,line?end:undefined,rank)
    cue.action=action
    cue.value=draw?power:undefined
    const color=cue.color
    for(const e of g.foes){
      if(!ready(e))continue
      if(line?!corridor(e,point,end,angle,width,e.radius):!sector(point,e,angle,reach,spin?PI:.94,e.radius))continue
      g.strike(e,draw?39+power*66:spin?68:action==='skate'?62:41,dir(point,e),color,.87,'afterimage')
    }
    if(rank&&draw&&power===1)this.cutShots(g,(p,r)=>corridor(p,point,end,angle,width,r))
  }
  step(g:Combat,dt:number){
    if(g.p.hp<=0)return
    this.cd=Math.max(0,this.cd-dt)
    for(const e of this.visuals)e.age+=dt
    if(this.guard){
      if(this.guard.age>=this.guard.life)this.guard=undefined
      else this.guard.start=cp(g.p)
    }
    if(this.fields.length)this.fields=this.fields.filter(zone=>{
      if(zone.cue.age>=zone.cue.life)return false
      this.chill(g,zone)
      return true
    })
    if(this.shade&&this.shade.age>=this.shade.life)this.shade=undefined
    this.flights=this.flights.filter(b=>b.cue.age<b.cue.life&&this.fly(g,b,dt))
    this.copies=this.copies.filter(e=>{
      if(g.time+dt<e.at)return true
      this.echo(g,e)
      return false
    })
    this.visuals=this.visuals.filter(e=>e.age<e.life)
  }
}
