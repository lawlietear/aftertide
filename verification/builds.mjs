import assert from 'node:assert/strict'
import {Run,builds,modules} from '../src/run.ts'
import {noInput} from '../src/combat.ts'
import {dashDuration} from '../src/footwork.ts'
import {at} from '../src/shared.ts'

const [spin,draw,slide]=builds
const dt=1/120
function step(g,ticks,input={}){
  for(let i=0;i<ticks;i++)g.update(dt,{...noInput(),aim:input.aim,...(!i?input:{})})
}
function arena(tour=true){
  const g=new Run(554,tour)
  g.foes=[]
  g.rand=()=>.5
  return g
}
function equip(g,id,state='mod'){
  g.state=state
  g.offered=[id]
  g.select(0)
}
function target(g,x,y,kind=0,hp){
  const e=g.spawn(x,y,kind,true)
  e.speed=0
  e.lock=20
  if(hp)e.hp=e.max=hp
  return e
}
function upgrade(g){
  g.xp=g.goal
  step(g,1)
  assert.equal(g.state,'mod')
  return g.offered
}

const drafting=arena(false)
const first=upgrade(drafting)
assert.deepEqual(first,[16,17,18])
assert(drafting.openingBuilds)
assert.deepEqual(first.map(id=>modules[id].name),builds.map(b=>b.name))
drafting.select(3)
assert.equal(drafting.state,'mod')
drafting.reroll()
assert(!drafting.openingBuilds)
assert.equal(drafting.rerolls,1)
assert(drafting.offered.every(id=>id<12))
const rerolled=drafting.offered
drafting.reroll()
assert.equal(drafting.rerolls,0)
assert(drafting.offered.every(id=>!rerolled.includes(id)))
const noRerolls=drafting.offered
drafting.reroll()
assert.equal(drafting.offered,noRerolls)
drafting.select(0)
assert.equal(drafting.level,2)

const mixed=arena(false)
upgrade(mixed)
mixed.select(0)
assert.equal(mixed.level,2)
assert.deepEqual(mixed.buildGear,[spin.id])
assert.deepEqual(mixed.gear,[])
assert.equal(mixed.p.hp,mixed.p.max)
equip(mixed,spin.id)
equip(mixed,spin.id)
const next=upgrade(mixed)
assert.equal(next.length,3)
assert(!next.includes(spin.id))
assert(next.slice(0,2).every(id=>id<12))
assert([draw.id,slide.id].includes(next[2]))
mixed.select(2)
assert.equal(mixed.level,5)
assert.equal(mixed.buildGear.length,2)
mixed.p.hp=60
mixed.caches=[{x:mixed.p.x,y:mixed.p.y,t:1,capture:.679}]
step(mixed,1)
assert.equal(mixed.state,'cargo')
assert.equal(mixed.boxes,1)
assert.equal(mixed.p.hp,82)
assert(mixed.offered.every(id=>id>=12&&id<=15))
mixed.reroll()
assert.equal(mixed.rerolls,2)
mixed.select(0)
assert.equal(mixed.level,5)
const life=arena(false)
life.p.hp=50
equip(life,10)
assert.deepEqual([life.p.hp,life.p.max,life.level],[96,137,2])
equip(life,15,'cargo')
assert.deepEqual([life.p.hp,life.p.max,life.force,life.level],[96,117,1.4,2])
life.p.hp=40;life.p.charges=.3;life.p.heat=10
equip(life,12,'cargo')
assert.deepEqual([life.p.hp,life.p.charges,life.p.heat,life.levels[12],life.level],[90,2,100,0,2])
console.log('首轮三选一、改装混搭升阶、重抽、黑匣与人物等级通过')

function combo(build,miss=false){
  const g=arena()
  if(build)equip(g,spin.id)
  const bruiser=target(g,107,0,3,600)
  step(g,40,{attack:true,aim:miss?Math.PI:0})
  step(g,36,{attack:true,aim:0})
  assert.equal(g.buildSpinReady,build&&!miss)
  const group=[1.7,2.35,3,3.65,4.3].map(a=>{
    const p=at(g.p,a,214)
    return target(g,p.x,p.y)
  })
  let apex=0
  for(let i=0;i<26;i++){
    step(g,1,{attack:!i,aim:0})
    if(bruiser.reaction==='d'&&bruiser.air>0)apex=Math.max(apex,bruiser.lift)
  }
  const finish=g.cues.filter(e=>e.name==='swing'&&e.variant===2)
  assert.equal(finish.length,1)
  assert.equal(g.attacks,3)
  assert.equal(finish[0].build,build&&!miss?spin.id:undefined)
  assert.equal(g.buildSpinReady,false)
  assert.equal(group.filter(e=>e.hp<=0).length,build&&!miss?5:0)
  assert.equal(g.cues.filter(e=>e.name==='hit'&&e.form===2&&group.some(f=>f.id===e.targetId)).length,build&&!miss?5:0)
  assert.equal(apex>0,build&&!miss)
}
combo(false)
combo(true)
combo(true,true)
console.log('回旋需两次先行命中，扫中五个外圈目标并承接空中下砸')

function quickdraw(rank,full,polish=false){
  const g=arena()
  for(let i=0;i<rank;i++)equip(g,draw.id)
  if(polish)equip(g,0)
  const enhanced=rank>0&&full
  const tank=target(g,501,5,3)
  const farSide=target(g,488,158,3)
  const rear=target(g,-200,0,3)
  const shot=(x,y)=>({x,y,angle:0,speed:0,r:5,life:2,kind:2})
  const inLane=shot(518,0),side=shot(485,153),behind=shot(-195,0)
  g.shots=[inLane,side,behind]
  step(g,full?69:27,{load:true,aim:0})
  assert.equal(g.charge===1,full)
  step(g,18,{release:true,aim:0})
  const cuts=g.cues.filter(e=>e.name==='cleave')
  assert.equal(cuts.length,1)
  assert.equal(cuts[0].build,enhanced?draw.id:undefined)
  assert.equal(tank.hp<=0,enhanced)
  assert.equal(g.shots.includes(inLane),!enhanced)
  assert(g.shots.includes(side)&&g.shots.includes(behind))
  assert(farSide.hp===farSide.max&&rear.hp===rear.max)
  return cuts[0].end.x
}
const baseline=quickdraw(0,true)
assert.equal(quickdraw(1,true)-baseline,90)
assert.equal(quickdraw(3,true)-baseline,158)
assert(Math.abs(quickdraw(1,true,true)-baseline-90-(358+90)*.12)<1e-10)
quickdraw(1,false)
const armor=arena()
equip(armor,draw.id)
const boss=target(armor,480,0,4)
step(armor,69,{load:true,aim:0})
step(armor,18,{release:true,aim:0})
assert.equal(armor.plates,1)
assert.equal(armor.cues.filter(e=>e.name==='hit'&&e.targetId===boss.id).length,1)
console.log('满蓄才延长刀程，斩断走廊内敌弹，并保留单次命中与两层破甲')

function skate(rank,three){
  const g=arena()
  for(let i=0;i<rank;i++)equip(g,slide.id)
  step(g,Math.ceil(dashDuration/dt),{dash:true,aim:0})
  const x=g.p.x,y=g.p.y
  const sides=[target(g,x+32,y-82)]
  if(three)sides.push(target(g,x+32,y+82))
  const ahead=target(g,x+135,y)
  const outside=target(g,x+32,y+144)
  step(g,20,{attack:true,aim:0})
  const ripostes=g.cues.filter(e=>e.name==='riposte')
  assert.equal(g.counters,1)
  assert.equal(ripostes.length,1)
  assert.equal(ripostes[0].build,rank?slide.id:undefined)
  assert.equal(ripostes[0].buildReach,rank?52+slide.ranks[rank-1]:undefined)
  assert.equal(ahead.hp<=0,true)
  assert.equal(outside.hp,outside.max)
  assert.equal(sides.filter(e=>e.hp<=0).length,rank?sides.length:0)
  assert.equal(ripostes[0].value,rank?1+sides.length:1)
  return g.p.charges
}
const charges=skate(0,true)
assert(Math.abs(skate(1,true)-charges-.30)<1e-10)
assert(Math.abs(skate(3,true)-charges-.50)<1e-10)
assert(Math.abs(skate(1,false)-charges)<1e-10)
console.log('滑斩实际加宽，命中三个目标才返还冲刺')

const idle=arena()
for(const b of builds)equip(idle,b.id)
target(idle,87,0)
step(idle,145)
assert.equal(idle.total,0)
assert.equal(idle.attacks,0)
assert.equal(idle.draws,0)
assert(!idle.cues.some(e=>e.source==='build'))
console.log('混装三条刀法时，待机不会出刀或造成伤害')

// A sharp steering correction still opens a bank. A connected three-cut
// style keeps its second stroke, whereas the base weapon takes the slide.
for(const trained of [false,true]){
  const g=arena()
  if(trained)g.tryBranch(1)
  for(let i=0;i<260;i++){
    if([36,108,147,211].includes(i))target(g,g.p.x+(i===36?103:-104),g.p.y,3,1200)
    step(g,1,{x:i<85?1:i<126?-1:0,attack:[39,110,149,205].includes(i),aim:i<80?0:Math.PI})
  }
  assert.equal(g.banks,1)
  assert.equal(g.counters,trained?0:1)
  assert.equal(g.finishes,trained?1:0)
  const spins=g.cues.filter(c=>c.name==='swing'&&c.variant===2)
  assert.equal(spins.length,1);assert.equal(spins[0].build,trained?16:undefined)
}
console.log('急转时三叠回澜保留上挑、回旋和第四击，基础刀术仍按输入触发滑斩')

for(const cargo of [false,true]){
  const g=arena(false)
  if(cargo)g.caches=[{x:0,y:0,t:1,capture:.679}]
  else g.xp=g.goal
  step(g,82,{load:true,aim:0})
  assert.equal(g.charge,1)
  assert.equal(g.state,'active')
  step(g,16,{release:true,aim:0})
  assert.equal(g.fullDraws,1)
  assert.equal(g.state,'active')
  step(g,36)
  assert.equal(g.state,cargo?'cargo':'mod')
}
console.log('零件升级与黑匣完成恰逢蓄力时，满蓄拔刀仍先落地，奖励随后弹出')
