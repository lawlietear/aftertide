// Behaviour checks at the actual combat tick. Graphics, OS input and
// wall-clock runs have independent browser receipts in tides12/.
import test from 'node:test'
import {strict as assert} from 'node:assert'
import {Duel} from '../src/drill.ts'
import {Run,names,finale,bossAt,cacheTimes,oathTimes,populationLimit} from '../src/run.ts'
import {Combat,foeDefs,noInput} from '../src/combat.ts'
import {readRefuge,settleRefuge} from '../src/refuge.ts'
import {cp,dist,ICE} from '../src/shared.ts'
const h=1/120
const step=(g,n=1,key={})=>{
  for(let j=0;j<n;j++)g.update(h,{...noInput(),...(j?{}:key)})
}
const waitFor=(g,ready,n=360)=>{
  for(let j=0;j<n&&!ready();j++)step(g)
  assert(ready(),'timed out at '+g.time)
}
const target=(g,k,x,y=0)=>{
  const e=g.spawn(x,y,k,true)
  e.speed=e.lock=0
  return e
}
const hits=(g,source)=>g.cues.filter(c=>c.name==='hit'&&c.source===source)
function clearStreet(){
  const g=new Run(623)
  g.foes.length=0;g.nextSpawn=9999
  return g
}
test('裂帆鳐的双束中央可以穿行，下一击是单束，预警锁定后可横移',()=>{
 for(const y of [0,59,-59,112]){
  const g=new Combat(61),e=target(g,10,288)
  step(g);assert.equal(e.intent,14)
  const to=cp(e.target)
  g.p.y=y;waitFor(g,()=>!e.wind)
  assert.deepEqual(cp(e.target),to)
  assert.equal(g.p.max-g.p.hp,Math.abs(y)===59?foeDefs[10].harm:0)
  const beams=g.cues.filter(x=>x.name==='sight')
  assert.equal(beams.length,2)
  assert(beams.every(x=>x.variant===10&&x.size===23))
  g.p.inv=0;e.lock=0;step(g)
  assert.equal(e.intent,7)
  const hp=g.p.hp
  g.p.y+=146;waitFor(g,()=>!e.wind)
  assert.equal(g.p.hp,hp)
 }
})
test('烛脊蜈四次连爆按锁定顺序结算，已埋下的爆点会保留',()=>{
 const g=new Combat(62),e=target(g,11,210)
 step(g);assert.equal(e.intent,15)
 waitFor(g,()=>!e.wind)
 const points=g.marks.map(cp)
 assert.equal(points.length,4);assert(g.marks.every(z=>z.owner===11))
 g.strike(e,9999,0,ICE)
 assert(e.hp<=0)
 Object.assign(g.p,points[0]);const hp=g.p.hp
 waitFor(g,()=>g.marks.length<4)
 assert.equal(g.p.hp,hp-foeDefs[11].harm)
 assert.equal(g.lastHarm,'烛脊蜈')
 g.p.y=200;waitFor(g,()=>!g.marks.length)
 assert.deepEqual(g.cues.filter(c=>c.name==='explode'&&c.variant===-1).map(cp),points)
})
test('水母只治疗附近普通异体，不治疗首领和同类，击杀救急有血线限制',()=>{
 const g=new Combat(63),e=target(g,12,280),group=[]
 for(const [k,x,y] of [[3,161,42],[7,274,106],[4,343,-109],[3,-275,0],[12,423,8]]){
  const q=target(g,k,x,y);q.hp=1;q.lock=99;group.push(q)
 }
 step(g);assert.equal(e.intent,16)
 waitFor(g,()=>!e.wind)
 assert.deepEqual(group.map(q=>q.hp),[1+Math.ceil(group[0].max*.4),1,1,1,1])
 e.lock=0;step(g);assert.equal(e.intent,2)
 waitFor(g,()=>!e.wind)
 assert.equal(g.shots.length,3)
 for(const hp of [33,94]){
   const run=clearStreet();run.p.hp=hp;run.strike(target(run,12,51),1e4,0,ICE)
   assert.equal(run.p.hp,hp===33?39:94)
 }
})
test('蚀铠卫的正面格挡可绕过、贯穿，盾击只伤扇形内，出手后有破绽',()=>{
 const damage=(source,x,power)=>{
  const g=new Combat(66),e=target(g,13,118)
  g.p.x=x;g.power=power
  g.strike(e,100,Math.PI,ICE,1,source)
  const guarded=source==='main'&&x===0
  assert.equal(!!hits(g,source)[0].guarded,guarded)
  if(guarded)assert(!e.react&&!e.stun&&!e.recoil.x&&!e.recoil.y)
  return e.max-e.hp
 }
 const normal=damage('main',260,0)
 assert(normal>75&&damage('main',0,0)<normal*.3)
 for(const key of ['iai','return','finish'])assert.equal(damage(key,0,1),damage(key,260,1))
 for(const [x,y,take] of [[0,0,true],[242,0,false],[0,177,false]]){
  const g=new Combat(67),e=target(g,13,118)
  step(g);assert.equal(e.intent,17)
  Object.assign(g.p,{x,y});waitFor(g,()=>!e.wind)
  assert.equal(g.p.max-g.p.hp,take?18:0)
  assert(e.stun>=1.1)
  g.p.x=g.p.y=0;g.strike(e,100,0,ICE)
  assert(e.max-e.hp>80)
 }
})
test('织夜蛾的扇弹沿自己的轨迹折回，可用逆潮在返程消除',()=>{
 const g=new Combat(78),e=target(g,14,264)
 step(g);assert.equal(e.intent,18)
 g.p.y=290;waitFor(g,()=>!e.wind)
 assert.equal(g.shots.length,5)
 const first=g.shots.map(b=>({origin:cp(b),angle:b.angle,b}))
 step(g,139)
 assert(g.shots.every(b=>b.turnIn>0))
 const prev=g.shots.map(cp);step(g,12)
 for(const [i,{b,angle}]of first.entries()){
  assert.equal(b.turnIn,undefined)
  assert(Math.abs(Math.cos(angle-b.angle)+1)<1e-8)
  const delta=dist(prev[i],b)
  assert(delta<30)
 }
 Object.assign(g.p,cp(first[2].b));g.p.inv=.6
 step(g,22,{skill:true})
 assert(!g.shots.includes(first[2].b))
})
test('潮契可混选或专精，弦月按命中刀次数蓄积，打空不增，不对多人重复',()=>{
 for(const rank of [1,2,3]){
  const g=clearStreet()
  for(let j=0;j<3;j++){
   g.offered=[19,20,21];g.state='oath';g.select(j<rank?0:j)
  }
  assert.equal(g.levels[19],rank);assert.equal(g.oathCount,3);assert.equal(g.level,1)
  step(g,45,{attack:true,aim:0})
  assert.equal(g.freeze,0);assert.equal(g.moonHits,0);assert.equal(g.wakes.length,0)
  for(let i=0;i<5-rank;i++){
   g.foes.length=0
   for(const y of [-29,29]){const q=target(g,3,g.p.x+71,y);q.lock=99;q.hp=q.max=9999}
   step(g,1,{attack:true,aim:0})
   waitFor(g,()=>g.strikeDone)
   assert.equal(g.moonHits,i===4-rank?0:i+1)
   if(i<4-rank)waitFor(g,()=>!g.swingLeft)
  }
  const q=target(g,3,g.p.x+360);q.lock=99
  waitFor(g,()=>!!hits(g,'moon').length)
  assert(q.hp<q.max)
  const n=hits(g,'moon').length
  step(g,31);assert.equal(hits(g,'moon').length,n)
 }
})
test('烬步的冲刺和折返各有三次独立灼烧，结束即移除',()=>{
 const g=clearStreet();g.levels[20]=2
 const q=target(g,3,115);q.hp=q.max=9999;q.lock=99
 step(g,31,{dash:{angle:0,steer:true}})
 step(g,156,{dash:{angle:0,steer:false}})
 assert.equal(g.reverse,1);assert.equal(hits(g,'ember').length,6)
 assert.equal(g.wakes.length,0)
})
test('镜守仅在战技真正释放后生效，不消耗于无敌期或连续伤害',()=>{
 const g=clearStreet();g.levels[21]=2;g.p.inv=0
 const e=target(g,3,103);e.lock=99
 step(g,1,{art:0})
 const duration=g.mirrorLeft
 assert(duration>2.38)
 step(g,6,{art:0});assert(g.mirrorLeft<duration)
 g.p.inv=.5;g.harm(15,3,e);assert(g.mirrorLeft>0)
 g.p.inv=0;g.harm(15,3,e);g.harm(15,3,e)
 assert.equal(g.p.hp,g.p.max)
 assert.equal(g.mirrorLeft,0);assert.equal(hits(g,'mirror').length,1)
 step(g,120);g.harm(15,3,e);assert.equal(g.p.hp,g.p.max-15)
})
test('混契联动只触发一次，折返给盾且碎镜后下一刀才放出弦月',()=>{
 const g=clearStreet()
 for(const i of [0,1,2]){
  g.offered=[19,20,21];g.state='oath';g.select(i)
 }
 const foes=[-32,32].map(y=>target(g,3,106,y))
 for(const q of foes){q.hp=q.max=99999;q.lock=99}
 step(g,32,{dash:{steer:true,angle:0}})
 assert.equal(g.moonHits,1)
 assert.equal(hits(g,'ember').length,2)
 assert.equal(g.mirrorLeft,0)
 step(g,26,{dash:{steer:false,angle:0}})
 assert(g.mirrorLeft>1&&g.mirrorLeft<=1.2)
 assert.equal(g.moonHits,2)
 g.p.inv=0
 const hp=g.p.hp
 g.harm(23,3,foes[0])
 assert.equal(g.moonHits,3)
 assert.equal(g.mirrorLeft,0)
 assert.equal(g.p.hp,hp)
 assert(!g.wakes.some(w=>w.type==='moon'))
 step(g,30,{attack:true,aim:0})
 assert(g.wakes.some(w=>w.type==='moon'))
 assert.equal(g.moonHits,0)
})
test('新黑匣选择立即生效，不占普通改装等级或留下无法取得的重抽',()=>{
 const g=clearStreet();g.p.hp=30
 const max=g.p.max,rolls=g.rerolls
 for(const slot of [1,2]){
   g.kits.forEach(k=>k.cd=3)
   g.offered=[12,22,23];g.state='cargo';g.select(slot)
   assert.equal(g.level,1)
 }
 assert.equal(g.p.max,max+16);assert.equal(g.p.hp,82)
 assert.equal(g.rerolls,rolls+2);assert(g.sealed)
 assert(g.kits.every(k=>k.canCast));assert.equal(g.gear.length,0)
})
test('拥堵时渊母只预判一次，红圈锁定后转向可避，主动清群可解除封路',()=>{
 for(const mode of ['advance','turn','noElite','sparse']){
   const g=clearStreet()
   for(let j=0;j<95;j++)step(g,1,{x:1})
   const total=populationLimit-(mode==='sparse'?13:12)
   for(let j=0;j<total;j++){
     const e=target(g,!j&&mode!=='noElite'?7:0,g.p.x-463-j%14*42,g.p.y+(j%10-5)*48)
     e.lock=9
   }
   const hp=g.p.hp
   step(g,1,{x:1})
   if(mode==='noElite'||mode==='sparse'){assert(!g.marks.length);continue}
   const [ring]=g.marks,spot=cp(ring)
   assert(ring.owner===7&&ring.life>=.8&&ring.x>g.p.x+260)
   const dir=mode==='turn'?{y:1}:{x:1}
   for(let j=0;j<96;j++)step(g,1,dir)
   assert.deepEqual(cp(g.marks[0]),spot)
   assert.equal(g.p.hp,hp)
   for(let j=0;j<6;j++)step(g,1,dir)
   assert(!g.marks.length)
   assert.equal(g.p.hp,hp-(mode==='turn'?0:14))
 }
})
test('满街黑匣守卫给最终首领留出位置，容量恢复后可接战',()=>{
 const g=clearStreet()
 g.time=bossAt-.5;g.wave=8;g.nextOath=3;g.nextCache=5;g.elite=7;g.swarm=27
 for(let i=0;i<populationLimit-1;i++)target(g,0,-610-i%10*51,(i%13-6)*41)
 const box={x:g.p.x+226,y:g.p.y,t:3,capture:0,guarded:true}
 g.caches.push(box)
 step(g,62)
 assert(g.boss&&!box.guard&&g.foes.length===populationLimit)
 g.foes[0].hp=0
 step(g)
 assert(box.guard&&box.guard.mooring&&g.foes.length===populationLimit)
})
test('完整 72,000 步有十波、三次独立缔契与五次空投，倒计时不因选牌推进',()=>{
 const g=new Run(1249),oaths=[],waves=[],boxes=[]
 // No kills. Use invulnerability to saturate the director without mutating
 // its clock or removing enemies, then test evacuation with a live boss.
 g.p.inv=900
 let peak=0,bossAtTick=null
 for(let t=1;t<=72000;t++){
  step(g)
  assert(g.foes.length<=populationLimit)
  peak=Math.max(peak,g.foes.length)
  if(g.wave===waves.length)waves.push(names[g.wave])
  if(g.caches.length>boxes.length)boxes.push(Math.floor(g.time+.001))
  if(g.boss&&!bossAtTick)bossAtTick=t
  if(g.state==='oath'){
    oaths.push(Math.round(g.time))
    const paused=g.time
    step(g,90,{attack:true})
    assert.equal(g.time,paused);g.select(oaths.length-1)
  }
  if(g.state==='mod')g.select(0)
  g.cues.length=0
  if(t<72000)assert.equal(g.state,'active')
 }
 assert(peak>138)
 assert.equal(bossAtTick,bossAt*120)
 assert.deepEqual(waves,names);assert.equal(waves.length,10)
 assert.deepEqual(oaths,oathTimes);assert.deepEqual(boxes,cacheTimes)
 assert.equal(g.time,600);assert.equal(g.time,finale)
 assert.equal(g.state,'clear');assert(!g.bossSlain&&g.boss)
 assert.equal(g.attacks,0)
})
test('提前击破首领后仍有撤离战，结算只在 10:00 生效，击破奖励独立计算',()=>{
 const g=clearStreet();g.time=539.999;g.nextOath=3;g.nextCache=5;g.elite=7
 step(g)
 const b=g.boss;assert(b)
 b.spawn=.51;g.strike(b,500000,0,ICE)
 step(g);assert(!g.boss);assert(g.bossSlain);assert.equal(g.state,'active')
 g.time=599.995;step(g)
 assert.equal(g.state,'clear')
 const record={state:g.state,tour:g.tour,kills:g.kills,boxes:g.boxes,fullDraws:g.fullDraws,counters:g.counters,record:g.record,actions:10,discoveries:g.discoveries}
 const before=readRefuge()
 const reward=bonus=>settleRefuge(before,{...record,bossSlain:bonus},0)
 assert.equal(reward(true).earned-reward(false).earned,6)
})

test('异体试招覆盖十五种对手，横竖屏均可见预警或出招，不结算进度',()=>{
 for(const vertical of [false,true])for(const [i,def]of foeDefs.entries()){
   const g=new Duel({pressure:2,pair:[0,1],refuge:readRefuge({})},i,vertical)
   assert.equal(g.subject,def.name)
   assert.equal(g.tour,true)
   assert(!g.cleared)
   assert(g.instruction(true).length>3)
   let seen=false
   for(let t=0;t<120*7;t++){
     step(g)
     if(g.target.wind>0)seen=true
   }
   assert(seen,def.name+' never warned')
   assert.equal(g.p.hp,g.p.max)
   assert.equal(g.state,'active')
   assert.equal(g.level,1)
   assert.equal(g.scrap.length,0)
   if(i===4){
     g.boss.hp=g.boss.max/2;step(g)
     assert(g.enraged&&g.boss.changed)
     g.strike(g.boss,1e6,0,ICE);step(g)
     assert(!g.boss&&g.cleared&&!g.bossSlain)
   }
 }
})
test('绞索螺试招断缆后留在练习，过两分钟无潮契或黑匣弹窗',()=>{
 for(const vertical of [false,true]){
   const g=new Duel({pressure:0,pair:[0,1],refuge:readRefuge({})},9,vertical)
   step(g,55,{dash:{angle:g.p.angle,steer:true}})
   assert(g.cableLoot)
   assert.equal(g.boxes,1)
   assert.equal(g.caches.length,0)
   g.time=119.97;step(g,12)
   assert.equal(g.state,'active')
   assert(!g.target.mooring)
 }
})
