import type {Stage} from './stage.ts'
import type {Run} from './run.ts'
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
  const x=clamp(at.x,pad,w-pad),y=clamp(at.y,127,594)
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
export function equipment(c:C,w:Stage,g:Run){
  const t=g.time
  c.save()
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
  for(const s of g.scrap){
    const up=Math.max(0,1-s.time*2.42)
    const p=w.screen(s,6+sin(s.time*5)*2+41*sin(up*PI))
    if(p.x< -25||p.x>w.width+25||p.y<0||p.y>732)continue
    const col=s.value>2?AMBER:s.value>1?'#66e7ff':'#71ffc9'
    glow(c,p.x,p.y,17*p.k,col,.39)
    const d=(s.value>2?6:4.85)*p.k
    c.save();c.translate(p.x|0,p.y|0);c.rotate(.785+.14*sin(s.time*3))
    c.fillStyle='#0e2b39';c.fillRect(-d-1,-d-1,2*d+2,2*d+2)
    c.fillStyle=col;c.fillRect(-d,-d,2*d,2*d);c.fillStyle='#0f696a';c.fillRect(0,0,d,d)
    c.fillStyle='#fffde1';c.fillRect(-d,-d,d,d)
    c.restore()
  }
  for(const s of g.caches){
    const o=w.project(s)
    if(s.guard?.mooring&&s.guard.hp>0&&s.guard.spawn>=.19&&dist(s,g.p)<890) towline(c,w,s.guard,s,t)
    if(o.x> -103&&o.x<w.width+103&&o.y<956&&o.y> -72)crate(c,o.x,o.y,o.k,s.capture/.68,s.t)
    pointer(c,w.screen(s,26),w.width,AMBER,'箱')
  }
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
    }else if(e.hp<e.max&&(e.kind===3||e.kind===7||e.kind===9||e.max>e.hp*1.7)){
      const pt=w.screen(e,[57,75,88,115,190,91,67,147,77,99][e.kind]+e.lift)
      const r=(e.kind===7?42:e.kind===3||e.kind===9?23:14)*pt.k
      c.fillStyle='#130d1c';c.fillRect(pt.x-r-1,pt.y-1,2*r+2,5)
      c.fillStyle=e.slow>0?ICE:'#ff5551';c.fillRect(pt.x-r,pt.y,r*2*e.hp/e.max,3)
    }
  }
  c.restore()
}
