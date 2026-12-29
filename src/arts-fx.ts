import {atlas} from './pose.ts'
import {at,cos,sin,PI,TAU,dir,clamp,mix,AMBER,bodySize,type Action,type P,type Foe} from './shared.ts'
import type {ArtCue,ArtKit} from './arts.ts'
import {type Cue,rupture,burstRadius,shieldCone,shieldReach,lanternReach} from './combat.ts'
import type {Stage} from './stage.ts'
import {star,glow} from './weather.ts'
import {petal} from './blade.ts'

type C=CanvasRenderingContext2D
const white='#fffaee',frost='#adfaff'
function polygon(c:C,points:P[],tone:string,weight=0){
 c.beginPath()
 for(const p of points)c.lineTo(p.x,p.y)
 if(weight){c.strokeStyle=tone;c.lineWidth=weight;c.stroke()}
 else{c.closePath();c.fillStyle=tone;c.fill()}
}
const ease=(u:number)=>1-(1-clamp(u))**3
function spike(c:C,p:P,q:P,width:number,color:string,bias=.43){
 const a=dir(p,q)+PI/2,m={x:mix(p.x,q.x,bias),y:mix(p.y,q.y,bias)}
 polygon(c,[p,at(m,a,width),q,at(m,a,-width*.56)],color)
}
function ring(c:C,w:Stage,pos:P,r:number,h:number,tone:string,lw:number,a=0,span=TAU){
 const n=Math.ceil(44*span/TAU)
 const dots=Array.from({length:n+1},(_,j)=>w.screen(at(pos,a+span*j/(n||1),r),h))
 polygon(c,dots,tone,lw)
}
function blade(c:C,p:P,q:P,width:number,tone:string){
 spike(c,p,q,width*1.4,'#351633')
 spike(c,p,q,width,tone)
 spike(c,p,q,width*.41,white,.51)
}
// A tapered pair of curved edges gives a moving blade a distinct leading
// face and a thin wake. Both use the same projected ground arc.
function crescent(c:C,w:Stage,origin:P,a:number,turn:number,r0:number,r1:number,lift:number,width:number,tone:string){
 const outer:P[]=[],inner:P[]=[]
 for(let i=0;i<=18;i++){
   const u=i/18,theta=a+turn*u
   const radius=mix(r0,r1,u*u*(3-2*u)),thickness=(.04+Math.pow(sin(PI*u),.79))*width
   const z=lift*(.6+.4*u)+sin(PI*u)*12
   outer.push(w.screen(at(origin,theta,radius+thickness),z))
   inner.push(w.screen(at(origin,theta,radius-thickness*.34),z))
 }
 polygon(c,[...outer,...inner.reverse()],tone)
 polygon(c,outer.slice(3,17),white,Math.max(.8,width*.185))
}
function points(c:C,w:Stage,p:P,angle:number,r:number,phase:number,n:number,tone:string,high=64){
 for(let j=0;j<n;j++){
   const d=j*2.4+angle,b=sin(j*74)
   const pos=at(p,d,(.44+.56*ease(phase))*r*(.83+b*.21))
   const v=w.screen(pos,7+sin(PI*phase)*(high+high*.57*b))
   petal(c,v,d+phase*7,3.9+3*cos(d),j%3?tone:white,sin(j+phase*13))
 }
}

// All warnings are projected from the attack's actual ground footprint.
export function warning(c:C,w:Stage,e:Foe,t:number){
 const center=w.project(e),k=center.k
 const color=t>.8?'#ffd587':'#ff4265'
 c.save()
 if(e.intent===12){
   const {spread,near,range,offset}=rupture
   for(const drift of [-offset,0,offset]){
     const a=e.angle+drift
     const pts=[w.project(at(e,a-spread,near))]
     for(let j=0;j<=16;j++)pts.push(w.project(at(e,a+spread*(2*j/16-1),range)))
     for(let j=4;j>=0;j--)pts.push(w.project(at(e,a+spread*(2*j/4-1),near)))
     polygon(c,pts,t>.8?'#fa4f374c':'#d9004937')
     polygon(c,pts,'#250921',6.1);polygon(c,pts,color,2.9)
     if(t>.56){
       c.setLineDash([8,20]);c.lineDashOffset=-t*61
       polygon(c,pts,'#fff2c9',1.52);c.setLineDash([])
     }
     ring(c,w,e,mix(near,range,t),0,color,3,a-spread,2*spread)
     for(let i=0;i<6;i++){
       const distance=near+24+(i+t)*65
       const v=w.project(at(e,a,distance)),u=dir(center,v)
       polygon(c,[at(v,u+2.53,12),v,at(v,u-2.53,12)],'#ffd69d',2)
     }
   }
 }else if(e.intent===15){
   const end=w.project(e.target)
   for(let j=1;j<=4;j++){
     const x=w.project({x:mix(e.x,e.target.x,j/4),y:mix(e.y,e.target.y,j/4)})
     const a=dir(center,end),r=(9+t*6)*x.k
     polygon(c,[at(x,a+2.5,r),x,at(x,a-2.5,r)],'#320e22',6)
     polygon(c,[at(x,a+2.5,r),x,at(x,a-2.5,r)],j/4<t?'#ffc152':color,3)
   }
 }else if(e.intent===16){
   const pulse='#c8fc7f'
   c.setLineDash([7,12]);c.lineDashOffset=-t*70
   ring(c,w,e,lanternReach,0,pulse,2.1)
   c.setLineDash([])
   ring(c,w,e,lanternReach*t,0,'#9ef592b0',2.6)
   for(let j=0;j<5;j++){
     const p=w.screen(at(e,j*TAU/5+.3,lanternReach*(1-.37*t)),t*37)
     c.fillStyle=pulse;c.fillRect(p.x-2,p.y-8,4,16);c.fillRect(p.x-8,p.y-2,16,4)
   }
 }else if(e.intent===17){
   const arc=[center]
   for(let j=0;j<=24;j++)arc.push(w.project(at(e,e.angle+shieldCone*(j/12-1),shieldReach)))
   arc.push(center)
   polygon(c,arc,'#ec481744');polygon(c,arc,'#481227',6);polygon(c,arc,color,2.4)
   ring(c,w,e,shieldReach*t,0,'#ffdd88',2.8,e.angle-shieldCone,shieldCone*2)
 }else if(e.intent===18){
   for(let i=-2;i<=2;i++){
     const a=e.angle+i*.32
     const near=w.screen(at(e,a,41),29),tip=w.screen(at(e,a,85+t*70),21)
     spike(c,near,tip,5,'#792069');spike(c,near,tip,2.6,'#f7b1ff')
   }
 }else if(e.intent===11){
   const pts=Array.from({length:45},(_,i)=>w.project(at(e,i*TAU/44,burstRadius)))
   polygon(c,pts,'#ed51142f');polygon(c,pts,'#2e1624',6);polygon(c,pts,'#ff4e35',2.7)
   ring(c,w,e,burstRadius*(1-t),0,'#ffe07b',3)
   for(let i=0;i<10;i++){
     const a=TAU*i/10,p=w.project(at(e,a,burstRadius-4))
     spike(c,p,w.project(at(e,a,burstRadius-20-t*14)),5,color)
   }
 }else if(e.intent===8){
   const p=w.project(e.target),pts=[p]
   for(let j=0;j<=28;j++)pts.push(w.project(at(e.target,e.angle+1.05*(2*j/28-1),113)))
   pts.push(p)
   polygon(c,pts,'#cb104355')
   polygon(c,pts,'#340d28',5)
   polygon(c,pts,color,2.1)
   ring(c,w,e.target,113*t,0,color,3,e.angle-1.05,2.1)
   blade(c,center,p,3,color)
   ring(c,w,e.target,23,0,color,2)
 }else if(e.intent===9){
   // A hollow centre leaves space to step inside and strike.
   c.beginPath()
   for(const r of [248,86]){
     for(let i=0;i<=56;i++){
       const p=w.project(at(e,TAU*i/56,r))
       if(!i)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y)
     }
     c.closePath()
   }
   c.fillStyle='#b900534a';c.fill('evenodd')
   for(const r of [248,86]){
     ring(c,w,e,r,0,'#41132c',6)
     ring(c,w,e,r,0,r>100?color:'#90e3ec',2.5)
   }
   ring(c,w,e,248-t*162,0,color,3)
   for(let i=0;i<14;i++){
     const a=TAU*i/14
     const p=w.project(at(e,a,110+t*19))
     polygon(c,[w.project(at(e,a-.065,147+t*19)),p,w.project(at(e,a+.065,147+t*19))],color,2.4)
   }
 }
 const p=w.screen(e,e.changed?116:e.kind===7?83:e.kind===5?58:e.kind>=10?[46,29,41,64,49][e.kind-10]:29)
 glow(c,p.x,p.y,64*k,e.intent===16?'#a9fc85':e.intent===18?'#bf5dff':'#ff3269',t*.87)
 c.fillStyle=white;star(c,p.x,p.y,(8+t*23)*k,t*1.1,.43)
 c.restore()
}
export function deepImpact(c:C,w:Stage,e:Cue,t:number){
 const u=clamp(t/(e.name==='morph'?.63:.39)),s=1-u
 if(s<=0)return
 c.save();c.globalAlpha=clamp(s*1.58)
 if(e.name==='rift'){
   for(const turn of [-rupture.offset,0,rupture.offset]){
     const a=e.angle+turn
     const from=w.project(at(e,a,rupture.near)),to=w.project(at(e,a,rupture.range))
     blade(c,from,to,22*s,'#fb2465')
     for(let j=0;j<17;j++){
       const d=rupture.near+(j+.5)*(rupture.range-rupture.near)/17
       const theta=a+sin(j*28.19)*rupture.spread*.92
       const base=at(e,theta,d)
       const q=w.project(base)
       const tip=w.screen(at(base,theta,16+u*35),(71+32*sin(j*71))*s)
       spike(c,q,tip,16*s,'#271238',.29)
       spike(c,q,tip,8*s,'#f83264',.22)
       c.fillStyle=white;star(c,tip.x,tip.y,10*s,theta,.62)
     }
     ring(c,w,e,rupture.range,1,'#ff3862',s*5,a-rupture.spread,rupture.spread*2)
   }
 }else{
   const morph=e.name==='morph'
   const center=w.screen(e,morph?91:29),r=e.size*ease(1.15*u)
   const tone=morph?'#51f6fb':e.color
   glow(c,center.x,center.y,e.size*1.31,tone,.87*s,e.size*(morph?1.34:.64))
   ring(c,w,e,r,3,tone,6*s)
   ring(c,w,e,r*.91,2,white,2*s)
   const n=morph?26:17
   for(let j=0;j<n;j++){
     const a=j*2.4
     const h=sin(PI*u)*(morph?135:66)*(.72+.5*cos(j*29))
     const root=w.screen(at(e,a,r*(.41+.46*s)),h*.62)
     const tip=w.screen(at(e,a,r),h+(morph?90:20)*s)
     spike(c,root,tip,(7+sin(j*12)*4)*s,tone)
     if(j%2===0){c.fillStyle=white;star(c,tip.x,tip.y,s*(morph?14:8),a+u)}
   }
 }
 c.restore()
}
export function outbreak(c:C,w:Stage,e:Cue,t:number){
 const f=clamp(t/(e.name==='sight'?.235:.34))
 if(f>=1)return
 const k=1-f,p=w.screen(e,32)
 c.save();c.globalAlpha=clamp(k*1.5)
 if(e.name==='sight'&&e.variant===10){
   // Resolve the two beams on the pavement at the same width and
   // elevation as the telegraph. The seam between them stays safe.
   const end=e.end!,a=w.project(e),b=w.project(end)
   const edge=(q:P,side:number)=>w.project(at(q,e.angle+PI/2,side*e.size))
   const root=at(e,e.angle,-e.size*.97),tip=at(end,e.angle,e.size*.98)
   for(const [width,tone] of [[1,'#ce17487c'],[.68*k,'#ff3474'],[.2*k,'#fffde8']] as const){
     const from=at(e,e.angle,e.size*.44),to=at(end,e.angle,-e.size*.79)
     polygon(c,[w.project(root),edge(from,-width),edge(to,-width),w.project(tip),edge(to,width),edge(from,width)],tone)
   }
   glow(c,a.x,a.y,49,'#ff2962',k)
   glow(c,b.x,b.y,56,'#ff2962',k)
   c.fillStyle=white;star(c,a.x,a.y,k*25,dir(a,b)+.51,.6)
   for(let j=0;j<7;j++){
     const u=(j+f)/7
     c.fillStyle=white
     star(c,mix(a.x,b.x,u),mix(a.y,b.y,u),k*(8+sin(j)*3),dir(a,b),.33)
   }
 }else if(e.name==='sight'){
   const a=w.screen(e,e.variant===9?23:58),b=w.screen(e.end!,e.variant===9?12:24)
   blade(c,a,b,k*23,'#fd1e56')
   spike(c,a,b,k*3,white)
   for(let i=0;i<9;i++){
     const u=(i+1)/10
     c.fillStyle=white;star(c,mix(a.x,b.x,u),mix(a.y,b.y,u),k*(7+sin(i)*4),dir(a,b)+f,.41)
   }
 }else if(e.name==='pincer'&&e.variant===13){
   const impact=ease(clamp(f*1.45)),start=e.angle-shieldCone
   // The prow lands on the same sector that filled during wind-up.
   ring(c,w,e,e.size,0,'#47232c',6*k,start,shieldCone*2)
   ring(c,w,e,e.size,0,'#ffdc8a',3*k,start,shieldCone*2)
   for(let j=-4;j<=4;j++){
     const a=e.angle+j*shieldCone*.24,d=e.size*(.62+.38*impact)
     const near=w.project(at(e,a,d-53*k)),end=w.screen(at(e,a,d),k*(j%2?57:24))
     spike(c,near,end,10*k,'#793137')
     spike(c,near,end,5*k,j%2?'#ffaa41':'#fff4c2')
   }
   glow(c,p.x,p.y,115,e.color,.65*k,72)
 }else if(e.name==='pincer'){
   for(const side of [-1,1]){
     const a=w.screen(at(e,e.angle+side*1.09,103),18)
     const q=w.screen(at(e,e.angle+side*(.26-ease(f)*.62),111),42)
     blade(c,a,q,k*16,e.color)
   }
   glow(c,p.x,p.y,61,e.color,k)
 }else{
   for(let i=0;i<21;i++){
     const a=i*TAU/21
     const root=at(e,a,101+(i%3)*52)
     const start=w.project(root)
     const end=w.screen(at(root,a+.34,12+29*f),k*(55+43*sin(i*65)))
     spike(c,start,end,18*k,'#381240',.17)
     spike(c,start,end,9*k,'#ef316e',.26)
     c.fillStyle=white;star(c,end.x,end.y,9*k,f,.52)
   }
   ring(c,w,e,242,0,e.color,5*k)
   ring(c,w,e,89,0,white,3*k)
 }
 c.restore()
}
// Reuse a short history of real IK poses. Playback runs 110 ms behind the
// original swing, the same delay as the echo's independent damage volume.
type EchoFrame={sheet:HTMLCanvasElement;time:number}
const echoes=new WeakMap<ArtCue,EchoFrame[]>()
function ghost(w:Stage,e:ArtCue,action:Action){
 let frames=echoes.get(e)
 if(!frames){frames=[];echoes.set(e,frames)}
 const last=frames.at(-1)
 const active=action==='cut'||action==='rise'||action==='split'||action==='iai'||action==='load'||action==='skate'||action==='idle'
 if(!last||active&&e.age-last.time>=.023){
   const spare=frames.length>=7?frames.shift():undefined
   const sheet=spare?.sheet??document.createElement('canvas')
   if(!spare)sheet.width=sheet.height=w.actor.mask.width
   const c=sheet.getContext('2d')!
   c.globalCompositeOperation='copy';c.globalAlpha=1
   c.drawImage(w.actor.mask,0,0)
   c.globalCompositeOperation='source-atop';c.globalAlpha=.57
   c.fillStyle='#9651da';c.fillRect(0,0,sheet.width,sheet.height)
   frames.push({sheet,time:e.age})
 }
 const when=e.age-.11
 return frames.reduce((a,b)=>Math.abs(a.time-when)<Math.abs(b.time-when)?a:b).sheet
}
function artFx(c:C,w:Stage,e:ArtCue,action:Action){
 const f=clamp(e.age/e.life),s=1-f,a=e.angle,r=e.radius
 const p=w.screen(e.start,35),q=e.end?w.screen(e.end,35):p
 const tone=e.color,hot=e.rank>0
 c.save()
 c.globalAlpha=clamp(s*3)
 switch(e.kind){
   case 'blade':{
     const rot=e.age*19+(e.returning?PI:0)
     const from=at(q,dir(p,q),-88)
     const axis=dir(from,q)
     for(const side of [-1,1]){
       const b=at(q,axis+side*PI/2,7)
       spike(c,at(q,axis+PI+.09*side,102),b,2.1,'#3ca8ed',.81)
       const th=rot+(side>0?0:PI)
       polygon(c,[at(q,th-.84,16),at(q,th-.33,31),at(q,th,36),at(q,th+.23,18),q],'#193675')
       polygon(c,[at(q,th-.88,19),at(q,th,35),at(q,th+.17,16),q],e.returning?'#ffba73':'#5cbeea')
     }
     spike(c,from,q,8,'#00738b',.78)
     spike(c,from,q,3.6,white,.72)
     glow(c,q.x,q.y,45,tone,.57)
     for(const face of [-1,1]){
       const r0=rot+(face===1?PI:0)
       polygon(c,[at(q,r0,hot?38:33),at(q,r0+.66,15),at(q,r0+2.21,5),q,at(q,r0+.41,17)],tone)
       spike(c,q,at(q,r0,34),4.7,white)
     }
     c.fillStyle=white;star(c,q.x,q.y,13,-rot)
     break
   }
   case 'guard':case 'counter':{
     const guard=e.kind==='guard',count=guard?6:10
     const distance=guard?59:52+(r-50)*ease(f)
     const core=w.screen(e.start,39)
     const m=w.project(e.start)
     glow(c,m.x,m.y,distance*1.54,'#ffac37',.45*s,distance*.84)
     for(const side of [-1,1]){
       crescent(c,w,e.start,a+side*(1.49-f*1.9),side*1.92,distance*.93,distance*1.08,35,guard?4:11*s,'#ffc15e')
     }
     for(let i=0;i<count;i++){
       const theta=TAU*i/count+f*(guard?1.27:.32)
       const m=at(core,theta,distance*p.k);m.y=core.y+(m.y-core.y)*.6
       const b=at(m,theta,guard?14:37*s)
       polygon(c,[at(m,theta-1.25,11),b,at(m,theta+1.25,11),at(m,theta,-14)],'#a54056')
       spike(c,at(m,theta,-14),b,7.2,tone)
       c.fillStyle=white;star(c,m.x,m.y,guard?6:11*s,theta,.47)
     }
     ring(c,w,e.start,distance,37,tone,2.1)
     if(!guard){
       const end=w.screen(at(e.start,a,r*.94),43)
       blade(c,core,end,s*9,'#f3b241')
       c.fillStyle=white;star(c,end.x,end.y,s*49,a,.24)
     }
     if(!guard)points(c,w,e.start,a,r,f,12,tone)
     break
   }
   case 'bolt':{
     blade(c,at(q,dir(p,q),-71),q,11,tone)
     glow(c,q.x,q.y,54,tone,.66)
     break
   }
   case 'frost':{
     const ground=w.project(e.start)
     const spread=clamp(e.age*6)
     glow(c,ground.x,ground.y,r*1.58,'#3f9cef',.57,r*.84)
     ring(c,w,e.start,r*spread,0,'#45cafa',2.2)
     // The six etched veins grow before the first damaging ice pulse.
     const flake=clamp(e.age*4.2)
     for(let i=0;i<6;i++){
       const theta=i*TAU/6+.26
       const root=at(e.start,theta,r*.54*flake)
       const end=w.project(at(e.start,theta,r*.91*flake))
       spike(c,ground,end,3.6,'#49bdfd',.44)
       for(const sign of [-1,1])spike(c,w.project(root),w.project(at(root,theta+sign*.81,r*.31*flake)),2.1,'#abfaff')
     }
     for(let i=0;i<13;i++){
       const t=(e.age*1.27+i*.381)%1
       const v=w.screen(at(e.start,i*4.11+e.age*.24,r*(.57+.4*sin(i))),92*t)
       c.fillStyle='#d3faff';star(c,v.x,v.y,6*sin(t*PI),i+f,.57)
     }
     for(let i=0;i<8;i++){
       const a=TAU*i/8+e.age*.28
       ring(c,w,e.start,r*.86*spread,1,white,1.55,a,.44)
       const q=w.screen(at(e.start,a,r*spread*.82),8)
       c.fillStyle='#aefeff';star(c,q.x,q.y,6,a)
     }
     break
   }
   case 'shard':{
     for(let j=0;j<(hot?13:10);j++){
       const theta=2.4*j+(e.value??1)*.8
       const d=(.19+.73*(((j+3)*.67)%1))*r
       const k=ease(f*3)*(1-f*f)
       const root=at(e.start,theta,d)
       const a=w.project(root),b=w.screen(at(root,theta,28*k),k*(52+26*cos(j*9)))
       const u=at(a,dir(a,b)+PI/2,16*k)
       const v=at(a,dir(a,b)-PI/2,10*k)
       const cap={x:mix(a.x,b.x,.32),y:mix(a.y,b.y,.32)}
       polygon(c,[v,b,u,at(a,dir(b,a),7*k)],'#133f8c')
       polygon(c,[v,b,cap],'#59b8ff')
       polygon(c,[u,b,cap],'#97faff')
       spike(c,a,b,k*7,'#086dba',.2)
       spike(c,{x:a.x+4,y:a.y},b,k*9,frost,.16)
       spike(c,a,b,k*3,white)
       c.fillStyle=white;star(c,b.x,b.y,9*s,theta,.42)
     }
     break
   }
   case 'link':{
     const pts:P[]=[p],jitter=Math.floor(e.age*23)
     for(let j=1;j<9;j++){
       const m={x:mix(p.x,q.x,j/9),y:mix(p.y,q.y,j/9)}
       const here=at(m,a+PI/2,17*sin(j*157+21*jitter))
       pts.push(here)
       if(j%3===1)spike(c,here,at(here,a+.77*sin(j),47*s),2.7,'#ffc94a')
     }
     pts.push(q)
     if(!e.value){
       const tip={x:q.x+32*s,y:q.y-229-40*s}
       const air=[tip,{x:q.x-17*s,y:q.y-150},{x:q.x+14*s,y:q.y-157},{x:q.x-3,y:q.y-79},q]
       polygon(c,air,'#9137d7',7*s)
       polygon(c,air,'#ffe18c',3*s)
       spike(c,{x:q.x-6,y:q.y-297},q,4.2*s,white,.8)
       glow(c,tip.x,tip.y,134,'#a377ff',.42*s,140)
     }
     polygon(c,pts,'#301135',s*13.4)
     polygon(c,pts,'#aa4bdb',s*10.3)
     polygon(c,pts,hot?'#fff2a7':'#ffdc64',s*5.3)
     polygon(c,pts,white,s*2.5)
     glow(c,q.x,q.y,87,tone,s*.74)
     c.fillStyle=white;star(c,q.x,q.y,35*s,a)
     break
   }
   case 'shade':{
     const g=w.project(e.start),k=bodySize*g.k
     glow(c,g.x,g.y-57,76,'#8b27eb',.58,95)
     for(let j=0;j<9;j++){
       const m=(e.age*.94+j*.623)%1
       const v=w.screen(at(e.start,j*10+e.age*1.8,37),m*103)
       c.fillStyle='#d286ff';star(c,v.x,v.y,sin(PI*m)*(4+j%4),e.age,.26)
     }
     c.globalAlpha=.77*clamp(s*5)
     c.drawImage(ghost(w,e,action),g.x-atlas.axis*k,g.y-atlas.base*k,atlas.cell*k,atlas.cell*k)
     ring(c,w,e.start,40,0,tone,2.6,e.age*2.75,PI*1.61)
     for(let j=0;j<(e.value??0);j++){
       c.fillStyle=white;star(c,g.x+12*(j-1),g.y-106,7,e.age,.47)
     }
     break
   }
   case 'copy':{
     if(e.end)blade(c,p,q,18*s,'#bf66ff')
     else{
       const all=e.action==='split',span=all?TAU:1.89
       crescent(c,w,e.start,a-span*.54,span,r*.69,r,33,12*s,'#e55fff')
       ring(c,w,e.start,r*(.63+.37*ease(f)),32,'#8333dc',s*15,a-span/2,span)
       ring(c,w,e.start,r*(.63+.37*ease(f)),32,'#ffc8fc',s*6,a-span/2,span)
     }
     break
   }
 }
 c.restore()
}
// The palm is a projected hand bone on the same mesh as the blade. The
// little release fans should stay attached when the character changes gait.
export function castLight(c:C,w:Stage,e:Cue,t:number,player:P){
 const hand=w.current.palm
 if(!hand||t>.26)return
 const o=w.project(player)
 const wrist={x:o.x+hand[0]*bodySize*o.k,y:o.y+hand[1]*bodySize*o.k}
 const f=t/.26,s=1-f
 const ground=w.project(at(e,e.angle,231)),axis=dir(wrist,w.screen(at(e,e.angle,260),56))
 c.save()
 c.globalAlpha=clamp(s*1.53)
 glow(c,wrist.x,wrist.y,(e.heavy?83:48)*o.k,e.color,.83)
 if(e.heavy){
   const a=w.screen(player,93)
   for(let j=0;j<5;j++)petal(c,at(a,TAU*j/5+f*3,15+51*f),TAU*j/5+f*3,12*s,'#ffdb87',.92)
 }
 if(e.variant===0||e.variant===3){
   for(let j=-1;j<=1;j++){
     const a=axis+j*(e.variant===0?.18:.55)
     const tip=at(wrist,a,20+(j?69:101)*ease(f*1.6))
     spike(c,wrist,tip,(j?4:6)*s,e.color,.28)
     spike(c,wrist,tip,(j?1:3)*s,white,.41)
   }
 }else if(e.variant===2){
   const beam=clamp(f*1.44)
   const path:P[]=[]
   for(let j=0;j<13;j++){
     const u=beam*j/12
     path.push({x:mix(wrist.x,ground.x,u),y:mix(wrist.y,ground.y,u)-67*sin(PI*u)})
   }
   polygon(c,path,'#56b9fc',5*s);polygon(c,path,white,2*s)
   const point=path.at(-1)!
   c.fillStyle=frost;star(c,point.x,point.y,17,t*21)
 }else{
   for(const sign of [-1,1]){
     const a=axis+sign*(.69+t*7)
     const q=at(wrist,a,36)
     petal(c,q,a,16*s,e.color,.88)
   }
 }
 c.fillStyle=white;star(c,wrist.x,wrist.y,28*s,t*6,.71)
 c.restore()
}
// The line is fixed in the world even if the player changes direction.
export function traceBlade(c:C,w:Stage,line:{start:P;end:P;until:number},now:number){
 const t=clamp((line.until-now)/1.2)
 const a=w.screen(line.start,7),b=w.screen(line.end,7)
 const d=dir(a,b)
 c.save()
 c.globalAlpha=clamp(t*5)*clamp((1-t)*9)
 blade(c,a,b,3.7,AMBER)
 for(let i=0;i<7;i++){
   const u=(i+t*4)%7/7
   const o={x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)}
   spike(c,at(o,d,-9),at(o,d,8),3,white)
 }
 for(const s of [-1,1]){
   const v=at(b,d+s*.5*PI,14)
   polygon(c,[at(b,d,-21),v,at(b,d,21)],'#ffce65',2.3)
 }
 glow(c,b.x,b.y,44,AMBER,.56)
 c.restore()
}
export function weaponLink(c:C,w:Stage,e:Cue,age:number,target:P){
 const chase=e.variant===1,health=e.variant===0
 const t=clamp(age/(chase?.28:.5)),u=ease(t)
 if(t>=1)return
 c.save()
 if(chase){
   const a=w.screen(e,36),b=w.screen(e.end!,36),d=dir(b,a)
   c.globalAlpha=1-t*t
   blade(c,b,a,(1-u)*21+3,AMBER)
   for(let i=0;i<18;i++){
     const f=(i+.33*sin(i))/18
     const center={x:mix(b.x,a.x,f),y:mix(b.y,a.y,f)}
     const s=i%2?1:-1
     const end=at(center,d+s*1.26,(15+sin(i*1.24)*12)*u*3.1)
     spike(c,at(center,d,-33),end,(1-t)*5.4,i%3?AMBER:white)
   }
   c.fillStyle=white;star(c,a.x,a.y,33*(1-t),d,.74)
 }else{
   const radius=e.size*(1-u)
   c.globalAlpha=clamp(1.63-1.65*t)
   const origin={x:mix(e.x,target.x,u),y:mix(e.y,target.y,u)}
   const h=17+u*43
   for(let i=0;i<(health?10:16);i++){
     const a=e.angle+i*2.4+t*(health?1.52:-.83)
     const r=radius*(.91+.19*cos(i*72))
     const q=w.screen(at(origin,a,r),h+16*sin(i*21)*sin(PI*t))
     if(health)petal(c,q,a+t*5,10,i%3?e.color:white,cos(t*8+i))
     else {
       const from=w.screen(at(origin,a+.12,r+41*(1-t)),h-11)
       spike(c,from,q,3.2,e.color,.69)
       c.fillStyle=white;star(c,q.x,q.y,6.5,i,.72)
     }
   }
   if(health||e.value!>=6)ring(c,w,target,59*(1-t),h,e.color,2.5)
 }
 c.restore()
}

export function battleArts(c:C,w:Stage,kits:ArtKit[],action:Action){
 for(const kit of kits)for(const mark of kit.visuals)artFx(c,w,mark,action)
}
export function finisher(c:C,w:Stage,e:Cue,t:number){
 const f=clamp(t/(e.move==='cross'?.32:.42)),s=1-f
 if(s<=0)return
 c.save()
 const hue=e.color,a=e.angle,r=e.size
 const atHero=w.project(e)
 c.globalAlpha=clamp(s*1.68)
 // An empty landing disturbs the puddle under the boots. Reserve the
 // expanding fracture and the radius-wide shock for a connected plunge.
 if(e.move==='plunge'&&!e.value){
   const radius=13+39*ease(f)
   for(const side of [-1,1])ring(c,w,e,radius,1,'#b4ecff',2.2*s,a+side*PI/2,2.08)
   c.restore()
   return
 }
 if(e.move==='pierce'||e.move==='cross'||e.move==='sun'||e.move==='tether'){
   const start=e.move==='tether'?{x:mix(e.start!.x,e.end!.x,ease(f*.84)),y:mix(e.start!.y,e.end!.y,ease(f*.84))}:e.start!
   const p=w.screen(start,e.move==='cross'?(e.variant?15:64):32)
   const q=w.screen(e.end!,e.move==='cross'?(e.variant?74:10):34),axis=dir(p,q)
   const tint=e.move==='sun'?'#ffbd3c':hue
   const k=e.move==='sun'?27:e.move==='pierce'?13:17
   const mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2}
   const normal=axis+PI/2
   if(e.move==='pierce'){
     // Tapered shock fronts follow the actual 3D path into the new heading.
     for(let i=0;i<3;i++){
       const u=.17+.235*i+.16*f
       const center={x:mix(p.x,q.x,u),y:mix(p.y,q.y,u)}
       const radius=(56-8*i)*(.65+f)
       c.beginPath()
       c.ellipse(center.x,center.y,radius*.231,radius,axis,PI*(.37+f*.48),PI*(1.63+f*.48))
       c.strokeStyle=i===0?'#6bc6f4':white;c.lineWidth=(5-i)*s;c.stroke()
       for(const side of [-1,1])spike(c,at(p,normal,side*radius*1.26),at(center,normal,side*radius),s*2.9,'#a6faff')
     }
     glow(c,atHero.x,atHero.y-55,155,'#00c4fa',s*.59,61)
   }
   if(e.move==='tether'){
     const head=at(q,axis,19)
     for(const side of [-1,1]){
       const barb=at(head,axis+PI+side*.41,66*s)
       spike(c,barb,head,11*s,'#bf61ff')
       spike(c,barb,head,6*s,white)
     }
     for(const side of [-1,1]){
       const points:P[]=[]
       for(let i=0;i<=24;i++){
         const step=i/24
         const u={x:mix(p.x,q.x,step),y:mix(p.y,q.y,step)}
         points.push(at(u,normal,side*sin(PI*step)*sin(PI*step*4+f*6.1)*(9+f*59)))
       }
       polygon(c,points,'#a650ff',5*s);polygon(c,points,'#ffc9ff',1.9*s)
     }
   }
   if(e.move==='sun'){
     const rim=at(p,axis,133)
     glow(c,rim.x,rim.y,168,'#ff9b19',s*.78,157)
     for(const side of [-1,1]){
       spike(c,at(p,normal,67*side*s),at(q,normal,side*9),8*s,'#fa9320',.35)
       spike(c,at(p,normal,66*side*s),at(q,normal,side*9),4.2*s,white,.37)
     }
     if(e.value){
       c.fillStyle='#fff1a3';star(c,rim.x,rim.y,123*s,axis,.61)
       c.fillStyle=white;star(c,rim.x,rim.y,155*s,axis,.26)
     }
   }
   if(e.move==='cross'){
     glow(c,mid.x,mid.y,136,'#ff4507',s*.69)
     spike(c,at(p,axis,-25),at(q,axis,55),20*s,e.variant?'#f8315f':'#ff9831',.58)
     if(e.variant&&e.value){
       c.fillStyle='#ffd949';star(c,mid.x,mid.y,95*s,axis+.8,.4)
       c.fillStyle=white;star(c,mid.x,mid.y,57*s,axis,.77)
     }
   }
   blade(c,p,q,k*s,tint)
   if(e.value){c.fillStyle=white;star(c,q.x,q.y,s*42,a,.27)}
   for(const i of [-1,1]){
     const normal=axis+i*PI/2
     spike(c,at(p,normal,4),at(q,normal,15+f*k),4*s,hue)
     spike(c,at(p,normal,15+f*k*2),at(q,normal,6),2*s,white)
   }
   const n=!e.value?0:e.move==='sun'?23:12
   for(let j=0;j<n;j++){
     const pos=at({x:mix(p.x,q.x,j/n),y:mix(p.y,q.y,j/n)},axis+PI/2,(13+f*92)*sin(84*j))
     c.fillStyle=j%3?white:hue
     star(c,pos.x,pos.y,s*(5+4*cos(j)),axis+.24,.32)
   }
 }
 if(e.move==='plunge'||e.move==='wheel'||e.move==='tether'){
   const pull=e.move==='wheel'&&!e.variant
   const radius=r*(pull?1.04-f*.78:.39+.66*ease(f))
   glow(c,atHero.x,atHero.y,r*1.25,hue,s*.56,r*.47)
   for(const side of [0,1]){
     const a=side*PI+f*3.24
     ring(c,w,e,radius,18,'#a40945',13*s,a,2.79)
     ring(c,w,e,radius,18,hue,8*s,a,2.71)
     ring(c,w,e,radius,19,white,3.4*s,a+.04,2.47)
   }
   if(e.move==='wheel'){
     for(let i=0;i<7;i++){
       const start=i*TAU/7+f*2.1
       const far=r*.98
       const tight=radius*.53
       crescent(c,w,e,start,.91+f*.37,pull?far:tight,pull?tight:far,23+13*(i%2),s*(pull?9:13),i%2?'#ff2d72':hue)
       const pt=w.screen(at(e,start-.13,far),28)
       petal(c,pt,start+f,16*s,i%3?hue:white,sin(f*8+i))
     }
   }
   if(e.move==='plunge'){
     // Trails left by the impact descend onto the ground, then split.
     for(let j=0;j<9;j++){
       const d=j*TAU/9+.16*sin(j)
       const L=r*(.81+.13*cos(j*21))*ease(f*3.7)
       const v=[w.project(at(e,d,13)),w.project(at(e,d,L*.38)),w.project(at(e,d+.15,L*.54)),w.project(at(e,d,L))]
       polygon(c,v,'#3b102b',7*s);polygon(c,v,j%2?hue:AMBER,3.7*s)
       const tip=w.screen(at(e,d,L*.51),sin(f*PI)*(86+j%4*13))
       c.fillStyle='#321e2e';star(c,tip.x,tip.y,15*s,d+f*4,.65)
       spike(c,v[2],tip,4.1*s,'#ff8351')
     }
     for(let j=0;j<19;j++){
       const d=j*2.4,low=w.project(at(e,d,r*.15)),high=w.screen(at(e,d,r*(.46+f*.64)),(34+28*cos(63*j))*s)
       spike(c,low,high,6*s,j%2?hue:white)
     }
     const point=at(e,a,52)
     const crown=w.screen(at(point,a,-14),206)
     blade(c,crown,w.project(point),16*s,hue)
   }
   points(c,w,e,a,radius,f,18,hue)
 }
 c.restore()
}
