import {Run,bossAt,finale,populationLimit} from '../src/run.ts'
import {dist,dir} from '../src/shared.ts'
import {noInput} from '../src/combat.ts'
import {pathToFileURL} from 'node:url'

export function bot(g,mode,step){
  const p=g.p,keys=noInput()
  if(mode==='idle')return keys
  const near=g.nearest(p)
  const box=g.caches[0]
  const boss=g.boss
  let target=box??boss??near
  if(mode==='walk'){
    keys.x=Math.cos(g.time*.53)
    keys.y=Math.sin(g.time*1.06)*.54
    if(p.x>1020)keys.x=-1
    else if(p.x< -1020)keys.x=1
    if(p.y>326)keys.y=-.71
    else if(p.y< -326)keys.y=.71
    if(boss)target=boss;else return keys
  }
  if(target){
    const a=dir(p,target)
    if(dist(p,target)>(box?32:boss?134:69)){
      keys.x=Math.cos(a);keys.y=Math.sin(a)
    }else if(!box&&boss){
      keys.x=Math.sin(a);keys.y=-Math.cos(a)
    }
  }
  if(mode==='walk')return keys
  const danger=g.foes.find(e=>e.wind>0&&e.wind<.19&&dist(e,p)<(e.kind===1?216:e.kind===4?190:125))
  const blast=g.marks.find(e=>e.life<.18&&dist(e,p)<97)
  const haste=mode==='active'&&((step%300===0&&near&&dist(p,near)<290)||g.anchor&&g.anchor.time<.66)
  const reverse=mode==='hunt'&&g.anchor&&g.anchor.time<.44&&(!box||dist(p,box)>340)
  keys.dash=!!(haste||reverse||danger||blast)
  const foe=boss??near
  if(foe){
    keys.aim=dir(p,foe)
    const draw=mode==='hunt'&&step%480<78
    keys.load=draw&&step%480===0
    keys.release=mode==='hunt'&&step%480===78
    keys.attack=!draw&&step%31===0&&dist(p,foe)<239
    keys.skill=g.skillCD<=0&&dist(p,foe)<303
  }
  keys.fire=p.heat>=100
  return keys
}
export function simulate(seed,mode,priorities=null,trace=false){
  const g=new Run(seed),hits=[],timeline=[],slots=[]
  let step=0,pauses=0,high=0,choices=0,checks=0
  let next=10
  for(;step<120*(finale+1);step++){
    if(g.state==='dead'||g.state==='clear')break
    if(g.state!=='active'){
      const kit=priorities??[4,0,5,1,3,2,8,6,7,10,11,9]
      let pick=g.state==='cargo'?[13,15,14,12].find(k=>g.offered.includes(k)):kit.find(k=>g.offered.includes(k))
      if(g.p.hp<g.p.max*.43&&g.offered.includes(10))pick=10
      if(!g.offered.includes(pick))pick=g.offered[0]
      slots.push(pick);choices++
      g.select(g.offered.indexOf(pick))
    }
    g.update(1/120,bot(g,mode,step))
    if(g.freeze>0){pauses+=g.freeze;g.freeze=0}
    high=Math.max(high,g.foes.length)
    for(const e of g.cues)if(e.name==='damage')hits.push([g.time.toFixed(1),e.value,g.lastHarm])
    g.cues.length=0
    if(step%30===0){
      if (![g.p,...g.foes,...g.scrap,...g.rockets].every(e=>Number.isFinite(e.x+e.y)))throw Error('Invalid coordinates')
      if(g.foes.length>populationLimit||g.p.hp<0||g.p.hp>g.p.max||g.p.charges>2||g.p.charges<0||g.p.heat>100)throw Error('Invariant failed')
      checks++
    }
    if(g.time>=next){timeline.push([next,g.p.hp,g.level,g.kills,g.foes.length,g.casts,g.reverse,g.boss?.hp]);next+=10}
  }
  if(trace)console.log({hits,timeline,slots})
  return {mode,seed,status:g.state,sec:+g.time.toFixed(2),freeze:+pauses.toFixed(2),boss:g.time<bossAt?null:+(g.time-bossAt).toFixed(2),slain:g.bossSlain,kills:g.kills,max:g.record,level:g.level,attacks:g.attacks,draws:g.draws,slides:g.counters,tides:g.tides,choices,hp:g.p.hp,damageTaken:hits.reduce((v,e)=>v+e[1],0),reverses:g.reverse,ults:g.casts,boxes:g.boxes,peak:high,checks}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const runs=[]
 for(const mode of ['idle','walk','active','hunt'])for(let i=0;i<Number(process.argv[2]??3);i++)runs.push(simulate(110+i,mode,null,!!process.argv[3]&&i===0))
 console.table(runs)
}
