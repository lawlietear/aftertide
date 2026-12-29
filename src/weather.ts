import type {Stage} from './stage.ts'
import {bodySize,type View,sin,cos,clamp,rangeRandom,TAU} from './shared.ts'
const f=rangeRandom(51658)
const lights=new Map<string,HTMLCanvasElement>()
export function glow(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,power=.6,h=r){
  if(r<.5||power<=0)return
  let tile=lights.get(color)
  if(!tile){
    tile=document.createElement('canvas');tile.width=tile.height=144
    const ctx=tile.getContext('2d')!
    const grad=ctx.createRadialGradient(72,72,0,72,72,72)
    for(const [a,b] of [[0,'ef'],[.11,'ba'],[.31,'61'],[.58,'21'],[.83,'08'],[1,'00']] as const)grad.addColorStop(a,color+b)
    ctx.fillStyle=grad;ctx.fillRect(0,0,144,144)
    lights.set(color,tile)
  }
  const old=c.globalAlpha
  c.globalAlpha*=clamp(power)
  c.drawImage(tile,x-r,y-h,r*2,h*2)
  c.globalAlpha=old
}
export function star(c:CanvasRenderingContext2D,x:number,y:number,r:number,rotation=0,ratio=1){
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(r,r*ratio);c.beginPath()
  c.moveTo(0,-1);c.lineTo(.11,-.13);c.lineTo(1,0);c.lineTo(.11,.13);c.lineTo(0,1);c.lineTo(-.11,.13);c.lineTo(-1,0);c.lineTo(-.11,-.13);c.fill();c.restore()
}
const specks=Array.from({length:168},()=>({x:f(),y:f(),rate:f()*.87+.16,phase:f()*100}))
const rain=Array.from({length:228},()=>({x:f(),y:f(),speed:f()+.66,phase:f()*100}))
const wrap=(v:number,n:number)=>((v%n)+n)%n
export function weather(c:CanvasRenderingContext2D,w:Stage,v:View){
  const W=w.width,t=v.time,p=v.p
  const horizon=w.project({x:p.x,y:p.y-813}).y
  const skyX=w.sun*W,skyY=74+sin(p.y*.00083)*(13-w.night*9)-w.night*6+(1-w.skySpan)*(71-37*w.night)
  const light='#ff680d',blue='#59baff',blood='#ff1c2e'
  c.save()
  c.globalCompositeOperation='lighter'
  const sun=(tint:string,power:number)=>{
    if(power<=.01)return
    glow(c,skyX,skyY,273,tint,.29*power,195)
    glow(c,skyX+67,horizon,497,tint,.24*power,114)
    glow(c,skyX,skyY,64,tint,.24*power,61)
  }
  sun(light,1-w.night);sun(blue,w.night*(1-w.redfront));sun(blood,w.night*w.redfront)
  for(const l of w.lamps){
    const depth=p.y-l.y
    if(depth< -404||depth>1050||Math.abs(l.x-p.x)>W*1.03)continue
    const o=w.project(l,l.height)
    if(o.x< -120||o.x>W+120||o.y< -90||o.y>847||o.k<.1)continue
    const k=l.size*o.k
    const color=l.hue??(l.warm?'#ff4813':'#04e4ff')
    const flick=(l.warm&&sin(l.x)*sin(t*8+l.x)>.875?.14:.83)*clamp((depth+192)/247)*clamp((1060-depth)/362)
    glow(c,o.x,o.y,k*2.28,color,flick*.60,k*1.61)
    glow(c,o.x,o.y,k,color,flick,k*.58)
    glow(c,o.x,o.y,k*2.17,'#fff0a5',flick*.68,2.91)
    if(l.height>100&&flick>.02){
      c.globalAlpha=flick
      const q=w.project(l),g=c.createLinearGradient(0,o.y,0,q.y)
      g.addColorStop(0,color+'42');g.addColorStop(1,color+'01')
      c.beginPath();c.moveTo(o.x-k*.33,o.y);c.lineTo(o.x+k*.33,o.y);c.lineTo(q.x+k*1.46,q.y);c.lineTo(q.x-k*1.36,q.y)
      c.fillStyle=g;c.fill()
      glow(c,q.x,q.y,k*1.55,color,.49,k*.57)
      c.globalAlpha=1
    }
  }
  if(w.convoy.visible)for(const l of w.beacons){
    const z=l.y+w.convoy.position.z
    if(p.y-z<309||p.y-z>1036)continue
    const q=w.project({x:l.x+w.convoy.position.x,y:z},l.height)
    if(q.x< -120||q.x>W+120||q.y< -86)continue
    const r=l.size*q.k
    const amp=l.height>30?.75+.34*sin(22*t+l.x):.8
    glow(c,q.x,q.y,r*1.32,'#ff9c38',amp,r*.78)
    glow(c,q.x-r,q.y,r*2.41,'#ff8634',amp*.85,2.35)
  }
  // Low sea mist crossing the bridge behind the near lane.
  for(let i=0;i<6;i++){
    const x=wrap(i*336+t*(16+i*1.42)-p.x*.15,W+510)-255
    glow(c,x,horizon+37+sin(t*.62+i*3)*15,268,i%2?'#4db5d4':'#bc5472',.11,42+i*6)
  }
  for(const e of v.foes){
    const pos=w.project(e)
    if(pos.x<0||pos.x>W||pos.y<0||pos.y>810)continue
    if(p.y-e.y>755)continue
    const charge=(e.wind>0?.52:.2)*clamp((e.y-p.y+755)/135)
    const h=e.changed?108:[21,28,48,66,135,55,29,82,30,28,46,20,47,72,55][e.kind]
    const light=e.changed?'#39dbec':e.kind===8?'#ff812d':e.kind===2?'#ff0165':e.kind===5?'#54e3ff':e.kind===7?'#f866be':e.kind===12?'#b0f05c':e.kind===14?'#cb74ff':'#ff1838'
    const cx=pos.x+cos(e.angle)*(e.changed?17:[12,25,8,15,57,17,22,24,8,31,17,18,1,17,8][e.kind])*pos.k
    glow(c,cx,pos.y-(h+e.lift)*pos.k,28*pos.k*(e.kind===4?2:1),light,charge)
    glow(c,cx,pos.y+4,52*pos.k,light,charge*.78,22)
  }
  const tip=w.current.tip!,origin=w.project(p),a=w.current.sign
  const tx=origin.x+tip[0]*a*bodySize*origin.k,ty=origin.y+tip[1]*bodySize*origin.k
  glow(c,tx,ty,23,'#ffd3af',.42)
  glow(c,tx,origin.y,59,'#f04055',.22,22)
  for(const island of w.islands){
    if(Math.abs(island.x-p.x)>W*.93||Math.abs(island.y-p.y)>766)continue
    const k=island.kind
    if(k!==2&&k!==3&&k!==5&&k!==6&&k!==7&&k<15)continue
    const bloom=k===2||k===3||k===21
    const strength=clamp(1.3-Math.abs(island.y-p.y)/644)
    const count=bloom?24:9
    for(let i=0;i<count;i++){
      const phase=i*77.31+island.x*.136+i*i
      const life=wrap(t*(bloom?.18:.35)+.87*phase,1)
      const drift=(bloom?316:65)*life+23*sin(phase+t*2.3)
      const v=w.screen({x:island.x+drift+sin(phase)*152,y:island.y+cos(phase*4.63)*143+life*(bloom?376:6)},bloom?212*(1-life):life*130+31)
      if(v.x< -24||v.x>W+24||v.y<0||v.y>760)continue
      c.globalAlpha=sin(3.1416*life)*strength
      if(bloom){
        c.save();c.translate(v.x,v.y);c.rotate(phase+life*5)
        c.scale(1,.56+.43*sin(12*life+phase))
        c.fillStyle=i%4?'#ff7799':'#fff6dd'
        c.beginPath();c.moveTo(-4,0);c.quadraticCurveTo(-2,-6,5,-1);c.lineTo(3,1);c.lineTo(5,2);c.quadraticCurveTo(-1,4,-4,0);c.fill()
        c.restore()
      }else{
        const bio=k===17||k===22
        glow(c,v.x,v.y,bio?27:52+23*life,bio?'#26f9dd':k>=15?'#ff6e32':k===6?'#ffc8a1':'#74dbff',bio?.24:.10,24+life*32)
        if(bio){c.fillStyle='#b4fff4';c.fillRect(v.x|0,v.y|0,2,3)}
      }
    }
    c.globalAlpha=1
  }
  for(const s of specks){
    const depth=s.rate
    const x=wrap(s.x*W+t*(29+depth*86)-p.x*depth+(sin(t+s.phase)*26),W+150)-75
    const y=wrap(s.y*720-t*(10+29*depth)-p.y*.37*depth+sin(t*1.63+s.phase)*14,750)-15
    const amp=Math.max(0,sin(t*s.rate*3.2+s.phase))
    if(amp<.07)continue
    c.fillStyle=s.phase%4<3?'#ff8731':'#d1ffff'
    c.globalAlpha=amp*depth
    c.fillRect(x|0,y|0,depth*3.8|0,depth*2.6|0)
    if(amp>.68&&depth>.55)glow(c,x,y,depth*9,'#ff5b1c',.64)
  }
  c.strokeStyle='#acdefa';c.lineWidth=1.24
  c.globalAlpha=.063+w.night*.12;c.beginPath()
  for(const s of rain){
    const xx=wrap(s.x*W-t*91*s.speed-p.x*s.speed,W+140)-70
    const yy=wrap(s.y*720+t*508*s.speed-p.y*.33*s.speed,785)-32
    if(yy>horizon-37){
      c.moveTo(xx,yy);c.lineTo(xx-s.speed*2.76,yy+s.speed*12)
    }
  }
  c.stroke()
  c.beginPath();c.globalAlpha=.11+w.night*.21
  for(let j=0;j<70;j++){
    const s=rain[j],life=(t*1.54+s.phase)%1
    if(life>.38)continue
    const o=w.project({x:wrap(s.x*2184-p.x+Math.floor(t*1.54+s.phase)*178,2184)+p.x-1092,y:wrap(s.y*1316-p.y,1316)+p.y-863})
    c.moveTo(o.x+1+life*28,o.y);c.ellipse(o.x,o.y,1+life*28,1+life*8,0,0,TAU*.74)
  }
  c.stroke()
  c.restore()
}

