// Headless WebKit. Exercise the shipping page with genuine keyboard and
// browser touch input, including while an ordinary background view is asleep.
import {webkit} from 'playwright'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
import {writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const base='verification/aftertide/'
const live=process.argv.includes('--live')
const tag=live?'pages-webkit':'headless-webkit'
const file='release/末日潮汐.html',url=live?'https://lawlietear.github.io/aftertide/':pathToFileURL(resolve(file)).href
mkdirSync(base+'screens',{recursive:true})
if(process.platform==='darwin')execFileSync('/usr/bin/swift',['-e','import CoreGraphics; guard CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) != nil else {fatalError("No desktop service")}; print("WindowServer OK")'],{stdio:'inherit'})
const b=await webkit.launch({headless:true,env:{...process.env,TMPDIR:resolve('temp')}})
try{
 const rows=[]
 const current=!live&&process.argv.includes('--tides')
 for(const layout of ['desktop','touch',...(current?['portrait']:[])]){
   const touch=layout!=='desktop'
   const name=tag+(touch?'-'+layout:'')
   const view=layout==='portrait'?{width:390,height:844}:touch?{width:844,height:390}:{width:1280,height:720}
   const ctx=await b.newContext({hasTouch:touch,isMobile:touch,viewport:view,deviceScaleFactor:1})
   if(!live)await ctx.route(/^https?:/,r=>r.abort())
   const p=await ctx.newPage()
   p.setDefaultTimeout(16000)
   const errors=[],requests=[]
   p.on('pageerror',err=>errors.push(err.message.slice(0,120)))
   p.on('console',m=>{
     if(['warning','error'].includes(m.type())){
       const text=m.text().slice(0,130)
       console.log(m.type(),text)
       if(m.type()==='error'||text.includes('Audio unavailable'))errors.push(text)
     }
   })
   p.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
   await p.addInitScript(()=>{
     const decode=AudioContext.prototype.decodeAudioData
     window.decoded=[]
     AudioContext.prototype.decodeAudioData=async function(b,...args){
       const audio=await decode.call(this,b,...args)
       decoded.push(audio.duration)
       return audio
     }
   })
   await p.goto(url,{waitUntil:'load',timeout:45000})
   await p.locator('.home').waitFor()
   await p.screenshot({path:base+'screens/'+name+'-home.png'})
   const press=async(id,k)=>touch?p.locator(id).tap():p.keyboard.press(k)
   await press('[data-act=start]','Enter')
   await p.locator('#hud').waitFor()
   await p.waitForTimeout(820)
   await press('#skill','e')
   for(let j=0;j<32&&!await p.locator('.offers').isVisible();j++){
     // XP may cross the upgrade threshold between the HUD probe and
     // WebKit's tap actionability checks. Only accept an actual draft.
     if(touch){
       try{await p.locator('#attack').tap({timeout:1250})}
       catch(err){
         if(!await p.locator('.offers').isVisible())throw err
         console.log('Draft opened during the attempted next tap')
         break
       }
     }else await p.keyboard.press('j')
     await p.waitForTimeout(293)
     if(j===1)await p.screenshot({path:base+'screens/'+name+'-action.png'})
   }
   await p.locator('.offers').waitFor({timeout:3000})
   await p.waitForTimeout(400)
   const choices=await p.locator('.card h3').allTextContents()
   await press('[data-slot="1"]','2')
   if(current&&touch){
     assert.equal(await p.locator('[aria-pressed=true].card').count(),1)
     await p.locator('.bookOpen').tap()
     await p.locator('[data-chapter="2"]').tap()
     assert.equal(await p.locator('.journal section').count(),10)
     await p.locator('[data-act=closeBook]').tap()
     await p.waitForTimeout(380)
     assert.equal(await p.locator('[data-slot="1"]').getAttribute('aria-pressed'),'true')
   }
   if(!live&&touch)await p.locator('.commit').tap()
   await p.locator('#level').filter({hasText:'LV 2'}).waitFor()
   await press('#dash','Space')
   await p.locator('#dash.recall').waitFor({timeout:1900})
   await p.waitForTimeout(290)
   await press('#dash','Shift')
   await p.locator('#dash.recall').waitFor({state:'hidden',timeout:1800})
   await p.waitForTimeout(260)
   await press('[data-act=pause]','Escape')
   await p.locator('.pauseActions').waitFor()
   const data=await p.evaluate(()=>({
     audio:window.decoded,kills:document.querySelector('#kills').innerText,
     webgl2:!!document.querySelector('#world').getContext('webgl2'),hidden:document.hidden
   }))
   console.log({name,...data,requests:requests.length,errors})
   assert.deepEqual(errors,[])
   if(!live)assert.deepEqual(requests,[])
   assert(data.audio.some(s=>Math.abs(s-19.654)<.05))
   assert(data.webgl2&&+data.kills>0&&!data.hidden)
   rows.push({live,touch,view,book:current&&touch,choices,level:2,dash:true,fold:true,paused:true,engine:b.version(),http:requests.length,...data})
   await ctx.close()
 }
 writeFileSync(base+tag+'.json',JSON.stringify(rows,null,2)+'\n')
}finally{await b.close()}
