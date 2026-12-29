// Replay the 2nd airdrop. Movement, attack timing and the resulting menus
// run at the shipping fixed timestep. The only placements are in this fixture.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {cacheTimes,Run} from '../src/run.ts'
import {foeDefs,noInput,hawserRadius} from '../src/combat.ts'
import {at,cp,dir,dist,limit,PI,foeModel} from '../src/shared.ts'
import {block} from '../src/blocks.ts'
const step=(g,keys)=>g.update(1/120,{...noInput(),...keys})
const advance=(g,n)=>{for(let i=0;i<n;i++)step(g)}
function field(seed){
  const g=new Run(seed)
  Object.assign(g,{foes:[],elite:7,swarm:30,formation:10,nextSpawn:2000,nextOath:3})
  return g
}
function ready(){
  const g=field(326)
  const box={x:284,y:0,capture:0,t:1,guarded:true}
  g.caches.push(box)
  advance(g,55)
  const e=box.guard
  assert(e&&e.kind===9&&e.mooring)
  const q={x:(box.x+e.x)/2,y:(box.y+e.y)/2},normal=dir(e,box)+PI/2
  return {g,box,e,q,normal}
}
const report={interval:1/120,placements:0,guards:0,checks:[]}
for(let i=0;i<180;i++){
  const g=field(1986+i),b=block(i%13-6,Math.floor(i/13)-7)
  const loc=limit(at(b,PI*.19*i,Math.floor(i*194.3)%880),14)
  Object.assign(g.p,loc)
  for(const t of cacheTimes){
    g.time=t;step(g)
    const box=g.caches.at(-1)
    assert.equal(box.guarded,t!==cacheTimes[0])
    box.t=1
    const q=limit(at(box,dir(box,g.p),510),14)
    Object.assign(g.p,q)
    step(g)
    const e=box.guard
    if(t===cacheTimes[0]){assert(!e);continue}
    report.placements++
    if(!e)continue
    report.guards++
    assert(Math.abs(dist(e,box)-256)<1e-5)
    for(let s=0;s<=256;s+=4){
      const on=at(box,dir(box,e),s)
      assert(dist(on,limit(cp(on),14))<1e-5)
    }
  }
}
assert(report.guards>=report.placements*.97)
for(const offset of [0,hawserRadius-1,hawserRadius+1]){
  const {g,e,box,q,normal}=ready()
  Object.assign(g.p,at(q,normal,offset))
  const hp=g.p.hp
  advance(g,51)
  assert(e.wind>0&&e.intent===13)
  const origin=cp(e)
  assert.deepEqual(e.target,cp(box))
  advance(g,140)
  assert.deepEqual(cp(e),origin)
  assert(g.cues.some(c=>c.name==='sight'&&c.variant===9))
  assert.equal(hp-g.p.hp,offset<hawserRadius?foeDefs[9].harm:0)
  assert.equal(g.boxes,0)
  report.checks.push(['pulse',offset,hp-g.p.hp])
}
for(const side of [-1,1]){
  const {g,e,q,normal}=ready()
  Object.assign(g.p,at(q,normal,148*side))
  advance(g,106)
  assert(e.wind>0)
  step(g,{dash:{angle:dir(g.p,q),steer:true}})
  advance(g,10)
  assert.equal(g.boxes,0)
  assert(g.p.dash>0&&g.caches[0].cut)
  assert.equal(e.wind,0)
  assert(!e.mooring&&e.stun>1.5)
  advance(g,45)
  assert.equal(g.boxes,1)
  assert.equal(g.state,'cargo')
  assert(g.cableLoot&&g.offered.length===3)
  assert.equal(g.caches.length,0)
  assert.equal(g.p.hp,g.p.max)
  assert.equal(g.cues.filter(c=>c.name==='cable').length,1)
  g.select(0);advance(g,18)
  assert.equal(g.boxes,1)
  report.checks.push(['dash',side,g.boxes])
}
{
  const {g,e,box}=ready()
  Object.assign(g.p,cp(box))
  advance(g,80)
  assert.equal(g.boxes,0)
  advance(g,3)
  assert.equal(g.boxes,1)
  assert(!e.mooring&&!g.cableLoot)
  assert.equal(g.state,'cargo')
  g.select(1);advance(g,225)
  assert(g.shots.some(s=>s.kind===9)||g.cues.some(c=>c.name==='shot'))
  report.checks.push(['hold',g.boxes])
}
{
  const {g,e,box}=ready()
  g.strike(e,e.max*2,0,'#fff')
  assert(g.discoveries.has(9))
  assert.equal(g.wrecks.at(-1).kind,foeModel(9))
  assert.notEqual(foeModel(9),foeModel(4,true))
  advance(g,4)
  assert.equal(g.foes.length,0)
  assert.equal(g.boxes,0)
  Object.assign(g.p,cp(box));advance(g,85)
  assert.equal(g.state,'cargo');assert(!g.cableLoot)
  assert(g.scrap.every(s=>Number.isFinite(s.value)))
  report.checks.push(['kill and occupy',g.boxes])
}
const target='verification/tides12/'
mkdirSync(target,{recursive:true})
writeFileSync(target+'winch.json',JSON.stringify(report,null,2)+'\n')
console.log(report)
