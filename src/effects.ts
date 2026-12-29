import {bodySize} from './performer.ts'
import {battleArts,castLight,deepImpact,finisher,outbreak,traceBlade,weaponLink,warning} from './arts-fx.ts'
import {Run,waveTime} from './run.ts'
import {Skid} from './skid.ts'
import {swordFX,petal,pinions,slipstream} from './blade.ts'
import {art} from './assets.ts'
import {hawserRadius,sailLanes,sailWidth,type Combat,type Cue} from './combat.ts'
import {type P,type Glow,clamp,sin,cos,mix,at,cp,TAU,PI,dir,rangeRandom,ICE,PINK,AMBER,MINT} from './shared.ts'
import type {Stage,Contact} from './stage.ts'
import {glow,star,weather} from './weather.ts'

type C=CanvasRenderingContext2D
type Event=Cue & {age:number;born:number;id:number;low?:boolean;crowd?:boolean;tangent?:number;height?:number}
type Dust=P & {xv:number;yv:number;h:number;dh:number;t:number;duration:number;color:string;chip:boolean;size:number}
type FloatText=P & {count:number;target?:number;source?:string;up:boolean;aux:boolean;text:string;heavy:boolean;friend:boolean;hurt:boolean;age:number;h:number;side:number}
const heights=[25,33,57,66,133,57,32,88,33,40,46,20,52,59,55]
const white='#fffbe2'
const pass=(v:number)=>1-(1-clamp(v))**3
const rgb=(color:string)=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)
function path(c:C,points:P[]){
  c.beginPath()
  points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y))
}
function stroke(c:C,pts:P[],color:string,line:number){
  path(c,pts);c.lineWidth=line;c.strokeStyle=color;c.stroke()
}
function polygon(c:C,pts:P[],color:string){
  path(c,pts);c.closePath();c.fillStyle=color;c.fill()
}
function spindle(c:C,a:P,b:P,w:number,color:string,bias=.52){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.sqrt(dx*dx+dy*dy)
  if(!d)return
  const x=a.x+dx*bias,y=a.y+dy*bias,u=-dy*w/d,v=dx*w/d
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(x+u,y+v)
  c.lineTo(b.x,b.y);c.lineTo(x-u*.65,y-v*.65);c.closePath()
  c.fillStyle=color;c.fill()
}
function slashBeam(c:C,a:P,b:P,w:number,color:string,whiteCore=true){
  c.save()
  c.globalAlpha*=.49
  spindle(c,a,b,w*2.7,color)
  c.globalAlpha/=.49
  spindle(c,a,b,w,color)
  if(whiteCore)spindle(c,a,b,w*.43,white)
  c.restore()
}
function oval(c:C,x:number,y:number,w:number,h:number,color:string,lw:number,angle=0,span=TAU){
  c.beginPath();c.ellipse(x,y,Math.max(.2,w),Math.max(.2,h),0,angle,angle+span)
  c.lineWidth=lw;c.strokeStyle=color;c.stroke()
}
function crescent(c:C,center:P,rx:number,ry:number,angle:number,a:number,b:number,width:number,color:string,bend=0){
  const pts:P[]=[],back:P[]=[]
  for(let i=0;i<=34;i++){
    const t=i/34,theta=mix(a,b,t)
    const r=(.17+1.51*t)*sin(PI*t)**.61*(.954+.087*sin(i*1.418))
    const sx=cos(theta),sy=sin(theta)
    const k=width*r
    const x=rx*sx+sin(t*PI)*bend,y=ry*sy
    const x1=x*cos(angle)-y*sin(angle),y1=x*sin(angle)+y*cos(angle)
    pts.push({x:center.x+x1,y:center.y+y1})
    back.push({x:center.x+x1-k*cos(theta+angle),y:center.y+y1-k*sin(theta+angle)})
  }
  polygon(c,pts.concat(back.reverse()),color)
}
// Ground fragments are static after impact. Keep their perspective and
// fade live, but avoid repainting every shard for every frame of a crowd.
let debris:HTMLCanvasElement|undefined
function debrisSheet(){
  const buf=document.createElement('canvas'),ctx=buf.getContext('2d')!
  buf.width=128*8;buf.height=128
  for(let j=0;j<8;j++)for(let i=0;i<10;i++){
    const a=i*18.45+j*TAU/8,r=5.25*i,s=Math.ceil(2+11*(1-i/10))
    ctx.fillStyle=i%3?'#1e0c1b':'#58132e'
    ctx.fillRect(Math.round(j*128+64+r*cos(a)),Math.round(64+r*sin(a)),Math.ceil(s*1.58),s)
  }
  return buf
}
// A short shutter over the upper lane, once per wave during the protected wind-up.
function visor(c:C,width:number,elapsed:number,limit:number){
  const m=clamp(elapsed/.39),open=pass(m*5)*clamp((1-m)*7)
  if(open<.01)return
  c.save()
  const size=Math.min(.94,width/1350)
  c.translate(width,Math.min(148,Math.max(83,limit-114*size)));c.scale(size,size)
  c.rotate(-.053)
  const top=-69*open,bottom=66*open
  const edge=-612*pass(m*3.6)
  const cut=[{x:edge-67,y:bottom-7},{x:edge+71,y:top+12},{x:44,y:top},{x:44,y:bottom}]
  c.globalAlpha=clamp((1-m)*10)
  for(const [dy,color] of [[15,'#100d19'],[7,'#ea3f06'],[-6,'#ff760d'],[-12,'#0a0c18']] as const){
    polygon(c,cut.map(({x,y})=>({x:x+dy*3,y:y+dy})),color)
  }
  c.save()
  path(c,cut);c.closePath();c.clip()
  const eye=-319+(1-m)**3*98-26*m
  c.fillStyle='#251329';c.fillRect(-820,-130,900,260)
  c.imageSmoothingEnabled=true
  c.drawImage(art.quickdraw,eye-462,-138,960,343)
  const black=c.createLinearGradient(-739,0,-452,0)
  black.addColorStop(0,'#100619fe');black.addColorStop(1,'#380c0400')
  c.fillStyle=black;c.fillRect(-810,-130,860,260)
  c.globalCompositeOperation='lighter'
  glow(c,eye,0,52,'#ff4606',.74,30)
  glow(c,eye,0,217,'#ff5406',.64,3.81)
  c.fillStyle='#ffc56d';star(c,eye,0,6+sin(m*PI)*4,m,.46)
  for(let j=0;j<23;j++){
    const x=21-(j*971.8+m*610)%990
    const y=(j*72.46)%190-95
    c.globalAlpha=.2*Math.abs(y/94)
    spindle(c,{x,y},{x:x-253,y:y+5},2.4,white)
  }
  c.restore()
  for(let i=0;i<10;i++){
    const a=sin(i*26.74),y=(i%2===0?bottom:top)+(i-5)*2.52
    const x=edge+a*147
    spindle(c,{x,y},{x:x+420+176*a,y:y-7},2.3+1.88*a,i%3?'#ff6318':'#ffedba')
  }
  c.restore()
}
export class Effects {
  events:Event[]=[]
  sparks:Dust[]=[]
  numbers:FloatText[]=[]
  shake={x:0,y:0}
  zoom=0
  flash=0
  impulse=0
  private kick={x:0,y:0}
  private kickTime=0
  serial=0
  age=0
  rand=rangeRandom(58)
  notice=''
  noticeTime=0

  private pixels=document.createElement('canvas')
  private drift=new Skid()
  contact?:Contact
  private fullContact=-1
  private wakes:(P & {born:number;axis:number;dash:boolean})[]=[]
  private visorWave=-1
  private visorStart=-2
  footfall=0
  private raised=[false,false]
  private lastSpray=-1
  private wetTracks(c:C,w:Stage,g:Combat){
    this.footfall=0
    const p=g.p,f=w.current,foot=w.project(p)
    const dash=p.action==='dash'
    if(dash&&g.time-this.lastSpray>.029){
      this.wakes.push({...cp(p),born:g.time,axis:p.angle,dash})
      this.lastSpray=g.time
    }
    const steps=p.action==='glide'||p.action==='run'||p.action==='idle'||p.action==='coast'
    for(const [i,boot] of f.footing?.entries()??[]){
      if(this.raised[i]&&boot[3]<.76){
        if(steps){
          if(p.action==='run'||p.action==='glide')this.footfall=i?1:-1
          const pos=w.unproject(foot.x+boot[0]*bodySize*foot.k,foot.y+boot[1]*bodySize*foot.k)
          this.wakes.push({...pos,born:g.time,axis:p.angle,dash:false})
        }
        this.raised[i]=false
      }else if(boot[3]>1.95)this.raised[i]=true
    }
    this.wakes=this.wakes.filter(d=>g.time-d.born<.46)
    c.save()
    c.globalCompositeOperation='lighter'
    for(const splash of this.wakes){
      const t=g.time-splash.born,u=t/.46,o=w.project(splash)
      const amp=splash.dash?1.35:.78,r=(4+pass(u)*27)*o.k*amp
      c.globalAlpha=(1-u)**2*.64
      oval(c,o.x,o.y,r,r*.45,'#a0e0fa',1.6,splash.axis+.44,4.98)
      if(u>.10)oval(c,o.x,o.y,r*.57,r*.23,'#5085b9',1.44,splash.axis-2.1,3.16)
      if(t>.28)continue
      c.globalAlpha=clamp(1.47-t*5.64)*.72
      for(let j=0;j<8;j++){
        const phase=splash.born*18+j*46.1
        const d=splash.axis+PI+sin(phase)*1.29
        const speed=(128+72*sin(phase*3))*amp,dist=t*speed/(1+t*2.7)
        const h=(74+sin(phase*7)*61)*amp*t-467*t*t
        if(h<0)continue
        const v=w.screen(at(splash,d,dist),h)
        const z=w.screen(at(splash,d,dist*.78),h*.77)
        spindle(c,z,v,(1.7+.63*sin(phase))*o.k,j%3?'#5caeff':'#bcfafb')
        c.fillStyle='#74b6c9';c.fillRect(v.x|0,v.y|0,1.8,1.8)
      }
    }
    c.restore()
  }
  private shower(e:Event,burst:boolean){
    const h=e.height??((heights[e.variant??0]??31)+(e.lift??0))
    const priority=e.id===this.fullContact||e.variant===4||e.name==='damage'
    const crowded=e.crowd||this.sparks.length>96
    // Reserve visible fragments for the newest blade contact. Every
    // target still receives its own wound, recoil, damage and ground mark.
    if(!priority&&this.sparks.length>=182)return
    const count=burst?crowded?4:8:crowded?2:e.heavy?13:e.source==='main'?8:3
    const n=priority?(e.heavy?13:8):this.sparks.length>=132?1:count
    for(let j=0;j<n;j++){
      const a=(e.normal??e.angle)+(this.rand()-.5)*(burst?3.1:1.46)
      const speed=(.22+this.rand())*(burst?379:e.heavy?764:499)
      const chip=burst&&j%3===0
      this.sparks.push({...cp(e),h:h+this.rand()*14,dh:this.rand()*326+(e.form===1?119:-75),xv:cos(a)*speed*1.34,yv:sin(a)*speed*1.19,
        t:.008,duration:chip?.42+this.rand()*.15:this.rand()*.21+.15,size:(1.8+this.rand()*4)*(chip?1.36:.70),
        color:j%4===1?white:j%4===2?AMBER:e.color,chip})
    }
  }
  // One primary accent per group. A swing marker (including a multi-hit
  // finisher or a storm wave) is never proof of contact with an enemy.
  batch(cues:Cue[],w:Stage,accent:boolean){
    let key:Cue|undefined,best=0,targets:Set<number>|undefined,landings=0
    for(const cue of cues){
      if(cue.name==='land')landings++
      if(cue.name!=='hit'||cue.targetId===undefined)continue
      const direct=cue.form!==undefined||cue.source==='return'||cue.source==='dash'
      if(!direct&&cue.source!=='finish'&&cue.source!=='ult')continue
      const score=(direct?10000:0)+(cue.value??0)
      if(score>best){best=score;key=cue}
      targets??=new Set();targets.add(cue.targetId)
    }
    if(key&&targets)this.contact={age:0,leader:key.targetId!,targets,heavy:!!key.heavy,accent}
    for(const cue of cues){
      const crowd=cue.name==='land'?landings>2:!!targets&&targets.size>3
      this.receive(cue,key,crowd,w)
    }
  }
  receive(cue:Cue,key?:Cue,crowd=false,w?:Stage){
    // Sound consumes these onset cues. Their visuals use current
    // wind-up and projectile state, with no separate transient to draw.
    if(cue.name==='danger'||cue.name==='shot'||cue.name==='collect')return
    const focus=key===cue,source=key?.source
    const e:Event={...cue,age:.01,born:this.age,id:++this.serial,crowd:crowd&&!focus}
    if(focus)this.fullContact=e.id
    if(w&&e.name==='hit'&&e.source==='main'&&!e.guarded){
      e.height=w.actor.edge.height(w,e,heights[e.variant??0],e.lift??0)
      if(focus)e.tangent=w.actor.edge.tangent(w)
    }
    const n=e.name
    this.events.push(e)
    if(n==='hit'||n==='damage'||n==='heal'){
      const hurt=n==='damage',friend=n==='heal',heavy=!!e.heavy||hurt
      const text=(hurt?'−':friend?'+':'')+e.value
      const aux=!!e.source&&!['main','return','dash','echo','iai','tide','finish','ult'].includes(e.source)
      const prior=aux?this.numbers.find(f=>f.target===e.targetId&&f.source===e.source&&f.age<.30):undefined
      if(prior){
        prior.text=String(+prior.text+e.value!)
        prior.age=.017;prior.heavy||=heavy;prior.count++
        prior.x=e.x;prior.y=e.y
      }else this.numbers.push({...cp(e),count:1,age:hurt?0:-.034,text,hurt,friend,heavy,aux,up:e.form===1,target:e.targetId,source:e.source,
        h:(heights[e.variant??-1]??77)+(e.lift??0)+(hurt?24:e.form===1?73:53),side:cos(e.normal??e.angle)>=0?1:-1})
      if(n!=='heal')this.shower(e,false)
      const strength=hurt?8.2:friend?0:aux?.56:e.guarded?1.65:e.critical?7.65:e.heavy?6.1:e.form===1?4.2:3.34
      if((hurt||focus||aux)&&strength>this.impulse){
        this.impulse=strength;this.kickTime=0
        const axis=e.normal??e.angle
        this.kick={x:cos(axis)*.96,y:e.form===1?-.9:e.form===0?.54:sin(axis)*.72}
      }
    }else if(n==='win'){
      this.impulse=9;this.kickTime=0
      this.kick={x:cos(e.angle)*.78,y:.84}
      this.flash=.074;this.zoom=.054
    }else if(n==='morph'||n==='rift'||n==='burst'){
      const large=n==='morph'
      this.impulse=Math.max(this.impulse,large?9:n==='rift'?5.6:3.3)
      this.kick={x:cos(e.angle)*.61,y:large?1:sin(e.angle)*.73}
      this.kickTime=0
      this.flash=Math.max(this.flash,large?.082:.019)
    }else if(n==='finish'&&e.value&&(source==='finish'||source==='iai')){
      this.impulse=Math.max(7.3,this.impulse);this.zoom=e.move==='plunge'?.04:.023
      this.flash=Math.max(this.flash,.042)
    }else if(n==='cleave'&&e.value&&source==='iai'){
      this.impulse=Math.max(e.heavy?8.6:4.7,this.impulse);this.zoom=e.heavy?.039:.014
      this.flash=e.heavy?.052:.016
    }else if(n==='vortex'&&source==='tide'||n==='riposte'&&e.value&&source==='main'){
      this.impulse=Math.max(n==='riposte'?5.9:4.2,this.impulse);this.zoom=.019
      this.flash=.022
    }else if(n==='explode'){
      this.shower(e,true)
      if(e.variant===4)this.impulse=12
    }else if(n==='storm'&&source==='ult'||n==='swing'&&source==='main'&&e.heavy&&e.value){
      this.impulse=Math.max(this.impulse,n==='storm'?7.8:5.87)
      this.flash=Math.max(this.flash,n==='storm'?.039:.018)
      this.zoom=Math.max(this.zoom,n==='storm'?.035:.019)
    }else if(n==='evade'){
      this.flash=.087;this.zoom=.032
    }
    if(e.word){this.notice=e.word;this.noticeTime=1.5}
    if(this.sparks.length>450)this.sparks.splice(0,this.sparks.length-450)
    if(this.numbers.length>46)this.numbers.shift()
  }
  step(dt:number,real:number,motion:boolean){
    this.age+=real;this.noticeTime-=dt
    if(this.contact&&(this.contact.age+=real)>.215){
      this.contact=undefined;this.fullContact=-1
    }
    this.impulse*=Math.exp(-real*18.7)
    this.kickTime+=real
    const wave=cos(this.kickTime*116)*.89+.18*cos(this.kickTime*49)
    this.shake.x=motion?(wave*this.kick.x+.37*sin(this.age*139))*this.impulse:0
    this.shake.y=motion?(wave*this.kick.y+.35*cos(this.age*111))*this.impulse:0
    this.zoom*=Math.exp(-real*9.6)
    this.flash*=Math.exp(-real*18.1)
    // The actual bodies and blade stop together. Hot chips keep travelling
    // through that hold and the bright core collapses before recoil.
    const impact=dt+Math.max(0,real-dt)*.55
    this.events=this.events.filter(e=>(e.age+=e.name==='hit'?impact:dt)<(e.name==='explode'&&e.variant!==-1?2.44:e.name==='ult'?1.2:e.name==='hit'?.31:.65))
    this.numbers=this.numbers.filter(e=>(e.age+=dt)<(e.heavy?.72:.51))
    this.sparks=this.sparks.filter(e=>(e.t+=impact)<e.duration)
  }
  lights(){
    const list:Glow[]=[]
    for(let i=this.events.length-1;i>=0;i--){
      const e=this.events[i]
      if(e.name==='finish'&&e.move==='plunge'&&!e.value)continue
      if(e.age>.31||!['hit','dash','back','storm','arc','zap','shove','explode','riposte','beacon','drift','cleave','vortex','charged','finish','art','awaken','burst','rift','morph','win'].includes(e.name))continue
      const v=e.name==='win'?1.87:e.name==='finish'?1.22:e.name==='art'?.92:e.name==='storm'?1.2:e.name==='riposte'?.89:e.name==='drift'?.65:e.heavy?.94:e.name==='hit'&&e.form==null?.39:.70
      // Adjacent impacts share one pool on the wet pavement.
      const overlap=list.some(l=>(l.x-e.x)**2+(l.y-e.y)**2<94**2)
      if(overlap)continue
      list.push({...cp(e),r:171*v,power:v*(1-e.age/.31)**2,rgb:rgb(e.color)})
      if(list.length===5)break
    }
    return list
  }
  ground(c:C,w:Stage,g:Combat){
    const alpha=c.globalAlpha
    for(const e of this.events){
      if(e.name!=='explode'||e.variant===-1)continue
      const q=w.project(e),r=2.56*e.size*q.k
      if(q.x< -r||q.x>w.width+r||q.y< -r||q.y>720+r)continue
      c.globalAlpha=alpha*clamp(1-e.age/2.44)*.55
      c.drawImage(debris??=debrisSheet(),(e.id%8)*128,0,128,128,q.x-r,q.y-r*.53,r*2,r*1.06)
    }
    c.globalAlpha=alpha
    for(const u of g.urchins){
      const q=w.screen(u,39)
      const tail=w.screen(at(u,u.angle,-Math.min(u.age*u.speed,149)),26)
      if(u.speed>0){
        spindle(c,tail,q,16,'#117c7e')
        spindle(c,tail,q,8,MINT)
      }
      glow(c,q.x,q.y,68,MINT,.57,57)
    }
    if(g instanceof Run&&g.state==='active'&&g.afterglow)traceBlade(c,w,g.afterglow,g.time)
    const anchor=g.anchor
    if(anchor){
      const a=w.project(anchor),p=w.project(g.p)
      const life=anchor.time/1.23
      c.save();c.globalAlpha=clamp(life*3)
      const open=g instanceof Run&&g.breachLine
      if(anchor.tether){
        stroke(c,[a,p],'#660157',5)
        stroke(c,[a,p],'#fcb3ff',2.5)
        for(let i=0;i<4;i++){
          const u=(i*.25+g.time*1.64)%1
          c.fillStyle='#ffd9ff';star(c,mix(p.x,a.x,u),mix(p.y,a.y,u),8,dir(p,a),.5)
        }
      }
      if(open){
        stroke(c,[a,p],'#002e38',11)
        stroke(c,[a,p],ICE,7)
      }
      c.setLineDash(open?[17,15]:[9,7]);c.lineDashOffset=g.time*(open?177:70)
      stroke(c,[a,p],open?white:AMBER,open?3:1.84);c.setLineDash([])
      oval(c,a.x,a.y,38*a.k,18*a.k,open?ICE:'#ff4b14',5)
      oval(c,a.x,a.y,38*a.k,18*a.k,white,3.25,-PI/2,TAU*life)
      glow(c,a.x,a.y,45,AMBER,.84,32)
      const angle=dir(p,a)
      for(let i=0;i<2;i++){
        const m=at(a,angle,(i-1)*14)
        stroke(c,[at(m,angle+2.42,13),m,at(m,angle-2.42,13)],white,3.4)
      }
      c.restore()
    }
    for(const e of g.foes)if(e.wind>0||e.progress>0){
      const u=1-e.wind/e.windMax
      if(e.intent>=7){
        warning(c,w,e,u)
        if(e.intent===14)for(const {a,b} of sailLanes(e))this.dangerLine(c,w,a,b,sailWidth,u)
        if(e.intent===7||e.intent===13)this.dangerLine(c,w,e,e.target,e.intent===7?32:hawserRadius,u)
        continue
      }
      if(e.intent===1)this.dangerLine(c,w,e,e.target,e.radius+18,u,e.blocked)
      if(e.intent===3||e.intent===0)this.dangerZone(c,w,e,e.intent===3?156:51,u)
      if(e.intent===2||e.intent===4){
        const pt=w.screen(e,e.kind===2?49:e.kind===9?28:e.kind===12?41:126)
        glow(c,pt.x,pt.y,28+u*52,PINK,u)
        c.fillStyle=white;star(c,pt.x,pt.y,7+u*17,g.time*6)
      }
      if(e.kind===4&&(e.intent===5||e.intent===6)){
        const hand=w.screen(e,e.changed?112:130)
        glow(c,hand.x,hand.y,61,PINK,.7*u)
      }
    }
    for(const z of g.marks)if(z.end)this.dangerLine(c,w,z,z.end,z.r+11,1-z.life/z.full)
    else this.dangerZone(c,w,z,z.r+11,1-z.life/z.full)
  }
  private dangerLine(c:C,w:Stage,a:P,b:P,r:number,u:number,blocked=false){
    const heading=dir(a,b),theta=heading+PI*.5,A=w.project(a),B=w.project(b)
    const v:P[]=[]
    // The hit test uses distance to a segment, including both round caps.
    for(let i=0;i<=12;i++)v.push(w.project(at(a,theta+PI*i/12,r)))
    for(let i=0;i<=12;i++)v.push(w.project(at(b,theta+PI*(1+i/12),r)))
    c.save();c.globalAlpha=.10+u*.16;polygon(c,v,'#f01e4c')
    c.globalAlpha=.73
    c.strokeStyle='#320c27';c.lineWidth=5.2;c.stroke()
    c.strokeStyle=u>.75?'#ffae56':'#ff334e';c.lineWidth=2.24;c.stroke()
    if(blocked){
      const left=w.project(at(b,theta,r*.68)),right=w.project(at(b,theta,-r*.68))
      stroke(c,[left,right],'#461a15',8)
      stroke(c,[left,right],'#ffd16c',4)
    }
    c.globalAlpha=.38+.52*u
    const distance=Math.hypot(B.x-A.x,B.y-A.y),angle=dir(A,B)
    for(let i=0;i<distance;i+=63){
      const pt=at(A,angle,(i+u*113)%Math.max(1,distance))
      const mark=[at(pt,angle+2.35,11),pt,at(pt,angle-2.35,11)]
      stroke(c,mark,'#440f28',5);stroke(c,mark,u>.78?white:'#ffad61',2.5)
    }
    c.restore()
  }
  private dangerZone(c:C,w:Stage,loc:P,r:number,u:number){
    const circle=(radius:number)=>{
      c.beginPath()
      for(let i=0;i<36;i++){
        const q=w.project(at(loc,i*TAU/36,radius))
        c.lineTo(q.x,q.y)
      }
      c.closePath()
    }
    c.save()
    circle(r)
    c.fillStyle='#ec0a2942';c.fill()
    c.strokeStyle='#3a0a21';c.lineWidth=6;c.stroke()
    c.strokeStyle=PINK;c.lineWidth=2.67;c.stroke()
    if(r>69){
      c.setLineDash([4,11]);c.lineDashOffset=u*64
      circle(r-5)
      c.strokeStyle='#ffbc63';c.lineWidth=3.7;c.stroke()
      c.setLineDash([])
    }
    circle(r*u)
    c.strokeStyle=u>.79?white:'#ff5259';c.lineWidth=3.28;c.stroke()
    c.restore()
  }

  private effect(c:C,e:Event,w:Stage,foot:P,rift:boolean){
    const n=e.name,a=e.age
    if(n==='burst'||n==='morph'||n==='rift'){deepImpact(c,w,e,a);return}
    if(n==='sight'||n==='pincer'||n==='abyss'){outbreak(c,w,e,a);return}
    if(n==='finish'){finisher(c,w,e,a);return}
    if(n==='evolve'||n==='awaken')return
    if(n==='draw'||n==='load'||n==='cleave'||n==='vortex'||(n==='explode'&&e.variant!==-1))return
    if(a>.625||n==='hit'&&a>=.16)return
    const h=n==='hit'?e.height??(heights[e.variant??0]+(e.lift??0)):n==='zap'?7:n==='storm'?45:n==='damage'?47:0
    const p=w.screen(e,h)
    if(p.x< -300||p.y< -180||p.y>965||p.x>w.width+300)return
    const x=p.x,y=p.y,k=p.k,r=e.size
    c.save()
    const color=e.color
    if(e.guarded){
      // A deflection spreads over the plate instead of cutting through it.
      const t=a/.184
      if(t<1){
        const d=Math.atan2(sin(e.angle)*.53,cos(e.angle))
        c.translate(x,y);c.rotate(d)
        c.globalAlpha=1-t
        const span=(e.crowd?13:23)*k*(1+t*.64)
        c.beginPath();c.moveTo(-7,-span);c.lineTo(4,-span*.74);c.lineTo(12,0);c.lineTo(4,span*.74);c.lineTo(-7,span)
        c.strokeStyle='#301635';c.lineWidth=6;c.stroke()
        c.strokeStyle=AMBER;c.lineWidth=3.3;c.stroke()
        c.fillStyle=white;star(c,9,0,span*.68,0,.3)
      }
    }else if(n==='hit'||n==='damage'){
      const primary=this.fullContact===e.id||e.form!==undefined||e.source==='dash'||e.source==='return'||n==='damage'
      const t=a/(e.crowd?.072:e.heavy?.159:.104)
      if(t<1){
        const dirX=cos(e.normal??e.angle)<0?-1:1
        let d=Math.atan2(sin(e.normal??e.angle)*.53,cos(e.normal??e.angle))+
          dirX*(e.form===1?-1.02:e.form===0?.51:e.form===2?-.07:(e.id%2===1?.395:-.36))
        // Turn the cut mark towards the actual blade tangent. Keep the
        // outward branch of its axis so the impulse still reads as recoil.
        if(e.tangent!==undefined){
          const turn=(e.tangent-d)*2
          d+=clamp(Math.atan2(sin(turn),cos(turn))*.5,-.48,.48)
        }
        const prominent=primary&&(n==='damage'||e.id===this.fullContact)
        const len=(prominent?e.heavy?96:62:e.crowd?18:primary?e.heavy?43:31:e.heavy?27:19)*(1.19-.69*t)*k
        if(!e.crowd)glow(c,x,y,len*1.08,color,(1-t)*(prominent?.63:.42))
        c.globalAlpha=(1-t)*(prominent?1:primary?.72:.49)
        if(prominent){
          const age=this.age-e.born
          if(n==='hit'&&this.contact?.accent&&age<(e.heavy?.098:.068)){
            // Release the contact stamp in wall time while game time is held.
            // A black notch, a short white core, then two outbound fragments.
            const u=age/(e.heavy?.098:.068),push=pass(u),s=1-u
            c.save()
            c.translate(x,y);c.rotate(d)
            c.globalAlpha=s*s
            const reach=len*(.58+.37*push)
            const spread=(e.heavy?25:17)*k
            polygon(c,[{x:-reach,y:0},{x:-9,y:-spread*.4},{x:-23,y:-spread*1.37},
              {x:7,y:-spread*.38},{x:reach,y:-spread*.11},{x:11,y:spread*.43},
              {x:25,y:spread*1.48},{x:-7,y:spread*.51}],'#190c20')
            spindle(c,{x:-reach*.75,y:0},{x:reach,y:0},spread*.61,white,.44)
            c.globalAlpha=s
            for(const side of [-1,1]){
              const start={x:side*reach*.65*push,y:side*spread*(.45+push*.69)}
              const end={x:side*reach*(.57+.62*push),y:side*spread*(.78+1.52*push)}
              spindle(c,start,end,5.9*s+1,'#571026')
              spindle(c,start,end,3.6*s,side>0?white:AMBER)
            }
            c.restore()
          }
          if(e.heavy&&t<.81){
            const arc=pass(t/.81)
            c.globalAlpha=(1-arc)*.86
            glow(c,x,y,len*1.65,e.heavy?'#ff2334':'#ff7b23',.64,len*1.33)
            oval(c,x,y,k*(24+96*arc),k*(23+89*arc),'#ff315e',2.94*(1-t),d-1.76,PI*1.38)
            oval(c,x,y,k*(16+78*arc),k*(18+69*arc),white,1.7*(1-t),d+.21,PI*.7)
            c.globalAlpha=1-t
          }
          // A moving, dark-edged cut stays readable over both a yellow
          // road and a flashing white plate.
          const l=at(p,d,len*1.42)
          const axis=at(p,d,-len*.74)
          spindle(c,axis,l,11*(1-t),'#441231',.34)
          spindle(c,at(p,d,-len*.54),l,8*(1-t),'#a1012e',.41)
          spindle(c,at(p,d,-len*.33),l,5.9*(1-t),e.form===1?'#ffe399':'#ff4152',.44)
          for(let j=0;j<4;j++){
            const a=d+j*.39-.58
            spindle(c,at(p,a,9),at(p,a,len*(.72+.58*sin(j*4.1+e.id))),3.1*(1-t),j%2?'#ff354b':white)
          }
        }
        c.globalCompositeOperation='lighter'
        const cross=d+1.37
        if(prominent)spindle(c,at(p,cross,-len*.5),at(p,cross,len*.37),2.46*(1-t),white)
        spindle(c,at(p,d,-len*.6),at(p,d,len*1.3),(prominent?3.85:2.9)*(1-t),white,.33)
        c.fillStyle=white;star(c,x,y,len*(prominent?.28:.32),d+.59,.71)
        if(e.critical&&prominent)oval(c,x,y,64*pass(t)*k,33*pass(t)*k,white,3*(1-t),d,.87*TAU)
      }
    }else if(n==='drift'||n==='beacon'){
      const v=clamp(a/(n==='beacon'?.58:.36)),q=pass(v)
      c.globalAlpha=(1-v)**1.45
      const bend=n==='drift'
      const radius=(bend?91:161)*q*k
      oval(c,x,y,radius,radius*.54,bend?'#b6e5ff':color,2.7*(1-v),e.angle+.46,4.1)
      for(let i=0;i<11;i++){
        const phase=i*2.398,d=e.angle+(bend?1.19*cos(phase):phase)
        const m=w.screen(at(e,d,q*(38+((i*41)%77))),6+sin(PI*v)*(16+((i*7)%59)))
        petal(c,m,d+v*5,6+cos(i)*3,i%3?'#fff8e8':'#ff3353',sin(i+v*8))
      }
    }else if(n==='riposte'&&a<.19){
      const v=clamp(a/.19),q=pass(v)
      const start=w.screen(at(e,e.angle+PI,r*.25),17)
      const end=w.screen(at(e,e.angle,r),31)
      const angle=dir(start,end)
      const len=Math.hypot(end.x-start.x,end.y-start.y)
      c.globalAlpha=(1-v)**1.81*(e.value?1:.66)
      const endPt=at(start,angle,len*(.73+.27*q))
      glow(c,endPt.x,endPt.y,45,e.color,.69)
      slashBeam(c,at(start,angle,len*q*.58),endPt,5.7*(1-v),e.build?ICE:AMBER)
      for(const s of [-1,1]){
        const d=angle+s*PI*.5
        spindle(c,at(start,d,s*4),at(endPt,d,17*q),2.3*(1-v),white)
      }
    }else if(n==='land'||n==='wall'){
      const t=clamp(a/.34)
      c.globalAlpha=(1-t)**1.27*(e.crowd?.53:.86)
      const radius=r*k*(.36+pass(t))*(e.crowd?.68:1)
      glow(c,x,y,radius*1.48,n==='land'?'#ffc787':'#ff3516',.51,radius*.44)
      oval(c,x,y,radius,radius*.42,'#ffe8d8',2.77*(1-t),e.id,PI*1.74)
      for(let i=0;i<(e.crowd?4:10);i++){
        const q=i*2.39+e.id,v=radius*cos(q)
        const start={x:x+v*.38,y:y+radius*sin(q)*.25}
        spindle(c,start,{x:x+v,y:start.y-radius*(.55+.29*sin(q))},3.1*(1-t),i%3?AMBER:white)
      }
    }else if(n==='swing'&&e.value&&a<.56){
      const t=a/.56
      c.globalAlpha=clamp(1.6-1.6*t)
      for(let j=0;j<7;j++){
        const theta=e.angle+sin(j*3.22+e.id)*(e.variant===2?PI:1.05)
        const m=w.screen(at(e,theta,r*(.43+.4*sin(j*17)+.48*pass(t))),21+sin(PI*t)*(e.variant===1?109:52)+.3*j)
        petal(c,m,theta+t*8+j,5.7+sin(j*4.78)*3,j%4?'#f32a48':'#fff5dc',sin(j+11*t))
      }
    }else if(n==='explode'||n==='shove'||n==='arc'||n==='spawn'){
      const f=clamp(a/(n==='spawn'?.43:.38))
      const base=pass(f)*r*k
      c.globalAlpha=1-f
      if(n==='spawn'){
        oval(c,x,y,r*k*(1.45-.44*f),r*k*.65,PINK,2)
        for(let j=0;j<6;j++)spindle(c,{x:x+sin(j*8.1)*r,y},{x:x+sin(j*8.1)*r,y:y-41-49*f+29*cos(j*4)},1.79,color)
      }else{
        // A close rocket strike displaces water outwards instead of
        // throwing a second wall of sparks up through the blade and feet.
        const close=n==='explode'&&(e.low??=Math.abs(foot.x-x)<(r+90)*k&&
          y>foot.y-(r*.5+95)*k&&y<foot.y+(r*1.9+59)*k)
        if(close)c.globalAlpha*=(rift?.57:.78)*(1-f*.67)
        glow(c,x,y,r*1.5*k,color,close?.54:.76,r*.87*k)
        oval(c,x,y,base,base*.52,color,5*(1-f))
        oval(c,x,y,base*.87,base*.45,white,2.3*(1-f))
        if(close){
          for(let i=0;i<7;i++){
            const a=i*TAU/7+e.id*.86
            const dx=cos(a)*base,dy=sin(a)*base*.52
            const start={x:x+dx*.47,y:y+dy*.47},end={x:x+dx*1.31,y:y+dy*1.31-base*.24}
            spindle(c,start,end,4.2*(1-f),i%3?color:white)
          }
        }else if(n==='explode'||n==='arc'){
          for(let i=0;i<11;i++){
            const h=sin(i*19.06+e.id),dy=cos(i*4.3)
            const start={x:x+base*h*.77,y:y+base*dy*.29}
            slashBeam(c,start,{x:start.x+base*h*.5,y:start.y-base*(1.43+dy*.83)},6*(1-f),color)
          }
        }
      }
    }else if(n==='zap'&&e.variant===1){
      const q=w.screen(e.end!,36),d=dir(p,q),u=clamp(a/.174)
      const bolts=[{x,y:y-25}]
      for(let i=1;i<9;i++){
        const m={x:mix(x,q.x,i/9),y:mix(y-25,q.y,i/9)}
        bolts.push(at(m,d+PI/2,18*sin(e.id+i*8.17+Math.floor(a*27))))
      }
      bolts.push(q)
      c.globalAlpha=1-u
      stroke(c,bolts,'#0077c1',7);stroke(c,bolts,ICE,3);stroke(c,bolts,white,1.45)
    }else if(n==='cable'){
      const t=clamp(a/.31),v=1-t
      c.globalAlpha=v
      for(const q of [e.start!,e.end!]){
        const d=w.screen(q,18)
        const m={x:mix(x,d.x,pass(t)),y:mix(y,d.y,pass(t))-sin(PI*t)*51*k}
        stroke(c,[d,m],ICE,4*v)
        glow(c,m.x,m.y,31*k,ICE,.63)
        c.fillStyle=white;star(c,m.x,m.y,15*k,t*7,.5)
      }
      const angle=dir(w.project(e.start!),w.project(e.end!))+PI*.5
      slashBeam(c,at(p,angle,-90*k),at(p,angle,112*k),18*v,ICE)
      glow(c,x,y,99*k,ICE,.72*v)
    }else if(n==='reel'){
      const u=clamp(a/.15)
      c.globalAlpha=1-u
      slashBeam(c,w.screen(e,113),w.screen(e.end!,36),5,e.color)
    }else if(n==='break'){
      const t=clamp(a/.54)
      c.globalAlpha=clamp((1-t)*1.8)
      const core=w.screen(e,116)
      for(let i=0;i<3;i++){
        const b=e.angle+i*TAU/3,q=at(core,b,(54+168*pass(t))*k)
        q.y+=196*t*t
        c.save();c.translate(q.x,q.y);c.rotate(b+t*4)
        const pts=[{x:-16,y:-28},{x:12,y:-20},{x:19,y:14},{x:4,y:27},{x:-13,y:13}]
        polygon(c,pts,'#442440');stroke(c,pts,'#ffaa3d',4)
        c.fillStyle=white;c.fillRect(6,-15,4,23)
        c.restore()
      }
      glow(c,core.x,core.y,174,'#ff7506',1-t)
      oval(c,core.x,core.y,r*pass(t),r*.7*pass(t),AMBER,5*(1-t))
    }else if(e.source==='player'&&(n==='dash'||n==='back')){
      slipstream(c,w,e,a)
    }else if(n==='dash'||n==='back'||n==='zap'){
      const q=w.screen(e.end!,h)
      const f=clamp(a/(n==='zap'?.32:.27)),b=dir(p,q)
      c.globalAlpha=1-f
      const offset=n==='zap'?0:27
      const u={x,y:y-offset},v={x:q.x,y:q.y-offset}
      slashBeam(c,u,v,(n==='back'||n==='zap'?29:14)*(1-f),color)
      for(let i=-2;i<=2;i++){
        const off=i*12+f*i*16,d=b+PI*.5
        spindle(c,at(u,d,off),at(v,d,off*.77),(1-f)*2.72,i%2===0?color:white)
      }
    }else if(n==='storm'){
      const f=clamp(a/.255),start=at(e,e.angle,610),end=at(e,e.angle,-610)
      const u=w.screen(start,51),v=w.screen(end,51)
      c.globalAlpha=1-f
      const power=e.variant===4?27:15
      spindle(c,u,v,power*1.56*(1-f),'#890e29')
      spindle(c,u,v,power*(1-f),e.variant===4?'#fffef1':'#ff2448')
      spindle(c,u,v,7.65*(1-f),e.variant===4?'#ff2448':white)
      slashBeam(c,{x:u.x,y:u.y+33},{x:v.x,y:v.y+4},2.8,color)
      for(let i=0;i<17;i++){
        const theta=e.angle+sin(i*12.1+e.id)*.34+PI*(i%2)
        const o=w.screen(at(e,theta,(i*37+271*f)%605),68+44*sin(theta*7))
        petal(c,o,theta+f*6,6+5*sin(i*1.42),i%2?white:'#fb1f48',sin(i+f*7))
      }
      for(const s of [-1,1]){
        const dst=s>0?u:v,ang=dir(p,dst)
        const needle=at(p,ang,116+411*f),t=at(needle,ang,.06*r)
        for(let i=0;i<4;i++){
          const from=at(needle,ang+PI*.5,13*cos(i+e.id))
          spindle(c,from,at(t,ang+.22*sin(i+e.id),163),3.2,white)
        }
      }
      glow(c,x,y,326,color,.25,204)
      crescent(c,p,431*pass(f),181*pass(f),-.06,e.angle,e.angle+PI*1.26,22*(1-f),color)
    }else if(n==='spark'){
      const f=clamp(a/.37)
      c.globalAlpha=1-f;c.fillStyle=color;star(c,x,y,r*k*(1-f),e.angle,1.22)
    }else if(n==='win'){
      const t=clamp(a/.615),q=w.screen(e,109),spread=pass(t)
      const axis=Math.atan2(sin(e.angle)*.53,cos(e.angle))-.23
      c.globalAlpha=1-t
      glow(c,q.x,q.y,364,ICE,(1-t)*.84,209)
      // The seal ruptures at the defeated core. Continue the final
      // strike's direction through it while the outer plates separate.
      for(let i=0;i<3;i++){
        const from=axis+i*TAU/3+t*.48
        crescent(c,q,63+spread*125,64+spread*95,.18,from,from+1.34,8*(1-t),i===1?white:ICE)
      }
      if(t<.58){
        const d=w.width*.95+180
        const edge=(1-t/.58)**2
        const from=at(q,axis,-d*.82),to=at(q,axis,d)
        spindle(c,from,to,42*edge,'#410921')
        slashBeam(c,from,to,21*edge,'#ff3147')
      }
      for(let i=0;i<38;i++){
        const ray=i*2.4,d=spread*(78+68*sin(i*34)+i*6)
        const start=at(q,ray,d*.76)
        const end=at(q,ray,d+32+52*sin(i*67))
        spindle(c,start,end,7*(1-t),i%3?'#5cfbea':white)
        petal(c,end,ray+t*7,11,i%3?'#ff4050':white,cos(ray+t*5))
      }
      for(let i=0;i<19;i++){
        const ray=i*2.398,o=at(e,ray,spread*(160+199*sin(i*6.87)**2))
        const shard=w.screen(o,Math.max(0,107+(270+cos(i*41)*190)*t-445*t*t))
        const a=ray+t*8.4,r=(17+sin(i*28)*9)*k
        const v=[at(shard,a,-r*.84),at(shard,a+1.83,r*.46),at(shard,a,r)]
        polygon(c,v,'#131329');stroke(c,v,i%2?ICE:'#ffd68c',2.5)
      }
    }else if(n==='evade'){
      const t=clamp(a/.54),q=w.screen(e,45)
      c.globalAlpha=clamp(1.64-t*1.75)
      for(let j=0;j<6;j++){
        const start=j*PI/3+pass(t)
        crescent(c,q,72+56*t,49+28*t,0,start,start+PI*.44,12*(1-t),j%2?ICE:white,12)
      }
      c.font='800 18px "PingFang SC",sans-serif';c.textAlign='center'
      c.strokeStyle='#0b152e';c.lineWidth=4;c.strokeText('瞬闪',x,y-112-31*t)
      c.fillStyle='#caffff';c.fillText('瞬闪',x,y-112-31*t)
    }else if(n==='heal'||n==='power'||n==='level'||n==='ready'||n==='loot'){
      const t=clamp(a/.55)
      c.globalAlpha=1-t
      const spread=t*90+40
      oval(c,x,y,spread,spread*.49,color,4*(1-t))
      for(let i=0;i<8;i++){
        const angle=i*.785+e.id
        const ax=x+48*cos(angle),ay=y+sin(angle)*21-(t**1.2)*(130+61*cos(i*21))
        spindle(c,{x:ax,y:ay},{x:ax,y:ay-35*t},3.3,color)
        c.fillStyle=white;star(c,ax,ay,6*(1-t))
      }
    }
    c.restore()
  }
  private embers(c:C,w:Stage){
    for(const d of this.sparks){
      const a=d.t,u=a/d.duration,t=a/(1+2.92*a),pt=w.screen({x:d.x+d.xv*t,y:d.y+d.yv*t},Math.max(0,d.h+d.dh*a-590*a*a))
      if(pt.x< -50||pt.x>w.width+50||pt.y< -50||pt.y>770)continue
      c.globalAlpha=clamp((1-u)*2.37)
      const z=d.size*pt.k*(1-u*.5)
      if(d.chip){
        const angle=a*23+3
        spindle(c,at(pt,angle,-z),at(pt,angle,z),z*.78,'#230d23')
        spindle(c,at(pt,angle,-z),at(pt,angle+.35,z*.9),z*.33,d.color)
      }else{
        const angle=Math.atan2(d.yv*.5-d.dh+1101*a,d.xv)
        spindle(c,at(pt,angle,-z*3.67*(1-u)),at(pt,angle,z*.46),z*.53,d.color,.76)
        c.fillStyle=white;c.fillRect(pt.x-1,pt.y-1,2,2)
      }
    }
    c.globalAlpha=1
  }
  private digits(c:C,w:Stage,who:P,rift=false){
    const taken:{x:number;y:number;hw:number;hh:number}[]=[]
    c.save()
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
    const draw=this.numbers.slice().sort((a,b)=>Number(b.hurt)-Number(a.hurt)||Number(a.aux)-Number(b.aux)||Number(b.heavy)-Number(a.heavy)||a.age-b.age)
    const reduced=clamp(1.15-draw.length*.015,.77,1)
    for(const n of draw){
      if(n.age<0||n.aux&&(rift||draw.length>14&&n.age>.25))continue
      const a=n.age,life=n.heavy?.72:.51
      const f=clamp(a/(n.heavy?.249:.185))
      const pop=f<.42?.37+.91*pass(f/.42):f<.72?mix(1.28,.93,(f-.42)/.30):mix(.93,1,(f-.72)/.28)
      const travel=Math.max(0,a-(n.heavy?.19:.13))
      const p=w.screen(n,n.h)
      let x=p.x+n.side*(14+travel*(n.up?49:93))
      let y=p.y-(n.up?303:n.heavy?244:179)*travel+192*travel*travel
      const size=(n.hurt?28:n.heavy?25:n.friend?22:17)*pop*clamp(p.k,.85,1.23)*(n.hurt?1:reduced)*(n.aux?.81:1)
      const hw=size*(.34*n.text.length+(n.count>1?.8:0))+4,hh=size*.5+1
      const player=w.screen(who,56)
      if(!n.hurt&&Math.abs(x-player.x)<hw+56&&Math.abs(y-player.y)<hh+58)x=player.x+(hw+59)*n.side
      if(x< -90||x>w.width+90||y<10||y>748)continue
      for(let j=0;j<4;j++){
        let move=false
        for(const m of taken)if(Math.abs(m.x-x)<m.hw+hw&&Math.abs(y-m.y)<m.hh+hh){
          y=m.y-hh-m.hh-2;move=true
        }
        if(!move)break
      }
      if(!n.hurt&&Math.abs(x-player.x)<hw+54&&Math.abs(y-player.y)<hh+57)continue
      if(y<p.y-132||y<69||y>683||x<hw+5||x>w.width-hw-5)continue
      if(taken.some(m=>Math.abs(x-m.x)<m.hw+hw&&Math.abs(y-m.y)<m.hh+hh))continue
      if(taken.length>=(rift?4:n.aux?4:7))break
      taken.push({x,y,hw,hh})
      c.font=(n.heavy?'800 ':'700 ')+size+'px '+(n.heavy?'ImpactNum':'HitNum')+',sans-serif'
      c.globalAlpha=clamp((life-a)/.26)
      c.lineWidth=size*.17
      c.strokeStyle=n.heavy?'#310816':'#12091e'
      c.strokeText(n.text,x,y)
      if(n.heavy){
        const ramp=c.createLinearGradient(x,y-size*.47,x,y+size*.48)
        ramp.addColorStop(.04,n.hurt?'#ffe5df':'#fff9cc')
        ramp.addColorStop(.47,n.hurt?'#ff6451':'#ffcf34')
        ramp.addColorStop(1,n.hurt?'#ff1538':'#ff4e0a')
        c.fillStyle=ramp
      }else c.fillStyle=n.friend?MINT:white
      c.fillText(n.text,x,y)
      if(n.count>1){
        c.font='800 '+Math.round(size*.52)+'px ImpactNum,sans-serif'
        const right=x+size*(.335*n.text.length+.42)
        c.lineWidth=3.45
        c.strokeText('×'+n.count,right,y+2)
        c.fillStyle='#fff4c8';c.fillText('×'+n.count,right,y+2)
      }
    }
    c.restore()
  }
  paint(c:C,w:Stage,g:Combat,items?:()=>void,motion=true){
    weather(c,w,g)
    this.wetTracks(c,w,g)
    items?.()
    const p=g.p
    // Telegraph paint belongs on the asphalt, under the live silhouette.
    const foot=w.project(p)
    if(g.ultLife>.27){
      const q=w.project(p),u=(.87-g.ultLife)/.60
      const dark=c.createRadialGradient(q.x,q.y-60,18,q.x,q.y-60,325)
      dark.addColorStop(0,'#18071400');dark.addColorStop(1,'rgba(6,3,16,'+(.72*sin(u*PI))+')')
      c.fillStyle=dark;c.fillRect(0,0,w.width,720)
      glow(c,q.x,q.y-35,175,'#fe264d',.28,62)
      const tip=w.current.tip!,dx=tip[0]*w.current.sign*bodySize*q.k,dy=tip[1]*bodySize*q.k
      c.fillStyle=white;star(c,q.x+dx,q.y+dy,51*u,0,.39)
    }
    this.ground(c,w,g)
    c.save();c.globalCompositeOperation='destination-out'
    c.translate(foot.x,foot.y);c.scale(bodySize*foot.k,bodySize*foot.k)
    w.actor.drawMask(c)
    c.restore()
    w.actor.drawEdge(c,w,p,g.time,p.action==='skate'&&this.events.some(e=>e.name==='riposte'&&e.buildReach!==undefined&&e.age<.24))
    const k=.625
    if(this.pixels.width!==Math.round(w.width*k)){
      this.pixels.width=Math.round(w.width*k);this.pixels.height=720*k
    }
    const layer=this.pixels.getContext('2d')!
    layer.setTransform(k,0,0,k,0,0)
    layer.clearRect(0,0,w.width+1,720)
    layer.imageSmoothingEnabled=false
    this.drift.draw(layer,w,g)
    if(g.ultLife>.27)pinions(layer,w.screen(p,53),.87-g.ultLife,w.project(p).k)
    if(g instanceof Run&&g.state==='active')battleArts(layer,w,g.kits,p.action)
    const rift=g.boss?.intent===12&&g.boss.wind>0
    if(rift){
      // Reduce only the lingering spell layer during the locked sectors.
      // Keep the live cutting edge, warning and hit sparks at full strength.
      layer.save();layer.globalCompositeOperation='destination-out'
      layer.fillStyle='#00000061';layer.fillRect(0,0,w.width+1,720)
      layer.restore()
    }
    swordFX(layer,w,g,this.events)
    for(const e of this.events){
      if(e.name==='art')castLight(layer,w,e,e.age,p)
      else if(e.name==='link')weaponLink(layer,w,e,e.age,p)
      else this.effect(layer,e,w,foot,rift)
    }
    this.embers(layer,w)
    // Reserve the moving silhouette. Wings, reflected light and overlapping
    // trails stay visible around it without bleaching the face and sword.
    // Draw the first mask during the hidden boot pass. Lazy rasterization
    // of the actor sheet at the start of the first sprint would stall it.
    if(!g.time||this.events.length||g.charge>0||g.ultLife>0||p.pace>.37||p.skid>0||g instanceof Run&&g.kits.some(k=>k.visuals.length)){
      const o=w.project(p)
      layer.save()
      layer.globalCompositeOperation='destination-out'
      layer.globalAlpha=g.ultLife>0||p.dash>0?.97:this.fullContact>=0?.94:.87
      layer.translate(o.x,o.y);layer.scale(bodySize*o.k,bodySize*o.k)
      w.actor.drawMask(layer)
      layer.restore()
    }
    c.drawImage(this.pixels,0,0,w.width,720)
    for(const b of g.shots){
      const p=w.screen(b,19),q=w.screen(at(b,b.angle,-38),19)
      if(p.x< -56||p.x>w.width+56||p.y< -50||p.y>770)continue
      const moth=b.kind===14,back=moth&&b.turnIn===undefined,hue=moth?back?'#ff74c6':'#ca78fc':PINK
      glow(c,p.x,p.y,b.r*4.9,hue,.91)
      spindle(c,q,p,b.r*.78,hue)
      if(b.turnIn!==undefined&&b.turnIn<.33){
        const r=b.r*(2.3+5*b.turnIn)*p.k
        oval(c,p.x,p.y,r,r,'#f5c3ff',1.6)
        // The chevron faces the return flight before the pellet turns.
        const a=dir(p,q),tip=at(p,a,r+4)
        const mark=[at(tip,a+2.36,9),tip,at(tip,a-2.36,9)]
        stroke(c,mark,'#46204e',5);stroke(c,mark,white,2.5)
      }
      c.fillStyle=moth?back?'#bc1c67':'#733494':'#c10b30';c.beginPath();c.arc(p.x,p.y,b.r*p.k,0,TAU);c.fill()
      c.strokeStyle=moth?'#ffd9fb':'#ffb592';c.lineWidth=2.11;c.stroke()
      c.fillStyle=white;star(c,p.x,p.y,b.r*.95,g.time*5)
    }
    if(g.outro<.17)this.digits(c,w,p,rift)
    if(motion&&g.ultLife>.48){
      const wave=Math.floor((g.time+g.ultLife-.87)/waveTime)
      if(wave>this.visorWave){this.visorWave=wave;this.visorStart=g.time}
      if(g.time-this.visorStart<.39)visor(c,w.width,.87-g.ultLife,w.screen(p,190).y)
    }
  }
}
