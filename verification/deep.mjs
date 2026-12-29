import assert from 'node:assert/strict'
import {block} from '../src/blocks.ts'
import {burstRadius,foeDefs,inRift,noInput,rupture} from '../src/combat.ts'
import {dashDuration} from '../src/footwork.ts'
import {branches} from '../src/odachi.ts'
import {readRefuge} from '../src/refuge.ts'
import {bossAt,oathTimes,Run} from '../src/run.ts'
import {at,cp,dist,PI} from '../src/shared.ts'

const dt=1/120,dashTicks=Math.ceil(dashDuration/dt)
const events=(g,name,source)=>g.cues.filter(e=>e.name===name&&(!source||e.source===source))
const hits=(g,e,source)=>events(g,'hit',source).filter(c=>c.targetId===e.id)
function arena(pressure=0,branch,pair=[0,3]){
  const refuge=readRefuge({achievements:pressure?['clear']:[],highestClear:pressure===2?1:0})
  const g=new Run(601,!!branch,{pair,pressure,refuge})
  g.foes=[]
  g.rand=()=>.5
  if(branch)g.tryBranch(branches.findIndex(e=>e.move===branch))
  return g
}
function step(g,n,input={}){
  const {x=0,y=0,aim, ...press}=input
  for(let i=0;i<n;i++)g.update(dt,{...noInput(),x,y,aim,...(!i?press:{})})
}
function until(g,check,n=180,input={}){
  for(let i=0;i<n&&!check();i++)step(g,1,input)
  assert(check(),'条件未在模拟时限内达成')
}
function peg(g,x,y,kind,hp){
  const e=g.spawn(x,y,kind,true)
  e.speed=0;e.lock=30
  if(hp!==undefined)e.hp=e.max=hp
  return e
}

for(const [pressure,damage] of [14,17,21].entries()){
  const g=arena(pressure),sac=peg(g,102,0,8),near=peg(g,83,79,3)
  sac.lock=0
  step(g,1)
  assert.equal(sac.intent,11)
  assert.equal(sac.wind,.93)
  step(g,95)
  assert.equal(g.p.hp,g.p.max)
  assert.equal(events(g,'burst').length,0)
  until(g,()=>events(g,'burst','foe').length===1,24)
  assert.equal(g.p.max-g.p.hp,damage)
  assert.equal(g.lastHarm,foeDefs[8].name)
  assert.equal(near.hp,near.max)
  assert.equal(g.kills,0)
  assert.equal(g.rebounds,0)
  assert.equal(g.scrap.length,0)
  assert(!g.discoveries.has(8))
}
console.log('敌方爆潮囊有近身预警，自爆只伤玩家且不计击破，三档伤害 14/17/21')

const crowd=arena(),sac=peg(crowd,92,0,8),contact=peg(crowd,247,0,0)
const splash=peg(crowd,268,99,0),outside=peg(crowd,427,121,3)
step(crowd,1,{attack:true,aim:0})
until(crowd,()=>crowd.urchins.length===1,34)
assert.equal(crowd.kills,1)
assert.equal(crowd.rebounds,1)
assert.equal(crowd.urchins[0].speed,969)
assert.deepEqual(hits(crowd,sac,'main').map(c=>c.value),[39])
const launchTime=crowd.time
until(crowd,()=>events(crowd,'burst','urchin').length===1,64)
const collision=events(crowd,'burst','urchin')[0]
assert(crowd.time-launchTime<.36&&collision.x>175&&collision.x<contact.x)
assert.equal(collision.size,burstRadius)
assert.equal(collision.heavy,true)
assert.deepEqual(hits(crowd,contact,'urchin').map(c=>c.value),[168])
assert.deepEqual(hits(crowd,splash,'urchin').map(c=>c.value),[168])
assert.equal(outside.hp,outside.max)
assert.equal(crowd.kills,3)
assert.equal(crowd.record,3)
assert.deepEqual([...crowd.discoveries],[8,0])
assert.equal(crowd.scrap.length,3)
assert.equal(crowd.total,sac.max+contact.max+splash.max)
assert.equal(crowd.p.hp,crowd.p.max)

const wall=arena(),island=block(0,0).islands[0]
Object.assign(wall.p,{x:island.x,y:island.y+189})
peg(wall,island.x,island.y+89,8)
step(wall,1,{attack:true,aim:-PI/2})
until(wall,()=>wall.urchins.length===1,34)
const deflected=wall.time
until(wall,()=>events(wall,'burst','urchin').length===1,32)
const wallImpact=events(wall,'burst','urchin')[0]
assert(wall.time-deflected<.25)
assert(Math.abs(wallImpact.y-island.y-island.r-12)<1e-8)
assert(Math.abs(wallImpact.x-island.x)<1e-8)

const empty=arena()
peg(empty,93,0,8)
step(empty,1,{attack:true,aim:0})
until(empty,()=>empty.urchins.length===1,34)
const fuse=empty.time
until(empty,()=>events(empty,'burst','urchin').length===1,65)
assert(Math.abs(empty.time-fuse-.52)<=2*dt)
assert.equal(empty.urchins.length,0)
assert(events(empty,'burst','urchin')[0].x>575)
assert.equal(empty.kills,1)

const indirect=arena(0,undefined,[3,0]),still=peg(indirect,103,0,8)
step(indirect,1,{art:0,artAim:0})
assert.equal(indirect.urchins[0].speed,0)
assert.equal(indirect.rebounds,0)
const secondary=peg(indirect,185,25,0)
step(indirect,9)
assert.equal(events(indirect,'burst','urchin').length,0)
until(indirect,()=>events(indirect,'burst','urchin').length===1,10)
const staticBurst=events(indirect,'burst','urchin')[0]
assert.equal(staticBurst.x,still.x)
assert.equal(staticBurst.y,still.y)
assert.equal(staticBurst.heavy,false)
assert.equal(hits(indirect,secondary,'urchin')[0].value,89)
assert.equal(indirect.p.hp,indirect.p.max)
assert.equal(indirect.kills,2)
console.log('手动斩飞覆盖撞怪、撞墙、超时，爆炸有实伤和归属；间接击破原地延时且无玩家友伤')

const o={x:14,y:-26}
for(const facing of [0,3.04,-2.87]){
  const casts=(angle,r=200)=>inRift(at(o,facing+angle,r),o,facing)
  const {near,range,spread,offset}=rupture,eps=.0001
  assert(casts(0,near+eps)&&!casts(0,near-eps))
  assert(casts(0,range-eps)&&!casts(0,range+eps))
  for(const side of [-1,1]){
    assert(casts(side*(spread-eps))&&!casts(side*(spread+eps)))
    assert(!casts(side*(offset-spread-eps))&&casts(side*(offset-spread+eps)))
    assert(casts(side*(offset+spread-eps))&&!casts(side*(offset+spread+eps)))
  }
  assert(!casts(PI)&&!casts(PI/2)&&casts(0)&&casts(offset)&&casts(-offset))
}

function secondPhase(){
  const g=arena(),b=peg(g,158,0,4)
  b.hp=b.max*.5+5
  b.intent=1;b.wind=.64;b.stun=.75
  g.mark({x:800,y:20},18,4,5,undefined,4)
  g.mark({x:800,y:20},18,4,10,undefined,7)
  const before=cp(b)
  step(g,1,{attack:true,aim:0})
  until(g,()=>g.enraged,23)
  assert.equal(b.changed,true)
  assert.equal(g.plates,3)
  assert.equal(b.progress,0)
  assert.equal(b.wind,0)
  assert.equal(b.step,0)
  assert.equal(events(g,'morph').length,1)
  assert.deepEqual(g.marks.map(m=>m.owner),[7])
  assert.equal(hits(g,b,'main').length,1)
  assert(dist(before,b)<110)
  until(g,()=>b.intent===12&&b.wind>0)
  assert.equal(b.windMax,1.08)
  return [g,b]
}

const [stand,threat]=secondPhase()
assert(inRift(stand.p,threat,threat.angle))
until(stand,()=>events(stand,'rift').length===1,140)
assert.equal(stand.p.max-stand.p.hp,22)
assert.equal(stand.lastHarm,'裂海圣骸')
const [leave,casting]=secondPhase()
const fixedAngle=casting.angle
until(leave,()=>!inRift(leave.p,casting,fixedAngle),65,{y:1})
assert.equal(casting.angle,fixedAngle)
until(leave,()=>events(leave,'rift').length===1,140)
assert.equal(leave.p.hp,leave.p.max)

const [partial,partBoss]=secondPhase()
step(partial,72,{load:true,aim:0})
step(partial,20,{release:true,aim:0})
assert.equal(partial.plates,1)
assert(partBoss.wind>0&&events(partial,'rift').length===0)
until(partial,()=>events(partial,'rift').length===1,76)

const [interrupt,stopBoss]=secondPhase()
step(interrupt,dashTicks+2,{dash:{angle:0,steer:false}})
assert(interrupt.breachLine&&stopBoss.wind>0)
step(interrupt,dashTicks+2,{dash:{angle:PI,steer:false}})
assert.equal(interrupt.plates,0)
assert.equal(stopBoss.wind,0)
assert(stopBoss.stun>.5)
assert(interrupt.exposed>5.5)
step(interrupt,126)
assert.equal(events(interrupt,'rift').length,0)
assert.equal(events(interrupt,'morph').length,1)
console.log('裂海圣骸半血由实际刀击触发，三扇边界和预警锁角有效；留甲不停招，折返全破甲打断')

function pursuit(pressure,changed,moving=true){
  const g=arena(pressure)
  g.nextOath=oathTimes.length
  g.time=bossAt-dt/2
  step(g,1)
  const b=g.boss
  assert(b&&b.kind===4)
  assert.equal(b.max,Math.round(foeDefs[4].hp*[1,1.18,1.38][pressure]))
  b.spawn=1;b.speed=0;b.lock=60
  g.foes=[b]
  if(changed){
    g.p.x=b.x+110;g.p.y=b.y
    b.hp=b.max*.5+5
    step(g,22,{attack:true,aim:PI})
    assert(b.changed)
    g.foes=[b]
    b.lock=60
  }
  const marks=new Set(),positions=[]
  for(let i=0;i<690;i++){
    step(g,1,{y:Number(moving)})
    g.foes=[b]
    for(const m of g.marks){
      if(m.kind!==6||marks.has(m))continue
      marks.add(m)
      assert.equal(m.owner,4)
      assert.equal(m.life,.89)
      assert.equal(dist(m,g.p),0)
      positions.push(cp(m))
    }
  }
  for(let i=1;i<positions.length;i++){
    if(moving)assert(dist(positions[i-1],positions[i])>35)
    else assert.equal(dist(positions[i-1],positions[i]),0)
  }
  return {count:positions.length,damage:g.p.max-g.p.hp}
}
assert.deepEqual([0,1,2].map(p=>pursuit(p,false).count),[0,0,3])
assert.deepEqual([0,1,2].map(p=>pursuit(p,true).count),[0,4,4])
assert.deepEqual(pursuit(2,false,false),{count:3,damage:27})
assert.deepEqual(pursuit(2,false),{count:3,damage:0})
console.log('追潮按潮压与形态分配：一阶段 0/0/3 枚、二阶段 0/4/4 枚，预警落点逐次锁定')

const whiff=arena(0,'sun')
step(whiff,118,{load:true,aim:0})
step(whiff,30,{release:true,aim:0})
assert.equal(whiff.finishes,1)
assert.equal(whiff.sealed,false)
const seals=arena(0,'wheel')
step(seals,1,{art:1,artAim:PI})
peg(seals,108,0,3,8000)
for(const n of [40,37,54])step(seals,n,{attack:true,aim:0})
assert.equal(seals.followup,'wheel')
assert.equal(seals.sealed,false)
step(seals,1,{attack:true,aim:0})
until(seals,()=>seals.sealed,35)
assert.equal(events(seals,'finish').length,1)
step(seals,1,{art:1,artAim:0})
assert.equal(seals.sealed,true)
assert.equal(seals.sealsUsed,0)
step(seals,1,{art:0,artAim:0})
assert.equal(seals.sealed,false)
assert.equal(seals.kits[0].visuals.filter(e=>e.kind==='blade').length,5)
assert.equal(seals.sealsUsed,1)
step(seals,50)
assert.equal(events(seals,'finish').length,2)
assert.equal(seals.sealed,false)
seals.tryBranch(branches.findIndex(b=>b.move==='sun'))
peg(seals,seals.p.x+510,seals.p.y,3,8000)
step(seals,118,{load:true,aim:0})
step(seals,28,{release:true,aim:0})
assert.equal(seals.sealed,true)
assert.equal(seals.finishes,2)

const thread=arena(0,'tether')
step(thread,dashTicks,{dash:{angle:0,steer:false}})
peg(thread,thread.p.x+143,0,3,8000)
step(thread,35,{attack:true,aim:0})
assert(thread.anchor?.tether)
const trail=peg(thread,330,98,3,8000),end=peg(thread,-76,-132,3,8000)
step(thread,1,{dash:{angle:PI,steer:false}})
until(thread,()=>thread.sealed,17)
assert(thread.p.dash>0)
assert.equal(hits(thread,trail,'return').length,1)
step(thread,1,{art:0})
assert.equal(thread.sealsUsed,1)
until(thread,()=>thread.p.dash===0,24)
assert.equal(hits(thread,end,'finish').length,1)
assert.equal(thread.sealed,false)
assert.equal(thread.finishes,1)
console.log('刀印只奖励命中的进化；失败施放不消耗；双段、返程与落地不会重复发印')
