// Real touch events in emulated landscape Chrome. Only the HUD is read.
import {browserCheck} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {writeFileSync} from 'node:fs'
const dest='verification/aftertide/'
await browserCheck('release/末日潮汐.html',async page=>{
 const c=await page.context().newCDPSession(page)
 await c.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 await page.context().setOffline(true)
 await page.reload()
 const touch=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points})
 const tap=async selector=>{
   const btn=page.locator(selector).first()
   await btn.waitFor()
   const b=await btn.boundingBox()
   if(!b&&selector==='#attack'&&await page.locator('.offers').isVisible())return
   assert(b,'missing touch target: '+selector)
   await touch('touchStart',[{x:b.x+b.width/2,y:b.y+b.height/2,id:1}])
   await touch('touchEnd',[])
 }
 await page.locator('.home').waitFor()
 assert(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches))
 await tap('[data-act=start]')
 await page.locator('#hud').waitFor()
 const hint=page.locator('#hint')
 await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('右手拖动瞄准'),undefined,{timeout:3000})
 const intro=await hint.innerText()
 const point=async (selector,id)=>{
   const b=await page.locator(selector).first().boundingBox()
   return {x:b.x+b.width/2,y:b.y+b.height/2,id}
 }
 const joystick=[{x:213,y:297,id:1}]
 await touch('touchStart',[{x:162,y:302,id:1}])
 await touch('touchMove',joystick)
 await page.locator('#stick:visible').waitFor()
 await page.waitForTimeout(188)
 const button=await point('#attack',2)
 await touch('touchStart',[...joystick,button])
 await page.waitForTimeout(87)
 assert.equal(await page.locator('#attack b').textContent(),'连斩')
 await touch('touchEnd',[button])
 await page.locator('#attack b').filter({hasText:'下斩'}).waitFor({timeout:1500})
 assert(await page.locator('#stick').isVisible(),'releasing right finger must leave movement held')
 await page.waitForTimeout(129)
 await page.screenshot({path:dest+'screens/touch.png'})
 await touch('touchEnd',[])
 await page.locator('#stick').waitFor({state:'hidden'})
 await page.waitForTimeout(344)
 await touch('touchStart',[await point('#draw',3)])
 await page.locator('#draw.hot').waitFor({timeout:1600})
 await page.screenshot({path:dest+'screens/touch-load.png'})
 await touch('touchEnd',[])
 await page.locator('#draw.hot').waitFor({state:'hidden',timeout:900})
 await page.waitForTimeout(420)
 await tap('#dash')
 await page.locator('#dash.recall').waitFor({timeout:1300})
 await page.waitForTimeout(235)
 await tap('#dash')
 await page.locator('#dash.recall').waitFor({state:'hidden',timeout:550})
 await page.waitForTimeout(340)
 await tap('#art1')
 await page.locator('#art1.cool').waitFor({timeout:1000})
 await tap('#skill')
 await page.locator('#skill.cool').waitFor({timeout:1000})
 await tap('#art0')
 await page.locator('#art0.cool').waitFor({timeout:1000})
 await tap('#tools [data-act=pause]')
 await page.locator('.pauseActions').waitFor()
 await tap('.pauseActions [data-act=pause]')
 await page.locator('#hud:visible,.offers:visible').first().waitFor({timeout:1500})
 for(let i=0;i<57&&!await page.locator('.offers').isVisible();i++){
   await tap('#attack');await page.waitForTimeout(211)
 }
 await page.locator('.card').first().waitFor({timeout:3000})
 await page.waitForTimeout(415);await tap('.card');await tap('.commit')
 await page.locator('#hud').waitFor()
 const level=await page.locator('#level').innerText()
 assert.equal(level,'LV 2')
 const result={environment:'Chrome emulated touch 844x390',intro,stickAndSlash:true,chargeAndRelease:true,manualSlots:2,skill:true,dash:true,return:true,pause:true,level}
 writeFileSync(dest+'touch.json',JSON.stringify(result,null,2)+'\n')
 console.log(result)
},844,390)

