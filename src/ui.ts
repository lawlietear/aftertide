import {Drill} from './drill.ts'
import {districts,blockW,blockH,localBlocks,type Block} from './blocks.ts'
import {urls} from './assets.ts'
import {Run,modules,bonds,builds,finale,names,timeText,pressures,firstEvolution,type Loadout} from './run.ts'
import type {Mix} from './sound.ts'
import {clamp,rangeRandom} from './shared.ts'
import type {Effects} from './effects.ts'
import {inRift,tideCooldown} from './combat.ts'
import {branches,branchFor,practiceGoals} from './odachi.ts'
import {arts,type ArtId} from './arts.ts'
import {isTab,Hangar,artReady,schools,sigil,type Tab} from './hangar.ts'
import {readRefuge,unlockedPressure,type Settlement,type Pressure} from './refuge.ts'

export function el(id:string){return document.getElementById(id)!}
export type Mode=Tab|'training'|'home'|'settings'|'guide'|'playing'|'paused'|'pick'|'end'|'stats'
export interface Prefs extends Loadout{music:number;effects:number;motion:boolean;mute:boolean;reduced:boolean;best:number;victories:number}
export const storageKey='rustwake.k07.demo.v1'
let sessionOnly:Prefs|undefined
export function preferences(fallback?:Prefs):Prefs {
  if(sessionOnly)return sessionOnly
  const initial:Prefs={pair:[0,1],pressure:0,refuge:readRefuge(),music:.34,effects:.52,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,mute:false,reduced:false,best:0,victories:0}
  try{
    const stored=localStorage.getItem(storageKey)
    if(!stored)return fallback??initial
    const p={...initial,...JSON.parse(stored)}
    p.refuge=readRefuge(p.refuge)
    p.pressure=clamp(Math.floor(Number(p.pressure)||0),0,unlockedPressure(p.refuge)) as Pressure
    if(!Array.isArray(p.pair)||p.pair.length!==2||p.pair[0]===p.pair[1]||p.pair.some((x:ArtId)=>!Number.isInteger(x)||!arts[x]))p.pair=initial.pair
    p.best=Math.max(0,Math.floor(Number(p.best)||0));p.victories=Math.max(0,Math.floor(Number(p.victories)||0))
    return p as Prefs
  }catch{return fallback??initial}
}
// Another tab can settle a run while this one is changing its volume.
export function savePrefs(o:Prefs,...keys:(keyof Prefs)[]){
  try{
    const current=preferences(o)
    for(const key of keys)Object.assign(current,{[key]:o[key]})
    localStorage.setItem(storageKey,JSON.stringify(current))
    sessionOnly=undefined
  }catch{sessionOnly=o}
}
function icon(name:string){
  const icons:Record<string,string>={
    pause:'<path d="M7 5v14m10-14v14" stroke-width="4"/>',
    mute:'<path d="M3 9h4l5-4v14l-5-4H3Z M16 9l6 6m0-6-6 6"/>',
    sound:'<path d="M3 9h4l5-4v14l-5-4H3Z M16 8q4 4 0 8m3-11q7 7 0 14"/>',
    gear:'<circle cx="12" cy="12" r="3.6"/><path d="M9 2h6l.7 3L18 6l3-.3 1.8 4-2.3 2.2V14l1.6 2-2.8 4-3-.9-1.3.8-.7 2H9l-.6-2-2.4-1-2.5.5L1.3 15l2-1.8v-2.3L1 9l2.8-4 2.6 1L9 4.7Z"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="m16.8 7.2-2.5 7-7 2.5 2.6-6.8z"/>',
    guide:'<path d="M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 1-5-3-9-1V5ZM12 6v15"/>'
  }
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>'
}
function part(i:number){
  const blade=builds.find(b=>b.id===i)
  if(blade)return '<i class="part art '+blade.action+'" aria-hidden="true"></i>'
  if(i===0)return '<i class="part odachi"></i>'
  return '<i class="part" style="background-position:'+((i%4)*100/3)+'% '+(Math.floor(i/4)*100/3)+'%"></i>'}
const primary=(act:string,label:string)=>'<button class="mainButton" data-act="'+act+'">'+label+'<i class="arrows"></i></button>'
const other=(act:string,label:string)=>'<button class="ghost" data-act="'+act+'">'+label+'</button>'
const scene=(body:string)=>'<section class="veil"><article class="modal">'+body+'</article></section>'
function text(node:HTMLElement,value:string){if(node.textContent!==value)node.textContent=value}
function width(node:HTMLElement,value:number){node.style.transform='scaleX('+clamp(value)+')'}
export class Interface{
  hangar:Hangar
  settlement?:Settlement
  private schoolSig=''
  animate(ms:number){this.hangar.animate(this.panel,ms)}
  scale=1
  pointerCoarse=matchMedia('(pointer:coarse)').matches
  selected=0
  private late=''
  private panel=el('panel')
  private prefs:Prefs
  private sound:Mix
  private slots=[...document.querySelectorAll<HTMLElement>('.slots i')]
  private combo=el('combo')
  private hint=el('hint')
  private bars=Array.from(el('objective').querySelectorAll('s'))
  private chartCell?:Block
  constructor(prefs:Prefs,sound:Mix){
    this.prefs=prefs;this.sound=sound;this.hangar=new Hangar(prefs)
    for(const key of ['parts','stillwater','guard','logo','insignia','techniques','relics','demonstration']){
      document.documentElement.style.setProperty('--'+key,'url("'+urls[key]+'")')
    }
    const rand=rangeRandom(901)
    for(let i=0;i<46;i++){
      const dust=document.createElement('i')
      dust.style.cssText='top:'+rand()*125+'%;left:'+rand()*93+'%;animation-delay:-'+rand()*9+'s;animation-duration:'+(rand()*6+2.5)+'s;scale:'+(rand()*1.3+.46)
      el('ash').appendChild(dust)
    }
    this.resize()
    this.syncSound()
    el('tools').querySelector('button:last-child')!.innerHTML=icon('pause')
    this.panel.addEventListener('pointermove',e=>{
      const node=(e.target as HTMLElement).closest<HTMLElement>('button')
      if(node?.dataset.slot&&this.selected!==Number(node.dataset.slot))this.highlight(Number(node.dataset.slot))
      if(node?.dataset.gear)this.describe(node)
    })
    this.panel.addEventListener('focusin',e=>{
      const node=(e.target as HTMLElement).closest<HTMLElement>('button')
      if(node?.dataset.slot)this.highlight(+node.dataset.slot)
      if(node?.dataset.gear)this.describe(node)
    })
  }
  resize(){
    const narrow=this.pointerCoarse&&innerWidth/innerHeight<=.8
    const box=el('interface'),scale=this.scale=narrow?Math.min(innerHeight/1120,innerWidth/620):Math.min(innerHeight/720,innerWidth/1060)
    box.style.width=innerWidth/scale+'px';box.style.height=innerHeight/scale+'px'
    box.style.transform='scale('+scale+')'
  }
  syncSound(){
    const m=el('tools').querySelector('button')!
    m.innerHTML=icon(this.sound.muted?'mute':'sound')
    m.title=(this.sound.muted?'开启':'关闭')+'声音  M'
    const setting=this.panel.querySelector<HTMLInputElement>('[data-pref=mute]')
    if(setting)setting.checked=this.sound.muted
  }
  private gear(g:Run){
    const all=[...g.buildGear,...g.gear]
    return all.length?'<div class="equipped">'+all.map(i=>{
      const pair=bonds.find((b,j)=>(b.a===i||b.b===i)&&g.paired(j))
      const title=pair?modules[i].name+'　'+pair.name+' · '+pair.desc:modules[i].name+'　'+modules[i].tip
      return '<button data-gear="'+i+'" aria-label="'+title+'" title="'+title+'"'+(pair?' class="bond"':'')+'>'+part(i)+'<b>'+g.levels[i]+'</b></button>'
    }).join('')+'</div>':''
  }
  private describe(button:HTMLElement){
    const tip=this.panel.querySelector('.mini')
    if(tip)tip.textContent=button.title
  }
  private controls(){
    const opts=this.prefs
    return `<label><span>音乐</span><input type="range" min="0" max="100" value="${Math.round(opts.music*100)}" data-pref="music"><output>${Math.round(opts.music*100)}</output></label>
    <label><span>音效</span><input type="range" min="0" max="100" value="${Math.round(opts.effects*100)}" data-pref="effects"><output>${Math.round(opts.effects*100)}</output></label>
    <div class="settings"><label><input type="checkbox" data-pref="mute" ${opts.mute?'checked':''}>静音</label>
    <label><input type="checkbox" data-pref="motion" ${opts.motion?'checked':''}>震屏与特写</label>
    <label><input type="checkbox" data-pref="reduced" ${opts.reduced?'checked':''}>低分辨率</label></div>`
  }
  chart(g:Run,open=el('chart').hidden){
    this.chartCell=undefined
    el('chart').hidden=!open
    if(open)this.streetMap(g)
    el('district').setAttribute('aria-expanded',String(open))
  }
  private streetMap(g:Run){
    const map=el('chart')
    if(map.hidden)return
    if(this.chartCell!==g.location){
      this.chartCell=g.location
      map.innerHTML=localBlocks(g.location).map(b=>{
        const here=b.id===g.location.id&&b.x===g.location.x&&b.y===g.location.y
        const d=districts[b.id]
        return '<div class="'+(here?'active ':'')+(g.visited.has(b.id)?'marked':'')+'" style="--tint:'+d.hue+'"><b>'+d.name+'</b><small></small>'+(here?'<i></i>':'')+'</div>'
      }).join('')
    }
    if(!g.tour){
      const area=new Uint8Array(9)
      const pin=(x:number,y:number,bit:number)=>{
        const col=Math.round((x-g.location.x)/blockW),row=Math.round((y-g.location.y)/blockH)
        if(Math.abs(col)<=1&&Math.abs(row)<=1)area[(row+1)*3+col+1]|=bit
      }
      for(const box of g.caches)pin(box.x,box.y,1)
      for(const q of g.foes)if(q.kind===7||q.kind===4)pin(q.x,q.y,q.kind===4?4:2)
      map.querySelectorAll('small').forEach((node,i)=>{
        const n=area[i]
        if(n===Number(node.dataset.mark??0))return
        node.dataset.mark=String(n)
        node.innerHTML=(n&1?'<span class="cargo">箱</span>':'')+(n&2?'<span class="mother">渊</span>':'')+(n&4?'<span class="danger">危</span>':'')
      })
    }
    const marker=map.querySelector('i')!
    marker.style.left=100*clamp(.5+(g.p.x-g.location.x)/blockW)+'%'
    marker.style.top=100*clamp(.5+(g.p.y-g.location.y)/blockH)+'%'
    marker.parentElement!.classList.toggle('north',g.p.y<g.location.y)
  }
  show(mode:Mode,g:Run){
    const game=mode==='playing',win=g.state==='clear',cover=isTab(mode)||['home','settings','guide','stats'].includes(mode)
    el('hud').hidden=!game;el('tools').hidden=!game
    el('poster').hidden=!cover
    el('poster').className=mode==='stats'?'end'+(win?'':' fail'):''
    this.panel.replaceChildren()
    if(game){
      this.late='';this.schoolSig='?'
      const lesson=g instanceof Drill
      el('practice').firstChild!.nodeValue=lesson?'重练本式 ':'呼叫猎群 '
      el('objective').classList.toggle('lesson',lesson)
      this.hint.classList.toggle('lesson',lesson)
      this.hint.classList.remove('complete')
      el('objective').classList.remove('complete')
      g.kits.forEach((kit,i)=>{
        const b=el('art'+i),a=arts[kit.id]
        b.querySelector('strong')!.innerHTML=sigil(kit.id)
        b.setAttribute('aria-label',a.name+'，'+a.tip)
        b.title=a.name+'　'+(kit.rank?a.upgrade:a.tip)
      })
      return
    }
    if(isTab(mode)){
      this.panel.innerHTML=this.hangar.page(mode)
      if(mode==='bestiary')this.animate(performance.now())
      return
    }
    if(mode==='training'){
      this.panel.innerHTML=`<div class="veil haven"><article class="dojo">
        <header><h2>${g instanceof Drill?'切换试招':'试刀巡游'}</h2><div class="eyebrow">K–07　/　PRACTICE</div></header>
        <section class="inside">${schools(g,this.pointerCoarse)}</section>
        <footer><button data-trial="-1" class="link">${this.pointerCoarse?'':'0　'}${g instanceof Drill?'自由巡游':'基础刀术'}</button><button class="mainButton" data-act="training">${g instanceof Drill?'继续练习':'继续巡游'}</button></footer></article></div>`
      return
    }
    if(mode==='home'){
      this.chart(g,false)
      this.panel.innerHTML=`<section class="home">
        <h1 class="logo" aria-label="末日潮汐"></h1><div class="brand">AFTERTIDE</div>
        <div class="sub"><b>K–07</b>潮汐城　/　${pressures[this.prefs.pressure]}</div>
        <div class="depart">${primary('start','开始作战 <small>ENTER</small>')}<button class="scout" data-act="tour">${icon('compass')}试刀巡游</button></div>
        <button class="currentKit" data-act="loadout" title="调整战技和潮压 B">${artReady(this.prefs.pair)}<strong>调整战技${this.pointerCoarse?'':'　B'}</strong></button>
        <div class="side"><button data-act="refuge">${sigil(5)}避难所 <em>${this.prefs.refuge.crystals}</em></button><button data-act="school">${icon('guide')}太刀谱</button><button data-act="bestiary">异体档案</button></div>
        </section>
        <div class="cornerMenu"><button data-act="guide">${icon('guide')}作战指南</button><button data-act="settings">${icon('gear')}设置</button></div>
        ${this.prefs.best?'<span class="highScore">最高击破 <em>'+this.prefs.best+'</em> 撤离成功 <em>'+this.prefs.victories+'</em></span>':''}
        <div class="buildtag">${sessionOnly?'无法写入存档，进度仅在本页有效':'AFTERTIDE　/　0.6.6'}</div>`
    }else if(mode==='guide'){
      this.panel.innerHTML=scene(`<div class="eyebrow">K–07　 /　 FIELD MANUAL</div><h2>作战指南</h2>
        <p class="desc">手动出刀，穿过三波异潮，击毁吞城者。${this.pointerCoarse?'点太刀谱里的招式可练习。':'太刀谱里点招式可练习。T 巡游，F 引敌。'}</p>
        <dl>
        <div><dt>移动 · 瞄准</dt><dd>${this.pointerCoarse?'左侧拖动移动，右侧点敌人定向出刀。也可以用摇杆定向，点连斩。轻点地名找空投、渊母和首领。':'WASD 移动。刃形指针定向，移到身上保留原方向。用 J、K 时按移动方向出刀。G 找空投、渊母和首领。'}</dd></div>
        <div><dt>${this.pointerCoarse?'点按 · 连斩':'左键 / J · 连斩'}</dt><dd>每按一次出一刀，连续三次下斩、上挑、回旋。疾行中急转再出刀，可接滑步斩。</dd></div>
        <div><dt>${this.pointerCoarse?'长按 · 拔刀':'右键 / K · 拔刀'}</dt><dd>按住蓄力，松开拔刀。金光削两层甲。习得贯日后，可再蓄至白焰一次破甲。</dd></div>
        <div><dt>${this.pointerCoarse?'冲刺 · 折返':'空格 · 闪避'}</dt><dd>${this.pointerCoarse?'冲刺穿身，点折返返回橙色印记，消弹并击碎全部护甲。':'换方向再按空格可消耗一格继续冲刺。按 Shift 或松开方向再按空格，折返消弹、破甲。'}</dd></div>
        <div><dt>${this.pointerCoarse?'逆潮 · 千羽':'E 逆潮 · Q 千羽'}</dt><dd>逆潮清除近处子弹，把周围小怪拉回刀下，冷却 5 秒。储能满后施展千羽，连斩五次，强化武器 5 秒。</dd></div>
        <div><dt>${this.pointerCoarse?'战技':'R / C · 战技'}</dt><dd>主界面可装配两个战技。击破渊母依次强化主、副战技。进化招式命中蓄一枚刀印，下次战技变招。${this.pointerCoarse?'触控按移动方向施放。':'R、C 朝鼠标方向，L、I 按移动方向。'}</dd></div>
        <div><dt>零件 · 改装</dt><dd>拾取青色零件升级。首轮选刀法，后续可兼修，命中练满熟练度再选进化。进黄圈回收黑匣，或冲刺截断青缆。</dd></div>
        </dl>
        <div class="footer">${other('home','返回')}${primary('start','开始作战')}</div>`)
    }else if(mode==='settings'){
      this.panel.innerHTML=scene(`<div class="eyebrow">SYSTEM</div><h2>设置</h2>${this.controls()}<div class="footer">${primary('home','返回')}</div>`)
    }else if(mode==='paused'){
      this.panel.innerHTML=scene(`<div class="eyebrow">K–07　 /　 PAUSE</div><h2>作战暂停</h2>
      <div class="deployed">${g.kits.map((kit,i)=>'<span>'+sigil(kit.id)+(i?'C　':'R　')+arts[kit.id].name+(kit.rank?' · 强化':'')+'<small>刀印 · '+arts[kit.id].seal+'</small></span>').join('')}</div>
      ${this.gear(g)}<p class="mini">${this.tutorial(g)}</p>${this.controls()}
      <div class="pauseActions">${g instanceof Drill?'<button class="link" data-act="school">返回太刀谱</button>':'<button class="link" data-act="exit">返回标题</button>'}${primary('pause',g instanceof Drill?'继续练习':'继续作战')}</div>`)
    }else if(mode==='pick')this.cards(g)
    else if(mode==='end'){
      this.panel.innerHTML='<div class="ending'+(win?' dawn':'')+'"><h2>'+(win?'黑潮退去':'信号中断')+'</h2><b>'+(win?'TIDE RECEDING':'SIGNAL LOST')+'</b></div>'
    }else if(mode==='stats'){
      const styles=g.evolution.filter(Boolean).map(move=>branchFor(move!).name)
      const links=bonds.filter((_,i)=>g.paired(i)).map(b=>b.name)
      const unlocked=win&&g.pressure<2&&unlockedPressure(this.prefs.refuge)>g.pressure
      const status=unlocked?'可在整备中挑战「'+pressures[g.pressure+1]+'」':'最后一辆车穿过了高架。'
      this.panel.innerHTML=`<section class="result"><article>
      <div class="eyebrow">K–07　 /　 ${win?'EVACUATED':'OFFLINE'}</div><h2>${win?'撤离成功':'防线失守'}</h2>
      <div class="desc">${win?'深海异体已经沉没。'+status:'最后一击来自'+g.lastHarm+'。'+this.advice(g)}</div>
      <div class="row"><div><span>击破</span><b>${g.kills}</b></div><div><span>存活</span><b>${timeText(g.time)}</b></div><div><span>最高连破</span><b>${g.record}</b></div><div><span>最大伤害</span><b>${g.biggest}</b></div></div>
      <div class="runDetails"><span>滑斩 ${g.counters}</span><span>满蓄 ${g.fullDraws}</span><span>进化技 ${g.finishes}</span><span>刀印 ${g.sealsUsed}</span><span>空投 ${g.boxes}/3</span></div>
      <div class="earn">${sigil(5)}<b>+${this.settlement?.earned??0} 潮晶</b>　${this.settlement?.newKinds.length?'收录 '+this.settlement.newKinds.length+' 种异体':''}${this.settlement?.achievements.length?'　达成 '+this.settlement.achievements.length+' 个目标':''}</div>
      ${this.gear(g)}
      <p class="mini">${sessionOnly?'无法写入存档，进度仅在本页有效　':''}${[...styles,...links].join('　')}</p>
      <div class="footer">${primary('start','再战一次')}${other('refuge','避难所')}<button data-act="home" class="link">返回标题</button></div></article></section>`
    }
  }
  exitConfirm(){
    this.panel.innerHTML=scene('<h2>放弃本次作战？</h2><p class="desc">返回标题会清除本局改装和战况。</p><div class="footer">'+other('home','放弃本局')+primary('pause','继续作战')+'</div>')
  }
  private advice(g:Run){
    if(g.boss)return '用折返破甲，留过载清除弹幕。'
    if(g.lastHarm==='蜂巢机')return '横向走位躲开弹幕，冲刺接近蜂巢机。'
    if(g.lastHarm==='裂轨猎犬')return '看到红线，向两侧闪避。'
    return '从包围里冲出，点折返或按 Shift 返回安全位置。'
  }
  cards(g:Run){
    if(g.state==='evolve'){
      const cards=g.offered.map((id,k)=>{
        const n=id-firstEvolution,item=branches[n]
        return `<button class="card branch" data-slot="${k}" style="--tone:${item.color}">
        <span class="category"><kbd>${k+1}</kbd>${item.tag}<span class="rank">EX</span></span>
        <div class="moveThumb" style="background-position:${(n%2)*100}% ${Math.floor(n/2)*50}%"></div>
        <h3>${item.name}</h3><small>${item.command}</small><p>${item.tip}</p></button>`
      }).join('')
      const school=branches[g.offered[0]-firstEvolution].school
      this.panel.innerHTML=`<section class="veil"><div class="modScreen">
        <div class="eyebrow">ODACHI　/　${builds[school].name}</div><h2>刀法进化</h2>
        <p class="study">选择一招保留至本局结束。进化命中蓄一枚刀印，强化下一次战技。</p>
        <div class="offers">${cards}</div><div class="footer">${this.pointerCoarse?'点选一项':'数字键 1 或 2　·　左右切换，回车确认'}</div></div></section>`
      this.highlight(0)
      return
    }
    const rare=g.state==='cargo',opening=g.openingBuilds
    const nodes=g.offered.map((i,k)=>{
      const m=modules[i],b=bonds.find(b=>b.a===i||b.b===i)
      const blade=builds.find(x=>x.id===i)
      if(blade){
        const n=g.levels[i]
        const percent=(index:number)=>'+'+Math.round(100*blade.ranks[index]/blade.base)+'%'
        const stat=blade.stat+' '+(n?percent(n-1)+' → ':'')+percent(n)
        const tip=blade.action==='slide'?blade.tip.replace('返还冲刺充能','返还 '+Math.round(blade.refund[n]*100)+'% 冲刺充能'):blade.tip
        const linked=g.levels[blade.partner]>0
        const pairing=linked?b!.name+' · '+b!.desc:'搭配 '+modules[blade.partner].name+' · '+b!.name
        const route=branches.filter(b=>b.school===i-16).map(b=>b.name).join(' / ')
        return `<button class="card technique" data-slot="${k}" style="--tone:${blade.color}">
          <span class="category"><kbd>${k+1}</kbd>${blade.tag}<span class="rank">${n?'LV '+n+' → '+(n+1):'NEW'}</span></span>
          ${part(i)}<h3>${blade.name}</h3><p>${tip}</p>
          <small><b>${stat}</b>${n||linked?pairing:'进化　'+route}</small></button>`
      }
      const other=b?.a===i?b.b:b?.a
      const pair=other!==undefined&&g.levels[other]>0
      const tone=rare?'#ffb733':pair?'#51f8ff':null
      const desc=b?(pair?(g.levels[i]?'联动中 · ':'激活 '+b.name+'　')+b.desc:'搭配 '+modules[other!].name+' · '+b.name):m.tag+' / '+(rare?'本局生效':'可累积至 3 阶')
      return `<button class="card" data-slot="${k}" ${tone?'style="--tone:'+tone+'"':''}>
        <span class="category"><kbd>${k+1}</kbd>${m.tag}<span class="rank">${rare?'RARE':g.levels[i]?'LV '+g.levels[i]+' → '+(g.levels[i]+1):'NEW'}</span></span>
        ${part(i)}<h3>${m.name}</h3><p>${m.tip}</p><small>${desc}</small></button>`
    }).join('')
    this.panel.innerHTML=`<section class="veil"><div class="modScreen${opening?' opening':''}">
    <div class="eyebrow">${rare?'AIRDROP　 /　 '+String(g.boxes).padStart(2,'0'):'UPGRADE　 /　 LV '+String(g.level+1).padStart(2,'0')}</div>
    <h2>${rare?g.cableLoot?'断缆回收':'回收黑匣':opening?'选择刀法':'选择改装'}</h2>
    ${opening?'<p class="study">命中练满熟练度后可进化。可兼修或专精至三阶。</p>':''}
    <div class="offers">${nodes}</div>
    <div class="footer"><span>${this.pointerCoarse?'点选一项':'数字键选择　或　← → 切换 · 回车装配'}</span>
    ${rare?'':'<button class="reroll" data-act="roll" '+(g.rerolls?'':'disabled')+'>'+(this.pointerCoarse?'':'R　')+(opening?'换成常规改装':'换一组')+'　× '+g.rerolls+'</button>'}</div></div></section>`
    this.highlight(0)
  }
  highlight(slot:number){
    const cards=this.panel.querySelectorAll('.card')
    if(!cards.length)return
    this.selected=(slot+cards.length)%cards.length
    cards.forEach((el,i)=>el.classList.toggle('chosen',i===this.selected))
  }
  private tutorial(g:Run){
    const touch=this.pointerCoarse
    if(g instanceof Drill)return g.instruction(touch)
    if(g.boss)return g.exposed>0?'核心暴露中，集中火力':'折返穿身破甲　·　满蓄拔刀削两层'
    if(!g.attacks&&!g.draws&&g.time<9)return touch?'左侧拖动移动　·　点连斩出刀　·　长按拔刀蓄力':'WASD 移动　·　左键连点三刀　·　按住右键蓄力，松开拔刀'
    if(g.tour&&g.testBranch>=0)return branches[g.testBranch].command
    if(g.tour)return touch?'呼叫猎群练刀　·　冲刺接连斩':'F 引敌　·　空格接左键滑步斩　·　G 路网'
    if(g.p.heat>=100&&!g.casts)return touch?'储能已满　点千羽释放奥义':'储能已满　按 Q 释放千羽'
    if(!g.reverse&&g.time<9)return touch?'点冲刺接连斩　·　再点冲刺折返':'空格接左键滑步斩　·　Shift 折返'
    if(!g.tides&&g.time<13)return touch?'点逆潮聚敌消弹，再接蓄力斩':'E 逆潮聚敌消弹，再接右键蓄力斩'
    if(g.time<16)return '靠近青色零件升级　·　进入黄色空投圈回收黑匣'
    return touch?'冲刺接连斩　·　逆潮聚敌　·　千羽清场':'左键连斩　·　右键蓄力　·　空格闪避　·　E 逆潮　·　Q 千羽'
  }
  hud(g:Run,fx:Effects){
    const p=g.p
    const d=el('district'),where=g.location,area=districts[where.id]
    text(d.querySelector('b')!,area.name)
    text(d.querySelector('small')!,[where.col,where.row].map(v=>(v>0?'+':'')+v).join('  /  '))
    text(d.querySelector('em')!,g.slideReady?'滑斩就绪':g.time-g.lastCounter<.46?'滑斩':p.pace>.7?'疾行':'')
    d.style.setProperty('--zone',area.hue)
    el('practice').hidden=el('tryBranch').hidden=!g.tour
    const known=g.buildGear,touch=this.pointerCoarse
    const prompt=(j:number)=>{
      const move=g.evolution[j]
      if(move&&g.followup===move)return touch?'点连斩':'左键 / J'
      if(move==='sun'&&g.charge===1)return g.whiteFire===1?'松开':'继续蓄力'
      if(move==='tether'&&g.anchor?.tether)return touch?'点折返':'SHIFT'
      if(j===1&&g.afterglow&&(g.anchor||p.charges>=1))return touch?'点追光':g.anchor?'SHIFT 追光':'空格追光'
      return ''
    }
    const sig=known.map(id=>id+'-'+g.practicePoints[id-16]+'-'+g.evolution[id-16]+prompt(id-16)).join(',')
    if(this.schoolSig!==sig){
      this.schoolSig=sig
      el('mastery').innerHTML=known.map(id=>{
        const j=id-16,b=builds[j],move=g.evolution[j]
        const entry=move?branchFor(move):undefined,command=prompt(j)
        const title=entry?entry.name:b.name+' <b>'+g.practicePoints[j]+' / '+practiceGoals[j]+'</b>'
        return '<span style="--tone:'+b.color+'"'+(command?' class="cue"':'')+'>'+title+(command?' <em>'+command+'</em>':'')+'</span>'
      }).join('')
    }
    const steps=el('mastery').children
    for(const [i,id] of known.entries()){
      const j=id-16
      if(!prompt(j))continue
      const move=g.evolution[j]
      const weight=move===g.followup&&move?g.followLeft:move==='tether'&&g.anchor?g.anchor.time/1.23:
        move==='sun'&&g.charge===1?g.whiteFire:((g.afterglow?.until??g.time)-g.time)/1.2
      ;(steps[i] as HTMLElement).style.setProperty('--remain',String(clamp(weight)))
    }
    this.streetMap(g)
    text(el('hpText'),p.hp+' / '+p.max);text(el('level'),g.tour?'巡游':'LV '+g.level)
    width(el('hp'),p.hp/p.max);width(el('hit'),p.hp/p.max);width(el('xp'),g.xp/g.goal)
    text(el('kills'),String(g.kills).padStart(3,'0'))
    el('objective').hidden=!!g.boss;el('boss').hidden=!g.boss
    if(g.boss){
      text(el('boss').querySelector('b')!,g.boss.changed?'裂海圣骸':'吞城者')
      text(el('armor'),g.exposed>0?'核心暴露 '+g.exposed.toFixed(1)+'s':g.breachLine?(this.pointerCoarse?'点折返 · 破甲':'SHIFT  折返破甲'):'装甲 × '+g.plates+'  /  滑斩 · 拔刀')
      width(el('boss').querySelector('i')!,g.boss.hp/g.boss.max)
    }else if(g instanceof Drill){
      const n=g.progressStep
      text(el('stage'),g.move.name)
      text(el('time'),['起手','接招','刀印','完成'][n])
      el('objective').classList.toggle('complete',n===3)
      this.hint.classList.toggle('complete',n===3)
      this.bars.forEach((b,i)=>b.classList.toggle('on',i<n))
    }else{
      text(el('stage'),g.tour?'自由巡游':names[g.wave])
      text(el('time'),g.tour?g.visited.size+' / 9':timeText(Math.max(0,Math.ceil(finale-g.time))))
      this.bars.forEach((b,i)=>b.classList.toggle('on',i<=g.wave))
    }
    this.combo.hidden=g.chain<4
    if(g.chain>=4){
      text(this.combo.querySelector('b')!,String(g.chain))
      width(this.combo.querySelector('i')!,g.chainLeft/2.28)
    }
    const hot=p.heat>=100
    const slide=(g.slideReady||p.action==='skate')&&!g.followup
    const step=['cut','rise','split'].indexOf(p.action)
    const chain=step>=0?step+1:g.time-g.lastStrike<1.05?g.combo:0
    const set=(id:string,name:string,key:string)=>{
      const b=el(id)
      text(b.querySelector('b')!,name);text(b.querySelector('small')!,key)
    }
    const slam=g.buildSpinReady
    const next=g.followup?branchFor(g.followup):null
    set('attack',next?next.name:slide?'滑步斩':slam?'回澜':step>=0?['下斩','上挑','回旋'][step]:'连斩',touch?'点按':'左键 / J')
    const extend=g.whiteFire>0&&g.whiteFire<1
    set('draw',g.whiteFire===1?'贯日':extend?'蓄白焰':g.charge===1?'满蓄':g.charge?'蓄力':'拔刀',extend?'继续按住':g.charge?'松开出刀':touch?'长按':'右键 / K')
    set('dash',g.afterglow&&(g.anchor||p.charges>=1)?'追光':g.anchor?.tether?'绯线':g.anchor?'折返':'冲刺',touch?g.anchor?'返回':'闪避':g.anchor?'SHIFT':'SPACE')
    set('skill','逆潮',(touch?'':'E  ')+(g.skillCD>0?g.skillCD.toFixed(1)+'s':'聚敌'))
    set('vent',p.boost>0?'增压':hot&&!touch?'千羽就绪':'千羽',touch&&hot?'就绪':(touch?'':'Q  ')+Math.floor(p.heat)+'%')
    g.kits.forEach((kit,i)=>{
      const a=arts[kit.id],id='art'+i,b=el(id)
      const key=i?'C / I':'R / L'
      const primed=g.sealed&&kit.canCast
      set(id,a.name,kit.cd>0?kit.cd.toFixed(1)+'s':primed?(touch?'刀印':(i?'C':'R')+' 刀印'):touch?(kit.rank?'强化':'战技'):key)
      b.classList.toggle('sealed',primed)
      if(!!kit.rank!==b.classList.contains('awaken')||b.dataset.sealed!==String(primed)){
        b.dataset.sealed=String(primed)
        b.title=a.name+'　'+(kit.rank?a.upgrade:a.tip)+(primed?'　刀印 · '+a.seal:'')
      }
      b.classList.toggle('cool',kit.cd>0);b.classList.toggle('awaken',!!kit.rank)
    })
    el('attack').classList.toggle('hot',slide||slam||!!next)
    el('dash').classList.toggle('regain',!!g.afterglow||g.breachLine||g.time-g.lastRefund<.52)
    el('draw').classList.toggle('hot',g.charge===1)
    el('skill').classList.toggle('cool',g.skillCD>0)
    el('vent').classList.toggle('hot',hot);el('dash').classList.toggle('recall',!!g.anchor)
    const bars=[chain,chain-1,chain-2,g.charge,p.charges,p.charges-1,1-g.skillCD/tideCooldown,1-g.kits[0].cd/g.remaining(0),1-g.kits[1].cd/g.remaining(1),p.heat/100]
    this.slots.forEach((node,i)=>node.style.setProperty('--bar',(clamp(bars[i])*100).toFixed(1)+'%'))
    const elite=g.foes.some(e=>e.kind===7&&e.wind>0&&e.intent===9)
    const rift=g.boss?.intent===12&&g.boss.wind>0?g.boss:null
    const danger=!!rift&&inRift(p,rift,rift.angle)
    this.hint.classList.toggle('alert',danger)
    this.hint.classList.toggle('clear',!!rift&&!danger)
    const command=g.tour&&g.testBranch>=0?branches[g.testBranch].command:''
    const show=g instanceof Drill?g.instruction(touch):g.breachLine?(touch?'青线穿过首领　·　点折返破甲':'青线穿过首领　·　按 Shift 折返破甲'):rift?(danger?'裂海范围内　·　闪到背后或破甲打断':'已避开裂海　·　留意弹幕'):elite?'渊母环击　·　贴身进入青色内圈':fx.noticeTime>0?fx.notice:g.tour?command||(g.time<8?this.tutorial(g):''):g.time<16||hot&&!g.casts&&!g.boss?this.tutorial(g):''
    if(show!==this.late||this.hint.textContent!==show){
      this.late=show;text(this.hint,show)
    }
  }
}

