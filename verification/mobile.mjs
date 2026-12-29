// Verify the narrow layout through touch events. The game instance, its
// storage and simulation remain untouched by this check.
import {browserCheck} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
const live=process.argv.includes('--live')
const url=live?'https://lawlietear.github.io/aftertide/':'release/末日潮汐.html'
const prefix='verification/aftertide/',tag=live?'pages-phone':'phone'
await browserCheck(url,async p=>{
 const c=await p.context().newCDPSession(p)
 await c.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 if(!live)await p.context().setOffline(true)
 await p.reload();await p.locator('.home').waitFor()
 const wait=t=>p.waitForTimeout(t)
 const touch=(type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
 const point=async (selector,id)=>{
   const node=p.locator(selector).first()
   await node.waitFor()
   const r=await node.boundingBox()
   assert(r&&r.x>=0&&r.y>=0&&r.x+r.width<=p.viewportSize().width+1&&r.y+r.height<=p.viewportSize().height+1,selector+' outside viewport')
   return {x:r.x+r.width*.5,y:r.y+r.height*.5,id}
 }
 const tap=async s=>{
   await touch('touchStart',[await point(s,1)])
   await touch('touchEnd',[]);await wait(123)
 }
 const shot=async s=>{await wait(428);await p.screenshot({path:prefix+'screens/'+tag+'-'+s+'.png'})}
 await shot('title')
 await tap('[data-act=loadout]')
 await shot('gear')
 await tap('[data-art="3"]');await tap('[data-art="2"]')
 await tap('[data-act=school]')
 await tap('[data-act=bestiary]')
 await shot('foes')
 if(!live){
   await tap('[data-pack="1"]')
   await tap('[data-pack="2"]')
   await shot('breakers')
   assert.match(await p.locator('.specimen').first().innerText(),/裂帆鳐/)
   await tap('[data-opponent="14"]')
   await p.locator('#practice').waitFor()
   assert.equal(await p.locator('#stage').innerText(),'织夜蛾')
   await tap('#practice')
   assert.equal(await p.locator('#stage').innerText(),'织夜蛾')
   await tap('#tryBranch')
   assert.equal(await p.locator('[data-pack="2"]').getAttribute('aria-pressed'),'true')
 }
 await tap('[data-act=refuge]')
 await tap('[data-act=tour]')
 await p.locator('#hud').waitFor()
 assert.deepEqual(await p.locator('#art0 b,#art1 b').allTextContents(),['雷织','霜庭'])
 await tap('#tryBranch');await p.locator('.dojo').waitFor();await shot('study')
 await tap('[data-trial="3"]');await p.locator('#hud').waitFor()
 await tap('#practice')
 await tap('#art0');await p.locator('#art0.cool').waitFor({timeout:1800})
 await tap('#art1');await p.locator('#art1.cool').waitFor({timeout:1800})
 await touch('touchStart',[await point('#draw',3)])
 await p.locator('#draw b').filter({hasText:'贯日'}).waitFor({timeout:5200})
 await touch('touchEnd',[])
 await wait(109)
 await p.screenshot({path:prefix+'screens/'+tag+'-strike.png'})
 await wait(510)
 await touch('touchStart',[{x:66,y:606,id:1}]);await touch('touchMove',[{x:145,y:606,id:1}])
 await p.locator('#stick').waitFor()
 await touch('touchStart',[{x:145,y:606,id:1},await point('#dash',4)])
 await p.locator('#dash.recall').waitFor({timeout:1600});await touch('touchEnd',[])
 await p.setViewportSize({width:844,height:390});await wait(250)
 await tap('#dash')
 await p.locator('#dash.recall').waitFor({state:'hidden',timeout:1200})
 await shot('landscape')
 await tap('#tools [data-act=pause]');await p.locator('.pauseActions').waitFor()
 await tap('[data-act=exit]');await tap('.modal [data-act=home]')
 await p.setViewportSize({width:320,height:568})
 await shot('small')
 await tap('[data-act=refuge]');await shot('small-base')
 await tap('.haven [data-act=start]');await p.locator('#hud').waitFor()
 await tap('#skill');await wait(322)
 for(let i=0;i<55&&!await p.locator('.offers').isVisible();i++){await tap('#attack');await wait(129)}
 await p.locator('.offers').waitFor({timeout:3500});await shot('pick')
 await tap('[data-slot="0"]')
 if(!live)await tap('.commit')
 await p.locator('#hud').waitFor()
 const level=await p.locator('#level').innerText()
 assert.equal(level,'LV 2')
 const check={live,device:'Chrome touch emulation',sizes:['390x844','844x390','320x568'],kit:['雷织','霜庭'],drill:'贯日',touch:true,rotate:true,pause:true,level}
 writeFileSync(prefix+tag+'.json',JSON.stringify(check,null,2)+'\n')
 console.log(check)
},390,844)
