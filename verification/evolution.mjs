import assert from 'node:assert/strict'
import {arts} from '../src/arts.ts'
import {noInput} from '../src/combat.ts'
import {dashDuration} from '../src/footwork.ts'
import {branches,finishMoves,practiceGoals} from '../src/odachi.ts'
import {readRefuge} from '../src/refuge.ts'
import {Run,builds,firstEvolution} from '../src/run.ts'

const dt=1/120,north=Math.PI/2,dashTicks=Math.ceil(dashDuration/dt)
const close=(actual,wanted)=>assert(Math.abs(actual-wanted)<1e-9,`${actual} != ${wanted}`)
const cues=(g,name,move)=>g.cues.filter(c=>c.name===name&&(!move||c.move===move))
const damage=(g,e,source)=>cues(g,'hit').filter(c=>c.targetId===e.id&&c.source===source).map(c=>c.value)
function stage(move,loadout){
  const g=new Run(601,!!move,loadout)
  g.foes=[]
  g.rand=()=>.5
  if(move)g.tryBranch(branches.findIndex(e=>e.move===move))
  return g
}
function step(g,ticks,input={}){
  const frames=[]
  for(let i=0;i<ticks;i++){
    const count=g.cues.length
    g.update(dt,{...noInput(),aim:input.aim,...(!i?input:{})})
    for(const cue of g.cues.slice(count))if(cue.name==='finish')frames.push({cue,phase:g.p.phase,time:g.time})
  }
  return frames
}
function peg(g,x,y,kind=0,hp=5000){
  const e=g.spawn(g.p.x+x,g.p.y+y,kind,true)
  e.speed=0;e.lock=30;e.hp=e.max=hp
  return e
}
function bullet(g,x,y){
  const p={x:g.p.x+x,y:g.p.y+y,r:5,angle:0,speed:0,life:5,kind:2}
  g.shots.push(p)
  return p
}
function branchFrames(frames,move,phases){
  assert.deepEqual(frames.map(f=>f.cue.move),phases.map(()=>move))
  assert.deepEqual(frames.map(f=>f.phase),phases)
  assert.deepEqual(frames.map(f=>f.cue.variant),phases.map((_,i)=>i))
  assert(frames.every((f,i)=>i===0||f.time>frames[i-1].time))
}
function spin(g){
  peg(g,108,0,3)
  step(g,40,{attack:true,aim:0})
  step(g,37,{attack:true,aim:0})
  step(g,54,{attack:true,aim:0})
  assert.deepEqual(cues(g,'swing').slice(-3).map(c=>[c.variant,c.value]),[[0,1],[1,1],[2,1]])
}
function skate(g,connected=true){
  step(g,dashTicks,{dash:{angle:0,steer:false}})
  if(connected)peg(g,143,0,3)
  step(g,35,{attack:true,aim:0})
  assert.equal(g.counters,connected?1:0)
  assert(g.anchor)
}
function firstDraft(g){
  g.scrap.push({...g.p,value:g.goal,time:.31,pull:false,v:{x:0,y:0}})
  step(g,1)
  assert(g.openingBuilds)
  assert.deepEqual(g.offered,builds.map(b=>b.id))
}

const support=readRefuge({ranks:[0,0,3,3,0]})
const loadout={pair:[2,3],pressure:0,refuge:support}
const normal=stage(undefined,loadout)
normal.tryBranch(0)
assert.equal(normal.evolutions,0)
assert.deepEqual(normal.buildGear,[])
assert.equal(normal.testBranch,-1)
firstDraft(normal)
normal.reroll()
assert.equal(normal.rerolls,4)
const rerolled=normal.offered
assert(rerolled.every(id=>id<12))
normal.reroll()
assert.equal(normal.rerolls,3)
assert(normal.offered.every(id=>!rerolled.includes(id)))
const rehearsal=stage('pierce',loadout)
assert.equal(rehearsal.rerolls,2)
assert.equal(rehearsal.evolutions,1)
assert.deepEqual(rehearsal.buildGear,[18])
rehearsal.tryBranch(-1)
assert.equal(rehearsal.evolutions,0)
assert.deepEqual(rehearsal.buildGear,[])
assert.deepEqual(normal.buildGear,[])
assert.deepEqual(support.ranks,[0,0,3,3,0])
console.log('补给额外重抽仍保留首升刀法，试刀在自由巡游内隔离且可清除')

const locked=stage()
firstDraft(locked)
locked.select(1)
const ordinary=peg(locked,209,0,3)
step(locked,118,{load:true,aim:0})
assert.equal(locked.charge,1)
assert.equal(locked.whiteFire,0)
assert.deepEqual(step(locked,18,{release:true,aim:0}),[])
assert.deepEqual(damage(locked,ordinary,'iai'),[203])
assert.equal(locked.followup,undefined)
assert.deepEqual(step(locked,75,{attack:true,aim:north}),[])
assert.equal(locked.finishes,0)

const learned=stage()
firstDraft(learned)
learned.select(1)
assert.deepEqual(learned.buildGear,[17])
assert.equal(learned.level,2)
step(learned,73,{load:true,aim:Math.PI})
step(learned,45,{release:true,aim:Math.PI})
assert.deepEqual(learned.practicePoints,[0,0,0])
for(let i=1;i<=5;i++){
  const p=peg(learned,209,0,3)
  step(learned,73,{load:true,aim:0})
  step(learned,45,{release:true,aim:0})
  assert.deepEqual(damage(learned,p,'iai'),[203])
  assert.deepEqual(learned.practicePoints,[0,i*3,0])
  assert.equal(learned.state,i===5?'evolve':'active')
}
assert.equal(learned.practicePoints[1],practiceGoals[1])
assert.deepEqual(learned.offered,[firstEvolution+2,firstEvolution+3])
const beforeLearning={points:learned.xp,level:learned.level,rerolls:learned.rerolls,levels:[...learned.levels]}
learned.select(2)
assert.equal(learned.state,'evolve')
learned.reroll()
assert.equal(learned.rerolls,beforeLearning.rerolls)
assert.deepEqual(learned.offered,[firstEvolution+2,firstEvolution+3])
learned.select(0)
assert.equal(learned.state,'active')
assert.equal(learned.evolution[1],'cross')
assert.deepEqual({points:learned.xp,level:learned.level,rerolls:learned.rerolls,levels:learned.levels},beforeLearning)
peg(learned,220,0,3)
step(learned,73,{load:true,aim:0})
step(learned,15,{release:true,aim:0})
assert.equal(learned.followup,'cross')
const crossing=peg(learned,0,199)
const opposite=peg(learned,0,-210)
assert.equal(learned.finishes,0)
const cross=step(learned,95,{attack:true,aim:north})
branchFrames(cross,'cross',[finishMoves.cross.contact,.68])
assert.deepEqual(damage(learned,crossing,'finish'),[107,107])
assert.deepEqual(damage(learned,opposite,'finish'),[])
assert.equal(learned.finishes,1)
assert(Math.abs(cross[0].cue.angle-cross[1].cue.angle)>1.5)
assert(learned.p.y>34)
assert.deepEqual(step(learned,100),[])
console.log('实战首升学习、五次满蓄命中积累、双分支卡与换向交错斩连贯通过')

// Compare an earned three-contact spin and a whiff using real inputs.
for(const connected of [true,false]){
  const run=stage('wheel')
  const target=peg(run,134,0,4)
  step(run,40,{attack:true,aim:connected?0:Math.PI})
  step(run,37,{attack:true,aim:0})
  const closeShot=bullet(run,0,123),farShot=bullet(run,0,395)
  step(run,54,{attack:true,aim:0})
  assert.equal(run.shots.includes(closeShot),!connected)
  assert(run.shots.includes(farShot))
  assert.equal(run.plates,connected?1:2)
  assert.equal(damage(run,target,'main').length,connected?3:2)
  if(connected){
    step(run,70,{attack:true,aim:0})
    assert.equal(run.plates,0)
    assert(run.exposed>0)
    assert.deepEqual(cues(run,'break').map(e=>e.name),['break'])
  }
}
console.log('三叠回澜连续命中清弹削两甲，挥空保留敌弹削一甲，接千瓣绯旋破完余甲')

function pairedRun(school,item){
  const run=stage()
  run.nextSpawn=120
  for(const id of [school,item]){
    if(id===undefined)continue
    run.state='mod';run.offered=[id];run.select(0)
  }
  return run
}
for(const shots of [0,1,3]){
  for(const paired of [true,false]){
    const run=pairedRun(16,paired?0:undefined)
    peg(run,130,0,3)
    run.p.hp=66
    step(run,40,{attack:true,aim:0})
    step(run,37,{attack:true,aim:0})
    for(let j=0;j<shots;j++)bullet(run,j*16,141)
    step(run,54,{attack:true,aim:0})
    assert.equal(run.shots.length,0)
    assert.equal(run.p.hp,66+(paired?Math.min(8,shots*4):0))
  }
}
for(const variant of ['live','expired','solo','miss','partial']){
  const run=pairedRun(17,variant==='solo'?undefined:1)
  const target=peg(run,302,0,4)
  step(run,variant==='partial'?16:80,{load:true,aim:0})
  step(run,38,{release:true,aim:variant==='miss'?Math.PI:0})
  const ready=variant==='live'||variant==='expired'
  assert.equal(!!run.afterglow,ready)
  const safe=peg(run,195,124,3)
  if(variant==='expired')step(run,148)
  assert.equal(damage(run,target,'afterglow').length,0)
  step(run,32,{dash:{angle:north,steer:true}})
  assert.equal(run.afterglow,undefined)
  step(run,40,{dash:{angle:0,steer:false}})
  assert.equal(damage(run,target,'afterglow').length,variant==='live'?1:0)
  assert.equal(damage(run,safe,'afterglow').length,0)
}
for(const n of [5,6]){
  for(const paired of [true,false]){
    const run=pairedRun(18,paired?9:undefined)
    step(run,dashTicks,{dash:{angle:0,steer:false}})
    run.p.charges=.11
    peg(run,119,0,3)
    const piece=(y,pull=false)=>({x:run.p.x+80,y,value:1,time:.5,pull,v:{x:0,y:0}})
    const near=Array.from({length:n},()=>piece(449)),far=piece(630)
    run.scrap.push(...near,far,piece(512,true))
    step(run,33,{attack:true,aim:0})
    assert.equal(run.counters,1)
    assert(near.every(q=>q.pull===paired)&&!far.pull)
    assert.equal(run.p.charges>=1,paired&&n>=6)
  }
}
console.log('三组联动通过实招验证，回旋消弹治疗有上限，追光只手动触发一次，逐星不重复计算已吸引的零件')

const plunge=stage('plunge')
spin(plunge)
assert.equal(plunge.followup,'plunge')
const impact=peg(plunge,0,246,3)
impact.wind=impact.windMax=.64
const boss=peg(plunge,93,235,4)
const safe=peg(plunge,-320,-174)
const landingShot=bullet(plunge,-212,138)
const outsideLanding=bullet(plunge,-225,138)
const jump=step(plunge,1,{attack:true,aim:north})
assert.equal(plunge.p.action,'plunge')
assert.equal(jump.length,0)
assert(plunge.p.inv>0)
const wind=step(plunge,29,{aim:north})
assert(wind.length===0&&plunge.shots.includes(landingShot),'plunge cleared a projectile before hitting')
const fall=step(plunge,33,{aim:north})
branchFrames(fall,'plunge',[finishMoves.plunge.contact])
assert.deepEqual(damage(plunge,impact,'finish'),[175])
assert.deepEqual(damage(plunge,safe,'finish'),[])
assert.equal(impact.reaction,'d')
assert.equal(impact.wind,0,'a downed heavy must cancel its active wind-up')
assert.equal(plunge.plates,1)
assert.equal(damage(plunge,boss,'finish').length,1)
assert(plunge.p.y>126)
assert(!plunge.shots.includes(landingShot)&&plunge.shots.includes(outsideLanding))
const emptyLanding=stage('plunge')
spin(emptyLanding)
emptyLanding.foes.length=0
const spared=bullet(emptyLanding,-120,138)
const whiff=step(emptyLanding,64,{attack:true,aim:north})
assert.equal(whiff[0].cue.value,0)
assert(emptyLanding.shots.includes(spared),'an empty landing must leave the bullet live')
const missed=stage('plunge')
for(const n of [40,37,54,54])step(missed,n,{attack:true,aim:0})
assert.equal(missed.finishes,0)
const expired=stage('plunge')
spin(expired)
assert.equal(expired.followup,'plunge')
assert.deepEqual(step(expired,145),[])
assert.equal(expired.followup,undefined)
assert.deepEqual(step(expired,52,{attack:true,aim:0}),[])
console.log('落星需回旋命中及额外按键，命中时震散落点内子弹并剥两层甲，错过窗口无进化')

const wheel=stage('wheel')
spin(wheel)
const outer=peg(wheel,0,252)
const far=peg(wheel,-386,0)
const innerShot=bullet(wheel,0,-95),outerShot=bullet(wheel,0,-229)
const pull=step(wheel,28,{attack:true,aim:0})
assert.equal(pull.length,1)
assert.deepEqual(damage(wheel,outer,'finish'),[68])
assert(outer.recoil.y< -500)
assert(wheel.shots.includes(innerShot))
const sweep=step(wheel,48)
branchFrames([...pull,...sweep],'wheel',[finishMoves.wheel.contact,.76])
assert.deepEqual(damage(wheel,outer,'finish'),[68,112])
assert.deepEqual(damage(wheel,far,'finish'),[])
assert(!wheel.shots.includes(innerShot)&&wheel.shots.includes(outerShot))
assert.equal(wheel.finishes,1)
console.log('千瓣绯旋外圈先拉近敌人，收刀只伤内圈并清掉圈内敌弹')

const golden=stage('sun')
const distant=peg(golden,685,0,4)
step(golden,72,{load:true,aim:0})
assert.equal(golden.charge,1)
assert(golden.whiteFire<1)
assert.deepEqual(step(golden,49,{release:true,aim:0}),[])
assert.equal(damage(golden,distant,'iai').length,0)
assert.equal(golden.plates,3)
const sun=stage('sun')
const exposed=peg(sun,0,691,4,6000)
const ignored=peg(sun,0,-565)
const erased=bullet(sun,0,670),preserved=bullet(sun,162,670)
step(sun,118,{load:true,aim:0})
assert.equal(sun.whiteFire,1)
assert.equal(cues(sun,'charged','sun').length,1)
assert.equal(sun.total,0)
assert.equal(sun.finishes,0)
const white=step(sun,62,{release:true,aim:north})
assert.deepEqual(white.map(f=>[f.cue.move,f.phase]),[['sun',1/3]])
assert.deepEqual(damage(sun,exposed,'iai'),[408])
assert.deepEqual(damage(sun,ignored,'iai'),[])
assert.equal(sun.plates,0)
assert(sun.exposed>0)
assert(!sun.shots.includes(erased)&&sun.shots.includes(preserved))
assert.deepEqual(step(sun,75),[])
console.log('贯日只在白焰蓄满后按松刀方向生效，长刀线命中且一次破完护甲')

const pierce=stage('pierce')
skate(pierce)
assert.equal(pierce.followup,'pierce')
const forward=peg(pierce,0,247)
const offPath=peg(pierce,151,234)
const cutShot=bullet(pierce,0,151),safeShot=bullet(pierce,143,151)
const anchor=pierce.anchor,charges=pierce.p.charges
const puncture=step(pierce,45,{attack:true,aim:north})
branchFrames(puncture,'pierce',[finishMoves.pierce.contact])
assert.deepEqual(damage(pierce,forward,'finish'),[147])
assert.deepEqual(damage(pierce,offPath,'finish'),[])
assert(!pierce.shots.includes(cutShot)&&pierce.shots.includes(safeShot))
assert.equal(pierce.anchor,anchor)
assert(pierce.p.charges>=charges&&pierce.p.y>230)
assert.equal(pierce.reverse,0)
console.log('穿云可跟进换向穿刺，仅切实际行进刀路，保留折返点与冲刺充能')

const tether=stage('tether')
skate(tether)
assert.equal(tether.anchor.tether,true)
assert.equal(tether.finishes,0)
const path=peg(tether,230-tether.p.x,100)
const landing=peg(tether,-78-tether.p.x,-128)
const outside=peg(tether,287-tether.p.x,179)
const lineShot=bullet(tether,230-tether.p.x,100),sideShot=bullet(tether,230-tether.p.x,153)
step(tether,2)
assert(tether.shots.includes(lineShot)&&tether.anchor.tether)
const recall=step(tether,dashTicks,{dash:{angle:north,steer:false}})
assert.deepEqual(recall.map(f=>[f.cue.move,f.phase]),[['tether',1]])
assert.deepEqual(damage(tether,path,'return'),[196])
assert.deepEqual(damage(tether,landing,'return'),[])
assert.deepEqual(damage(tether,landing,'finish'),[106])
assert.deepEqual(damage(tether,outside,'return'),[])
assert(!tether.shots.includes(lineShot)&&tether.shots.includes(sideShot))
assert.equal(tether.reverse,1)
const unset=stage('tether')
skate(unset,false)
assert.equal(unset.anchor.tether,undefined)
assert.deepEqual(step(unset,dashTicks,{dash:{angle:north,steer:false}}),[])
console.log('绯线折返只能由命中滑斩预备，主动返程加宽消弹与命中，到达时额外斩击')

const dual=stage(undefined,loadout)
assert.deepEqual(dual.kits.map(a=>a.id),loadout.pair)
step(dual,1,{art:0,artAim:north})
close(dual.kits[0].cd,arts[2].cooldown*.88-dt)
assert.equal(dual.kits[1].cd,0)
assert(dual.kits[0].visuals[0].start.y>225)
const enemy=peg(dual,180,0)
step(dual,1,{art:1,artAim:0})
close(dual.kits[1].cd,arts[3].cooldown*.88-dt)
close(dual.kits[0].cd,arts[2].cooldown*.88-2*dt)
assert.deepEqual(damage(dual,enemy,'weave'),[107])
step(dual,1,{art:0})
step(dual,1,{art:1})
assert.deepEqual(dual.castsBySlot,[1,1])
assert.equal(dual.level,1)
for(let i=0;i<2;i++){
  peg(dual,91,0,7,1)
  step(dual,44,{attack:true,aim:0})
  assert.deepEqual(dual.kits.map(a=>a.rank),[1,i])
  assert.equal(dual.kits[i].cd,0)
  if(i===0){
    assert(dual.openingBuilds)
    dual.select(0)
  }
}
assert.deepEqual(cues(dual,'awaken').map(c=>c.variant),[2,3])
const noBonus=stage('wheel',loadout)
step(noBonus,1,{art:0})
step(noBonus,1,{art:1})
close(noBonus.kits[0].cd,arts[2].cooldown-2*dt)
close(noBonus.kits[1].cd,arts[3].cooldown-dt)
console.log('两战技独立触发和冷却，共鸣作用于两槽，渊母依序强化并复位，两套试刀冷却保持原始值')

for(const trial of [learned,plunge,wheel,sun,pierce,tether])assert(trial.sealed)
assert(!missed.sealed)
assert(!golden.sealed)
// Spending between contacts of one wheel must not award a second seal.
const linked=stage('wheel',{...loadout,pair:[0,3]})
spin(linked);peg(linked,72,33,3)
step(linked,25,{attack:true,aim:0})
assert(linked.sealed)
step(linked,1,{art:0,artAim:0})
assert.equal(linked.kits[0].visuals.filter(v=>v.kind==='blade').length,5)
step(linked,51)
assert.equal(linked.sealsUsed,1)
assert(!linked.sealed)
assert.equal(cues(linked,'finish').length,2)
for(const id of [1,2,3,4]){
  const t=stage('sun',{...loadout,pair:[0,id]})
  step(t,1,{art:0,artAim:Math.PI})
  peg(t,292,0,3)
  step(t,118,{load:true,aim:0})
  step(t,61,{release:true,aim:0})
  assert(t.sealed)
  step(t,1,{art:0})
  assert(t.sealed,'pressing an unavailable art should preserve the seal')
  const target=peg(t,90,0,3),back=peg(t,-78,0,3)
  step(t,1,{art:1,artAim:0})
  assert(!t.sealed)
  assert.equal(t.sealsUsed,1)
  if(id===1){
    t.harm(21,3,target)
    assert.deepEqual(damage(t,back,'mirror'),[88])
  }else if(id===2){
    assert.equal(t.kits[1].visuals.filter(v=>v.kind==='frost').length,2)
    step(t,45)
    assert.equal(damage(t,back,'frost').length,1)
  }else if(id===3){
    assert.deepEqual(damage(t,target,'weave'),[107,83])
  }else{
    step(t,76,{attack:true,aim:0})
    assert.equal(damage(t,target,'afterimage').length,2)
  }
}
console.log('刀印必须实际命中，六路都能蓄印。五技变招、双槽选用、冷却保留和回旋多段去重均通过')
