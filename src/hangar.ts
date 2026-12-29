import {arts,type ArtId} from './arts.ts'
import {builds,pressures,type Loadout,type Run} from './run.ts'
import {foeDefs} from './combat.ts'
import {pose} from './pose.ts'
import {art} from './assets.ts'
import {Drill} from './drill.ts'
import {foeModel} from './shared.ts'
import {branches,practiceGoals,schoolPractice} from './odachi.ts'
import {facilities,facilityCosts,unlockedPressure,achievements,raiseFacility,resetFacilities,type FacilityId,type Pressure} from './refuge.ts'

export const tabs=['loadout','refuge','school','bestiary'] as const
export type Tab=typeof tabs[number]
export const isTab=(s:string):s is Tab=>tabs.some(t=>t===s)
const tabNames=['战技整备','避难所','太刀谱','异体档案']
const threatTips=[
  '成群逼近，亮起红圈后撕咬。一次回旋能打散整群。',
  '循红线突进。引它撞上残骸，趁失衡反向滑斩。',
  '绕圈放出三枚敌弹。用逆潮消弹，或用胧镜反射。',
  '抡臂重砸。蓄力斩压制重甲，远离落锤范围。',
  '半血化为裂海圣骸，绕背避开扇面。折返穿身破甲可打断。',
  '巨眼定向射出长束凝光。离开红线，或在亮起时上挑打断。',
  '侧行绕后，冲近后向前合螯。绕到背面，与落点保持距离。',
  '触腕拍击外圈。进入内圈贴身进攻，击败它会强化一个战技。',
  '橙色刺囊会膨胀自爆。直接命中可将它斩飞，撞进敌群引爆。',
  '守在空投旁。冲刺断缆可夺箱，也可避开脉冲进黄圈。',
  '双束间留有窄路。下一发改射正中，盯准红线横移。',
  '抬头锁定地面，四次爆破依次逼近。横移离开整列红圈。',
  '绿环给周围小怪疗伤。低于六成生命时，击破可回 6 点。',
  '橙弧减免正面伤害。绕背或蓄满拔刀，扇形重击后有空档。',
  '紫色鳞弹飞出后沿原路返回。亮圈收拢时离开弹道。'
]
const family=['机械群','追猎者','远射','重甲','首领','凝视','伏击','深海精英','反制','守匣者','双束','逐爆','援护','盾阵','回弹']
export function sigil(i:number){
  return '<i class="sigil" aria-hidden="true" style="background-position:'+i%3*50+'% '+Math.floor(i/3)*100+'%"></i>'
}
export function artReady(pair:[ArtId,ArtId]){
  return pair.map((id,k)=>'<span>'+sigil(id)+'<kbd>'+(k?'C':'R')+'</kbd>'+arts[id].name+'</span>').join('')
}
const tier=['初始','一阶','二阶','三阶']
function equipment(data:Loadout,slot:number,touch:boolean){
  const {pair,pressure,refuge}=data
  const unlocked=unlockedPressure(refuge)
  const levels=pressures.map((name,i)=>`<button data-pressure="${i}" aria-pressed="${i===pressure}" ${i>unlocked?'disabled':''}>
    <b>${name}</b><small>${i>unlocked?'通关「'+pressures[i-1]+'」解锁':['标准强度','血 +18% 起 · 伤 +23% · 五分钟追潮','血 +38% 起 · 伤 +48% · 第二波起追潮'][i]}</small></button>`).join('')
  const hands=pair.map((id,i)=>`<button data-hand="${i}" aria-pressed="${slot===i}">${sigil(id)}<span><small>${touch?i?'副战技':'主战技':i?'C / I　副战技':'R / L　主战技'}</small><b>${arts[id].name}</b></span></button>`).join('')
  const choices=arts.map((a,i)=>{
    const linked=pair.indexOf(i as ArtId)
    return `<button class="artChoice" data-art="${i}" style="--tone:${a.color}" aria-pressed="${linked===slot}">
      <div><kbd>${i+1}</kbd><em>${linked<0?a.cooldown+' s':linked===0?'主战技':'副战技'}</em></div>
      ${sigil(i)}<h3>${a.name}</h3><p>${a.tip}</p><small>${a.upgrade}</small><b class="sealTip">印　${a.seal}</b></button>`
  }).join('')
  return `<div class="loadGrid">
    <div class="hands">${hands}<p>选择槽位和战技。击破渊母依次强化主、副战技。进化招式命中蓄一枚刀印，下次战技变招。</p></div>
    <div class="artRow">${choices}</div>
    <div class="pressures"><strong>潮压</strong>${levels}</div></div>`
}
function installations({refuge:r}:Loadout){
  const list=facilities.map((m,i)=>{
    const n=r.ranks[i],max=n===3,cost=facilityCosts[n as 0|1|2]
    const value=(v:number)=>m.sign+m.values[v]+m.unit
    const btn=max?'已满阶':'强化　'+cost+' 潮晶'
    return `<section class="facility">
      <span class="facilityHead"><b>${m.name}</b><em>${tier[n]}</em></span>
      <div class="grades">${[0,1,2].map(k=>'<i class="'+(k<n?'lit':'')+'"></i>').join('')}</div>
      <div class="benefit">${n?value(n):'尚未强化'}</div>
      <div class="nextUp">${max?'已达到上限':'下阶 '+value(n+1)}</div>
      <button data-buy="${i}" ${max||r.crystals<cost?'disabled':''}>${btn}</button>
    </section>`
  }).join('')
  const badges=achievements.map(a=>{
    const done=r.achievements.includes(a.id)
    return `<section class="award ${done?'won':''}"><b>${a.name}</b><em>${done?'已达成':'+'+a.reward+' 潮晶'}</em><p>${a.tip}</p></section>`
  }).join('')
  return `<div class="facilities"><h3>营地设施</h3><p>正式战斗击破 10 人起获得潮晶，回收空投、达成目标和撤离都有奖励。强化从下局生效。</p>
    <div class="artRow">${list}</div>
    <div class="actLine"><h3>一次性目标</h3><button data-refund ${r.ranks.some(Boolean)?'':'disabled'}>重排设施 · 全额退还</button></div>
    <div class="awards">${badges}</div></div>`
}
export function schools(g?:Run,touch=false){
  const guide=!g?(touch?'点招式进入靶场。':'点招式或按 1–6 进入靶场。')+'正式作战中，命中练满熟练度后每门任选一式。':
    g instanceof Drill?'选招切换练习。命中靶机蓄刀印，随后用任一战技完成连携。':
    touch?'点招式试用，回场后点「呼叫猎群」引敌。':'选择任意招式立即试用。按 F 引敌，按 B 再次换招。'
  return `<p class="schoolIntro">${guide}</p>
    <div class="schoolRow">${builds.map((b,k)=>{
      const moves=branches.map((x,j)=>{
        if(x.school!==k)return ''
        return `<button class="moveChoice" data-trial="${j}" aria-pressed="${j===g?.testBranch}">
        <b>${touch?'':(j+1)+'　'}${x.name}</b>${g?'':'<span class="trainLink">试招 ↗</span>'}<em>${x.command}</em><p>${x.tip}</p></button>`
      }).join('')
      return `<section class="school" style="--tone:${b.color}">
        <div class="schoolHead"><i class="part art ${b.action}"></i><h3>${b.name}</h3><em>熟练度 ${practiceGoals[k]}</em></div>
        <small>${schoolPractice[k]}</small>${moves}</section>`
    }).join('')}</div>`
}
function codex({refuge}:Loadout,page:number){
  const groups=['旧城机群','深海异体','新潮来客']
  const tabs=groups.map((label,i)=>'<button data-pack="'+i+'" aria-pressed="'+(i===page)+'">'+label+'</button>').join('')
  const cards=foeDefs.slice(page*5,page*5+5).map((f,k)=>{
    const i=page*5+k,found=refuge.codex.includes(i)
    return `<button data-opponent="${i}" class="specimen ${found?'found':''}">
      <div class="catalog"><span>NO. ${String(i+1).padStart(2,'0')}</span><em>${found?'已收录':family[i]}</em></div>
      <canvas width="108" height="98" data-foe="${i}" aria-label="${f.name}"></canvas>
      <h3>${f.name}<span>试招 ›</span></h3><p>${threatTips[i]}</p></button>`
  }).join('')
  return `<div class="codexTabs">${tabs}<span>已收录 ${refuge.codex.length} / ${foeDefs.length}</span></div>
    <div class="specimens">${cards}</div>
    <p class="catalogHint">点选任一异体练习应对。练习中生命自动恢复，首领血量缩短。正式击破后解锁彩色档案。</p>`
}
export class Hangar{
  data:Loadout
  slot=0
  private tick=-1
  private pack=0
  private touch=matchMedia('(pointer:coarse)').matches
  constructor(data:Loadout){this.data=data}
  page(page:Tab){
    const buttons=tabs.map((id,k)=>'<button data-act="'+id+'" aria-pressed="'+(page===id)+'">'+tabNames[k]+'</button>').join('')
    const body=page==='loadout'?equipment(this.data,this.slot,this.touch):page==='refuge'?installations(this.data):page==='bestiary'?codex(this.data,this.pack):schools(undefined,this.touch)
    return `<div class="veil haven"><article><header><div class="eyebrow">AFTERTIDE　/　K–07</div>
       <nav>${buttons}</nav><div class="crystal">${sigil(5)}<b>${this.data.refuge.crystals}</b> 潮晶</div></header>
       <section class="inside">${body}</section>
       <footer><button class="link" data-act="home">返回标题${this.touch?'':'　ESC'}</button>
       <div><button class="ghost" data-act="tour">试刀巡游</button><button class="mainButton" data-act="start">开始作战<i class="arrows"></i></button></div></footer>
       </article></div>`
  }
  // Change only the current slot. Selecting the other slot's art swaps them.
  equip(i:ArtId){
    const p=this.data.pair,k=this.slot
    if(p[k]===i)return
    if(p[1-k]===i)p[1-k]=p[k]
    p[k]=i;this.slot=1-k
  }
  use(b:HTMLButtonElement){
    const a=b.dataset,d=this.data
    if(a.pack!==undefined){this.pack=+a.pack;this.tick=-1}
    else if(a.hand!==undefined)this.slot=+a.hand
    else if(a.art!==undefined)this.equip(+a.art as ArtId)
    else if(a.pressure!==undefined&&+a.pressure<=unlockedPressure(d.refuge))d.pressure=+a.pressure as Pressure
    else if(a.buy!==undefined)d.refuge=raiseFacility(d.refuge,+a.buy as FacilityId)
    else if(a.refund!==undefined)d.refuge=resetFacilities(d.refuge)
    else return false
    return true
  }
  animate(panel:HTMLElement,ms:number){
    const t=Math.floor(ms/99)
    if(this.tick===t)return
    this.tick=t
    const phase=t%24
    for(const canvas of panel.querySelectorAll<HTMLCanvasElement>('canvas[data-foe]')){
      const i=Number(canvas.dataset.foe),threat=phase>=16
      const model=foeModel(i,i===4&&t%48>=24)
      const f=pose((threat?'w':'m')+model,threat?(phase-16)/7:phase/8,.25)
      const [x,y,w,h]=f.box,k=Math.min(1.6,90/w,85/h)
      const c=canvas.getContext('2d')!
      c.imageSmoothingEnabled=false;c.clearRect(0,0,108,98)
      c.drawImage(art.actors,x+f.x,y+f.y,w,h,Math.round(54-w*k/2),Math.round(94-h*k),Math.round(w*k),Math.round(h*k))
    }
  }
}
