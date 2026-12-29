// Profile actual WebGL texture uploads during the same sequence of turns,
// dashes, returns and sliding cuts. Force a sync after each frame.
import {localPreview} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const key=process.argv[2]??'now'
const suite=process.argv[3]??'aftertide'
const dest='temp/'+suite+'/transfer-'+key+'/'
mkdirSync(dest,{recursive:true})
mkdirSync('verification/'+suite,{recursive:true})
await localPreview('',async page=>{
 await page.locator('.home').waitFor()
 const {stats,imgs}=await page.evaluate(async()=>{
   const {camera}=await (await import('/src/main.ts')).session
   const {Run}=await import('/src/run.ts')
   const {noInput}=await import('/src/combat.ts')
   const w=camera.world,gl=w.renderer.getContext(),n=w.actor.trails.image.width
   const counter={frames:0,hero:0,ghosts:0,historyBytes:0,poseBytes:0,calls:0,sizes:{}}
   const upload2=gl.texSubImage2D.bind(gl),upload3=gl.texSubImage3D.bind(gl)
   gl.texSubImage2D=(...args)=>{
     if(args[8]===w.actor.map.image.data){
       const size=args[4]
       counter.sizes[size]=(counter.sizes[size]??0)+1
       counter.hero++;counter.poseBytes+=size*args[5]*4
     }
     if(args[4]===n){
       if(args[5]===n*5){counter.historyBytes+=n*n*20;counter.ghosts++;counter.calls++}
     }
     return upload2(...args)
   }
   gl.texSubImage3D=(...args)=>{
     if(args[5]===n&&args[6]===n){
       counter.historyBytes+=n*n*args[7]*(args[8]===gl.RED?1:4);counter.ghosts++;counter.calls++
     }
     return upload3(...args)
   }
   const raw=new Uint8Array(4),readback=[],submit=[],imgs=[]
   const g=new Run(85842,true)
   camera.reset(g);camera.fade=0
   const measured=[],turn=[]
   for(let i=0;i<372;i++){
     if(i%2===0)await new Promise(requestAnimationFrame)
     const beat=i%62
     const a=(i%124<62?0:Math.PI)+Math.sin(i*.029)*.29
     const keys={...noInput(),x:Math.cos(a),y:Math.sin(a),aim:a}
     if(beat===17)keys.dash={angle:a,steer:true}
     if(beat===31)keys.attack=true
     if(beat===48)keys.dash={angle:a,steer:false}
     g.update(1/120,keys)
     g.update(1/120,{...keys,dash:false,attack:false})
     const before=performance.now(),prior=counter.ghosts
     w.draw(g,1/60,[])
     const t=performance.now()
     gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,raw)
     const end=performance.now()
     counter.frames++
     if(i>=62){
       submit.push(t-before);readback.push(end-before)
       if(counter.ghosts!==prior)measured.push(end-before)
       if(g.p.action==='bank')turn.push(i)
     }
     if([69,82,89,111,116,129,142,151,175,186,208,240,270,309,351,365].includes(i))
       imgs.push(w.renderer.domElement.toDataURL('image/png').split(',')[1])
   }
   function sample(a){
     a.sort((x,y)=>x-y)
     return {n:a.length,mean:+(a.reduce((s,v)=>s+v,0)/a.length).toFixed(3),median:+a[a.length>>1].toFixed(2),p95:+a[Math.floor(a.length*.95)].toFixed(2)}
   }
   return {stats:{...counter,n,turning:turn.length,submit:sample(submit),readback:sample(readback),newTrail:sample(measured),error:gl.getError()},imgs}
 })
 assert.equal(stats.error,0)
 assert(stats.ghosts>40&&stats.hero>350)
 imgs.forEach((img,i)=>writeFileSync(dest+i+'.png',Buffer.from(img,'base64')))
 console.log(key,stats)
 writeFileSync('verification/'+suite+'/transfer-'+key+'.json',JSON.stringify(stats,null,2)+'\n')
},1280,720)
