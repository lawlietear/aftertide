import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {arts} from '../src/arts.ts'
import {noInput,onSegment} from '../src/combat.ts'
import {branches} from '../src/odachi.ts'
import {readRefuge,settleRefuge} from '../src/refuge.ts'
import {builds,finale,firstEvolution,pressures,Run} from '../src/run.ts'
import {at,dir,dist,PI} from '../src/shared.ts'

// Run with Node 24.21.0 and --experimental-strip-types. These controllers
// emit the same discrete inputs as the normal entry point.
const dt=1/120,worldLimit=finale+1
const seeds=[110,247,509,1907]
const players=[
  {id:'新手',think:.20,cut:.43,draw:2.7,dash:1.13,warning:.125,retreat:3,art:4,menu:.65},
  {id:'常规',think:.094,cut:.28,draw:1.18,dash:.61,warning:.21,retreat:5,art:2,menu:.42},
  {id:'激进',think:.058,cut:.24,draw:.80,dash:.43,warning:.27,retreat:7,art:1,menu:.30}
]
const other=process.argv.includes('--other-branches')
const schools=[
  {name:builds[0].name,id:builds[0].id,move:other?'plunge':'wheel',keep:95,gear:[0,1,7,6,4,11,2,8,5,3,10,9]},
  {name:builds[1].name,id:builds[1].id,move:other?'cross':'sun',keep:157,gear:[1,0,11,5,7,6,2,4,3,8,10,9]},
  {name:builds[2].name,id:builds[2].id,move:other?'tether':'pierce',keep:115,gear:[9,3,0,1,11,4,6,7,2,5,8,10]}
]
// The first two sets keep the historical matrix comparable. The full
// sweep also reverses each pair because the primary slot upgrades first.
const loadouts=process.argv.includes('--all-pairs')?
  arts.flatMap((_,i)=>arts.flatMap((_,j)=>i===j?[]:[[i,j]])):[[0,3],[1,4]]
function option(flag,fallback){
  const i=process.argv.indexOf(flag),v=process.argv[i+1]
  return i>=0&&v&&!v.startsWith('--')?v:fallback
}
const seedCount=Number(option('--seeds','2'))
if(!Number.isInteger(seedCount)||seedCount<1||seedCount>seeds.length)throw Error('Use --seeds 1, 2, 3, or 4')
const rounded=v=>Math.round(v*100)/100

function threat(g,lead){
  const p=g.p
  for(const m of g.marks){
    if(m.life<=lead&&(m.end?onSegment(p,m,m.end):dist(m,p))<m.r+34)return m
  }
  for(const b of g.shots){
    if(dist(b,p)<b.r+25+b.speed*lead&&onSegment(p,b,at(b,b.angle,b.speed*lead))<b.r+23)return b
  }
  for(const e of g.foes){
    if(e.wind<=0||e.wind>lead)continue
    const d=dist(e,p)
    if(e.intent===1?onSegment(p,e,e.target)<e.radius+32:d<e.radius+(e.kind===0?40:e.kind===4?95:98))return e
  }
}

function controller(profile,school,experience){
  let next=0,nextCut=0,nextDraw=0,nextDash=0,hold=null,targetBox=null,drawAttempts=0
  let motion={x:0,y:0,aim:0}
  const cancel=()=>{hold=null;motion={x:0,y:0,aim:motion.aim}}
  const poll=g=>{
    const keys=noInput(),p=g.p,t=g.time
    if(t+1e-8<next)return {...keys,...motion}
    next=t+profile.think
    const foes=g.foes.filter(e=>e.hp>0&&e.spawn>.25&&dist(p,e)<790)
    const near=foes.reduce((min,e)=>!min||dist(p,e)-e.radius<dist(p,min)-min.radius?e:min,null)
    const boss=g.boss?.spawn>.24&&dist(p,g.boss)<810?g.boss:null
    const foe=boss??near
    const aim=foe?dir(p,foe):p.angle
    const gap=foe?dist(p,foe)-foe.radius:Infinity
    const crowd=foes.filter(e=>dist(p,e)-e.radius<235).length
    if(!g.caches.includes(targetBox))targetBox=null
    if(!targetBox&&!boss&&(experience>0||profile.seekCache)){
      const box=g.caches[0]
      if(box&&(g.boxes<2||p.hp<p.max*.66)&&dist(box,p)<(experience===2?1420:1170))targetBox=box
    }
    const toBox=!!targetBox&&(!boss&&crowd<profile.retreat+1||dist(targetBox,p)<120)
    let heading=aim,move=1
    if(toBox){
      heading=dir(p,targetBox)
      move=dist(p,targetBox)>62?1:0
    }else if(foe){
      const side=Math.floor(t/3.7)%2?1:-1
      if(crowd>=profile.retreat&&gap<school.keep+30*Number(experience<2)){
        heading=aim+side*2.15
      }else if(gap<school.keep*.69){
        heading=aim+side*1.93
      }else if(gap<school.keep+25){
        heading=aim+side*.78
        move=.46
      }
    }else heading=t*.33+.4
    motion={x:Math.cos(heading)*move,y:Math.sin(heading)*move,aim}
    Object.assign(keys,motion)
    if(g.ultLife>0)return keys

    const danger=threat(g,profile.warning),guard=g.kits.findIndex(k=>k.id===1&&k.canCast)
    const canDash=!p.dash&&g.dashLock<=.045&&t>=nextDash
    const recall=g.anchor&&foe&&onSegment(foe,p,g.anchor)<foe.radius+55
    if(danger&&p.inv<.04&&!p.dash){
      if(guard>=0&&(experience>0||profile.useMirror)){
        keys.art=guard
        keys.artAim=dir(p,danger)
      }else if(canDash&&(p.charges>=1||g.anchor)){
        const away=dir(danger,p)
        keys.dash={angle:away+(experience>0?.73:0),steer:true}
        nextDash=t+profile.dash
        hold=null
        return keys
      }
    }
    const tether=school.move==='tether'&&g.anchor?.tether&&!p.dash&&g.dashLock<=.045
    if(tether&&(recall||g.anchor.time<.62)||canDash&&boss&&g.exposed<=0&&recall&&experience>0){
      keys.dash={angle:aim,steer:false}
      nextDash=t+profile.dash*.76
      hold=null
      return keys
    }
    if(p.heat>=100&&((boss&&gap<485)||crowd>=2+Number(!experience))){
      keys.fire=true
      hold=null
      return keys
    }
    if(keys.art===undefined&&foe&&(crowd>=profile.art||boss&&gap<288)){
      const slot=g.kits.findIndex(k=>k.canCast&&k.id!==1&&(k.id!==4||g.swingLeft<=.09&&gap<148))
      if(slot>=0&&gap<375){keys.art=slot;keys.artAim=aim}
    }
    if(hold){
      const full=hold.goal===1
      const ready=g.charge>=hold.goal&&(!full||g.evolution[1]!=='sun'||g.whiteFire===1)
      if(ready||t>hold.end){
        keys.release=true
        hold=null
        nextDraw=t+profile.draw
      }
      return keys
    }
    if(!foe||toBox&&gap>165)return keys
    if(g.skillCD<=.06&&(crowd>=(experience===0?3:2)||boss&&gap<215&&crowd)){
      keys.skill=true
      return keys
    }
    if(g.followup&&gap<275&&g.swingLeft<.16&&t>=nextCut){
      keys.attack=true
    }else if(canDash&&experience>0&&p.charges>=1&&!g.anchor&&g.swingLeft<.03&&
      (boss&&g.exposed<=0&&gap>36&&gap<251||school.id===18&&gap>95&&gap<247)){
      keys.dash={angle:aim,steer:true}
      nextDash=t+profile.dash
      return keys
    }else if(g.footwork.primed>.09&&gap<198&&t>=nextCut){
      keys.attack=true
    }else if(!p.dash&&g.swingLeft<.025&&t>=nextDraw&&gap<500&&
      (school.id===17||boss&&experience>0||gap>160&&gap<300&&crowd>=3&&experience===2)){
      const goal=experience===0&&drawAttempts++%3===0?.65:1
      hold={goal,end:t+1.48}
      keys.load=true
    }else if(gap<172&&t>=nextCut&&(!p.dash||experience>0)&&g.swingLeft<(.04+experience*.035)){
      keys.attack=true
    }
    if(keys.attack)nextCut=t+profile.cut
    return keys
  }
  return {poll,cancel}
}

function pick(g,school,experience){
  if(g.state==='oath')return 19+(school.id-16+(process.argv.includes('--mix-oaths')?g.oathCount:0))%3
  if(g.state==='evolve'){
    return g.offered.find(id=>branches[id-firstEvolution].move===school.move)??g.offered[0]
  }
  if(g.state==='cargo'){
    const priority=g.p.hp<g.p.max*.54?[22,12,13,14,23,15]:[13,14,15,22,23,12]
    return priority.find(id=>g.offered.includes(id))
  }
  const priority=g.p.hp<g.p.max*.43?[10,school.id,...school.gear]:[school.id,...school.gear]
  const id=priority.find(id=>g.offered.includes(id))
  if(experience>0&&g.rerolls&&g.level>1&&priority.indexOf(id)>5){
    g.reroll()
    return priority.find(id=>g.offered.includes(id))??g.offered[0]
  }
  return id??g.offered[0]
}

function play(seed,experience,school,pressure,pair,grown,profile=players[experience],Game=Run){
  const refuge=readRefuge({ranks:grown?[2,2,2,2,2]:undefined,
    highestClear:pressure===2?1:0,achievements:pressure?['clear']:[]})
  const g=new Game(seed,false,{pair,pressure,refuge})
  const player=controller(profile,school,experience)
  const links=[0,0,0]
  let hitStop=0,menus=0,bossStart=null,learned=null,evolved=null,learnLevel=null,evolveLevel=null,received=0
  let bossOpen=0,breaks=0,cables=0,slainAt=null,peak=0
  const guards=new Set()
  const finishHits={},hurtBy={}
  const landings={}
  const waves=[]
  while(g.time<worldLimit&&g.state!=='dead'&&g.state!=='clear'){
    if(g.state!=='active'){
      menus+=profile.menu
      g.cancelInput()
      player.cancel()
      const rerolls=g.rerolls,choice=pick(g,school,experience)
      if(rerolls!==g.rerolls)menus+=profile.menu*.5
      g.select(g.offered.indexOf(choice))
      if(learned===null&&g.levels[school.id]){learned=g.time;learnLevel=g.level}
      if(evolved===null&&g.evolution[school.id-16]){evolved=g.time;evolveLevel=g.level}
      continue
    }
    if(g.freeze>0){
      // Drain hit stop in wall time. The run, its cooldowns and its
      // attack windows do not advance during this interval.
      hitStop+=g.freeze
      g.freeze=0
    }
    g.update(dt,player.poll(g))
    if(g.boss&&bossStart===null)bossStart=g.time
    if(g.bossSlain&&slainAt===null)slainAt=g.time
    peak=Math.max(peak,g.foes.length)
    if(g.boss&&g.exposed>0)bossOpen+=dt
    if(waves.length<g.wave)waves.push({time:rounded(g.time),hp:g.p.hp,level:g.level,kills:g.kills})
    for(const e of g.cues){
      if(e.name==='damage'){
        received+=e.value
        hurtBy[g.lastHarm]=(hurtBy[g.lastHarm]??0)+e.value
      }
      if(e.name==='break'&&e.word?.includes('护甲'))breaks++
      if(e.name==='spawn'){
        for(const box of g.caches)if(box.guard)guards.add(box.guard.id)
      }
      if(e.name==='cable')cables++
      if(e.name==='link')links[e.variant]++
      if(e.name==='finish'){
        finishHits[e.move]=(finishHits[e.move]??0)+(e.value??0)
        if(!e.variant)landings[e.move]=(landings[e.move]??0)+1
      }
    }
    g.cues.length=0
  }
  if(cables>guards.size||g.discoveries.has(9)&&!guards.size)throw Error('Untracked guardian')
  const settled=settleRefuge(refuge,g,pressure)
  const status=g.state==='dead'||g.state==='clear'?g.state:'timeout'
  return {
    seed,player:profile.id,school:school.name,branch:school.move,pressure,pair:pair.map(i=>arts[i].name).join('+'),grown,status,
    seconds:rounded(g.time),approxWall:rounded(g.time+hitStop+menus),hitStop:rounded(hitStop),
    peak,bossSlain:g.bossSlain,reachedBoss:bossStart!==null,bossSeconds:bossStart===null?null:rounded((slainAt??g.time)-bossStart),
    bossHP:g.boss?rounded(Math.max(0,g.boss.hp)/g.boss.max):null,bossOpen:rounded(bossOpen),breaks,
    learned:learned===null?null:rounded(learned),evolved:evolved===null?null:rounded(evolved),learnLevel,evolveLevel,
    guarded:guards.size,cables,winchKill:g.discoveries.has(9),kills:g.kills,peakCombo:g.record,level:g.level,received,hp:g.p.hp,crystals:settled.earned,
    repeatCrystals:settled.combat+settled.clear,achievements:settled.achievements,
    attacks:g.attacks,draws:g.fullDraws,slides:g.counters,finishHits,landings,reverses:g.reverse,
    arts:[...g.castsBySlot],links,builtLinks:[4,5,6].map(i=>g.paired(i)),sealsUsed:g.sealsUsed,rebounds:g.rebounds,boxes:g.boxes,waves,hurtBy
  }
}

function median(all){
  const values=all.filter(v=>v!==null).sort((a,b)=>a-b),m=Math.floor(values.length/2)
  if(!values.length)return '—'
  return rounded(values.length%2?values[m]:(values[m-1]+values[m])/2)
}
function report(xs){
  const wins=xs.filter(r=>r.status==='clear')
  return {
    '局数':xs.length,'通关':wins.length,'45秒前死亡':xs.filter(r=>r.status==='dead'&&r.seconds<45).length,
    '进首领战':xs.filter(r=>r.reachedBoss).length,'超时':xs.filter(r=>r.status==='timeout').length,
    '刀法局数':xs.filter(r=>r.learned!==null).length,'刀法中位秒':median(xs.map(r=>r.learned)),
    '进化局数':xs.filter(r=>r.evolved!==null).length,'进化中位秒':median(xs.map(r=>r.evolved)),
    '存活中位秒':median(xs.map(r=>r.seconds)),'击破中位':median(xs.map(r=>r.kills)),
    '击破首领':wins.filter(r=>r.bossSlain).length,'首领中位秒':median(wins.filter(r=>r.bossSlain).map(r=>r.bossSeconds)),'潮晶中位':median(xs.map(r=>r.crystals)),
    '刀印中位':median(xs.map(r=>r.sealsUsed)),'斩飞中位':median(xs.map(r=>r.rebounds))
  }
}

// Let the paired study reuse the exact same player, input and loot policies.
export {play,players,schools}
if(import.meta.main)main()
function main(){
const files=['src/run.ts','src/combat.ts','src/odachi.ts','src/refuge.ts','src/arts.ts','src/pose.ts',
  'src/footwork.ts','src/blocks.ts','src/shared.ts','art/anim.json']
const source=Object.fromEntries(files.map(file=>[file,createHash('sha256')
  .update(readFileSync(new URL('../'+file,import.meta.url))).digest('hex')]))
const runs=[]
const quick=process.argv.includes('--quick')
for(const [experience] of players.entries()){
  for(const school of schools){
    for(const [pressure] of (quick?pressures.slice(0,1):pressures).entries()){
      for(const grown of quick?[false]:[false,true]){
        for(const pair of loadouts){
          for(const seed of seeds.slice(0,seedCount))runs.push(play(seed,experience,school,pressure,pair,grown))
        }
      }
    }
  }
}
const byPlayer=players.flatMap(({id})=>pressures.flatMap((p,i)=>[false,true].map(grown=>{
  const xs=runs.filter(r=>r.player===id&&r.pressure===i&&r.grown===grown)
  return {玩家:id,潮压:p,设施:grown?'二阶':'零阶',...report(xs)}
}))).filter(r=>r.局数)
const bySchool=schools.flatMap(({name,move})=>players.map(({id})=>
  ({刀法:name,分支:branches.find(b=>b.move===move).name,玩家:id,...report(runs.filter(r=>r.school===name&&r.player===id))})))
const byPair=loadouts.map(pair=>{
  const name=pair.map(i=>arts[i].name).join('+')
  return {战技:name,...report(runs.filter(r=>r.pair===name))}
})
console.table(byPlayer)
console.table(bySchool)
console.table(byPair)
if(process.argv.includes('--json')){
  const out=option('--json','verification/tides12/balance.json')
  mkdirSync(dirname(out),{recursive:true})
  writeFileSync(out,JSON.stringify({node:process.version,source,seeds:seeds.slice(0,seedCount),
    worldLimit,players,schools,loadouts,byPlayer,bySchool,byPair,runs},null,2)+'\n')
}
}
