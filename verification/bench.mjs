// Fixed 720p combat load. Record browser frame times and CPU submission times
// separately. Enemy placement, inputs and the time step stay identical.
import {localPreview} from './browser.mjs'
import {mkdirSync,writeFileSync,statSync} from 'node:fs'
const tag=process.argv[2]??'current'
mkdirSync('verification/aftertide',{recursive:true})
await localPreview('',async page=>{
 await page.locator('.home').waitFor()
 const result=await page.evaluate(async()=>{
  const {camera}=await (await import('/src/main.ts')).session
  const {Combat,noInput}=await import('/src/combat.ts')
  const actor=camera.world.actor,base=actor.sample.bind(actor)
  let cpu=0
  actor.sample=(...args)=>{
    const t=performance.now(),r=base(...args)
    cpu=performance.now()-t;return r
  }
  const trials=[]
  const summarize=x=>{
     x=x.slice(35).sort((a,b)=>a-b)
     const val=p=>+x[Math.floor((x.length-1)*p)].toFixed(3)
     return {n:x.length,mean:+(x.reduce((s,v)=>s+v,0)/x.length).toFixed(3),median:val(.5),p95:val(.95),p99:val(.99),max:val(1)}
  }
  for(const count of [0,64]){
   const g=new Combat(1458)
   for(let j=0;j<count;j++){
     const q=g.spawn(-450+(j%12)*83,-385+Math.floor(j/12)*128,j%4,true)
     q.hp=q.max=1e5;q.speed=0;q.lock=200
   }
   camera.reset(g);camera.fade=0
   const frame=[],draw=[],rig=[],step=[],solve=[]
   let old=performance.now()
   for(let i=0;i<335;i++){
     await new Promise(requestAnimationFrame)
     const t=performance.now();frame.push(t-old);old=t
     const input={...noInput(),x:i%152<38||i%152>=114?1:-1,attack:count>0&&i%19===8,aim:i*.07}
     let pose=0
     for(let n=0;n<2;n++){
       g.update(1/120,input);input.attack=false;g.freeze=0
       const begin=performance.now()
       actor.advance(g.p,g.time,1/120)
       pose+=performance.now()-begin
     }
     const now=performance.now()
     // Include fixed-step solving in both actor and submission totals.
     step.push(now-t-pose);solve.push(pose)
     camera.draw(g,1/60,1/60);rig.push(cpu+pose);draw.push(performance.now()-now+pose)
   }
   trials.push({count,interval:summarize(frame),late:frame.slice(35).filter(f=>f>25).length,submit:summarize(draw),rig:summarize(rig),solve:summarize(solve),rule:summarize(step),bodies:g.foes.length})
  }
  return {viewport:[innerWidth,innerHeight],engine:navigator.userAgent,trials}
 })
 const bytes=Object.fromEntries(['actors.webp','anim.json'].map(k=>[k,statSync('art/'+k).size]))
 writeFileSync('verification/aftertide/bench-'+tag+'.json',JSON.stringify({...result,bytes},null,2)+'\n')
 console.log(tag,bytes,result.trials.map(t=>[t.count,t.bodies,t.interval.median,t.interval.p95,t.late,t.submit.mean,t.rig.mean]))
},1280,720)
