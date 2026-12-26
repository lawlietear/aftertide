// Rule-only replay. Node 24.21.0: node --experimental-strip-types verification/encounters.mjs
import assert from 'node:assert/strict'
import {Combat,noInput,onSegment} from '../src/combat.ts'
import {Run} from '../src/run.ts'
import {arts} from '../src/arts.ts'
import {at,cp,dir,dist,limit} from '../src/shared.ts'
import {blockAt} from '../src/blocks.ts'

const hz=120,dt=1/hz
const report={node:process.version,hz,checks:{}}
const number=n=>Number(n.toFixed(3))+0
const events=(g,name)=>g.cues.filter(c=>c.name===name)
const kitRanks=g=>g.kits.map(k=>k.rank)
const bump=(g,input={})=>g.update(dt,{...noInput(),...input})
function advance(g,ticks,input={}){
  for(let i=0;i<ticks;i++)bump(g,input)
}
function until(g,condition,limit,input={}){
  for(let i=0;i<=limit;i++){
    if(condition())return i
    if(i<limit)bump(g,input)
  }
  assert.fail('condition missed within '+limit+' simulation steps')
}
function close(value,expected,tolerance=1e-8){
  assert(Math.abs(value-expected)<=tolerance,`received ${value}, expected ${expected} ±${tolerance}`)
}
function setup(kind,distance,seed=1){
  const game=new Combat(seed)
  game.crit=0
  const enemy=game.spawn(-distance,0,kind,true)
  enemy.speed=0
  enemy.lock=0
  return {game,enemy}
}
function warn(game,enemy,intent,time){
  const hp=game.p.hp
  bump(game)
  assert.equal(enemy.intent,intent)
  close(enemy.wind,time)
  close(enemy.windMax,time)
  assert.equal(game.p.hp,hp)
  assert.deepEqual(events(game,'danger').map(e=>e.variant),[enemy.kind])
  return cp(enemy.target)
}
function blast(game,name,maxTicks){
  const ticks=until(game,()=>events(game,name).length===1,maxTicks)
  return {ticks,cue:events(game,name)[0]}
}
function checkTiming(ticks,seconds){
  assert(ticks*dt>=seconds&&ticks*dt-seconds<=dt+1e-8)
}
function loss(game){
  return game.p.max-game.p.hp
}
function record(name,fn){
  try{report.checks[name]={pass:true,...fn()}}
  catch(error){
    report.checks[name]={pass:false,error:error.message}
    process.exitCode=1
  }
}
function placeAt(game,origin,angle,radius){
  Object.assign(game.p,at(origin,angle,radius))
}

record('窥潮眼 · 凝视锁线与长度边界',()=>{
  const scenarios=[]
  for(const [label,along,aside,expected] of [
    ['中线',275,0,10],['边界内',275,31.75,10],['边界外',275,32.25,0],
    ['端点触及',703,0,10],['超出端点',705,0,0]
  ]){
    const {game,enemy}=setup(5,275)
    const end=warn(game,enemy,7,.86),origin=cp(enemy)
    const angle=dir(origin,end)
    close(dist(origin,end),672)
    advance(game,78)
    assert.equal(loss(game),0)
    const p=at(origin,angle,along)
    placeAt(game,p,angle+Math.PI/2,aside)
    const {ticks,cue}=blast(game,'sight',37)
    checkTiming(78+ticks,.86)
    assert.deepEqual(cue.end,end)
    assert.deepEqual(cp(enemy),origin)
    assert.equal(loss(game),expected,label)
    scenarios.push({label,along,aside,loss:loss(game),ticks:78+ticks})
  }
  return {scenarios}
})

record('窥潮眼 · 看见预警后侧移与冲刺',()=>{
  const {game,enemy}=setup(5,275)
  warn(game,enemy,7,.86)
  advance(game,80)
  const ticks=until(game,()=>events(game,'sight').length===1,33,{y:1})
  assert.equal(loss(game),0)
  assert.equal(events(game,'evade').length,0,'side step should avoid the lane without invulnerability')
  assert(game.p.y>32)
  const guard=setup(5,275)
  warn(guard.game,guard.enemy,7,.86)
  advance(guard.game,100)
  bump(guard.game,{dash:{angle:0,steer:false}})
  const dashTicks=blast(guard.game,'sight',12).ticks
  assert.equal(loss(guard.game),0)
  assert.equal(guard.game.parries,1,'dashing along the same lane should evade an active beam')
  return {sideStep:{ticks,sideOffset:number(game.p.y)},dash:{ticks:dashTicks+1,parries:guard.game.parries}}
})

record('裂岸螯 · 冲向预定落点后钳击，测距离和扇面',()=>{
  const scenarios=[]
  for(const [label,angle,range,expected] of [
    ['站在原瞄准点',0,88,13],['半径内',0,112,13],['半径外',0,114,0],
    ['扇面内',1.03,76,13],['扇面外',1.07,76,0],['身后外',Math.PI,24,0],['身后贴身',Math.PI,22,13]
  ]){
    const {game,enemy}=setup(6,190)
    const from=cp(enemy),target=warn(game,enemy,8,.51)
    close(dist(from,target),102)
    const approach=until(game,()=>enemy.progress>0,70)
    checkTiming(approach,.51)
    assert.equal(loss(game),0)
    assert.equal(events(game,'pincer').length,0)
    placeAt(game,target,enemy.angle+angle,range)
    const {ticks,cue}=blast(game,'pincer',23)
    close(dist(enemy,target),0)
    close(cue.size,113)
    checkTiming(ticks,102/724)
    assert.equal(loss(game),expected,label)
    scenarios.push({label,angle,range,loss:loss(game),approach,travel:ticks})
  }
  return {scenarios}
})

record('裂岸螯 · 正常侧移躲开钳击',()=>{
  const {game,enemy}=setup(6,190)
  warn(game,enemy,8,.51)
  advance(game,42)
  const ticks=until(game,()=>events(game,'pincer').length===1,43,{y:1})
  assert.equal(loss(game),0)
  assert.equal(events(game,'evade').length,0)
  assert(game.p.y>70)
  return {ticks,sideOffset:number(game.p.y),distance:number(dist(game.p,enemy))}
})

record('裂岸螯 · 建筑旁实际钳击中心与预警落点一致',()=>{
  // Place both units in legal positions on opposite sides of the long facade.
  const facade=blockAt({x:0,y:0}).islands[0]
  const origin=at(facade,Math.PI/2,facade.r+40)
  const player=at(origin,-Math.PI/2-.34,150)
  const game=new Combat(1)
  Object.assign(game.p,player)
  const enemy=game.spawn(origin.x,origin.y,6,true)
  enemy.speed=0
  enemy.lock=0
  close(dist(limit(cp(player),14),player),0)
  close(dist(limit(cp(origin),enemy.radius*.42),origin),0)
  const warning=warn(game,enemy,8,.51)
  const {ticks,cue}=blast(game,'pincer',125)
  const result={origin,player,warning,attackCenter:cp(cue),ticks,loss:loss(game),
    centerError:number(dist(warning,cue))}
  // The declared endpoint and damage centre should agree within numerical tolerance,
  // even when a facade stops the lunge earlier than on open ground.
  assert(dist(warning,cue)<1e-6,JSON.stringify(result))
  return result
})

record('渊母 · 环击内外边界和可进入的安全内圈',()=>{
  const radii=[]
  for(const [radius,expected] of [[0,0],[86,0],[87,16],[247,16],[248,0],[261,0]]){
    const {game,enemy}=setup(7,201)
    warn(game,enemy,9,1.06)
    placeAt(game,enemy,0,radius)
    const {ticks,cue}=blast(game,'abyss',134)
    checkTiming(ticks,1.06)
    close(cue.size,248)
    assert.equal(loss(game),expected,'ring at '+radius)
    radii.push({radius,loss:loss(game)})
  }
  const escapes=[]
  for(const [x,limit] of [[-1,86],[1,248]]){
    const {game,enemy}=setup(7,180)
    warn(game,enemy,9,1.06)
    advance(game,76)
    const ticks=until(game,()=>events(game,'abyss').length===1,60,{x})
    const radius=dist(game.p,enemy)
    assert(x<0?radius<=limit:radius>=limit)
    assert.equal(loss(game),0)
    escapes.push({direction:x,ticks,radius:number(radius)})
  }
  return {radii,escapes}
})

function motherSpread(){
  const {game,enemy}=setup(7,350)
  const target=warn(game,enemy,10,.69)
  assert.equal(game.marks.length,0)
  assert.equal(game.shots.length,0)
  const {ticks}=blast(game,'shot',90)
  checkTiming(ticks,.69)
  assert.equal(loss(game),0)
  assert.equal(game.shots.length,5)
  assert.deepEqual(game.shots.map(s=>s.kind),[7,7,7,7,7])
  assert.equal(game.marks.length,3)
  const marks=game.marks.map(m=>({x:number(m.x),y:number(m.y),r:m.r,life:number(m.life),owner:m.owner}))
  assert.deepEqual(marks,[-119,0,119].map(y=>({x:0,y,r:56,life:y===0?.88:1.09,owner:7})))
  assert.deepEqual(cp(game.marks[1]),target)
  return {game,enemy,marks,ticks}
}
record('渊母 · 五弹与三处延迟打击，地面边界和正常绕开',()=>{
  const impacts=[]
  for(const distance of [0,66,68]){
    const {game}=motherSpread()
    const center=cp(game.marks[1])
    game.shots.length=0 // Isolate the marked ground damage from the independent projectile tests below.
    placeAt(game,center,0,distance)
    advance(game,103)
    assert.equal(loss(game),0,'ground damage before warning expiry')
    const after=until(game,()=>events(game,'explode').length>0,8)
    checkTiming(103+after,.88)
    assert.equal(loss(game),distance<67?14:0)
    if(distance<67)assert.equal(game.lastHarm,'渊母')
    advance(game,32)
    assert.equal(game.marks.length,0)
    assert.equal(events(game,'explode').length,3)
    impacts.push({distance,loss:loss(game),ticks:103+after})
  }
  const projectile=motherSpread().game
  projectile.marks.length=0
  until(projectile,()=>events(projectile,'damage').length===1,220)
  assert.equal(loss(projectile),16)
  assert.equal(projectile.lastHarm,'渊母')
  const escape=motherSpread()
  advance(escape.game,135,{x:1})
  assert.equal(escape.game.marks.length,0)
  assert.equal(loss(escape.game),0)
  assert(escape.game.p.x>250)
  return {castTicks:escape.ticks,marks:escape.marks,impacts,
    projectileLoss:loss(projectile),escapeX:number(escape.game.p.x)}
})

function stopWithTide(kind,distance,stage){
  const {game,enemy}=setup(kind,distance)
  const intent=kind===5?7:kind===6?8:9
  const duration=kind===5?.86:kind===6?.51:1.06
  warn(game,enemy,intent,duration)
  if(stage==='lunge')advance(game,50)
  bump(game,{skill:true})
  let progressBeforeHit=false
  const ticks=until(game,()=>{
    progressBeforeHit||=enemy.progress>0
    return events(game,'hit').some(e=>e.targetId===enemy.id&&e.source==='tide')
  },28)
  assert(enemy.hp>0&&enemy.hp<enemy.max,'fixture needs an interruption of a surviving target')
  if(stage==='lunge')assert(progressBeforeHit,'tide did not interrupt an active lunge')
  if(kind===7){
    assert(enemy.wind>0,'mother should resist an ordinary tide interrupt')
    const result=blast(game,'abyss',133)
    return {kind,stage,contactTicks:ticks+1,attackStillResolves:result.ticks>0}
  }
  assert.equal(enemy.wind,0)
  assert.equal(enemy.progress,0)
  assert(enemy.stun>0)
  advance(game,86)
  assert.equal(events(game,kind===5?'sight':'pincer').length,0,'interrupted attack still hit')
  assert.equal(loss(game),0)
  return {kind,stage,contactTicks:ticks+1,hp:enemy.hp,progressBeforeHit}
}
record('逆潮 · 打断眼与螯的预警和冲程，渊母保留环击',()=>{
  return {results:[
    stopWithTide(5,250,'wind'),stopWithTide(6,175,'wind'),
    stopWithTide(6,190,'lunge'),stopWithTide(7,201,'wind')
  ]}
})

record('渊母 · 满蓄拔刀与过载可以打断',()=>{
  const draw=setup(7,211)
  draw.enemy.lock=8
  bump(draw.game,{load:true,aim:Math.PI})
  advance(draw.game,78,{aim:Math.PI})
  assert.equal(draw.game.charge,1)
  draw.enemy.lock=0
  warn(draw.game,draw.enemy,9,1.06)
  bump(draw.game,{release:true,aim:Math.PI})
  const slash=blast(draw.game,'cleave',40)
  assert(slash.cue.heavy&&slash.cue.value===1)
  assert(draw.enemy.hp>0)
  assert.equal(draw.enemy.wind,0)
  advance(draw.game,81)
  assert.equal(events(draw.game,'abyss').length,0)
  const over=setup(7,211)
  warn(over.game,over.enemy,9,1.06)
  over.game.p.heat=100
  bump(over.game,{fire:true})
  const pulse=until(over.game,()=>events(over.game,'hit').some(e=>e.source==='ult'),57)
  assert.equal(over.enemy.wind,0)
  assert(over.enemy.hp>0)
  advance(over.game,81)
  assert.equal(events(over.game,'abyss').length,0)
  return {fullDrawContactTicks:slash.ticks+1,overdriveContactTicks:pulse+1}
})

record('正常战局 · 两只渊母各发放一次战技强化',()=>{
  const game=new Run(539)
  game.crit=0
  game.foes=[]
  const results=[]
  const retainElite=()=>{
    game.foes=game.foes.filter(e=>e.kind===7)
    game.caches.length=0
    game.scrap.length=0
  }
  for(const [slot,time] of [[0,24],[1,75]]){
    game.time=time-.014
    Object.assign(game.p,{x:0,y:0,inv:0})
    game.p.velocity.x=0;game.p.velocity.y=0
    game.cues.length=0
    bump(game,{art:slot,artAim:Math.PI})
    assert(!game.foes.some(e=>e.kind===7),'elite spawned before its scheduled time')
    assert(game.kits[slot].cd>0)
    bump(game)
    retainElite()
    assert.equal(game.foes.length,1)
    const elite=game.foes[0],spawnAt=game.time
    assert(elite.max>800&&elite.hp===elite.max)
    const expectedBefore=slot===0?[0,0]:[1,0]
    assert.deepEqual(kitRanks(game),expectedBefore)
    assert.equal(events(game,'notice').filter(e=>e.word?.includes('渊母浮现')).length,1)
    Object.assign(elite,{x:303,y:0,speed:0,lock:9,hp:12}) // Isolate the finishing blow while preserving the real spawn and kill callbacks.
    bump(game,{load:true,aim:0})
    for(let i=0;i<81;i++){bump(game,{aim:0});retainElite()}
    assert.equal(game.charge,1)
    assert.equal(elite.hp,12)
    const cooldownBefore=game.kits[slot].cd
    assert(cooldownBefore>0)
    bump(game,{release:true,aim:0})
    for(let i=0;i<40;i++){bump(game);retainElite()}
    assert(game.cues.some(c=>c.name==='hit'&&c.targetId===elite.id&&c.source==='iai'))
    assert(elite.hp<=0)
    assert.deepEqual(kitRanks(game),slot===0?[1,0]:[1,1])
    const reward=events(game,'awaken')
    assert.equal(reward.length,1)
    assert.equal(reward[0].variant,game.kits[slot].id)
    assert.equal(game.kits[slot].cd,0)
    assert(game.kits[slot].canCast)
    assert(game.discoveries.has(7))
    bump(game,{art:slot,artAim:Math.PI})
    const kit=game.kits[slot]
    assert(kit.visuals.some(e=>e.rank===1),'enhanced art was not usable immediately after the reward')
    assert(kit.cd>0)
    results.push({slot,time:number(spawnAt),maxHp:elite.max,upgrade:arts[kit.id].upgrade,
      ranks:kitRanks(game),cooldownBefore:number(cooldownBefore)})
  }
  assert.equal(game.kills,2)
  assert.equal(game.state,'active')
  return {results}
})

record('裂轨猎犬与吞城者 · 冲锋预警沿残骸截断，碰撞与轨迹相符',()=>{
  const obstacle=blockAt({x:0,y:0}).islands[0]
  let probes=0,stops=0,largestOffset=0,largestError=0
  for(const kind of [1,4]){
    for(const x of [0,80,145,180])for(const a of [0,.43,-.73,1.2]){
      const game=new Combat(100)
      const start={x:obstacle.x+x,y:obstacle.y+182}
      Object.assign(game.p,limit(at(start,a-Math.PI/2,230),14))
      const e=game.spawn(start.x,start.y,kind,true)
      e.speed=e.lock=0;e.step=kind===4?1:0
      const plan=warn(game,e,1,kind===4?.88:.62)
      let i=0
      for(;i<280&&(e.wind>0||e.progress>0);i++){
        bump(game)
        largestOffset=Math.max(largestOffset,onSegment(e,start,plan))
      }
      assert(i<280)
      largestError=Math.max(largestError,dist(e,plan))
      if(events(game,'wall').length){
        stops++
        assert(e.stun>.5)
        assert.equal(events(game,'shot').length,0)
      }
      if(!x&&!a)assert.equal(loss(game),0)
      probes++
    }
  }
  assert(largestOffset<1e-5&&largestError<1e-5,JSON.stringify({largestOffset,largestError}))
  assert(stops>=4&&stops<probes)
  return {probes,stops,maxOffset:number(largestOffset),maxEndpointError:number(largestError)}
})

record('冲锋与凝视 · 弱命中不能横推已锁定的预警',()=>{
  const samples=[]
  for(const [kind,intent,wait] of [[1,1,.62],[4,1,.88],[5,7,.86]]){
    const {game,enemy}=setup(kind,195)
    if(kind===4)enemy.step=1
    const start=cp(enemy),target=warn(game,enemy,intent,wait)
    game.strike(enemy,1,Math.PI/2,'#fff',1,'rocket')
    advance(game,55)
    assert(enemy.wind>0)
    close(dist(start,enemy),0)
    close(dist(enemy.target,target),0)
    if(intent===1){
      until(game,()=>enemy.progress>0,60)
      game.strike(enemy,1,Math.PI/2,'#fff',1,'rocket')
      until(game,()=>!enemy.progress,80)
      close(dist(enemy,target),0)
    }else until(game,()=>enemy.wind<=0,60)
    assert(loss(game)>0)
    samples.push({kind,loss:loss(game),offset:number(enemy.y)})
  }
  return {samples}
})
console.log(JSON.stringify(report,null,2))
