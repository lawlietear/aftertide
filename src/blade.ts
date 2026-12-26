import {isFinisher,finishMoves} from './odachi.ts'
import {bodySize} from './performer.ts'
import {pose,forms,contacts,range,atlas} from './pose.ts'
import type {Combat,Cue} from './combat.ts'
import type {Stage} from './stage.ts'
import {type P,clamp,cos,sin,at,dir,dist,mix,normAngle,PI,TAU} from './shared.ts'
import {dashDistance,dashDuration} from './footwork.ts'
import {glow,star} from './weather.ts'
type C=CanvasRenderingContext2D
const red='#ff2847',ivory='#fff7e2'
type Stroke=(t:number)=>P

// One moving brush, a loaded belly and a split tip. The narrow threads use
// the same spine as the broad mark, including the stroke direction at contact.
function ink(c:C,curve:Stroke,width:number,hue:string,bias:number,start:number,end:number,seed:number){
  const far:P[]=[],near:P[]=[]
  for(let j=0;j<=32;j++){
    const u=j/32,t=mix(start,end,u),p=curve(t)
    const normal=dir(curve(t-.009),curve(t+.009))+PI/2
    const belly=Math.max(0,sin(u*PI))**.78*(.22+u*1.53)
    const gap=width*belly*(1+.081*sin(j*3.43+seed)+.036*sin(j*1.55))
    const lift=bias*(.24+.76*sin(u*PI))+.73*sin(8*t+seed)
    near.push(at(p,normal,lift-gap*.34));far.push(at(p,normal,lift+gap*.66))
  }
  c.beginPath()
  for(const p of near)c.lineTo(p.x,p.y)
  for(const p of far.reverse())c.lineTo(p.x,p.y)
  c.fillStyle=hue;c.fill()
}
function flourish(c:C,path:Stroke,gain:number,base:number,sign:number,hot:boolean,seed:number){
  c.save()
  const r=base*gain,shade=hot?'#fa3359':'#ab072e'
  c.globalAlpha*=gain
  ink(c,path,r*1.27,shade,sign*r*.24,.08,.99,seed)
  ink(c,path,r,hot?'#fffefb':red,sign*r*.11,0,1,seed)
  ink(c,path,r*(hot?.29:.42),hot?'#ff4054':ivory,-sign*r*.15,.055,1,seed)
  ink(c,path,1.9,ivory,-sign*r*.3,.29,1,seed)
  ink(c,path,r*.13,ivory,-sign*(r*.4+7),.11,.81,seed+1)
  ink(c,path,2.2,red,-sign*(r*.42+10),.36,.91,seed+8)
  ink(c,path,r*.22,hot?red:ivory,sign*(r*.86+4),.2,.74,seed+2)
  for(let i=0;i<10;i++){
    const d=(i*.42158+seed*.358)%1,a=sin(i*7.94+seed)
    const u=.18+.68*d,w=(r*.4+9)*a
    const p=path(u),q=path(u+.057+.066*d)
    const ang=dir(p,q)+PI/2
    const start=at(p,ang,w),mid=at(q,ang,w*1.26)
    const end=at(mid,ang,2+2.51*d)
    c.fillStyle=i%3===0?red:ivory
    c.beginPath();c.moveTo(start.x,start.y);c.lineTo(mid.x,mid.y);c.lineTo(end.x,end.y);c.fill()
    if(i%2===0)c.fillRect(mid.x+w*.63,mid.y+w*.37,2+3*d,1.7+1.2*d)
  }
  c.restore()
}

// The moving head of a cut is the weapon socket on Rin's live rig. A
// landmark taken at yaw zero can be reprojected into any azimuth without
// mirroring the sword hand. Only the energy beyond the steel adds range.
const pitch=12*PI/180
function projectEdge(v:number[],a:number){
  const z=v[1]*sin(pitch)+v[2]*cos(pitch)
  const y=-v[1]*cos(pitch)+v[2]*sin(pitch)
  return [v[0]*cos(a)-z*sin(a),-y*cos(pitch)+(v[0]*sin(a)+z*cos(a))*sin(pitch)]
}
const strokes=forms.map((name,index)=>{
  const count=atlas.groups[name].count-1
  const points=Array.from({length:count+1},(_,j)=>pose(name,j/count,0))
  const hit=points[Math.round(count*contacts[index])]
  return {points,count,base:hit.tip![0],steel:hit.tip![0]-hit.heel![0]}
})
function edgeLight(w:Stage,origin:P,angle:number,form:number,phase:number,radius:number,live:boolean){
  const o=w.project(origin),{base,steel,points,count}=strokes[form]
  const extra=(radius-bodySize*base)/steel
  const part=points[Math.min(count,Math.max(0,Math.round(phase*count)))]
  const tip=live?w.current.tip!:projectEdge(part.tip!,angle)
  const heel=live?w.current.heel!:projectEdge(part.heel!,angle)
  const x=o.x+(tip[0]*bodySize+(tip[0]-heel[0])*extra)*o.k
  const y=o.y+(tip[1]*bodySize+(tip[1]-heel[1])*extra)*o.k
  // The rendered blade uses a shallow tilt. The spectral edge reaches
  // into the deeper street plane when striking towards / away from camera.
  const strike=w.screen(at(origin,angle,radius),[23,42,37][form])
  const landing=clamp(1-Math.abs(phase-contacts[form])*10)
  const depth=landing*landing*Math.abs(sin(angle))
  return {x:mix(x,strike.x,depth),y:mix(y,strike.y,depth)}
}
function cut(c:C,w:Stage,origin:P,angle:number,form:number,phase:number,radius:number,age:number,live:boolean,art:boolean){
  const spin=form===2,rise=form===1
  const fade=clamp(age/(spin?.235:.18))
  const alpha=clamp((1-fade)*1.65)
  const pressure=clamp((phase-(rise?.345:spin?.348:.363))*(rise?6:7.6))
  if(!pressure||!alpha)return
  const center=w.screen(origin,35),k=center.k,side=cos(angle)<0?-1:1
  const yaw=live?w.current.yaw*PI/180:angle
  const {count}=strokes[form]
  const atPhase=(t:number)=>edgeLight(w,origin,yaw,form,t,radius,false)
  const last=spin?.734:rise?16/22:14/24
  const head=Math.min(last,phase)
  const edge=phase<=last&&live?edgeLight(w,origin,yaw,form,phase,radius,true):atPhase(head)
  // Register the luminous end exactly at the live edge while the arc
  // is being drawn. A cancelled follow-through remains at the cut site.
  function attach(curve:Stroke):Stroke{
    const end=curve(1)
    return u=>{
      const p=curve(u),v=clamp((u-.51)/.49)
      const amt=v*v*(3-2*v)
      return {x:p.x+(edge.x-end.x)*amt,y:p.y+(edge.y-end.y)*amt}
    }
  }
  if(spin){
    const sweep=clamp((head-.5)*(head<.5?15.1:17.6),-1.84,4.09)
    const tail=sweep-(.29+3.65*pressure)*(1-.54*fade)
    const curve=(u:number)=>{
      const a=mix(tail,sweep,u)
      return w.screen(at(origin,yaw+a,radius*(.94+.06*u)),38-17*sin(a))
    }
    const turn=phase<.5?attach(curve):curve
    flourish(c,turn,alpha*pressure,(art?25:21)*k,side,age<.05,13)
    if(art){
      c.save();c.globalAlpha=pressure*alpha
      const wave=(u:number)=>w.screen(at(origin,angle-TAU*(1-u)+fade*1.7,radius*(.87+.13*fade)),14)
      ink(c,wave,k*(10-6*fade),'#fe3765',1,.006,.986,6)
      ink(c,wave,k*3,ivory,3,.07,.996,13)
      for(let i=0;i<11;i++){
        const d=i*2.399,q=w.screen(at(origin,d,radius*(.8+.27*fade)),25+sin(fade*2.84)*(34+21*sin(i*11)))
        petal(c,q,d+fade*3,6+4*cos(d),i%3?'#fc3352':ivory,sin(8*fade+d))
      }
      c.restore()
    }
    return
  }
  const sign=(rise?-1:1)*side,gain=alpha*pressure
  const hot=rise?age<.09:age>.029&&age<.088
  // A leading edge crossing the view axis needs a small side bow. A
  // polar interpolation near zero radius would cross over the wrist.
  if(Math.abs(cos(yaw))<.32){
    const peak=atPhase(rise?15/22:10/24),peakHit=atPhase(contacts[form])
    const sweep=rise?(15/22-head)/(15/22-contacts[form]):(head-10/24)/(head<10/24?.345:2/24)
    const end=clamp(sweep,-.32,1.19),begin=mix(rise?1.23:-.34,end,fade**1.24*.95)
    const path=(u:number)=>{
      const a=PI*mix(begin,end,u),v=.5-.5*cos(a)
      return {x:mix(peak.x,peakHit.x,v)+sin(a)*57*k,y:mix(peak.y,peakHit.y,v)}
    }
    flourish(c,attach(path),gain,(rise?18:16)*k,sign,hot,rise?27:19)
    return
  }
  const tail=mix(rise?.316:.342,head,fade**1.22*.94)
  const samples=Array.from({length:count+1},(_,i)=>{
    const q=atPhase(i/count)
    return {angle:dir(center,q),r:dist(center,q)}
  })
  const path=(u:number)=>{
    const t=clamp(mix(tail,head,u))*count,i=Math.min(count-1,Math.floor(t))
    const a=samples[i],b=samples[i+1],v=t-i
    const tilt=normAngle(b.angle-a.angle)
    const radius=mix(a.r,b.r,v)+sin(PI*v)*Math.min(4,Math.abs(tilt)*3)
    return at(center,a.angle+tilt*v,radius+fade*fade*13*k)
  }
  flourish(c,attach(path),gain,(rise?22:18)*k,sign,hot,rise?27:19)
}

// The guide and the cut use the same ground-space origin, reach and angle.
// The load is held at full tension until a physical release.
function loadFX(c:C,w:Stage,g:Combat){
  const p=g.p,f=w.current,o=w.project(p),u=g.charge,full=u===1
  const hue=g.whiteFire===1?'#c4f6ff':full?'#ffbd44':'#ff6551'
  const hand={x:o.x+f.heel![0]*bodySize*f.sign*o.k,y:o.y+f.heel![1]*bodySize*o.k}
  const tip={x:o.x+f.tip![0]*bodySize*f.sign*o.k,y:o.y+f.tip![1]*bodySize*o.k}
  const point=w.screen(at(p,p.angle,g.drawRange(u)+g.drawStep(u)),4)
  const axis=dir(o,point)
  c.save()
  const light=c.createLinearGradient(o.x,o.y,point.x,point.y)
  light.addColorStop(0,'#ffbc6100');light.addColorStop(.68,hue+'88');light.addColorStop(1,ivory)
  c.strokeStyle=light;c.lineWidth=1.7
  c.beginPath();c.moveTo(o.x,o.y);c.lineTo(point.x,point.y);c.stroke()
  c.fillStyle=ivory
  for(const side of [-1,1]){
    const q=at(point,axis+PI+side*.47,16)
    const r=at(point,axis+PI,10)
    c.beginPath();c.moveTo(point.x,point.y);c.lineTo(q.x,q.y);c.lineTo(r.x,r.y);c.fill()
  }
  for(let i=0;i<2;i++){
    const start=i*PI+axis
    c.beginPath();c.ellipse(o.x,o.y,53*o.k,25*o.k,0,start+.09,start+u*(PI-.04)+.09)
    c.lineWidth=full?4:2.7;c.strokeStyle=full?ivory:hue;c.stroke()
  }
  if(g.whiteFire>0){
    c.beginPath();c.ellipse(o.x,o.y,65*o.k,31*o.k,0,-PI*.5,-PI*.5+TAU*g.whiteFire)
    c.strokeStyle='#dbfaff';c.lineWidth=3;c.stroke()
    if(g.whiteFire===1){
      glow(c,tip.x,tip.y,68,'#9ef5ff',.86)
      c.fillStyle=ivory;star(c,tip.x,tip.y,28,g.time*2,.71)
    }
  }
  for(let i=0;i<17;i++){
    const t=(g.time*1.87+i*.618)%1
    const a=i*2.4+t*.6,r=(1-t)**2*(68+38*(i%3))
    const from=at(hand,a,r)
    c.globalAlpha=Math.sin(Math.PI*t)*(.45+.55*u)
    c.fillStyle=i%3?hue:ivory;star(c,from.x,from.y,2.2+4*u,a,.38)
  }
  c.globalAlpha=1
  glow(c,hand.x,hand.y,65+u*28,hue,.42+.36*u)
  const edge=at(tip,dir(tip,hand),dist(tip,hand)*u)
  c.beginPath();c.moveTo(tip.x,tip.y);c.lineTo(edge.x,edge.y)
  c.strokeStyle=ivory;c.lineWidth=2.2;c.stroke()
  c.fillStyle=ivory;star(c,edge.x,edge.y,full?28+4*sin(g.time*23):12,axis+.29,.39)
  c.restore()
}

function cleaveFX(c:C,w:Stage,e:Cue,t:number){
  if(t>=.425)return
  const u=t/.425,full=e.heavy
  const a=w.screen(e,28),b=w.screen(e.end!,34)
  const angle=dir(a,b),normal=angle+PI/2,d=dist(a,b)
  const tail=u*u*.89,head=clamp(.97+u*2.47)
  const path=(f:number)=>at(at(a,angle,d*f),normal,Math.sin(PI*f)*(full?10:5))
  const left=path(tail),right=path(head)
  const art=e.build!==undefined,hue=art?'#ffc453':full?'#ffae38':'#fd344c'
  c.save()
  c.globalAlpha=clamp((1-u)*1.62)
  const fat=(full?23:13)*(1-u)**1.5
  const mid=path(.52)
  c.save();c.translate(mid.x,mid.y);c.rotate(angle)
  glow(c,0,0,d*.77,hue,.49*(1-u),fat*2.9+6)
  c.restore()
  ink(c,path,fat*1.3,full?'#ef4a1f':'#ae1234',0,tail,head,2)
  ink(c,path,fat*.86,hue,-2,tail,head,9)
  ink(c,path,fat*.51+1,ivory,-3,tail,head,3)
  if(art){
    for(const s of [-1,1]){
      const cut=(f:number)=>w.screen(at({x:mix(e.x,e.end!.x,f),y:mix(e.y,e.end!.y,f)},e.angle+PI/2,s*e.size*(.45+.53*sin(f*PI))),22+14*sin(f*PI))
      ink(c,cut,(1-u)*6,hue,0,tail,head,2)
      ink(c,cut,(1-u)*2.5,ivory,0,tail,head,2)
      for(let i=0;i<5;i++){
        const v=((i*2.158+.021)%1)*.82+.14
        const q=cut(v)
        c.fillStyle=ivory;star(c,q.x,q.y,(11-2*i)*(1-u),angle+.3,.36)
      }
    }
  }
  for(const s of [-1,1]){
    const orbit=(f:number)=>at(path(f),normal,s*(5+sin(PI*f)*e.size*(.4+u*.79)))
    ink(c,orbit,(full?4.3:2.4)*(1-u),s<0?ivory:hue,0,tail,head,13+s)
    for(let j=1;j<6;j++){
      const v=(.05+j*.093)+u*.17
      const pt=at(orbit(v),normal,s*(u*46+14*sin(21*j)))
      petal(c,pt,angle+u*4+j,3+4.3*sin(j*.32),j%2?hue:ivory,sin(u*6.44+j))
    }
  }
  c.beginPath();c.moveTo(left.x,left.y);c.lineTo(right.x,right.y)
  c.strokeStyle=ivory;c.lineWidth=2;c.stroke()
  c.fillStyle=ivory;star(c,right.x,right.y,(full?30:19)*(1-u),angle+.18,.42)
  c.restore()
}

function skateFX(c:C,w:Stage,e:Cue,t:number){
  const age=t/.229
  if(age>=1)return
  // Sweep right across the travel line at ankle height, then peel upwards.
  const sign=cos(e.angle)<0?-1:1
  const path=(v:number)=>{
    const a=(1.35-v*2.21-.52*age)*sign+e.angle
    const pt=at(e,a,e.size*(.81+v*.3+age*.19))
    return w.screen(pt,13+v*v*61+age*23)
  }
  c.save()
  const gain=(1-age)**1.45
  c.globalAlpha=clamp(1.57*(1-age))
  const wave=!!e.start&&e.buildReach!==undefined
  ink(c,path,gain*18,wave?'#0467b2':'#ce2919',4,age*.53,1,4)
  ink(c,path,gain*12,wave?'#5aeaf5':'#ffb832',0,age*.53,1,7)
  ink(c,path,gain*6,ivory,-2,age*.53,1,8)
  ink(c,path,gain*2.2,ivory,-10,age*.49,.94,11)
  if(wave){
    const start=e.start!,radius=e.buildReach!,axis=dir(start,e)
    for(const side of [-1,1]){
      const line=(u:number)=>w.screen(at({x:mix(start.x,e.x,u),y:mix(start.y,e.y,u)},axis+PI*.5,side*radius*sin(.25+2.8*u)),9+12*u)
      ink(c,line,gain*18,'#05619d',2,age*.67,1,8)
      ink(c,line,gain*11,'#70eeff',-1,age*.67,1,5)
      ink(c,line,gain*4,ivory,0,age*.67,1,3)
      for(let i=0;i<6;i++){
        const pt=line((i+.2)/6),a=axis+side*1.2
        const z=at(pt,a,(i+4)*4*age)
        petal(c,z,a+age*3,3.2+4.5*gain,i%2?'#3cd6f8':ivory,sin(i+age*8))
      }
    }
  }
  c.restore()
}

function tideFX(c:C,w:Stage,e:Cue,t:number){
  if(t>=.58)return
  const u=t/.58,v=1-(1-u)**2,r=mix(e.size,56,v)
  c.save();c.globalAlpha=clamp((1-u)*1.98)
  for(let j=0;j<5;j++){
    const a=e.angle+j*TAU/5+v*3.8
    const curl=(f:number)=>w.screen(at(e,a+f*1.63,r*(1.07-.45*f)),4+f*f*(23+u*57))
    const color=j%2?'#33d1ff':'#80ffea'
    ink(c,curl,21*(1-u),'#116fbd',2,0,1,j)
    ink(c,curl,14*(1-u),color,-2,0,1,j+12)
    ink(c,curl,5*(1-u),ivory,-1,.2,1,j)
    const outer=(f:number)=>w.screen(at(e,a+f*1.74,r*1.03),3)
    ink(c,outer,3*(1-u),'#c6ffff',0,0,.8,3)
    for(let i=0;i<6;i++){
      const pos=w.screen(at(e,a+.22*i,r*(1+.17*Math.cos(i*3+j))),7+u*(33+15*i))
      petal(c,pos,a+i,5.4+3*sin(i),i%3?color:ivory,sin(a+i))
    }
  }
  c.restore()
}

export function swordFX(c:C,w:Stage,g:Combat,events:(Cue & {age:number})[]){
  const p=g.p,action=p.action
  const form=forms.findIndex(x=>x===action)
  if(action==='load')loadFX(c,w,g)
  let following=false,reach=g.reach*(range[form]??0)
  for(const e of events){
    if(e.name==='riposte')skateFX(c,w,e,e.age)
    if(e.name==='cleave')cleaveFX(c,w,e,e.age)
    if(e.name==='vortex')tideFX(c,w,e,e.age)
    if(e.name!=='swing'||e.age>.29)continue
    const i=e.variant??0
    const linked=i===form&&p.phase>=contacts[i]&&!following
    const age=Math.max(0,e.age-.01)
    const phase=linked?p.phase:contacts[i]+age/.32
    cut(c,w,linked?p:e,e.angle,i,phase,e.size,age,linked,e.build!==undefined)
    if(linked){following=true;reach=e.size}
  }
  if(form>=0&&!following&&p.phase<contacts[form]){
    cut(c,w,p,p.angle,form,p.phase,reach,0,true,false)
  }
  if(action==='salute'){
    const f=w.current,o=w.project(p),k=bodySize*o.k,t=p.phase
    const end={x:o.x+k*f.tip![0],y:o.y+k*f.tip![1]}
    const grip={x:o.x+k*f.heel![0],y:o.y+k*f.heel![1]}
    const a=dir(grip,end)
    const glint=clamp(1-Math.abs(t-.46)*5.2)
    c.save()
    if(glint){
      const u=clamp((t-.25)*5)
      const q={x:grip.x+(end.x-grip.x)*u,y:grip.y+(end.y-grip.y)*u}
      glow(c,q.x,q.y,45,'#ffe99e',glint)
      c.fillStyle=ivory;star(c,q.x,q.y,24*glint,a+.29,.38)
    }
    if(t>.49&&t<.68){
      c.globalAlpha=clamp((.68-t)*8)
      c.strokeStyle=ivory;c.lineWidth=2
      c.beginPath();c.moveTo(grip.x,grip.y);c.lineTo(end.x,end.y);c.stroke()
    }
    c.restore()
    return
  }
  if(form<0&&!isFinisher(action)&&!['vent','dash','skate','iai','tide'].includes(action))return
  const f=w.current,o=w.project(p)
  const edge={x:o.x+bodySize*f.tip![0]*o.k*f.sign,y:o.y+bodySize*f.tip![1]*o.k}
  const guard={x:o.x+bodySize*f.heel![0]*o.k*f.sign,y:o.y+bodySize*f.heel![1]*o.k}
  const pulse=isFinisher(action)?clamp(1.48-Math.abs(p.phase-finishMoves[action].contact)*4):action==='vent'?clamp((p.phase-.22)*6):action==='dash'?.64:clamp(1-Math.abs(p.phase-(action==='iai'?.33:.49))*4)
  if(pulse===0)return
  c.save();c.globalCompositeOperation='lighter'
  glow(c,edge.x,edge.y,52,action==='tide'?'#43feff':action==='skate'?'#ffd367':red,.53*pulse)
  c.globalAlpha=pulse
  const atEdge=form>=0?edgeLight(w,p,f.yaw*PI/180,form,p.phase,reach,true):edge
  c.beginPath();c.moveTo(guard.x,guard.y);c.lineTo(edge.x,edge.y);c.lineTo(atEdge.x,atEdge.y)
  c.lineWidth=1.95;c.strokeStyle=ivory;c.stroke()
  c.fillStyle=ivory;star(c,atEdge.x,atEdge.y,14,dir(guard,edge),.47)
  c.restore()
}

// Individual tapered petals tumble and turn edge-on during flight.
export function petal(c:C,p:P,theta:number,len:number,hue:string,fold:number){
  c.save();c.translate(p.x,p.y);c.rotate(theta);c.scale(len,len*fold)
  c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(-.41,-.79,.91,-.28)
  c.lineTo(.69,-.04);c.lineTo(.95,.13);c.quadraticCurveTo(.38,.71,-1,0)
  c.fillStyle=hue;c.fill()
  c.beginPath();c.moveTo(-.9,0);c.quadraticCurveTo(.27,.44,.85,.1)
  c.fillStyle='#fff2c181';c.fill();c.restore()
}

// An ink imprint of spread wings. The primaries unfold from the wrist, then
// separate and follow the five cutting planes. This is an effect, not anatomy.
export function pinions(c:C,origin:P,elapsed:number,scale:number){
  const open=clamp((elapsed-.058)/.285),scatter=clamp((elapsed-.36)/.235)
  if(open<=0||scatter>=1)return
  const rise=1-(1-open)**3
  c.save();c.translate(origin.x,origin.y);c.scale(scale,scale)
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    for(let i=0;i<14;i++){
      const t=i/13,p=clamp((open-.2*t)/.8),extent=(1-(1-p)**3)
      const reach=(225-136*t+28*sin(PI*t))*extent
      const y2=(-151+191*t+13*sin(t*13))*rise
      const fly=120*scatter*scatter*(1+.48*cos(i*31))
      const tipX=reach+fly*1.95,tipY=y2+fly*(t-.76)
      c.globalAlpha=p*(1-scatter)**1.53*(i<9?.89:.76)
      const x=17+26*(1-t)+fly,y=-14+29*t+5*sin(i*9.18)
      const h=(i<8?18:13)*rise
      c.fillStyle=i===2||i===9?'#fa3649':i%4?'#fff8e2':'#ffb2ae'
      c.beginPath();c.moveTo(x,y)
      c.bezierCurveTo(x+25,y-h*2.93,tipX*.61,tipY*.37,tipX,tipY)
      c.quadraticCurveTo(tipX*.78,tipY*.52+h*.6,tipX*.52,tipY*.38+h)
      c.lineTo(tipX*.55,tipY*.34);c.lineTo(x,y+5);c.fill()
      c.fillStyle='#ca1b37'
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(tipX*.53,tipY*.21-16,tipX*.87,tipY*.78)
      c.lineTo(x+7,y+1);c.fill()
    }
    c.restore()
  }
  c.globalAlpha=rise*(1-scatter)
  for(let i=0;i<22;i++){
    const dir=i*2.4
    const len=76+112*rise+9*(i%6)+scatter*193
    petal(c,{x:len*cos(dir),y:len*.59*sin(dir)-51},dir+i*.47+elapsed*4,8+6*sin(i),i%3?ivory:red,.72)
  }
  c.restore()
}

export function slipstream(c:C,w:Stage,e:Cue,age:number){
  const back=e.name==='back',f=clamp(age/(back?.376:.319))
  if(f>=1)return
  const a=w.screen(e,33),b=w.screen(e.end!,31),theta=dir(a,b)
  const length=dist(a,b)
  const head=dashDistance(clamp(age/dashDuration)),tail=clamp(f*1.12)**2
  if(head-tail<.01)return
  const path=(t:number)=>{
    const d=mix(tail,head,t),p=at(a,theta,length*d)
    return at(p,theta+PI/2,sin(d*TAU)*(back?10:4.5))
  }
  c.save()
  c.globalAlpha=clamp(1.38-1.44*f)
  ink(c,path,back?37:19,'#900423',4,0,.99,3)
  ink(c,path,back?26:14,back?red:'#fccdb6',1,0,1.08,4)
  ink(c,path,back?14:6,ivory,1,.06,1.2,1)
  for(let i=0;i<9;i++){
    const d=sin(i*8.12),p=path(i/9),v=at(p,theta+PI/2,d*(28+f*26))
    const tail=at(v,theta+PI,length*.36)
    c.fillStyle=i%2?ivory:'#f9304d'
    c.beginPath();c.moveTo(v.x,v.y);c.lineTo(tail.x,tail.y);c.lineTo(v.x+d*4,v.y+1);c.fill()
    petal(c,v,theta-f*7+i,5+3*d,i%3?red:ivory,sin(i+6*f))
  }
  c.restore()
}
