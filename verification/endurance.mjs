// Accelerated resource lifetime check. Real 120 Hz travel through streets,
// render one sample every 100 ms. This is not a frame-rate benchmark.
import {localPreview} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dest=process.argv.includes('--tides')?'verification/tides12':'verification/aftertide'
mkdirSync(dest,{recursive:true})
await localPreview('',async page=>{
 await page.locator('.home').waitFor()
 const report=await page.evaluate(async()=>{
   const s=await (await import('/src/main.ts')).session
   const {noInput}=await import('/src/combat.ts')
   const {Run}=await import('/src/run.ts')
   const {districts}=await import('/src/blocks.ts')
   const w=s.camera.world,gl=w.renderer.getContext()
   s.camera.resize(1280,720,.72)
   const log=[],unique=new Set()
   let g=new Run(72,true),last=g.location,crossings=0,frames=0,steps=0
   const sample=(section)=>{
     const info=w.renderer.info,tiles=w.scene.children.find(n=>n.isGroup)
     log.push({section,steps,crossings,frames,unique:unique.size,x:Math.round(g.p.x),y:Math.round(g.p.y),
       textures:info.memory.textures,geometries:info.memory.geometries,programs:info.programs.length,
       chunks:tiles.children.length,visible:tiles.children.filter(c=>c.visible).length,glError:gl.getError()})
   }
   s.camera.reset(g);w.draw(g,1/60)
   sample('launch')
   for(const [x,y] of [[1,0],[0,-1],[-1,0],[0,1],[1,1],[-1,-1]]){
     const keys={...noInput(),x,y}
     for(let n=0;n<1000;n++){
       for(let k=0;k<12;k++){g.update(1/120,keys);steps++}
       if(g.location!==last){crossings++;last=g.location}
       unique.add(g.location.col+','+g.location.row)
       w.draw(g,.1);frames++
       if(frames%200===0)sample('tour')
       if(frames%4===0)await new Promise(requestAnimationFrame)
     }
   }
   const visited=[...g.visited].map(i=>districts[i].name)
   for(let i=0;i<24;i++){
     g=new Run(78+i,false)
     s.camera.reset(g)
     for(let j=0;j<5;j++){g.update(1/120,{...noInput(),attack:!j});w.draw(g,1/120)}
     if(i%4===3)sample('reset')
     await new Promise(requestAnimationFrame)
   }
   return {steps,seconds:steps/120,frames,crossings,visited,unique:unique.size,log}
 })
 const r=report.log
 const values=k=>r.map(a=>a[k])
 const range=k=>[Math.min(...values(k)),Math.max(...values(k))]
 console.log('world lifetime',report.crossings,report.unique,report.visited,range('chunks'),range('textures'),range('geometries'),range('programs'))
 assert(r.every(a=>a.glError===0&&a.visible===9&&a.chunks<=25))
 assert(range('textures')[1]-range('textures')[0]<=3&&range('geometries')[1]-range('geometries')[0]<=9)
 assert(report.unique>70&&report.visited.length===9)
 writeFileSync(dest+'/endurance.json',JSON.stringify({mode:'10 simulated minutes, world streaming, 10 Hz render samples, 24 arena resets; not FPS',browser:page.context().browser().version(),...report},null,2)+'\n')
},1280,720)
