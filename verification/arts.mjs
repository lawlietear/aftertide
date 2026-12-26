import assert from 'node:assert/strict'
import {ArtKit,arts} from '../src/arts.ts'
import {Combat,noInput} from '../src/combat.ts'

const tick=1/120
class Arena extends Combat{
  constructor(id,rank=0){
    super(601)
    this.rand=()=>.5
    this.kit=new ArtKit(id,rank)
  }
  harm(power,kind,where){
    if(!this.kit.onHarm(this,kind,where))super.harm(power,kind,where)
  }
  bladeContact(action,hits){this.kit.onBlade(this,action,hits)}
  target(x,y,kind=0,hp=600){
    const e=this.spawn(x,y,kind,true)
    e.hp=e.max=hp;e.speed=0;e.lock=30
    return e
  }
  bullet(x,y,angle=Math.PI,speed=0){
    const b={x,y,angle,speed,r:6,kind:2,life:5}
    this.shots.push(b)
    return b
  }
  advance(seconds,input={}){
    for(let i=0;i<Math.round(seconds/tick);i++){
      this.kit.step(this,tick)
      super.update(tick,{...noInput(),aim:input.aim,...(!i?input:{})})
    }
  }
  contacts(source,e){
    return this.cues.filter(c=>c.name==='hit'&&c.source===source&&(!e||e.id===c.targetId))
  }
}

for(const id of arts.keys()){
  const g=new Arena(id)
  g.target(70,10)
  g.advance(1.2)
  assert.equal(g.total,0,arts[id].name)
  assert.equal(g.kit.visuals.length,0)
  assert(g.kit.canCast)
  assert(g.kit.cast(g,0))
  assert.equal(g.kit.cd,arts[id].cooldown)
  assert(!g.kit.canCast&&!g.kit.cast(g,0))
  g.advance(arts[id].cooldown+.04)
  assert(g.kit.canCast)
  assert.equal(g.kit.visuals.length,0)
}
console.log('五种战技均需主动施放，冷却期间无法重放，特效会自然结束')

const swallow=new Arena(0)
const mark=swallow.target(171,0)
const pellet=swallow.bullet(176,0)
swallow.kit.cast(swallow,0)
swallow.advance(.26)
assert.equal(swallow.contacts('art',mark).length,1)
assert(swallow.shots.includes(pellet))
assert.equal(swallow.kit.visuals.filter(e=>e.kind==='blade').length,3)
swallow.advance(.51)
assert.equal(swallow.contacts('art',mark).length,2)
assert(!swallow.shots.includes(pellet))
assert(!swallow.kit.visuals.some(e=>e.kind==='blade'))
const guided=new Arena(0)
const hook=guided.target(173,92)
guided.kit.cast(guided,0)
guided.advance(.30)
assert.equal(guided.contacts('art',hook).length,0)
guided.p.y=143
guided.advance(.58)
assert.equal(guided.contacts('art',hook).length,1)
const enhancedSwallow=new Arena(0,1)
const outgoing=enhancedSwallow.bullet(170,0)
enhancedSwallow.kit.cast(enhancedSwallow,0)
enhancedSwallow.advance(.25)
assert(!enhancedSwallow.shots.includes(outgoing))
console.log('飞燕每段至多命中同一目标一次，回程随玩家并切弹，强化去程也切弹')

function reflected(rank){
  const g=new Arena(1,rank)
  const center=g.target(232,0),wing=g.target(218,58)
  g.bullet(49,0,Math.PI,185)
  g.kit.cast(g,0)
  g.advance(.56)
  assert.equal(g.p.hp,g.p.max)
  assert.equal(g.contacts('mirror',center).length,1)
  assert.equal(g.contacts('mirror',wing).length,rank)
  assert(g.kit.cd<5.65)
}
reflected(0)
reflected(1)
const ward=new Arena(1)
const attacker=ward.target(45,0)
attacker.wind=.025
ward.kit.cast(ward,0)
ward.advance(.12)
assert.equal(ward.p.hp,ward.p.max)
assert.equal(ward.contacts('mirror',attacker).length,1)
ward.advance(.45)
ward.p.inv=0;attacker.x=45;attacker.wind=.025
ward.advance(.08)
assert.equal(ward.p.hp,ward.p.max-7)
const emptyWard=new Arena(1)
emptyWard.kit.cast(emptyWard,0)
emptyWard.advance(.32)
emptyWard.bullet(27,0,Math.PI,185)
emptyWard.advance(.10)
assert.equal(emptyWard.p.hp,emptyWard.p.max-10)
assert(emptyWard.kit.cd>6.9)
const longWard=new Arena(1,1)
longWard.kit.cast(longWard,0)
longWard.advance(.32)
longWard.bullet(27,0,Math.PI,185)
longWard.advance(.10)
assert.equal(longWard.p.hp,longWard.p.max)
console.log('胧镜实际挡住近身和弹丸，反射还击，失败仍冷却，强化扩大时机与回射范围')

for(const rank of [0,1]){
  const g=new Arena(2,rank)
  const center=g.target(237,0),edge=g.target(231,164),outside=g.target(231,-218)
  const escaping=g.target(168,-69)
  g.kit.cast(g,0)
  g.advance(.15)
  assert(center.slow>0&&escaping.slow>0)
  assert.equal(g.contacts('frost').length,0)
  escaping.x=-40
  g.advance(.22)
  assert.equal(escaping.slow>0,!!rank)
  g.advance(2.2)
  assert.equal(g.contacts('frost',center).length,rank?4:3)
  assert.equal(g.contacts('frost',edge).length>0,!!rank)
  assert.equal(g.contacts('frost',outside).length,0)
}
console.log('霜庭命中范围、延迟破裂次数与强化离场减速符合规则')

for(const rank of [0,1]){
  const g=new Arena(3,rank)
  const line=Array.from({length:6},(_,i)=>g.target(181+159*i,0))
  const behind=g.target(-120,0)
  g.kit.cast(g,0)
  assert.equal(g.contacts('weave').length,rank?6:4)
  assert.equal(g.contacts('weave',behind).length,0)
  assert.equal(g.contacts('weave',line[0]).length,1)
  assert.equal(g.contacts('weave',line[5]).length,rank)
  const solo=new Arena(3,rank)
  const boss=solo.target(250,0,4,3000)
  solo.kit.cast(solo,0)
  assert.equal(solo.contacts('weave',boss).length,1)
  assert.equal(boss.max-boss.hp,rank?242:207)
}
const wrongAim=new Arena(3)
wrongAim.target(130,0)
wrongAim.kit.cast(wrongAim,Math.PI)
assert.equal(wrongAim.total,0)
console.log('雷织按方向选首目标，连锁有限且不重复打同一目标，孤立首领仍有有效伤害')

for(const rank of [0,1]){
  const g=new Arena(4,rank)
  const mark=g.target(109,0)
  g.kit.cast(g,0)
  g.p.x=440
  g.advance(.4)
  assert.equal(g.total,0)
  for(let i=0;i<5;i++)g.advance(.43,{attack:true,aim:0})
  assert.equal(g.attacks,5)
  assert.equal(g.contacts('main',mark).length,0)
  assert.equal(g.contacts('afterimage',mark).length,rank?4:3)
  g.advance(3)
  assert.equal(g.contacts('afterimage',mark).length,rank?4:3)
  const draw=new Arena(4,rank)
  draw.kit.cast(draw,0)
  draw.p.x=430
  const pellet=draw.bullet(297,23)
  draw.advance(.60,{load:true,aim:0})
  assert.equal(draw.charge,1)
  draw.advance(.37,{release:true,aim:0})
  assert.equal(draw.shots.includes(pellet),!rank)
  assert(draw.kit.visuals.some(e=>e.kind==='copy'&&e.action==='iai'))
}
console.log('残照只有玩家实际挥刀后才在原位置复演，受次数限制，强化满蓄复演可切弹')
