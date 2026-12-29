import {bodySize} from './performer.ts'
import type {Combat,Cue} from './combat.ts'
import type {Stage} from './stage.ts'
import {type P,clamp,cos,sin,at,dir,dist,mix,PI,TAU} from './shared.ts'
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

// Range belongs to the world, separate from the history of the turning blade.
// A thin, broken wake on the water marks the full circle of the third stroke.
function whirl(c:C,w:Stage,e:Cue,age:number){
  const t=age/.19
  if(t>=1)return
  const art=e.build!==undefined
  const lift=art?16:5
  c.save()
  c.globalAlpha=(art?.96:e.value?.74:.49)*(1-t)**1.4
  for(const side of [-1,1]){
    const path=(u:number)=>w.screen(at(e,e.angle+(side<0?PI:0)+u*3.03+t*.87,e.size*(.966+.034*u)),lift)
    ink(c,path,(art?17:9)*(1-t),'#720e35',1,t*.48,1,6)
    ink(c,path,(art?11:5)*(1-t),art?e.color:'#ff2547',0,t*.54,1,4)
    ink(c,path,2.4*(1-t),ivory,-2,.27+t*.41,1,9)
  }
  if(art)for(let i=0;i<11;i++){
    const d=i*2.399,q=w.screen(at(e,d,e.size*(.8+.23*t)),25+sin(t*2.84)*(34+21*sin(i*11)))
    petal(c,q,d+t*3,6+4*cos(d),i%3?'#fc3352':ivory,sin(8*t+d))
  }
  c.restore()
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
  c.restore()
}

function skateFX(c:C,w:Stage,e:Cue,t:number){
  const age=t/.2
  if(age>=1||!e.start||e.buildReach===undefined)return
  c.save()
  const gain=(1-age)**1.45
  c.globalAlpha=clamp(1.57*(1-age))
  const start=e.start,radius=e.buildReach,axis=dir(start,e)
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
  if(action==='load')loadFX(c,w,g)
  for(const e of events){
    if(e.name==='riposte')skateFX(c,w,e,e.age)
    if(e.name==='cleave')cleaveFX(c,w,e,e.age)
    if(e.name==='vortex')tideFX(c,w,e,e.age)
    if(e.name!=='swing')continue
    if(e.variant===2)whirl(c,w,e,e.age)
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
    c.restore()
    return
  }
  const pulse=w.actor.edge.pulse
  if(action==='load'||pulse===0)return
  const f=w.current,o=w.project(p)
  const edge={x:o.x+bodySize*f.tip![0]*o.k*f.sign,y:o.y+bodySize*f.tip![1]*o.k}
  c.save();c.globalCompositeOperation='lighter'
  const hue=action==='tide'||action==='rise'?'#43feff':action==='skate'||action==='iai'?'#ffd367':red
  glow(c,edge.x,edge.y,35,hue,.34*pulse)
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

// Sweep the hairline and belt through their previous world positions.
// The widest shape breaks apart first. The thinner, slower edges are gone
// before the landing step, even when a dash runs into a wall.
export function slipstream(c:C,w:Stage,e:Cue,age:number){
  const back=e.name==='back',u=age/dashDuration
  if(u>=1.47)return
  const pathMarks=w.actor.wake
  c.save()
  if(pathMarks.length>1&&u<1){
    const phase=pathMarks.at(-1)!.phase
    const fade=clamp((.94-phase)*2.1),hot=clamp((.55-phase)*4.8)
    const a=w.project(pathMarks[0]),b=w.project(pathMarks.at(-1)!)
    const distance=dist(a,b)
    if(fade>0&&distance>6){
      const dx=(b.x-a.x)/distance,dy=(b.y-a.y)/distance
      const side=e.end!.x<e.x-.001?-1:1
      const nx=-dy*side,ny=dx*side
      const alpha=clamp((distance-6)/55)*fade
      const split=clamp((phase-.18)*2)
      const flare=sin(PI*clamp((phase-.093)/.395))
      const pale=back?'#ff889d':'#cdc3ec'
      const light=back?'#ff5366':ivory
      const path=pathMarks.map(p=>{
        const o=w.project(p),s=o.k*bodySize
        return {x:o.x+p.root[0]*s,y:o.y+p.root[1]*s,s,
          vx:(p.belt[0]-p.root[0])*s,vy:(p.belt[1]-p.root[1])*s}
      })
      // Each tuft uses a different portion of the old pose and tears
      // away from the spine along a different arc. No random per-frame noise.
      const tuft=(v:number,from:number,to:number,width:number,arc:number,hue:string,strength:number)=>{
        c.fillStyle=hue;c.globalAlpha=strength*alpha
        c.beginPath()
        const atPoint=(t:number,edge:number)=>{
          const j=mix(from,to,t)*(path.length-1)
          const k=Math.min(j|0,path.length-2),p=path[k],q=path[k+1]
          const swell=sin(PI*t)
          const wind=arc*(.37+.86*swell)*(1+split*.55)
          const ripple=sin(6*t-8*phase+2.3*v)*(1.8+split)*swell
          const offset=mix(p.s,q.s,j-k)*(wind+edge*width+ripple)
          const x=mix(p.x+v*p.vx,q.x+v*q.vx,j-k)
          const y=mix(p.y+v*p.vy,q.y+v*q.vy,j-k)
          c.lineTo(x+nx*offset,y+ny*offset)
        }
        atPoint(0,.18);atPoint(.36,-.25);atPoint(.27,-.33)
        atPoint(.61,-.57);atPoint(.82,-.39);atPoint(1,0)
        atPoint(.78,.46);atPoint(.43,.59);atPoint(.54,.34)
        atPoint(.13,.48);atPoint(.32,.16);c.fill()
      }
      // The flash lasts two or three 60 Hz pictures. The lower tufts
      // then stay at the old hips while the head travels forward.
      tuft(.46,0,.99,17,2,back?'#be2457':'#9f90c0',.3+.2*hot)
      tuft(.94,.04,.82-.14*split,11.6,3.5,pale,.5)
      tuft(.13,.07,1,8.8,-1.3,pale,.53+.27*hot)
      tuft(.56,.14,.98,9+9*flare,-.17,light,.23+.76*flare)
      tuft(.17,.38,.95,5.8,-3.8,ivory,.9*flare)
      tuft(.75,.09,.66,3.6,2.3,ivory,.4+.2*hot)
      tuft(.46,.28,.96,4.8,1.2,back?ivory:'#ed2042',.51+.47*hot)
      tuft(.04,.28-.14*split,.84-.27*split,2.6,-6,ivory,.54+.39*flare)
      tuft(.66,.38,.98,1.9,-3.2,ivory,.73*hot)
      tuft(.99,.36,.93-.22*split,4.9,5.1,ivory,.88*flare)
      tuft(.16,.02,.25,3.8,-2.7,pale,.75)
      tuft(.93,.15,.39,1.8,6,pale,.78)
      tuft(.08,.05,.28,2.9,-4.3,ivory,.87*flare)
      tuft(.88,.02,.28,2.9,4.7,ivory,.68*flare)
    }
  }
  if(back){
    const a=w.screen(e,13),b=w.screen(e.end!,13)
    const path=(t:number)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})
    c.globalAlpha=clamp((1.47-u)*1.25)
    const t=dashDistance(clamp(u)),tail=clamp(u*.58)**2
    ink(c,path,11,'#9f0c39',2,tail,t,4)
    ink(c,path,6,red,1,tail,t,9)
    ink(c,path,2.2,ivory,1,tail,t,1)
  }
  c.restore()
}
