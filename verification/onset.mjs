// Listen for the first sampled sword movement in the real web build.
// Network probe only. Intercepts neither URLs nor the returned asset bytes.
import {browserCheck} from './browser.mjs'
import {preview} from 'vite'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const tag=process.argv[2]??'onset',live=tag==='pages-onset'
const url=live?'https://lawlietear.github.io/aftertide/':'http://127.0.0.1:5324/aftertide/'
const local=live?null:await preview({mode:'web',base:'/aftertide/',logLevel:'warn',build:{outDir:'docs'},preview:{host:'127.0.0.1',port:5324,strictPort:true}})
const rows=[]
try{
 await browserCheck(url,async p=>{
   const c=await p.context().newCDPSession(p)
   await c.send('Network.enable')
   await c.send('Network.setCacheDisabled',{cacheDisabled:true})
   if(!live)await c.send('Network.emulateNetworkConditions',{offline:false,latency:70,downloadThroughput:2500000,uploadThroughput:1000000})
   await p.addInitScript(()=>{
     const m=window.meter={decoded:[],sent:[],inputs:[]}
     const ms=()=>Math.round(performance.now())
     const open=AudioContext.prototype.decodeAudioData
     AudioContext.prototype.decodeAudioData=async function(bytes,...opts){
       const size=bytes.byteLength,started=ms(),r=await open.call(this,bytes,...opts)
       m.decoded.push({size,started,at:ms(),duration:r.duration})
       return r
     }
     const play=AudioBufferSourceNode.prototype.start
     AudioBufferSourceNode.prototype.start=function(...args){
       if(args.length>=3&&this.buffer?.duration>2)m.sent.push({at:ms(),clip:args[1],length:args[2],audio:this.context.currentTime})
       return play.apply(this,args)
     }
     addEventListener('keydown',e=>{if(e.code==='KeyJ'||e.code==='Enter')m.inputs.push([e.code,ms()])})
   })
   for(const dwell of live?[200]:[0,1250]){
     await p.reload({waitUntil:'domcontentloaded'})
     await p.locator('.home [data-act=start]').waitFor()
     const ready=await p.evaluate(()=>performance.now())
     if(dwell)await p.waitForTimeout(dwell)
     await p.keyboard.press('Enter')
     await p.locator('#hud').waitFor()
     await p.waitForTimeout(142)
     for(let i=0;i<10;i++){await p.keyboard.press('j');await p.waitForTimeout(331)}
     await p.waitForFunction(()=>meter.sent.length||document.querySelector('.offers'))
     const a=await p.evaluate(()=>meter)
     const launch=a.inputs[0][1],first=a.inputs[1][1]
     const onset=a.sent.find(e=>e.clip>=0&&e.clip<=2.8&&e.at>=first)
     const gap=onset?onset.at-first:null
     const row={dwell,ready:Math.round(ready),launch,first,gap,requests:a.decoded.length,...a}
     console.log({tag,dwell,launch,first,gap,ready:row.ready,samples:a.sent.length})
     rows.push(row)
     assert(a.sent.length>0)
   }
 },1280,720)
}finally{
 if(local)await new Promise(resolve=>local.httpServer.close(resolve))
 writeFileSync('verification/aftertide/'+tag+'.json',JSON.stringify({live,cache:false,rows},null,2)+'\n')
}
