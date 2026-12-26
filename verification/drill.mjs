// Use only the visible training HUD and normal input. Check each branch
// from a fresh launch, including a deliberate miss and an interrupted try.
import {browserCheck} from './browser.mjs'
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
const live=process.argv.includes('--live'),dev=process.argv.includes('--dev')
const source=live?'https://lawlietear.github.io/aftertide/':dev?'http://127.0.0.1:5476/':'release/末日潮汐.html'
const base=dev?'temp/aftertide/drill/':'verification/aftertide/'
const tag=live?'pages-drill':'drill'
const rows=[]
mkdirSync(base+'screens',{recursive:true})
await browserCheck(source,async page=>{
  const c=await page.context().newCDPSession(page)
  if(!live&&!dev)await page.context().setOffline(true)
  const touch=(type,touchPoints=[])=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
  const at=async s=>{
    const b=page.locator(s).first()
    await b.scrollIntoViewIfNeeded()
    const r=await b.boundingBox()
    return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}
  }
  const tap=async s=>{await touch('touchStart',[await at(s)]);await touch('touchEnd')}
  const sleep=ms=>page.waitForTimeout(ms)
  const key=k=>page.keyboard.press(k)
  const until=(s,v)=>page.locator(s).filter({hasText:v}).waitFor({timeout:2500})
  const home='.home [data-act=school]'
  page.setDefaultTimeout(9000)
  const names=['落星','千瓣绯旋','交错斩','贯日','穿云','绯线折返']
  let last=''
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,100))})
  try{
    for(const [width,height,moves] of [[1280,720,[0,1,2,3,4,5]],[390,844,[0,3,5]],[844,390,[1,2,4]]]){
      const small=width!==1280
      const act=(k,s)=>small?tap(s):key(k)
      const shot=s=>page.screenshot({path:base+'screens/'+tag+'-'+width+'-'+s+'.png'})
      await c.send('Emulation.setTouchEmulationEnabled',{enabled:small,maxTouchPoints:5})
      await page.setViewportSize({width,height})
      await page.reload()
      await page.locator(home).waitFor()
      if(small)await tap(home)
      else await page.locator(home).click()
      await page.locator('.moveChoice').first().waitFor()
      await sleep(280);await shot('school')
      for(const [i,m] of moves.entries()){
        last=width+' '+names[m]
        if(i){
          await act('b','#tryBranch')
          await page.locator('.dojo').waitFor()
        }
        const btn='[data-trial="'+m+'"]'
        if(small)await tap(btn)
        else if(!i)await page.locator(btn).click()
        else await key(String(m+1))
        await until('#stage',names[m])
        await until('#time','起手')
        await sleep(457)
        if(!i)await shot('start')
        if(!i&&!small){
          // Swing three times away from the targets. An empty swing must
          // neither enable a finisher nor consume a seal.
          await page.keyboard.down('a');await sleep(1160);await page.keyboard.up('a')
          await sleep(530)
          for(let j=0;j<3;j++){await page.mouse.click(310,414);await sleep(395)}
          assert.equal(await page.locator('#time').textContent(),'起手')
          await key('f');await sleep(574)
          await until('#stage',names[m])
        }
        const attack=()=>act('j','#attack')
        if(m<2){
          await attack();await sleep(324);await attack();await sleep(347);await attack()
        }else if(m<4){
          if(small)await touch('touchStart',[await at('#draw')])
          else await page.keyboard.down('k')
          await until('#hint',m===2?'松开拔刀':'白焰已亮')
          await shot('draw')
          if(small)await touch('touchEnd')
          else await page.keyboard.up('k')
        }else{
          await act('Space','#dash');await sleep(173);await attack()
        }
        if(m!==3){
          await until('#time','接招')
          await sleep(127);await shot('chain'+m)
          if(m===5)await act('Shift','#dash')
          else await attack()
        }
        await until('#time','刀印')
        const hint=await page.locator('#hint').textContent()
        assert(hint.includes('飞燕'))
        if(m===0||m===5)await shot('seal'+m)
        await act('r','#art0')
        await until('#time','完成')
        await until('#hint','连携完成')
        await sleep(225)
        assert.equal(await page.locator('#objective s.on').count(),3)
        rows.push({width,height,move:names[m],hint,seal:true,completed:true})
        if(i===moves.length-1)await shot('complete')
      }
      await act('f','#practice')
      await until('#time','起手')
      await act('Escape','[data-act=pause]')
      await page.locator('.pauseActions').waitFor()
      if(small)await tap('.pauseActions [data-act=school]')
      else await page.locator('.pauseActions [data-act=school]').click()
      await page.locator('.moveChoice').first().waitFor()
      assert.equal(await page.locator('.crystal b').textContent(),'0')
      if(small)await tap('[data-act=tour]')
      else await page.locator('[data-act=tour]').click()
      await until('#stage','自由巡游')
      await until('#practice','呼叫猎群')
    }
  }catch(err){
    console.log(last,rows.length,await page.locator('#hud').textContent().then(t=>t.replace(/\s+/g,' ').trim().slice(0,365)))
    await page.screenshot({path:base+'screens/'+tag+'-error.png'})
    throw err
  }
  writeFileSync(base+tag+'.json',JSON.stringify({live,engine:page.context().browser().version(),miss:true,reset:true,tour:true,rows},null,2)+'\n')
  console.log('manual combo drills',rows.length,source)
},1280,720)
