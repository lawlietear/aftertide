// Verify the published distribution as an anonymous browser. The local
// comparison serves the same /aftertide/ prefix and applies the same limits.
import {browserCheck} from './browser.mjs'
import {preview} from 'vite'
import {strict as assert} from 'node:assert'
import {writeFileSync,statSync,readdirSync} from 'node:fs'
const live=process.argv.includes('--live'),base='/aftertide/',label=live?'pages':process.argv.slice(2).find(arg=>!arg.startsWith('--'))??'web'
const local=live?undefined:await preview({mode:'web',base,logLevel:'warn',build:{outDir:'docs'},preview:{host:'127.0.0.1',port:5322,strictPort:true}})
const dir='verification/aftertide/'
const url=live?'https://lawlietear.github.io/aftertide/':'http://127.0.0.1:5322'+base
const expected=readdirSync('docs/assets').sort()
const files=expected.map(name=>[name,statSync('docs/assets/'+name).size])
try{
 await browserCheck(url,async(p,errors)=>{
   p.setDefaultTimeout(26000)
   const checkTitle=()=>p.locator('.home [data-act=start]').waitFor()
   await checkTitle()
   assert.equal(await p.title(),'末日潮汐　AFTERTIDE · 手动动作肉鸽')
   const status=new Map(),faults=[]
   p.on('requestfailed',r=>{if(!r.url().startsWith('data:'))faults.push([r.url().slice(0,160),r.failure()?.errorText])})
   p.on('response',r=>{
     if(!r.url().startsWith('data:'))status.set(r.url().replace(url,''),r.status())
   })
   const c=await p.context().newCDPSession(p)
   await c.send('Network.enable')
   if(!live){
     await c.send('Network.setCacheDisabled',{cacheDisabled:true})
     await c.send('Network.emulateNetworkConditions',{offline:false,latency:70,downloadThroughput:2500000,uploadThroughput:1000000})
   }
   await p.reload({waitUntil:'domcontentloaded'})
   await checkTitle()
   const untilReady=await p.evaluate(()=>performance.now())
   await p.waitForTimeout(560)
   const boot=await p.evaluate(()=>({
     bootPaint:performance.getEntriesByType('paint').map(r=>[r.name,Math.round(r.startTime)]),
     total:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0),
     resources:performance.getEntriesByType('resource').map(r=>r.name.split('/').at(-1)).filter(t=>t&&t.length<100),
     viewport:[innerWidth,innerHeight],
     webgl:!!document.querySelector('#world').getContext('webgl2')
   }))
   const shot=name=>p.screenshot({path:dir+'screens/'+label+'-'+name+'.png'})
   await shot('title')
   await p.keyboard.press('b');await p.locator('.artChoice').first().waitFor()
   assert.equal(await p.locator('.artChoice').count(),5)
   await p.locator('[data-art="2"]').click()
   await p.locator('[data-art="3"]').click()
   await p.waitForTimeout(390);await shot('loadout')
   await p.locator('[data-act=tour]:visible').click()
   await p.locator('#hud').waitFor()
   await p.waitForTimeout(910)
   assert.deepEqual(await p.locator('#art0 b,#art1 b').allTextContents(),['霜庭','雷织'])
   await p.keyboard.press('b');await p.locator('.dojo').waitFor()
   assert.equal(await p.locator('.dojo .moveChoice').count(),6)
   await p.waitForTimeout(275);await shot('school')
   await p.keyboard.press('4');await p.locator('#hud').waitFor()
   await p.keyboard.press('f');await p.mouse.move(930,405)
   await p.keyboard.press('r');await p.keyboard.press('c')
   await p.locator('#art1.cool').waitFor()
   await p.waitForTimeout(200);await shot('arts')
   await p.mouse.down({button:'right'})
   await p.locator('#draw b').filter({hasText:'贯日'}).waitFor({timeout:4600})
   await p.mouse.up({button:'right'})
   await p.waitForTimeout(116);await shot('finisher')
   await p.keyboard.press('Space');await p.locator('#dash.recall').waitFor({timeout:1700})
   await p.waitForTimeout(330);await p.keyboard.press('Shift')
   await p.locator('#dash.recall').waitFor({state:'hidden',timeout:2000})
   await p.waitForTimeout(600)
   await p.keyboard.press('Escape');await p.locator('.pauseActions').waitFor()
   await p.locator('[data-act=exit]').click()
   await p.locator('[data-act=home]').click()
   await p.locator('.home').waitFor()
   await p.keyboard.press('Enter');await p.locator('#hud').waitFor()
   await p.waitForTimeout(520)
   await shot('opening')
   await p.keyboard.press('e')
   for(let i=0;i<44&&!await p.locator('.offers').isVisible();i++){
     await p.keyboard.press('j');await p.waitForTimeout(239)
   }
   await p.locator('.offers').waitFor({timeout:4500});await p.waitForTimeout(385)
   const choices=await p.locator('.card h3').allTextContents()
   assert.deepEqual(choices,['三叠回澜','一线断潮','回身逐浪'])
   await shot('offer')
   await p.keyboard.press('1');await p.locator('#hud').waitFor()
   await p.locator('#level').filter({hasText:'LV 2'}).waitFor()
   const info=await p.evaluate(()=>({kills:document.querySelector('#kills').textContent,drawer:document.querySelector('#mastery').textContent}))
   assert(boot.webgl)
   assert.deepEqual(errors,[]);assert.deepEqual(faults,[])
   const missing=expected.filter(k=>!status.has('assets/'+k))
   const failed=[...status].filter(([url,n])=>n>=400||url.startsWith('http'))
   assert.deepEqual(failed,[])
   assert.deepEqual(missing,[])
   const result={url:live?url:'local production build',tag:label,anonymous:true,network:live?'default':'20 Mbit/s download, 70 ms latency, cache disabled',untilReadyMs:Math.round(untilReady),...boot,
      bytes:files.reduce((a,v)=>a+v[1],0),artifacts:files.length,choices,info,status:Object.fromEntries(status),failed,missing,engine:await p.context().browser().version()}
   writeFileSync(dir+label+'.json',JSON.stringify(result,null,2)+'\n')
   console.log(label,result.untilReadyMs,boot.total,result.artifacts,result.bytes,choices,info)
 },1280,720)
}finally{if(local)await new Promise(resolve=>local.httpServer.close(resolve))}
