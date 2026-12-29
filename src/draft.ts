import {bonds,builds,emberPower,firstEvolution,mirrorSeconds,modules,oathHits,oaths,oathTimes,timeText,type Run} from './run.ts'
import {branches,branchFor,practiceGoals,schoolPractice} from './odachi.ts'

export function part(i:number){
  const blade=builds.find(b=>b.id===i)
  if(blade)return '<i class="part art '+blade.action+'" aria-hidden="true"></i>'
  const oath=oaths.find(o=>o.id===i)
  if(oath)return '<i class="part pact pact'+i+'" aria-hidden="true"></i>'
  if(i===0)return '<i class="part odachi" aria-hidden="true"></i>'
  if(i===22||i===23)return '<i class="part rescue res'+i+'" aria-hidden="true"></i>'
  return '<i class="part" aria-hidden="true" style="background-position:'+((i%4)*100/3)+'% '+(Math.floor(i/4)*100/3)+'%"></i>'
}
const hues=['#ffb369','#ffaa60','#ffa08b','#74d9ff','#b4c7ff','#ff9a64','#c5a4ff','#71dcff','#ff9663','#7bf3d8','#94e5c7','#ffe390']
function modStat(g:Run,i:number,r:number){
  return [
    '刀程 +'+12*r+'%','攻速 +'+18*r+'%','暴击 +'+12*r+'%','充能 +'+30*r+'%',
    '锯盘 × '+2*r,'火箭 × '+2*r,'最多 '+(2*r+1)+' 跳','冷却 '+(6-.87*r).toFixed(2)+' 秒',
    '引爆率 '+(8+16*r)+'%','吸取 +'+55*r+'%','生命上限 '+(g.p.max+22*(r-g.levels[i])),'储能 +'+32*r+'%'
  ][i]
}
function benefit(g:Run,i:number,n:number){
  const value=(r:number)=>modStat(g,i,r)
  if(i>=12)return ({12:'生命 +50',13:'追射 1.5 秒',14:'储能 +14',15:'伤害 × 1.4',22:'生命上限 +16',23:'重抽 +2'} as Record<number,string>)[i]
  const next=value(n+1)
  return n?value(n)+' → '+next.replace(/^[^+×\d]+/,''):next
}
function card(g:Run,i:number,k:number){
  const rare=g.state==='cargo',evo=g.state==='evolve'
  const blade=builds.find(v=>v.id===i),oath=oaths.find(v=>v.id===i)
  const move=evo?branches[i-firstEvolution]:undefined
  const m=move??modules[i],n=g.levels[i]??0
  const pair=!oath?bonds.find(b=>b.a===i||b.b===i):undefined
  const other=pair?.a===i?pair.b:pair?.a
  const echoes=oath?bonds.filter(b=>b.a===i&&g.levels[b.b]||b.b===i&&g.levels[b.a]):[]
  const linked=echoes.length>0||other!==undefined&&g.levels[other]>0
  let image=move?'':part(i),tone=blade?.color??oath?.color??move?.color??(rare?'#ffc574':hues[i])
  let brief:string=m.tip,stat='',note='',type='gear'
  let rank=rare?i===23||i===12?'即用':'本局':n?['','Ⅰ → Ⅱ','Ⅱ → Ⅲ'][n]:blade?'初习':'初装'
  if(move){
    const j=i-firstEvolution
    type='branch'
    image=`<i class="moveThumb" data-move="${move.move}" aria-hidden="true" style="background-position:${j%2*100}% ${Math.floor(j/2)*50}%"></i>`
    rank='奥传'
    stat=move.command
    note='进化命中 · 蓄一枚刀印'
  }else if(oath){
    type='oath'
    rank=n?rank:'契约 Ⅰ'
    const effect=(v:number)=>pactStat(i,v)
    stat=n?effect(n-1)+' → '+effect(n):effect(n)
    note=echoes.length?echoes.map(b=>b.name+' · '+b.desc).join('　'):i===19?'一刀命中多人计一次':i===20?'每条火痕灼烧三次':'镜盾破碎后短暂免伤'
  }else if(blade){
    type='technique'
    const percent=(j:number)=>'+'+Math.round(100*blade.ranks[j]/blade.base)+'%'
    stat=blade.stat+' '+(n?percent(n-1)+' → ':'')+percent(n)
    if(blade.action==='slide')brief=brief.replace('返还冲刺充能','返还 '+Math.round(blade.refund[n]*100)+'% 冲刺充能')
    note='进化 · '+branches.filter(b=>b.school===i-16).map(b=>b.name).join(' / ')
  }else{
    if(i<16)image='<i class="blueprint" aria-hidden="true" style="background-position:'+((i%4)*100/3)+'% '+(Math.floor(i/4)*100/3)+'%"></i>'
    stat=benefit(g,i,n)
    if(rare)note=({12:'满血也能恢复冲刺和过载',13:'配合连续出刀维持火力',14:'折返时可同时触发其他改装',15:'生命上限 '+g.p.max+' → '+(g.p.max-20),22:'生命上限 '+g.p.max+' → '+(g.p.max+16),23:'改装重抽 '+g.rerolls+' → '+(g.rerolls+2)} as Record<number,string>)[i]
    if(i===9)brief='每拾取 20 枚零件可回复 '+(n+1)*4+' 点生命，间隔 12 秒。'
    if(i===8)brief='击杀时有机会引爆残骸，伤及附近敌人。'
  }
  if(linked&&pair){
    note=(n?'已联动 · ':'激活 · ')+pair.name+'　'+pair.desc
    tone=blade?.color??'#7ef1ce'
  }else if(pair&&other!==undefined&&(!blade||n))note='搭配 '+modules[other].name+' · '+pair.name
  return `<button type="button" class="card ${type}${linked?' syn':''}" data-slot="${k}" aria-pressed="false" style="--tone:${tone}">
    <span class="picture">${image}</span>
    <span class="category"><kbd>${k+1}</kbd>${m.tag}<span class="rank">${rank}</span></span>
    <div class="spec"><h3>${m.name}</h3><b class="gain">${stat}</b><p>${brief}</p><small>${note}</small></div>
    <i class="picked" aria-hidden="true">✓</i></button>`
}

export function draft(g:Run,touch:boolean){
  const rare=g.state==='cargo',evo=g.state==='evolve',oath=g.state==='oath',opening=g.openingBuilds
  const title=evo?'刀法进化':oath?'缔结潮契':rare?g.cableLoot?'断缆回收':'回收黑匣':opening?'选择刀法':'选择改装'
  const sub=evo?builds[branches[g.offered[0]-firstEvolution].school].name+' · 任选一式，本局保留':
    oath?'同一潮契可以进阶，不同潮契两两联动':rare?'已回复生命，周围零件正在回收':
    opening?'命中练满熟练度后进化，可兼修或专精至三阶':'同一改装最多三阶，配对后额外激活联动'
  const label=evo?'ODACHI  /  EX':oath?'PACT  /  0'+(g.oathCount+1)+' · 03':rare?'AIRDROP  /  '+String(g.boxes).padStart(2,'0'):
    'UPGRADE  /  LV '+String(g.level+1).padStart(2,'0')
  const help=touch?'点选后确认':evo?'1 / 2 快选　·　方向键 + 回车':'1 / 2 / 3 快选　·　方向键 + 回车'
  return `<section class="veil draft" role="dialog" aria-labelledby="draftTitle"><div class="modScreen${opening?' opening':''}${evo?' evolution':''}">
    <header><div class="eyebrow">${label}</div><h2 id="draftTitle">${title}</h2><p class="study">${sub}</p></header>
    <div class="offers">${g.offered.map((id,i)=>card(g,id,i)).join('')}</div>
    <div class="footer">
      ${g.state==='mod'?'<button class="reroll" data-act="roll" '+(g.rerolls?'':'disabled')+'>'+(touch?'':'R　')+(opening?'换成改装':'换一组')+'　× '+g.rerolls+'</button>':''}
      ${bookButton(touch)}
      <span class="pickHelp">${help}</span>
      <button class="mainButton commit" data-act="equip" disabled aria-live="polite">请先选一张</button>
    </div></div></section>`
}

export function bookButton(touch:boolean){
  return `<button type="button" class="bookOpen" data-act="book">构筑${touch?'':'　B'}</button>`
}
const ranks=['未习得','Ⅰ','Ⅱ','Ⅲ']
const pactStat=(i:number,v:number)=>i===19?'每 '+oathHits[v]+' 刀':i===20?'每次 '+emberPower[v]+' 伤害':'持续 '+mirrorSeconds[v]+' 秒'

// Read the current run and the pending draft. In particular, a candidate
// can complete a bond without being owned or changing any saved state.
export function buildBook(g:Run,tab:number,touch:boolean){
  const open=g.offered
  const pending=(id:number)=>open.includes(id)
  const tag=(i:number)=>pending(i)?'<em>本轮可选</em>':''
  const className=(i:number)=>g.levels[i]?'on':pending(i)?'offered':''
  const active=bonds.filter((_,j)=>g.paired(j)).length
  const nav=['刀法与潮契','改装与黑匣','联动　'+active+' / '+bonds.length]
  let content=''
  if(!tab){
    content=builds.map((blade,k)=>{
      const i=blade.id,n=g.levels[i],move=g.evolution[k]
      const entry=move?branchFor(move):undefined
      const stat=n?blade.stat+' +'+Math.round(100*blade.ranks[n-1]/blade.base)+'%':'选择刀法后，以命中积累熟练度'
      const command=entry?entry.name+'　'+entry.command:n?'熟练度 '+g.practicePoints[k]+' / '+practiceGoals[k]+'　'+schoolPractice[k]:branches.filter(b=>b.school===k).map(b=>b.name).join(' / ')
      return `<section class="${className(i)}" style="--tone:${blade.color}"><span class="plate">${part(i)}</span>
        <div><h3>${blade.name} ${n?ranks[n]:''}${tag(i)}</h3><b>${stat}</b><p>${command}</p></div></section>`
    }).join('')+oaths.map(o=>{
      const i=o.id,n=g.levels[i]
      return `<section class="${className(i)}" style="--tone:${o.color}"><span class="plate">${part(i)}</span>
        <div><h3>${o.name} ${n?ranks[n]:''}${tag(i)}</h3><b>${n?pactStat(i,n-1):'尚未缔结'}</b><p>${o.tip}</p></div></section>`
    }).join('')
  }else if(tab===1){
    const ids=Array.from({length:16},(_,i)=>i).filter(i=>i!==12)
    const equipped=ids.filter(i=>g.levels[i])
    content=[...equipped,...ids.filter(i=>!g.levels[i])].map(i=>{
      const n=g.levels[i]
      const details=i>12?benefit(g,i,0):n?modStat(g,i,n):'初装　'+modStat(g,i,1)
      return `<section class="${className(i)}" style="--tone:${hues[i]??'#ffba65'}">${part(i)}
       <div><h3>${modules[i].name} ${n?ranks[n]:''}${tag(i)}</h3><p>${details}</p></div></section>`
    }).join('')
  }else{
    content=bonds.map(({a,b,name,desc},j)=>{
      const left=!!g.levels[a],right=!!g.levels[b],ready=g.paired(j)
      const offer=!ready&&(left&&pending(b)||right&&pending(a))
      const label=ready?'已联动':offer?'本轮可激活':left||right?'缺一张':'未激活'
      return `<section class="${ready?'on':offer?'offered':''}"><div>
        <h3>${name}<small>${label}</small></h3>
        <p><b class="${left?'owned':''}">${modules[a].name}</b> ＋ <b class="${right?'owned':''}">${modules[b].name}</b>　·　${desc}</p>
        </div></section>`
    }).join('')
  }
  const next=oathTimes[g.oathCount]
  const forecast=g.state==='clear'||g.state==='dead'?'已结算':g.state==='oath'?'本轮缔结潮契':next?'下次潮契　'+timeText(Math.ceil(Math.max(0,next-g.time)))+' 后':'潮契已满'
  const caption=tab===0?'进化技命中后，下一次战技消耗刀印变招':tab===1?'已装配优先　·　一次性补给不占改装位':'青色为已持有　·　集齐一对自动生效'
  return `<div class="veil journal" role="dialog" aria-label="本局构筑"><article>
    <header><h2>本局构筑</h2><span>LV ${g.level}　·　${forecast}</span><button data-act="closeBook">返回${touch?'':'　ESC'}</button></header>
    <nav>${nav.map((title,i)=>'<button data-chapter="'+i+'" aria-pressed="'+(i===tab)+'">'+title+'</button>').join('')}</nav>
    <div class="entries page${tab}">${content}</div><p class="caption">${caption}</p></article></div>`
}
