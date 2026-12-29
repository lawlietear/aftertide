import type {Stage} from './stage.ts'
import {arts,fanOffsets,flightRange,frostDistance,frostRadius,echoRadius,lightningRoute,stormRange,stormSpread} from './arts.ts'
import {range} from './pose.ts'
import {oathHits,builds,type Run} from './run.ts'
import {bodySize,clamp,cos,dir,sin,TAU,ICE,AMBER,at,PI,dist,PINK,type P} from './shared.ts'
import {art} from './assets.ts'
import {glow,star} from './weather.ts'
type C=CanvasRenderingContext2D

// The same ray used by the click, projected at the sword hand. Only a
// tapered piece of the outer edge remains visible when steering with a mouse.
export function bearing(c:C,w:Stage,p:P,angle:number,fade:number){
  const point=(a:number,r:number)=>w.screen(at(p,a,r),34)
  const start=point(angle-.27,78),tip=point(angle,88),end=point(angle+.27,78)
  const near=point(angle,72),mid=point(angle,79)
  c.save()
  c.globalAlpha=.9*fade
  c.beginPath();c.moveTo(start.x,start.y)
  c.quadraticCurveTo(mid.x,mid.y,tip.x,tip.y)
  c.quadraticCurveTo(mid.x,mid.y,end.x,end.y)
  c.quadraticCurveTo(near.x,near.y,start.x,start.y)
  c.closePath()
  c.lineJoin='round';c.lineWidth=2.35;c.strokeStyle='#2b141ccc';c.stroke()
  c.fillStyle='#ffe7b1';c.fill()
  c.restore()
}

// Dragging previews an action, never an impact. Keep the centre clear
// and sample the same world-space target selection used on release.
export function aimGuide(c:C,w:Stage,g:Run,a:number,action:string){
  const p=g.p,draw=action==='draw'
  const kit=action==='art0'?g.kits[0]:action==='art1'?g.kits[1]:undefined
  if(kit&&!kit.canCast)return
  const hue=kit?arts[kit.id].color:draw?'#ffc76a':'#fff2cd'
  const line=(points:P[],dashes=false,width=2)=>{
    c.beginPath()
    for(const q of points)c.lineTo(q.x,q.y)
    c.strokeStyle='#0c0b24aa';c.lineWidth=width+2;c.stroke()
    if(dashes)c.setLineDash([7,6])
    c.strokeStyle=hue;c.lineWidth=width+.54;c.stroke()
    if(dashes)c.setLineDash([])
  }
  const arc=(center:P,r:number,spread=PI,heading=a)=>{
    const points:P[]=[]
    for(let j=-20;j<=20;j++)points.push(w.project(at(center,heading+j*spread/20,r)))
    line(points,true,1.8)
  }
  const ray=(angle:number,r:number,small=false)=>{
    const from=w.screen(at(p,angle,59),34),tip=w.screen(at(p,angle,r),34)
    line([from,tip],true,small?1.1:1.8)
    c.save()
    c.translate(tip.x,tip.y);c.rotate(dir(from,tip))
    const scale=(small?.62:1)*Math.max(.88,tip.k)
    c.scale(scale,scale)
    c.beginPath();c.moveTo(12,0);c.lineTo(-12,-9);c.lineTo(-8,0);c.lineTo(-12,9);c.closePath()
    c.strokeStyle='#261123';c.lineWidth=3;c.stroke()
    c.fillStyle=hue;c.fill()
    c.restore()
  }
  c.save();c.lineCap='round';c.lineJoin='round'
  if(kit?.id===0){
    for(const off of fanOffsets(g.sealed))ray(a+off,flightRange,!!off)
  }else if(kit?.id===1||kit?.id===4){
    // Guard and afterimage act at the player. A long ranged arrow would
    // imply that the spell immediately strikes a distant enemy.
    arc(p,kit.id===1?81:67)
    const count=kit.id===1?1:kit.rank?4:3
    for(let j=0;j<count;j++){
      const tip=w.screen(at(p,a+(j-(count-1)/2)*.38,81),9)
      c.fillStyle=hue;star(c,tip.x,tip.y,10,.23,.68)
    }
  }else if(kit?.id===2){
    const center=at(p,a,frostDistance),point=w.project(center)
    arc(center,frostRadius(kit.rank))
    c.fillStyle='#9eddff13';c.fill()
    line([w.project(at(p,a,42)),point],true)
    c.fillStyle=hue;star(c,point.x,point.y,13,a,.61)
    if(g.sealed)arc(p,echoRadius)
  }else if(kit?.id===3){
    arc(p,stormRange,stormSpread)
    const route=lightningRoute(g,a,kit.rank)
    const path=route.map(enemy=>w.screen(enemy,34+enemy.lift))
    if(path.length){
      const lineStart=w.screen(p,34),angle=dir(lineStart,path[0])
      line([at(lineStart,angle,Math.min(43,dist(lineStart,path[0]))),...path],true)
      c.fillStyle=hue
      for(const [j,q]of path.entries()){
        glow(c,q.x,q.y,j?12:24,hue,.68)
        star(c,q.x,q.y,j?10:17,.7)
      }
    }else ray(a,stormRange)
  }else if(draw)ray(a,g.drawRange(g.charge)+g.drawStep(g.charge))
  else{
    const combo=g.slideReady||g.time-g.lastStrike>1.05?0:g.combo
    const spin=combo===2&&!g.followup
    const radius=(range[combo]+(spin&&g.buildSpinReady?builds[0].ranks[g.levels[16]-1]:0))*g.reach
    if(!g.followup)arc(p,radius,spin?PI:1.18)
    ray(a,radius)
  }
  c.restore()
}

// A supply crate has a physical capture radius. Its perimeter also shows the hold time.
function crate(c:C,x:number,y:number,k:number,portion:number,age:number){
  c.save();c.translate(x,y);c.scale(k,k)
  c.strokeStyle='#ff9717';c.lineWidth=2;c.setLineDash([10,8])
  c.lineDashOffset=-age*17
  c.beginPath();c.ellipse(0,0,98,51,0,0,TAU);c.stroke()
  c.setLineDash([]);c.strokeStyle='#fff5b6';c.lineWidth=6
  c.beginPath();c.ellipse(0,0,96,50,0,-PI*.5,TAU*portion-PI*.5);c.stroke()
  glow(c,0,0,117,'#ff6508',.53,43)
  const fly=(1-clamp(age))**2*660
  if(age<1){
    c.translate(0,-fly)
    const arc=sin(age*13)*.12
    c.rotate(arc);c.strokeStyle='#2a141d';c.lineWidth=2
    c.beginPath();c.moveTo(-22,-39);c.lineTo(-64,-132);c.lineTo(64,-132);c.lineTo(22,-39);c.stroke()
    c.fillStyle='#fb6616';c.beginPath();c.ellipse(0,-132,68,44,0,PI,TAU);c.fill()
    c.fillStyle='#ffda95';c.beginPath();c.ellipse(0,-132,29,44,0,PI,TAU);c.fill()
  }
  glow(c,0,-66,37,AMBER,.8,133)
  c.drawImage(art.parts,0,576,192,192,-46,-67,92,79)
  const y1=-69+sin(age*5)*6
  c.lineWidth=4;c.strokeStyle='#fff5a2';c.beginPath()
  c.moveTo(-11,y1-7);c.lineTo(0,y1+1);c.lineTo(11,y1-7);c.stroke()
  c.restore()
}
function towline(c:C,w:Stage,a:P,b:P,clock:number){
  const start=w.screen(a,21),end=w.screen(b,13)
  const k=(start.k+end.k)*.5
  const dx=end.x-start.x,dy=end.y-start.y
  const angle=Math.atan2(dy,dx),x=start.x+dx*.54,y=start.y+dy*.54
  c.save()
  c.beginPath();c.moveTo(start.x,start.y);c.lineTo(end.x,end.y)
  c.lineWidth=8*k;c.strokeStyle='#081828';c.stroke()
  c.lineWidth=4.4*k;c.strokeStyle='#1299b1';c.stroke()
  c.lineWidth=2.6*k;c.setLineDash([10*k,12*k]);c.lineDashOffset=clock*72*k
  c.strokeStyle='#c6ffff';c.stroke()
  c.setLineDash([])
  c.translate(x,y);c.rotate(angle)
  glow(c,0,0,38*k,ICE,.65)
  c.strokeStyle=ICE;c.fillStyle='#072236';c.lineWidth=2*k
  c.rotate(PI*.25);c.fillRect(-10*k,-10*k,20*k,20*k);c.strokeRect(-10*k,-10*k,20*k,20*k)
  c.rotate(-PI*.25)
  c.strokeStyle='#fbffff';c.lineWidth=2.4*k
  for(const side of [-1,1]){
    const p=k*(17+3*sin(clock*9))*side
    c.beginPath();c.moveTo(-6*k,p+side*6*k);c.lineTo(0,p);c.lineTo(6*k,p+side*6*k);c.stroke()
  }
  c.fillStyle='#edffff';star(c,0,0,8*k,.3,.62)
  c.restore()
}
function pointer(c:C,at:P,w:number,color:string,text:string){
  const pad=56
  const x=clamp(at.x,pad,w-pad)
  const y=clamp(at.y,w<650?166:x<275||x>w-165?193:137,w<650?510:x>w*.61?466:552)
  if(x===at.x&&y===at.y)return
  c.save();c.translate(x,y)
  c.fillStyle='#0d101ae8';c.strokeStyle=color;c.lineWidth=1.6
  c.beginPath();c.moveTo(0,-23);c.lineTo(23,0);c.lineTo(0,23);c.lineTo(-23,0);c.closePath();c.fill();c.stroke()
  c.font='bold 14px sans-serif';c.textAlign='center';c.fillStyle=color;c.fillText(text,0,5)
  c.rotate(Math.atan2(at.y-y,at.x-x))
  c.beginPath();c.moveTo(36,0);c.lineTo(26,-7);c.lineTo(26,7);c.fill();c.restore()
}
function blade(c:C,x:number,y:number,k:number,t:number,powered:boolean){
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(t*9.7)
  glow(c,0,0,29,powered?ICE:AMBER,.49)
  c.drawImage(art.parts,0,192,192,192,-22,-22,44,44)
  c.fillStyle=powered?ICE:'#ffba45'
  star(c,0,0,7,0)
  c.restore()
}
function pacts(c:C,w:Stage,g:Run){
  const now=g.time
  for(const fx of g.wakes){
    if(fx.age<0)continue
    const moon=fx.type==='moon',a=w.screen(fx.a,moon?27:5),b=w.screen(fx.b,moon?27:5)
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),k=(a.k+b.k)*.5
    const t=fx.age
    c.save()
    c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx))
    if(moon){
      const span=63*k*(.71+.29*Math.abs(sin(Math.atan2(fx.b.y-fx.a.y,fx.b.x-fx.a.x))))
      const at=len*clamp(t/.084),fade=clamp((.38-t)/.28)
      const flow=c.createLinearGradient(0,0,len,0)
      flow.addColorStop(0,'#37eaff08');flow.addColorStop(.7,'#17c4f65e');flow.addColorStop(1,'#6af8ff52')
      c.globalAlpha=fade;c.fillStyle=flow
      c.beginPath();c.moveTo(0,-3);c.lineTo(at,-span*.78)
      c.lineTo(at,span*.78);c.lineTo(0,3);c.fill()
      c.strokeStyle='#a6f9ff';c.lineWidth=2.5
      for(const side of [-1,1]){
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(at*.49,side*span*.15,at,side*span*.58);c.stroke()
      }
      for(let j=0;j<3;j++){
        c.fillStyle=['#098ad7','#58f7ff','#f1fffb'][j]
        const d=at-26*k*j-7*t
        c.beginPath();c.moveTo(d-span*.81,-span)
        c.quadraticCurveTo(d+span*.81,0,d-span*.81,span)
        c.quadraticCurveTo(d+span*(.2+j*.2),0,d-span*.81,-span);c.fill()
      }
      c.fillStyle='#fffbee';star(c,at,0,11*k,now)
    }else{
      const pulse=t<.96?1-(t%.32)/.32:0
      c.globalAlpha=clamp((1.04-t)/.31)
      c.lineCap='round'
      for(const [color,size] of [['#b8322e43',66],['#ff6e344c',33],['#ff9651',4]] as const){
        c.strokeStyle=color;c.lineWidth=size*k*(.64+.36*pulse)
        c.beginPath();c.moveTo(0,0);c.lineTo(len,0);c.stroke()
      }
      for(let j=0;j<19;j++){
        const u=(j*.5317+now*.015)%1,r=(j%2?1:-1)*(3+(j%5)*3)*k
        c.fillStyle=j%3?'#fff0ad':'#ff8932'
        c.beginPath();c.moveTo(len*u,r);c.lineTo(len*u-21*k,r*.81);c.lineTo(len*u-6*k,r*(1.4+pulse));c.fill()
      }
    }
    c.restore()
  }
  const moon=g.levels[19],left=g.mirrorLeft
  if(!moon&&!left)return
  const p=w.screen(g.p,27)
  c.save();c.translate(p.x,p.y);c.scale(p.k,p.k)
  if(left>0){
    c.globalAlpha=clamp(left*4)
    c.lineWidth=2.2;c.strokeStyle='#dfb6ff';c.fillStyle='#cda9ff25'
    c.beginPath();c.ellipse(0,0,46,49,.22,.28,TAU-.36);c.stroke();c.fill()
    for(let j=0;j<5;j++){
      const a=now*1.45+j*TAU/5,tx=cos(a),ty=sin(a)
      const x=tx*48,y=ty*47
      c.save();c.translate(x,y);c.rotate(a)
      c.fillStyle='#592883cc';c.strokeStyle=j%2?'#c195ff':'#ecdcff';c.lineWidth=1.65
      c.beginPath();c.moveTo(-5,-5);c.lineTo(3,-10);c.lineTo(7,5);c.lineTo(-4,11);c.closePath()
      c.fill();c.stroke()
      c.fillStyle='#f8eeff';star(c,1,-1,4,-a,.52);c.restore()
    }
  }
  if(moon){
    const n=oathHits[moon-1]
    for(let j=0;j<n;j++){
      const x=(j-(n-1)*.5)*10,y=43
      if(g.moonHits===n-1&&j===n-1)glow(c,x,y,13,'#66fbff',.78)
      c.fillStyle=j<g.moonHits?'#9dffff':'#123540'
      c.strokeStyle=j<g.moonHits?'#005c78':'#78b3c7';c.lineWidth=1.3
      c.beginPath();c.moveTo(x-4,y);c.lineTo(x,y-3);c.lineTo(x+4,y);c.lineTo(x,y+3);c.closePath()
      c.fill();c.stroke()
    }
  }
  c.restore()
}
// Bake three cuts of the salvage gem once. The number, attraction radius
// and timing of real pickups are independent of the display density.
let gems:HTMLCanvasElement|undefined
function gemSheet(){
  const buf=document.createElement('canvas'),ctx=buf.getContext('2d')!
  buf.width=buf.height=3*40
  for(const [i,hue]of ['#71ffc9','#66e7ff',AMBER].entries())for(let j=0;j<3;j++){
    const x=20+40*j,y=20+40*i,d=i===2?6:5
    glow(ctx,x,y,19,hue,.45)
    ctx.save();ctx.translate(x,y);ctx.rotate(PI/4+.13*(j-1))
    ctx.fillStyle='#0e2b39';ctx.fillRect(-d-1,-d-1,2*d+2,2*d+2)
    ctx.fillStyle=hue;ctx.fillRect(-d,-d,2*d,2*d)
    ctx.fillStyle=i===2?'#b34b26':'#0f696a';ctx.fillRect(0,0,d,d)
    ctx.fillStyle='#fffde1';ctx.fillRect(-d,-d,d,d)
    ctx.restore()
  }
  return buf
}
export function equipment(c:C,w:Stage,g:Run){
  const t=g.time
  c.save()
  if(g.oathCount)pacts(c,w,g)
  if(g.buildSpinReady&&g.p.action!=='split'){
    const foot=w.project(g.p),tip=w.current.tip!
    const x=foot.x+tip[0]*bodySize*foot.k,y=foot.y+tip[1]*bodySize*foot.k
    glow(c,x,y,31,'#ff2e55',.63)
    for(let i=0;i<3;i++){
      const a=t*6+i*TAU/3
      c.fillStyle=i?'#ff5063':'#ffefd2'
      star(c,x+cos(a)*13,y+sin(a)*7,5.5,a,.73)
    }
  }
  const crowd=clamp((g.scrap.length-25)/48)
  for(const s of g.scrap){
    const up=Math.max(0,1-s.time*2.42)
    const p=w.screen(s,6+sin(s.time*5)*2+41*sin(up*PI))
    if(p.x< -25||p.x>w.width+25||p.y<0||p.y>732)continue
    const fade=crowd*(s.pull?.28:1)*(1-up),r=20*p.k*(1-.32*fade)
    c.globalAlpha=1-.22*fade
    const frame=Math.round(1+sin(s.time*3))
    c.drawImage(gems??=gemSheet(),40*frame,40*Math.min(2,s.value-1),40,40,p.x-r,p.y-r,2*r,2*r)
  }
  c.globalAlpha=1
  // Keep distant supply markers from stacking over the health panel.
  let nearest,shortest=Infinity
  for(const s of g.caches){
    const o=w.project(s),d=dist(s,g.p)
    if(s.guard?.mooring&&s.guard.hp>0&&s.guard.spawn>=.19&&dist(s,g.p)<890) towline(c,w,s.guard,s,t)
    if(o.x> -103&&o.x<w.width+103&&o.y<956&&o.y> -72)crate(c,o.x,o.y,o.k,s.capture/.68,s.t)
    if(d<shortest){nearest=s;shortest=d}
  }
  if(nearest&&!g.boss)pointer(c,w.screen(nearest,26),w.width,AMBER,'箱')
  for(let i=0;i<g.saws.length;i++){
    const pos=g.saws[i],q=w.screen(pos,67)
    const a=dir(g.p,pos)
    c.strokeStyle=g.paired(0)?'#7bf6ffcc':'#ff842572';c.lineWidth=2.45
    c.beginPath()
    for(let n=0;n<10;n++){
      const o=w.screen(at(g.p,a-.061*n,119),67)
      c.lineTo(o.x,o.y)
    }
    c.stroke()
    blade(c,q.x,q.y,q.k,t,g.paired(0))
  }
  for(const r of g.rockets){
    const h=Math.min(148,dist(r,r.e)*.38)*clamp(r.age*8)+26,p=w.screen(r,h)
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(sin(r.angle)*.52+.3,cos(r.angle)))
    glow(c,-18,0,56,'#ff610b',.84,17)
    c.fillStyle='#ff650b';c.beginPath();c.moveTo(-65,0);c.lineTo(-1,-4);c.lineTo(-1,4);c.fill()
    c.fillStyle='#ffed94';c.fillRect(-26,-2,25,4)
    c.fillStyle='#241422';c.fillRect(-10,-5,21,10);c.fillStyle='#e3d8c7';c.fillRect(-8,-4,16,7)
    c.fillStyle='#ff5515';c.fillRect(3,-4,6,8);c.restore()
  }
  if(g.levels[13]){
    const pt=w.screen(g.buddy,113+sin(t*6)*6)
    glow(c,pt.x,pt.y,33,'#bc23e6',.57)
    c.save()
    c.drawImage(art.parts,192,576,192,192,pt.x-26,pt.y-26,52,52)
    c.restore()
  }
  for(const e of g.foes){
    if(e.hp<=0||e.spawn<.17)continue
    if(e.kind===13&&e.stun<=0&&e.wind<=0){
      const atShield=w.screen(e,44)
      if(atShield.x< -120||atShield.x>w.width+120||atShield.y< -90||atShield.y>830)continue
      c.beginPath()
      for(let j=-7;j<=7;j++){
        const q=w.screen(at(e,e.angle+j*.16,57),44)
        c.lineTo(q.x,q.y)
      }
      c.strokeStyle='#40232b';c.lineWidth=4.2*atShield.k;c.stroke()
      c.strokeStyle='#ffb352';c.lineWidth=2.4*atShield.k;c.stroke()
    }
    if(e.kind===7)pointer(c,w.screen(e,85),w.width,'#ef9df7','渊')
    if(e.kind===4){
      const pt=w.screen(e,e.changed?107:123)
      pointer(c,pt,w.width,PINK,'危')
      if(g.exposed>0){
        glow(c,pt.x,pt.y,76,'#ff790b',.61)
        c.fillStyle='#fffabc';star(c,pt.x,pt.y,20+t%1*4,t)
      }else{
        c.strokeStyle='#ffa53a';c.lineWidth=3.9
        for(let j=0;j<g.plates;j++){
          c.beginPath();c.ellipse(pt.x,pt.y,62*pt.k,62*pt.k,0,TAU*j/3+t,TAU*(j+.82)/3+t);c.stroke()
        }
      }
    }else if(e.hp<e.max&&(e.kind===3||e.kind===7||e.kind===9||e.kind===13||e.max>e.hp*1.7)){
      const pt=w.screen(e,[57,75,88,115,190,91,67,147,77,99,84,51,107,124,103][e.kind]+e.lift)
      const r=(e.kind===7?42:e.kind===3||e.kind===9||e.kind===13?23:14)*pt.k
      c.fillStyle='#130d1c';c.fillRect(pt.x-r-1,pt.y-1,2*r+2,5)
      c.fillStyle=e.slow>0?ICE:'#ff5551';c.fillRect(pt.x-r,pt.y,r*2*e.hp/e.max,3)
    }
  }
  c.restore()
}
