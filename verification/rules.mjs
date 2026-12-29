import {strict as assert} from 'node:assert'
import {existsSync,writeFileSync} from 'node:fs'
import {Run,bonds,modules,cacheTimes,bossAt,finale} from '../src/run.ts'
import {Combat,noInput} from '../src/combat.ts'
import {blockAt,block,separate,district} from '../src/blocks.ts'
import {dashDuration} from '../src/footwork.ts'
import {bodySize,dist} from '../src/shared.ts'
import {pose,range,forms,contacts} from '../src/pose.ts'
import {machines,recoil} from '../rig/scavengers.mjs'
import {simulate} from './simulate.mjs'
import {point} from '../rig/mesh.mjs'
import {runner,animate,actionCounts} from '../rig/runner.mjs'
import sheet from '../art/anim.json' with {type:'json'}
import sharp from 'sharp'
import {Streamers} from '../src/cloth.ts'
const tests=[]
const pass=name=>tests.push(name)

const run=new Run(13)
run.foes=[];run.p.x=20;run.p.y=-80
const target=run.spawn(149,-80,3,true)
const move=(g,n,input={})=>{
 for(let i=0;i<n;i++)g.update(1/120,{...noInput(),...input,dash:!i&&!!input.dash,fire:!i&&!!input.fire,attack:!i&&!!input.attack,skill:!i&&!!input.skill,load:!i&&!!input.load,release:!i&&!!input.release})
}
move(run,26,{x:1,dash:true})
assert.equal(run.foes.length,1)
assert(target.hp<target.max)
assert(run.anchor)
const before=target.hp
run.shots.push({x:175,y:-86,speed:21,life:3,angle:0,kind:2,r:7})
move(run,Math.ceil(120*dashDuration),{dash:true})
assert.equal(run.p.x,20);assert.equal(run.p.y,-80)
assert.equal(run.anchor,null);assert.equal(run.shots.length,0)
assert(run.p.charges<1.3&&run.p.charges>=1)
assert(target.hp<before-90)
assert.equal(run.reverse,1)
pass('dash return, charge accounting, guaranteed critical, projectile removal')
for(let gap=1;gap<=30;gap++){
 const buffered=new Combat(37)
 for(let i=0;i<62;i++)buffered.update(1/120,{...noInput(),dash:i===0||i===gap})
 assert.equal(buffered.reverse,1,'lost recall with '+gap+' ticks of separation')
 assert(!buffered.anchor&&buffered.p.x===0&&buffered.p.y===0)
 assert.equal(buffered.cues.filter(e=>e.name==='back').length,1)
}
pass('brief and held-off recall inputs, 1 to 30 ticks, exactly one return')
const timeout=new Combat()
move(timeout,189,{dash:true,x:1})
assert(!timeout.anchor)
move(timeout,18,{dash:true,y:1})
assert(timeout.p.x>300&&timeout.p.y>300)
pass('expired mark allows a new dash')

// A boosted sliding cut used to finish before the old coast expired. On
// release, the coast turned a follow-up keyboard stroke back down the dash.
for(const tempo of [1,1.54])for(const boost of [0,5])for(const sign of [1,-1]){
 const turn=new Combat(539)
 turn.tempo=tempo;turn.p.boost=boost
 move(turn,12,{x:1,dash:true})
 move(turn,1,{aim:sign*Math.PI,attack:true})
 move(turn,58)
 assert.equal(turn.p.action,'idle')
 move(turn,26,{attack:true})
 const strokes=turn.cues.filter(e=>e.name==='riposte'||e.name==='swing')
 assert.equal(strokes.length,2)
 for(const e of strokes)assert(Math.cos(e.angle)<-.99,'wrong way after a reverse slide')
}
const redirect=new Combat(539)
redirect.tempo=1.54;redirect.p.boost=5
move(redirect,12,{x:1,dash:true});move(redirect,1,{aim:Math.PI,attack:true})
move(redirect,52,{x:1})
assert.equal(redirect.p.action,'glide')
assert(Math.cos(redirect.p.angle)>.99)
pass('keep the last slide heading on release, accept held movement during recovery')

// Carry across the input reversal, leave the old line, turn and cut once.
const carve=new Combat(539)
move(carve,125,{x:1})
assert.equal(carve.p.action,'glide')
const begin={x:carve.p.x,y:carve.p.y}
carve.spawn(begin.x-113,begin.y-34,3,true)
const sweep=[]
for(let i=0;i<59;i++){
 move(carve,1,{x:-1,attack:i===6})
 sweep.push([carve.p.x-begin.x,carve.p.y-begin.y,carve.p.action])
}
assert.equal(carve.banks,1);assert.equal(carve.counters,1)
assert(carve.cues.some(c=>c.name==='riposte'))
const headingChange={forward:Math.max(...sweep.map(r=>r[0])),side:-Math.min(...sweep.map(r=>r[1])),end:sweep.at(-1)[0]}
assert(headingChange.forward>20&&headingChange.forward<55&&headingChange.end<0)
assert(headingChange.side>20&&sweep[0][2]==='bank')
const jet=new Combat(4)
move(jet,Math.ceil(dashDuration*120),{x:1,dash:true})
const release=jet.p.x
move(jet,8)
assert.equal(jet.p.action,'coast')
move(jet,50)
assert.equal(jet.p.action,'idle');assert(jet.p.x>release+15&&jet.p.x<release+42)
const miss=new Combat(4)
move(miss,120,{x:1});move(miss,93,{x:-1})
assert(miss.banks===1&&miss.counters===0&&miss.freeze===0&&miss.footwork.primed===0)
pass('direction change carries through a curved drift, primes one connected counter, and expires on a miss')

// Replay the flat station facade where an approach to a supply drop
// stalled at +/-54. A held axis must leave the face without walking through.
const station=block(-1,-1).islands[0],routes=[]
assert.equal(station.kind,4)
for(const route of ['north','south','diagonal','side']){
 const trial=new Combat(90),p=trial.p
 p.x=station.x+(route==='diagonal'?-156:route==='side'?station.span+212:0)
 p.y=station.y+(route==='south'?-182:route==='side'?0:182)
 const keys={...noInput(),y:route==='south'?1:route==='side'?0:-1,x:route==='side'?-1:route==='diagonal'?1:0}
 for(let i=0;i<268;i++){
   trial.update(1/120,keys)
   assert(dist(separate({x:p.x,y:p.y},14),p)<.001,'walked through the base')
 }
 if(route==='side')assert(p.x<station.x-station.span)
 else assert((p.y-station.y)*keys.y>130)
 assert.equal(trial.banks,0,'automatic wall motion must not grant attack charge')
 routes.push([route,Math.round(p.x-station.x),Math.round(p.y-station.y)])
}
pass('steer around station foundations from front, rear, diagonal and side')
const sites=[]
for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)sites.push(block(x,y).id)
assert.equal(new Set(sites).size,9)
for(let j=-15;j<=15;j++)for(let i=-15;i<=15;i++){
 const chart=new Set()
 for(let row=j-1;row<=j+1;row++)for(let col=i-1;col<=i+1;col++)chart.add(district(col,row))
 assert.equal(chart.size,9,'duplicate on local navigation chart')
}
const original=structuredClone(block(0,0)),travels=[]
for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]]){
 const tour=new Run(221,true)
 for(let t=0;t<3120;t++){
   move(tour,1,{x,y})
   if(t%10===0){
     const p={x:tour.p.x,y:tour.p.y}
     separate(p,14)
     assert(dist(tour.p,p)<.001,'overlapping a street island')
   }
   tour.cues.length=0
 }
 const walk={x:Math.round(tour.p.x),y:Math.round(tour.p.y),distance:Math.round(Math.hypot(tour.p.x,tour.p.y)),seen:tour.visited.size}
 assert(walk.distance>10500&&walk.seen>=3,JSON.stringify(walk))
 travels.push(walk)
}
assert.deepEqual(block(0,0),original)
const across=new Run(447,true)
move(across,120*155,{y:-1})
assert(across.state==='active'&&!across.boss&&!across.foes.length&&across.p.y< -64000)
assert.equal(blockAt(across.p).row,across.location.row)
across.practice()
assert.equal(across.foes.length,8)
move(across,600)
assert.equal(across.kills,0)
move(across,121,{fire:true})
assert(across.kills>0&&across.state==='active'&&across.p.hp===across.p.max)
const distant=new Run(119)
distant.foes=[];distant.p.x=-14112;distant.p.y=9024;distant.time=cacheTimes[1]+.2;distant.nextOath=1
distant.shots.push({x:-14012,y:9024,speed:1,life:4,angle:0,kind:2,r:5})
move(distant,15)
assert(distant.shots.length>0&&distant.foes.length&&distant.caches.length===2)
assert(distant.foes.every(e=>dist(e,distant.p)<930))
assert(distant.caches.every(q=>dist(distant.p,q)<1720))
distant.time=bossAt+.02;distant.nextOath=3
move(distant,2)
assert(distant.boss&&dist(distant.boss,distant.p)<640)
const dropPatterns=new Set()
for(const seed of [0,1,8,9,16,17,24,25]){
 const patrol=new Run(seed)
 patrol.nextOath=3
 for(const t of cacheTimes.slice(0,3)){
   patrol.time=t;move(patrol,1)
 }
 assert.equal(patrol.caches.length,3)
 const course=patrol.caches.map(box=>{
   const landing=blockAt(box)
   assert.equal(Math.abs(landing.col)+Math.abs(landing.row),1)
   assert(dist(box,separate({...box},113))<1e-6)
   return [landing.col,landing.row].join(',')
 })
 assert.equal(new Set(course).size,3)
 dropPatterns.add(course.join(' / '))
}
assert.equal(dropPatterns.size,8)
const navigation={dropPatterns:[...dropPatterns],sites,travels,routes,headingChange,runout:jet.p.x-release,endless:{position:[across.p.x,across.p.y],seconds:across.time,practice:across.kills},farBoss:dist(distant.boss,distant.p)}
pass('eight long routes, solid footprints, stable district layout, untimed roaming and distant spawns')

const kit=new Run(554)
kit.foes=[];kit.xp=kit.goal
move(kit,1);assert.equal(kit.state,'mod')
const setA=kit.offered
kit.reroll();const setB=[...kit.offered]
assert(setB.every(i=>!setA.includes(i)))
kit.reroll();assert.equal(kit.rerolls,0)
const setC=[...kit.offered]
kit.reroll();assert.deepEqual(setC,kit.offered)
kit.select(22);assert.equal(kit.state,'mod')
kit.select(1);assert.equal(kit.state,'active');assert.equal(kit.level,2)
pass('random draft, reroll budget, invalid choice, level accounting')
const equipping=(g,i)=>{
 g.state=i>=12&&i<16?'cargo':'mod';g.offered=[i];g.select(0)
}
for(const [j,b] of bonds.entries()){
 const g=new Run(21)
 equipping(g,b.a);assert(!g.paired(j))
 equipping(g,b.b);assert(g.paired(j))
}
const armor=new Run(9);armor.foes=[]
const boss=armor.spawn(104,0,4,true)
armor.strike(boss,50,0,'#eee',1,'return')
assert(!armor.plates&&armor.exposed>0)
boss.hp=boss.max*.48
move(armor,1)
assert.equal(armor.plates,3);assert.equal(armor.exposed,0)
armor.combo=2;armor.strike(boss,10,0,'#eee',1,'main')
assert.equal(armor.plates,2)
pass('seven module pairings, direct armour break, rebuilding at half HP, third strike')
const burst=new Run(11)
move(burst,1,{fire:true});assert.equal(burst.casts,0)
burst.p.heat=100
move(burst,112,{fire:true})
assert.equal(burst.casts,1)
assert.equal(burst.cues.filter(e=>e.name==='storm').length,5)
assert(burst.p.boost>3.8)
assert(burst.p.hp===burst.p.max)
pass('energy precondition, 5 pulses, damage protection')

// Presses, not proximity, drive the blade. An idle enemy may hit the
// player, but neither contact nor a passive equipment loadout can retaliate.
const manual=[]
for(const x of [0,1]){
 const idle=new Run(123)
 move(idle,360,{x})
 assert.equal(idle.kills,0)
 assert.equal(idle.total,0)
 assert.equal(idle.attacks,0)
 assert(!idle.cues.some(e=>['hit','draw','swing','cleave'].includes(e.name)))
 manual.push({x,seconds:3,kills:idle.kills,hp:idle.p.hp})
}
const unattended=new Run(93)
unattended.levels[4]=unattended.levels[5]=unattended.levels[7]=unattended.levels[13]=1
move(unattended,540)
assert.equal(unattended.total,0)
assert(!unattended.saws.length&&!unattended.rockets.length)
move(unattended,26,{attack:true})
assert.equal(unattended.attacks,1)
assert(unattended.saws.length===2&&unattended.cues.some(e=>e.name==='shot'&&e.color==='#ff9736'))
for(let i=0;i<200;i++){
 if(unattended.state==='mod'){
   const time=unattended.time
   move(unattended,24)
   assert.equal(unattended.time,time,'draft must freeze the weapon timer')
   unattended.select(0)
 }
 move(unattended,1)
}
assert(!unattended.saws.length)
pass('no base attack, contact damage or autonomous gear while idle or walking, linked gear triggered by a hit')

const air=new Combat(101)
move(air,155,{attack:true})
assert.equal(air.attacks,1);assert.equal(air.cues.filter(e=>e.name==='swing').length,1)
assert.equal(air.freeze,0)
move(air,70,{attack:true})
assert.deepEqual(air.cues.filter(e=>e.name==='swing').map(e=>e.variant),[0,0])
const angles=[]
for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,-1],[-1,1]]){
 const g=new Combat(54),a=Math.atan2(y,x)
 const front=g.spawn(x*82,y*82,3,true),back=g.spawn(-x*74,-y*74,3,true)
 move(g,28,{attack:true,aim:a,x:-x,y:-y})
 assert(front.hp<front.max&&back.hp===back.max,'rear target took a forward strike')
 assert.equal(g.p.angle,a)
 angles.push([x,y,front.max-front.hp,back.max-back.hp])
}
const flurry=new Combat(234)
for(let i=0;i<175;i++)flurry.update(1/120,{...noInput(),attack:i<3,aim:[0,1.5,-1.5][i]})
assert.deepEqual(flurry.cues.filter(e=>e.name==='swing').map(e=>[e.variant,e.angle]),[[0,0],[1,1.5],[2,-1.5]])
pass('whiff recovery, timed combo reset, eight opposing movement and aim vectors, three rapid presses with independent directions')

const heavy=[]
for(const wait of [0,27,78,200]){
 const g=new Combat(33)
 const front=g.spawn(137,0,3,true),back=g.spawn(-112,0,3,true),far=g.spawn(396,0,3,true)
 for(const e of g.foes){e.lock=10;e.speed=0}
 g.crit=0
 move(g,1,{load:true,release:wait===0})
 move(g,wait)
 assert.equal(g.total,0)
 move(g,80,{release:!!wait})
 assert.equal(g.draws,1)
 assert.equal(back.hp,back.max)
 assert.equal(far.hp<far.max,wait>=78)
 assert.equal(g.fullDraws,Number(wait>=78))
 heavy.push([wait,front.max-front.hp,far.max-far.hp])
}
assert(heavy[2][1]>heavy[1][1]&&heavy[1][1]>heavy[0][1]);assert.equal(heavy[2][1],heavy[3][1])
const cancel=new Combat(14)
move(cancel,85,{load:true})
move(cancel,6,{dash:true,x:1})
move(cancel,90,{release:true})
assert.equal(cancel.draws,0)
assert(cancel.anchor&&cancel.charge===0)
const slide=new Combat(25)
slide.spawn(151,0,3,true)
move(slide,8,{dash:true,x:1})
move(slide,65,{attack:true,aim:Math.PI})
assert.equal(slide.counters,1);assert.equal(slide.attacks,1)
assert.equal(slide.cues.filter(e=>e.name==='riposte').length,1)
const late=new Combat(12)
move(late,95,{dash:true,x:1})
move(late,60,{attack:true})
assert(!late.cues.some(e=>e.name==='riposte'))
pass('tap vs release, full-charge cap, long reach, dash cancellation, manual slide buffer and expiry')

const pull=new Combat(44)
const stout=pull.spawn(277,0,3,true),outside=pull.spawn(-444,0,3,true)
for(const e of pull.foes)e.speed=0
for(const x of [154,465])pull.shots.push({x,y:8,speed:0,life:4,angle:0,kind:2,r:7})
move(pull,51,{skill:true})
assert(stout.x<147&&stout.x>64&&stout.hp<stout.max)
assert(outside.hp===outside.max&&outside.x===-444)
assert.deepEqual(pull.shots.map(b=>b.x),[465])
move(pull,60,{skill:true})
assert.equal(pull.tides,1)
move(pull,520)
move(pull,64,{skill:true})
assert.equal(pull.tides,2)
const shatter=new Run(4)
shatter.foes=[]
const machine=shatter.spawn(299,0,4,true)
machine.speed=0;machine.lock=9
move(shatter,90,{load:true})
move(shatter,65,{release:true})
assert.equal(shatter.plates,1)
move(shatter,65,{load:true,release:true})
assert(shatter.exposed>0&&shatter.plates===0)
pass('undertow radial distance, bullet removal, lockout and cooldown, two armour plates on full release')

// A real three-cut chain against a heavy target. Sample the whole motion,
// including the frames after impact, to distinguish stun from a launch.
const duel=new Combat(539),victim=duel.spawn(149,0,3,true)
let lift=0,locked=[],reactions=new Set(),frozen=[]
for(let i=0;i<134;i++){
 duel.update(1/120,{...noInput(),attack:[0,22,51].includes(i)})
 if(duel.freeze>0){frozen.push(duel.freeze);duel.freeze=0}
 const p=duel.p
 if(victim.react>0)reactions.add(victim.reaction)
 if(p.action==='cut'&&p.phase>=.5&&p.phase<.76)
   locked.push(p.x+bodySize*pose('cut',p.phase,0).stance[0][0])
 lift=Math.max(lift,victim.lift)
}
const hits=duel.cues.filter(x=>x.name==='hit'&&x.source==='main')
assert.deepEqual(hits.slice(0,3).map(x=>x.form),[0,1,2])
assert(hits.every(x=>x.targetId===victim.id))
assert(lift>26&&duel.cues.some(e=>e.name==='land'))
assert(locked.length>5&&Math.max(...locked)-Math.min(...locked)<1e-6)
assert.deepEqual([...reactions],['h','u','d'])
assert.deepEqual(frozen.slice(0,3),[.034,.042,.078])
const wall=new Combat(5)
const wallBase=block(0,0).islands[0]
wall.p.x=wallBase.x;wall.p.y=wallBase.y+194
wall.spawn(wallBase.x,wallBase.y+wallBase.r+16,1,true)
move(wall,38,{attack:true,aim:-Math.PI/2})
assert(wall.cues.some(c=>c.name==='wall'))
const empty=new Combat(311)
const foe=empty.spawn(120,0,1,true)
move(empty,4,{attack:true});foe.x=503;move(empty,22)
assert.equal(foe.hp,foe.max)
assert(!empty.cues.some(c=>c.name==='hit'));assert.equal(empty.freeze,0)
pass('three reactions, foot plant, armour mass, landing and wall events, no ghost hits')
const view=range.map((r,i)=>({form:forms[i],radius:r,key:contacts[i]}))
for(const [i,entry] of view.entries()){
 const reach=pose(forms[i],contacts[i],0).tip[0]*2
 assert.equal(entry.radius,reach)
 const group=sheet.groups[entry.form]
 for(const yaw of group.angles)for(const direction of [1,-1]){
   const angle=direction===1?yaw*Math.PI/180:Math.PI-yaw*Math.PI/180
   const impact=pose(entry.form,entry.key,angle)
   const ready=pose(entry.form,entry.key-.00001,angle)
   assert.equal(ready.id+1,impact.id,'premature contact pose')
   assert.equal(impact.sign,direction)
 }
}
pass('attack contact is the first tick of the impact pose in all baked directions')
const frames=sheet.frames,occupancy=Buffer.alloc(sheet.width*sheet.height)
for(const file of ['art/actors.webp','art/depth.png']){
 const buffer=await sharp(file).metadata()
 assert.equal(buffer.width,sheet.width)
 assert.equal(buffer.height,sheet.height)
 assert(buffer.height<=4096&&buffer.width<=4096)
}
for(const [i,f] of frames.entries()){
 const [x,y,w,h]=f.box
 assert(x>1&&y>1&&x+w<sheet.cell-1&&y+h<sheet.cell-1,'sprite bounds '+i)
 const u=f.x+x,v=f.y+y
 assert(u>0&&v>0&&u+w<sheet.width&&v+h<sheet.height)
 for(let j=0;j<h;j++){
  const off=(v+j)*sheet.width+u
  assert(!occupancy.subarray(off,off+w).includes(1),'atlas overlap '+i)
  occupancy.fill(1,off,off+w)
 }
}
for(const [k,factory] of machines.entries()){
 const m=factory()
 const snapshot=()=>{const out=[];m.root.traverse(b=>{if(b.isBone)out.push(...b.matrixWorld.elements)});return out}
 recoil(m,k,'h',.21)
 const rest=snapshot()
 for(const style of ['u','d','h'])recoil(m,k,style,.69)
 recoil(m,k,'h',.21)
 assert.deepEqual(snapshot(),rest,'reaction depends on previous bake '+k)
}
pass('packed atlas bounds, no overlapping frames, independent reaction clips')
const model=runner(),cloth=new Streamers()
// The authored body poses and the atlas sampling density have different jobs.
for(const [name,count] of Object.entries({idle:8,run:8,glide:10,dash:7,bank:8,cut:8,rise:8,split:12,iai:7,vent:16})){
 const clip=model.library.clips[name],times=clip.keys
 assert.equal(times.length,count,name+' principal poses')
 assert.equal(times[0],0)
 assert(clip.loop?times.at(-1)<1:times.at(-1)===1,name+' cycle boundary')
 const ends=clip.loop?[...times,1]:times
 const intervals=ends.slice(1).map((end,i)=>end-times[i])
 assert(intervals.every(dt=>dt>0)&&Math.max(...intervals)>1.3*Math.min(...intervals),name+' pose timing')
}
pass('principal poses, nonuniform timing and single cycle boundaries')
const stats={head:100,chest:100,hip:100,hair:100,ground:100,strapError:0,streamers:0,samples:0}
const blade=[]
model.sword.getObjectByName('tempered_steel').traverse(m=>{
 if(!m.isMesh)return
 const attr=m.geometry.attributes.position
 for(let j=0;j<attr.count;j++)blade.push([m,attr.getX(j),attr.getY(j),attr.getZ(j)])
})
for(const [name,n] of Object.entries(actionCounts)){
 const group=sheet.groups[name]
 const steps=group.loop?n:n-1
 for(let i=0;i<=100;i++){
  animate(model,name,i/100)
  const skull=point(model.head),pelvis=point(model.hip),chest=point(model.spine,0,10,0)
  const hair=model.hair.flat().map(b=>point(b))
  for(const [mesh,x,y,z] of blade){
    const q=point(mesh,x,y,z)
    stats.ground=Math.min(stats.ground,q.y)
    stats.head=Math.min(stats.head,q.distanceTo(skull))
    stats.hip=Math.min(stats.hip,q.distanceTo(pelvis))
    stats.chest=Math.min(stats.chest,q.distanceTo(chest))
    for(const knot of hair)stats.hair=Math.min(stats.hair,q.distanceTo(knot))
  }
  stats.samples++
 }
 for(let i=0;i<n;i++){
  animate(model,name,i/steps)
  for(const [v,yaw] of group.angles.entries()){
    const frame=frames[group.start+v*n+i]
    for(let j=0;j<3;j++){
      cloth.update({...frame,sign:v%2?1:-1,yaw},{x:i*4,y:0},i/30,1/60,.5)
      const [tx,ty]=frame.tail
      for(const [k,bones] of cloth.bones.entries()){
        assert.equal(bones[0].x,sheet.axis+tx*(v%2?1:-1));assert.equal(bones[0].y,sheet.base+ty+1+k)
        for(let l=1;l<bones.length;l++){
          const a=bones[l-1],b=bones[l]
          const length=Math.hypot(b.x-a.x,b.y-a.y)
          assert(b.x>0&&b.x<sheet.cell&&b.y>0&&b.y<sheet.cell)
          stats.strapError=Math.max(stats.strapError,Math.abs(length-(k?3.12:4.45)*(.77+.23*Math.cos(yaw*Math.PI/180))))
        }
      }
      stats.streamers++
    }
  }
 }
}
assert(stats.chest>6.4&&stats.hip>6.4&&stats.head>6.45&&stats.hair>5&&stats.ground>0&&stats.strapError<1e-9,JSON.stringify(stats))
pass('all atlas bounds, guard to body clearances, cloth attachment, stable link length')

assert.deepEqual(simulate(2509,'active'),simulate(2509,'active'))
const scores=[]
for(const mode of ['idle','walk','active','hunt']){
  for(let i=0;i<12;i++)scores.push(simulate(110+i,mode))
}
assert(scores.every(r=>r.status==='clear'||r.status==='dead'))
assert(scores.some(r=>r.status==='clear'&&r.sec===finale&&r.boxes===cacheTimes.length&&r.ults>0&&r.reverses>0))
assert(scores.filter(r=>r.mode==='idle'||r.mode==='walk').every(r=>r.status==='dead'&&r.kills===0))
pass('determinism and 48 simulated runs across four input strategies')
const results={tests,manual,angles,heavy,navigation,sheetPoses:frames.length,stats,view,contact:{frozen,lift,lockedRange:Math.max(...locked)-Math.min(...locked)},moduleCount:modules.length,runs:scores}
if(process.argv.includes('--report'))writeFileSync('verification/aftertide/checks.json',JSON.stringify(results,null,2)+'\n')
console.log(tests,stats,frames.length,existsSync('release/末日潮汐.html')?'candidate present':'source')
console.table([...new Set(scores.map(r=>r.mode))].map(mode=>{
 const batch=scores.filter(r=>r.mode===mode),cleared=batch.filter(r=>r.status==='clear')
 const mean=k=>Math.round(batch.reduce((s,r)=>s+r[k],0)*10/batch.length)/10
 return {mode,clears:cleared.length,n:batch.length,seconds:mean('sec'),kills:mean('kills'),peak:mean('peak')}
}))

