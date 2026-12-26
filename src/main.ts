import './style.css'
import {loadAssets} from './assets.ts'
import {Run} from './run.ts'
import {Drill} from './drill.ts'
import {isTab} from './hangar.ts'
import {settleRefuge} from './refuge.ts'
import type {ArtId} from './arts.ts'
import {Camera} from './camera.ts'
import {Mix} from './sound.ts'
import {type Mode,el,Interface,preferences,savePrefs,storageKey, type Prefs} from './ui.ts'
import {bearing,equipment} from './field.ts'
import {noInput,type Keys,type DashInput} from './combat.ts'
import {clamp,type P} from './shared.ts'

const step=1/120
const freshInput=()=>({arts:[] as {slot:0|1;angle:number}[],dashes:[] as DashInput[],fire:false,skill:false,load:false,release:false,angle:undefined as number|undefined,cuts:[] as number[]})
class Session {
  prefs=preferences()
  mix:Mix
  ui:Interface
  camera:Camera
  game=new Run()
  mode:Mode='home'
  private held=new Set<string>()
  private pending=freshInput()
  private loadOwner:string|number|null=null
  private cursor:P|null=null
  private pointed=-Infinity
  private heading?:number
  private gesture:{id:number;from:P;offset:P}|null=null
  private last=0
  private carry=0
  private previous:P|null=null
  private frame:Run=Object.create(this.game)
  private endTime=0
  private opened=0
  constructor(mix:Mix){
    this.mix=mix
    this.mix.muted=this.prefs.mute
    this.mix.level=this.prefs.effects
    this.mix.musicLevel=this.prefs.music
    this.ui=new Interface(this.prefs,this.mix)
    this.camera=new Camera(el('world') as HTMLCanvasElement,el('effects') as HTMLCanvasElement)
    this.camera.motion=this.prefs.motion
    this.resize()
    this.camera.reset(this.game)
    this.camera.draw(this.game,0,0)
    this.show('home')
    this.controls()
    el('boot').hidden=true
    requestAnimationFrame(this.tick)
  }
  private resize(){
    this.ui.resize()
    this.camera.resize(innerWidth,innerHeight,this.prefs.reduced?.72:Math.min(1.25,Math.max(1,innerHeight/720)))
    if(!['home','settings','guide','stats'].includes(this.mode))this.paint(0,0)
  }
  private show(mode:Mode){
    const drafting=mode==='pick'||(this.mode==='pick'&&mode==='playing')
    this.mode=mode;this.opened=performance.now();this.previous=null
    this.ui.show(mode,this.game)
    this.mix.screen(mode==='paused'||mode==='training',mode==='pick'||mode==='stats'||mode==='end')
    this.carry=0;this.resetInput(drafting)
  }
  private refreshProgress(){
    const {refuge,best,victories}=preferences(this.prefs)
    Object.assign(this.prefs,{refuge,best,victories})
  }
  start(tour=false,trial=-1){
    this.refreshProgress()
    this.game=trial>=0?new Drill(this.prefs,trial,innerWidth<innerHeight):new Run(Date.now()>>>0,tour,this.prefs)
    this.ui.chart(this.game,false)
    this.ui.settlement=undefined
    // The view inherits the simulation's collections and read-only getters.
    // It owns only a sub-frame player pose. It never runs a combat step.
    this.frame=Object.create(this.game)
    this.camera.reset(this.game)
    this.camera.fade=.6
    this.mix.play('wake')
    this.last=performance.now()
    this.show('playing')
    this.paint(0,0)
  }
  private resetInput(drafting=false){
    if(!drafting)this.held.clear()
    this.gesture=null;this.forgetPointer()
    this.pending=freshInput();this.loadOwner=null
    this.game.cancelInput()
    el('stick').hidden=true
  }
  private soundInit(){
    void this.mix.init().catch(e=>console.warn('Audio unavailable',String(e)))
  }
  private action(name:string){
    this.soundInit()
    if(!['dash','vent','attack','skill','art0','art1'].includes(name))this.mix.tap()
    if(isTab(name)){
      if(this.mode==='paused')this.mix.play('')
      this.show(name);return
    }
    switch(name){
      case 'start':this.start();break
      case 'tour':this.start(true);break
      case 'chart':this.ui.chart(this.game);break
      case 'training':
        if(this.game.tour&&this.mode==='playing')this.show('training')
        else if(this.mode==='training')this.leaveTrial()
        break
      case 'art0':case 'art1':this.queueArt(name==='art0'?0:1,true);break
      case 'practice':
        if(this.mode==='playing'){
          if(this.game instanceof Drill)this.start(true,this.game.testBranch)
          else this.game.practice()
        }
        break
      case 'guide':this.show('guide');break
      case 'settings':this.show('settings');break
      case 'home':this.mix.play('');this.show('home');break
      case 'exit':this.ui.exitConfirm();break
      case 'pause':
        if(this.mode==='playing')this.show('paused')
        else if(this.mode==='paused'){
          this.last=performance.now();this.show('playing')
        }
        break
      case 'roll':
        if(this.mode==='pick'&&this.game.state==='mod'){
          this.game.reroll();this.ui.cards(this.game)
        }
        break
      case 'mute':
        this.mix.muted=this.prefs.mute=!this.prefs.mute
        this.mix.volume();this.ui.syncSound();savePrefs(this.prefs,'mute');break
      case 'dash':this.queueDash(true);break
      case 'attack':this.queueCut();break
      case 'skill':this.pending.skill=true;break
      case 'vent':this.pending.fire=true;break
    }
  }
  private leaveTrial(i?:number){
    if(i!==undefined&&(this.mode==='school'||this.game instanceof Drill)){
      this.soundInit()
      this.start(true,i)
      return
    }
    if(i!==undefined)this.game.tryBranch(i)
    this.last=performance.now()
    this.show('playing')
  }
  private choose(i:number){
    if(this.mode!=='pick'||performance.now()-this.opened<130)return
    if(this.game.offered[i]===undefined)return
    this.mix.tap();this.game.select(i)
    this.last=performance.now();this.show('playing')
    this.paint(0,0)
  }
  private key(e:KeyboardEvent){
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const k=e.code
    if(k==='Tab')return
    if(e.target instanceof HTMLInputElement&&k!=='Escape'&&k!=='KeyM')return
    if(e.target instanceof HTMLButtonElement&&k==='Enter'&&this.mode!=='pick')return
    if(['Space','Enter','ArrowRight','ArrowDown','ArrowUp','ArrowLeft'].includes(k))e.preventDefault()
    if(e.repeat)return
    if(k==='KeyG'&&this.mode==='playing'){this.action('chart');return}
    if(k==='KeyF'&&this.mode==='playing'&&this.game.tour){this.action('practice');return}
    if(k==='KeyB'){
      if(this.mode==='home'){this.action('loadout');return}
      if(this.game.tour&&(this.mode==='playing'||this.mode==='training')){this.action('training');return}
    }
    if(this.mode==='school'&&/^Digit[1-6]$/.test(k)){
      this.leaveTrial(+k.slice(-1)-1)
      return
    }
    if(this.mode==='training'){
      if(k==='Escape'||k==='KeyP')this.leaveTrial()
      if(/^Digit[0-6]$/.test(k))this.leaveTrial(+k.slice(-1)-1)
      return
    }
    if(this.mode==='loadout'){
      if(k==='KeyR'||k==='KeyC')this.ui.hangar.slot=k==='KeyR'?0:1
      else if(/^Digit[1-5]$/.test(k))this.ui.hangar.equip((+k.slice(-1)-1) as ArtId)
      else if(k==='Enter'){this.action('start');return}
      if(k==='KeyR'||k==='KeyC'||/^Digit[1-5]$/.test(k)){
        if(k.startsWith('Digit'))savePrefs(this.prefs,'pair')
        this.ui.show(this.mode,this.game);return
      }
    }
    if(k==='KeyT'&&this.mode==='home'){this.action('tour');return}
    if(k==='KeyM'){this.action('mute');return}
    if(k==='Escape'||k==='KeyP'){
      if(isTab(this.mode)||['guide','settings','stats'].includes(this.mode))this.action('home')
      else if(this.mode==='playing'||this.mode==='paused')this.action('pause')
      return
    }
    if((k==='Enter'||k==='Space')&&['home','guide','stats'].includes(this.mode)){
      this.action('start');return
    }
    if(this.mode==='paused'&&k==='Enter')this.action('pause')
    else if(this.mode==='pick'){
      if(k==='KeyR')this.action('roll')
      if(k==='ArrowRight'||k==='KeyD')this.ui.highlight(this.ui.selected+1)
      if(k==='ArrowLeft'||k==='KeyA')this.ui.highlight(this.ui.selected-1)
      if(k==='Enter')this.choose(this.ui.selected)
      if(/^Digit[123]$/.test(k))this.choose(Number(k.slice(-1))-1)
    }else if(this.mode==='playing'){
      this.held.add(k)
      if(k==='Space'||k==='ShiftLeft'||k==='ShiftRight')this.queueDash(k!=='Space')
      if((k==='KeyJ'||k==='KeyK')&&this.loadOwner!=='mouse')this.hidePointer()
      if(k==='KeyJ')this.queueCut()
      if(k==='KeyK')this.beginLoad('keyboard')
      if(k==='KeyE')this.pending.skill=true
      if(k==='KeyQ')this.pending.fire=true
      if(k==='KeyR'||k==='KeyL')this.queueArt(0,k==='KeyL')
      if(k==='KeyC'||k==='KeyI')this.queueArt(1,k==='KeyI')
    }
  }
  private controls(){
    addEventListener('storage',e=>{
      if(e.key!==storageKey)return
      this.refreshProgress()
      if(isTab(this.mode)||this.mode==='home')this.ui.show(this.mode,this.game)
    })
    addEventListener('keydown',e=>this.key(e))
    addEventListener('keyup',e=>{
      this.held.delete(e.code)
      if(e.code==='KeyK')this.endLoad('keyboard')
    })
    addEventListener('contextmenu',e=>e.preventDefault())
    const suspend=()=>{
      this.resetInput()
      if(this.mode==='playing')this.show('paused')
      if(document.hidden)void this.mix.ctx?.suspend()
    }
    addEventListener('blur',suspend)
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)suspend()
      else if(this.mode!=='paused')void this.mix.ctx?.resume()
    })
    addEventListener('resize',()=>this.resize())
    document.addEventListener('input',e=>{
      const t=e.target as HTMLInputElement
      if(!t.dataset.pref)return
      this.soundInit()
      const val=Number(t.value)/100
      if(t.type==='range'&&t.nextElementSibling)t.nextElementSibling.textContent=t.value
      switch(t.dataset.pref){
        case 'effects':this.prefs.effects=this.mix.level=val;break
        case 'music':this.prefs.music=this.mix.musicLevel=val;break
        case 'motion':this.prefs.motion=this.camera.motion=t.checked;break
        case 'mute':this.prefs.mute=this.mix.muted=t.checked;this.ui.syncSound();break
        case 'reduced':this.prefs.reduced=t.checked;this.resize();break
      }
      this.mix.volume();savePrefs(this.prefs,t.dataset.pref as keyof Prefs)
    })
    document.addEventListener('change',e=>{if((e.target as HTMLElement).dataset.pref==='effects')this.mix.tap()})
    document.addEventListener('click',e=>{
      const b=(e.target as HTMLElement).closest('button')
      if(!b||b.disabled)return
      b.blur()
      if(b.dataset.buy!==undefined||b.dataset.refund!==undefined)this.refreshProgress()
      if((this.mode==='training'||this.mode==='school')&&b.dataset.trial!==undefined)this.leaveTrial(+b.dataset.trial)
      else if(isTab(this.mode)&&this.ui.hangar.use(b)){
        if(b.dataset.hand===undefined)savePrefs(this.prefs,b.dataset.art!==undefined?'pair':b.dataset.pressure!==undefined?'pressure':'refuge')
        this.mix.tap();this.ui.show(this.mode,this.game)
      }else if(b.dataset.slot!==undefined)this.choose(Number(b.dataset.slot))
      else if(b.dataset.act&&!b.closest('.skills'))this.action(b.dataset.act)
    })
    // Chorded mouse buttons only produce one pointerdown. Listen to each
    // physical mouse button, including a release while another is held.
    document.addEventListener('mousedown',e=>{
      if(this.mode!=='playing'||(e.target as HTMLElement).closest('button'))return
      this.point(e)
      if(e.button===0)this.queueCut(this.mouseAngle())
      if(e.button===2)this.beginLoad('mouse')
    })
    addEventListener('mouseup',e=>{if(e.button===2)this.endLoad('mouse')})
    document.addEventListener('pointerdown',e=>{
      if(this.mode!=='playing')return
      const b=(e.target as HTMLElement).closest('button')
      if(b){
        if(b.closest('.skills')&&e.button===0){
          e.preventDefault()
          if(b.id==='draw'){
            b.setPointerCapture(e.pointerId)
            this.beginLoad(e.pointerId)
          }else this.action(b.id)
        }
        return
      }
      if(e.pointerType==='mouse')return
      e.preventDefault()
      if(e.clientX<innerWidth*.55&&!this.gesture){
        const f=this.ui.scale
        const from={x:e.clientX/f,y:e.clientY/f}
        this.gesture={id:e.pointerId,from,offset:{x:0,y:0}}
        const s=el('stick');s.hidden=false;s.style.left=from.x+'px';s.style.top=from.y+'px'
        s.firstElementChild!.removeAttribute('style')
      }else this.queueCut(this.angleAt(e.clientX,e.clientY))
    })
    document.addEventListener('pointermove',e=>{
      if(this.gesture?.id===e.pointerId){
        const {offset,from}=this.gesture,f=this.ui.scale
        const dx=e.clientX/f-from.x,dy=e.clientY/f-from.y,d=Math.hypot(dx,dy)
        const m=Math.min(34,d)/Math.max(d,1)
        offset.x=dx*m;offset.y=dy*m
        el('stick').querySelector('i')!.style.transform='translate('+offset.x+'px,'+offset.y+'px)'
      }else if(e.pointerType==='mouse'&&this.mode==='playing'){
        if(!(e.target as HTMLElement).closest('button')||this.loadOwner==='mouse')this.point(e)
        else this.forgetPointer()
      }
    })
    document.documentElement.addEventListener('pointerleave',()=>{
      if(this.loadOwner!=='mouse')this.forgetPointer()
    })
    const away=(e:PointerEvent)=>{
      if(this.gesture?.id===e.pointerId){this.gesture=null;el('stick').hidden=true}
      if(e.type==='pointercancel'&&(this.loadOwner===e.pointerId||e.pointerType==='mouse'&&this.loadOwner==='mouse')){
        this.resetInput()
      }else this.endLoad(e.pointerId)
    }
    addEventListener('pointerup',away);addEventListener('pointercancel',away)
  }
  private forgetPointer(){
    this.cursor=null;this.heading=undefined;this.hidePointer()
  }
  private hidePointer(){
    this.pointed=-Infinity
    el('world').classList.remove('pointing')
  }
  private point(e:MouseEvent){
    this.cursor={x:e.clientX,y:e.clientY}
    this.pointed=performance.now()
    el('world').classList.add('pointing')
    this.heading=this.mouseAngle()
  }
  private angleAt(x:number,y:number,previous?:number){
    const w=this.camera.world,p=this.game.p
    const point=w.unproject(x*w.width/innerWidth,y*720/innerHeight,34)
    // Hold the last clear direction when the pointer passes over the body.
    if(Math.hypot(point.x-p.x,point.y-p.y)<32)return previous??p.angle
    return Math.atan2(point.y-p.y,point.x-p.x)
  }
  private mouseAngle(){
    return this.cursor?this.angleAt(this.cursor.x,this.cursor.y,this.heading):undefined
  }
  private queueCut(angle?:number){
    if(this.pending.cuts.length<3)this.pending.cuts.push(angle??this.keyboardAngle())
  }
  private beginLoad(owner:string|number){
    if(this.loadOwner!==null)return
    this.loadOwner=owner
    this.pending.load=true
  }
  private endLoad(owner:string|number){
    if(this.loadOwner!==owner)return
    this.pending.angle=owner==='mouse'?this.mouseAngle():this.keyboardAngle()
    this.loadOwner=null
    this.pending.release=true
  }
  private moveVector(){
    const down=(a:string,b:string)=>Number(this.held.has(a)||this.held.has(b))
    if(this.gesture){
      const {x,y}=this.gesture.offset
      if(Math.hypot(x,y)>6)return {x,y}
    }
    return {x:down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y:down('KeyS','ArrowDown')-down('KeyW','ArrowUp')}
  }
  private keyboardAngle(){
    const {x,y}=this.moveVector()
    return x||y?Math.atan2(y,x):this.game.p.angle
  }
  private queueArt(slot:0|1,keyboard:boolean){
    const angle=keyboard?this.keyboardAngle():this.mouseAngle()??this.keyboardAngle()
    if(!this.pending.arts.some(a=>a.slot===slot))this.pending.arts.push({slot,angle})
  }
  private queueDash(recall:boolean){
    // Snapshot direction on press. A release during hit-stop must not
    // turn an escape into a return, or redirect an earlier queued dash.
    const {x,y}=this.moveVector()
    const angle=x||y?Math.atan2(y,x):this.mouseAngle()??this.game.p.angle
    if(this.pending.dashes.length<2)this.pending.dashes.push({angle,steer:!recall&&!!(x||y)})
  }
  private poll():Keys{
    const input=noInput(),{x,y}=this.moveVector()
    input.x=x;input.y=y
    const q=this.pending
    const art=q.arts.shift()
    if(art){input.art=art.slot;input.artAim=art.angle}
    input.dash=q.dashes.shift()??false
    input.fire=q.fire;input.skill=q.skill
    input.load=q.load;input.release=q.release;input.attack=q.cuts.length>0
    if(input.attack)input.aim=q.cuts.shift()
    if(this.loadOwner==='mouse')input.aim=this.mouseAngle()
    if(input.release)input.aim=q.angle
    if(this.cursor&&performance.now()-this.pointed<430)input.look=this.mouseAngle()
    q.fire=q.skill=q.load=q.release=false;q.angle=undefined
    return input
  }
  private paint(sim:number,real:number,g=this.game){
    const cam=this.camera
    this.mix.consume(g.cues,g.p.x)
    cam.draw(g,sim,real,this.mode==='end'?undefined:()=>equipment(cam.ctx,cam.world,g))
    if(cam.effects.footfall&&this.mode==='playing')this.mix.footfall(cam.effects.footfall,g.p.pace,cam.world.night)
    if(this.cursor&&this.pointed!==-Infinity&&this.mode==='playing'){
      const age=(performance.now()-this.pointed)*.001
      if(age>2.2&&this.loadOwner!=='mouse')this.hidePointer()
      if(age<1.32&&!g.charge&&g.ultLife<=0){
        const angle=this.heading=this.mouseAngle()!
        bearing(cam.ctx,cam.world,g.p,angle,clamp((1.32-age)*2.4))
      }
    }
    this.ui.hud(g,cam.effects)
  }
  private tick=(ms:number)=>{
    requestAnimationFrame(this.tick)
    const wall=clamp((ms-this.last)*.001,0,.075)
    this.last=ms
    if(this.mode==='playing')this.advance(wall)
    else if(this.mode==='bestiary')this.ui.animate(ms)
    else if(this.mode==='end'){
      this.endTime+=wall
      const won=this.game.state==='clear'
      this.camera.fade=clamp((this.endTime-(won?1.88:.45))*(won?2.16:.88),0,.73)
      const fall=this.endTime<.09?0:wall*(won?.68:.86)
      this.game.settle(fall)
      this.frame.p=this.game.p
      this.frame.time=this.game.time+this.game.outro
      this.paint(fall,wall,this.frame)
      if(this.endTime>(won?2.26:1.18))this.show('stats')
    }
  }
  advance(wall:number){
    if(this.mode!=='playing')return
    const g=this.game
    let elapsed=0
    const frozen=Math.min(wall,g.freeze)
    g.freeze-=frozen
    this.carry+=wall-frozen
    while(this.carry>=step&&g.state==='active'){
      this.carry-=step;elapsed+=step
      this.previous={x:g.p.x,y:g.p.y}
      g.update(step,this.poll())
      if(g.freeze>0){this.carry=0;break}
    }
    this.camera.fade=Math.max(0,this.camera.fade-wall*2)
    // Smooth camera and feet between fixed ticks. Contact, knockback,
    // and hit-stop must immediately show the exact simulated position.
    const p=g.p
    const smooth=this.previous&&g.state==='active'&&!g.freeze&&!frozen&&!g.swingLeft&&p.action!=='vent'&&p.action!=='hurt'
    if(smooth&&this.previous){
      const weight=clamp(this.carry/step)
      this.frame.p={...p,x:this.previous.x+(p.x-this.previous.x)*weight,y:this.previous.y+(p.y-this.previous.y)*weight}
      this.paint(wall,wall,this.frame)
    }else this.paint(elapsed,wall)
    if(g.boss)this.mix.play('reaper')
    if(g.state==='mod'||g.state==='cargo'||g.state==='evolve')this.show('pick')
    else if(g.state==='clear'||g.state==='dead'){
      this.refreshProgress()
      const rewards=this.ui.settlement=settleRefuge(this.prefs.refuge,g,g.pressure)
      this.prefs.refuge=rewards.refuge
      this.prefs.best=Math.max(this.prefs.best,g.kills)
      if(g.state==='clear')this.prefs.victories++
      savePrefs(this.prefs,'refuge','best','victories');this.endTime=0
      this.show('end')
    }
  }
}
async function launch(){
  const mix=new Mix()
  const images=loadAssets((n,total)=>{
    el('boot').style.setProperty('--ready',String(n/total))
    el('loading').textContent=n===total?'正在准备战场':'载入潮汐城　'+n+' / '+total
  })
  await Promise.all([images,document.fonts.load('800 30px ImpactNum'),document.fonts.load('700 24px HitNum'),document.fonts.load('900 50px Head')])
  return new Session(mix)
}
export const session=launch()
session.catch(e=>{
  console.error(e)
  el('boot').innerHTML='<strong>末日潮汐</strong><span>载入中断，请检查网络与浏览器的 WebGL 2 支持。</span><button class="mainButton">重新载入</button>'
  el('boot').querySelector('button')!.onclick=()=>location.reload()
})

