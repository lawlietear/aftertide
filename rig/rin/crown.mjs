// A solid head calibrated against source/rin-side/standing.png.
// The cheek, brow, iris strips and bangs share one turning skull.
import {Mesh,parts,colors as c,TAU,add,Y,loft,rod,ball,sweep,ribbon,bezier} from './geometry.mjs'
const face=[
  [15,-1,21,20,c.peach],[5,0,21,20,c.peach],[-3,.4,20.45,18.9,c.blush],
  [-6,1.2,19.56,18.3,c.porcelain],[-13.6,2.4,18.23,16.7,c.porcelain],
  [-16.8,3.3,17.75,15.4,c.porcelain],[-20,5.6,13.96,13.05,c.porcelain],
  [-23,9.6,8.4,9.6,c.porcelain],[-24.9,12.6,4.12,5,c.blush],[-25.15,13.95,1.5,2,c.blush]
]
function features(m,side,blink){
  const at=(angle,h,d=.35)=>{
    const j=Math.max(1,face.findIndex(r=>r[0]<=h)),a=face[j-1],b=face[j],t=(a[0]-h)/(a[0]-b[0])
    const sample=i=>a[i]+(b[i]-a[i])*t
    const x=(sample(2)+d)*Math.cos(angle),z=(sample(3)+d)*Math.sin(angle)
    return [sample(1)+x,h,z*side]
  }
  function curved(p,q,y0,y1,col,steps=9){
    const arc=atY=>Array.from({length:steps+1},(_,j)=>{
      const t=j/steps
      return at(p+(q-p)*t,typeof atY==='number'?atY:atY(t),.47)
    })
    ribbon(m,arc(y0),arc(y1),col)
  }
  const u=blink===0?1:blink===1?.52:0
  const top=t=>-5.68+.61*Math.sin(t*Math.PI)+.14*t-(1-u)*(4.98+.87*Math.sin(t*Math.PI))
  m.part=parts.eye
  curved(.22,.98,t=>-2.74+.46*t,t=>-3.42+.58*t,c.rose)
  if(u>0){
    curved(.245,1.026,top,t=>top(t)-(5.72+1.41*Math.sin(Math.PI*t))*u,c.edge)
    const iris=(p,q,from,to,col,z)=>{
      const arc=h=>Array.from({length:11},(_,j)=>{
        const angle=p+(q-p)*j/10,t=(angle-.32)/.566
        return at(angle,top(t)-u*h*(.75+.25*Math.sin(t*Math.PI)),z)
      })
      ribbon(m,arc(from),arc(to),col)
    }
    iris(.34,.977,0,8.57,c.pupil,.79)
    iris(.40,.921,.6,7.97,c.irisTop,.92)
    iris(.438,.896,3.89,8.11,c.amber,1.12)
    iris(.498,.756,1.4,5.72,c.pupil,1.34)
    if(!blink){
      iris(.503,.76,6.52,8.48,c.gold,1.32)
      const p=at(.51,-7.72,1.71)
      ball(m,p,.86,.89,.86,c.edge,7)
    }
  }
  const lash=(atY)=>Array.from({length:17},(_,j)=>{
    const t=j/16
    return at(.19+.92*t,atY(t),1.52)
  })
  ribbon(m,lash(t=>top(t)+.94+.76*t),lash(t=>top(t)-1.02-.83*t),c.pupil)
  ribbon(m,[at(.89,top(.95)+1.42,1.57),at(1.19,top(1)+2.11,1.44)],
    [at(.89,top(.95)-1.86,1.57),at(1.19,top(1)+1.85,1.44)],c.pupil)
  if(!blink)curved(.8,1.008,t=>-14.8-.78*t,t=>-15.84-.56*t,0xffc5ba)
}
function camellia(m,s){
  const o=[-8.3,6.87,22.85*s]
  // Two crossed pins seat at a single tie behind the crown.
  // The bands follow the skull, rather than passing through the hair.
  m.part=parts.pins
  const band=bezier([-8,5.26,23.82*s],[-17.3,4.5,21.47*s],[-25.7,2,13.47*s],[-25.65,2,0],9)
  sweep(m,band,[2.17,2.2,2.31,2.2,2.16,2.08,1.95,1.96,2,2],[1.68,1.52,1.42,1.37,1.31,1.27,1.23,1.27,1.4,1.7],c.ruby,7)
  const y=s===1?8.42:-12.47
  const strand=bezier([-14,2,1*s],[-22,2,2*s],[-32,y*.56+.32,6.2*s],[-40+(s>0?1:-1),y,9.2*s],7)
  sweep(m,strand,[2.6,3.15,3,2.86,2.4,2.13,1.56,.3],[1.4,1.51,1.45,1.43,1.17,.95,.96,.48],c.red,7)
  if(s===1){
    ball(m,[-27,2.54,0],3.13,3.63,3.44,c.rubyShade,9)
    ball(m,[-29.35,2.63,0],1.94,2.53,2.41,c.gold,8)
  }
  m.part=parts.ornament
  for(let i=0;i<6;i++){
    const a=i*TAU/6,dir=[Math.cos(a),Math.sin(a),0]
    const p=add(o,dir,7.24)
    ball(m,p,5.18,5.13,2.38,c.rubyShade,10)
    ball(m,add(add(p,[0,0,1.01*s]),Y,.63),4.42,4.36,2.06,i===1||i===2?c.red:c.ruby,10)
  }
  for(let j=0;j<6;j++){
    const a=(j+.5)*TAU/6
    const p=r=>add(o,[r*Math.cos(a),r*Math.sin(a),3.27*s])
    rod(m,p(2.7),p(9.3),.59,.51,c.rubyShade,5)
  }
  const center=add(o,[0,.18,3*s])
  ball(m,center,3.53,3.54,1.86,c.gold)
  ball(m,add(center,[-.72,1.14,1.71*s]),1.22,1.02,.41,c.goldEdge)
}
export function makeHead(blink=0){
  const m=new Mesh()
  m.part=parts.head
  loft(m,[0,0,0],face,30)
  m.part=parts.nose
  ball(m,[20.6,-14.2,0],1.6,1.6,1.8,c.porcelain)
  for(const s of [1,-1])rod(m,[20.23,-20.5,0],[20.01,-20.14,2.71*s],.51,.49,c.lip)
  for(const side of [1,-1])features(m,side,blink)
  m.part=parts.head
  loft(m,[0,0,0],[[25.72,-5,5,6,c.white],[24.36,-4,11,12.5,c.white],[21.47,-2,16.3,16.99,c.white],
    [17.16,-.37,20.96,21.12,c.white],[11.5,.2,23.34,22.86,c.white],[5.4,.4,24.94,23.64,c.white],
    [2.14,.62,24.71,23.25,c.white]],28)
  // A sloping hairline across the forehead. The peaks clear the pupils.
  const roots=[],fringe=[],ends=[],tips=[]
  for(let j=0;j<61;j++){
    const a=TAU*j/60,q=Math.cos(a),z=Math.sin(a)
    const h=q>.42?.55-3.91*(.5+.5*Math.cos(8*a+.49))-.65*Math.sin(3*a):-8.3+q*13
    roots.push(m.vertex([.62+24.71*q,2.21,23.25*z]))
    fringe.push(m.vertex([.31+24.27*q,h,22.94*z]))
    tips.push(m.vertex([23.49*q,h-1.55,22.26*z]))
    ends.push(m.vertex([20.8*q,h-.51,20.55*z]))
  }
  m.part=parts.fringe
  m.join(roots,fringe,c.white,false);m.join(fringe,tips,c.pearl,false);m.join(tips,ends,c.lilac,false)
  for(const s of [-1,1]){
    m.part=parts.head
    ball(m,[-3.72,-10.14,17.45*s],4.13,5.83,2.89,c.porcelain)
    m.part=parts.fringe
    // A swept temple lock with a shaded border and a long pointed end.
    const hair=bezier([11,9,19.28*s],[7.4,1.7,21*s],[.83,-16.6,18.68*s],[6.11,-25.67,13.11*s],10)
    sweep(m,hair,[5.04,6.2,6.5,6.7,6.1,5.7,5.5,4.34,3.16,1.96,.31],[4,4,4,4,4,3.86,3.3,2.98,2.06,1.16,.3],c.white,11)
    const accent=bezier([11.15,-1,21.3*s],[8.42,-6.4,22.91*s],[10.6,-18,19.77*s],[6.4,-25.98,13.31*s],9)
    sweep(m,accent,[.08,.48,.7,.94,1.15,1.38,1.26,1.34,1,.29],[.13,.8,1,1.2,1.44,1.63,1.9,1.6,1.03,.17],c.lilac,6)
    const fold=bezier([16,12.41,16*s],[17.16,4.31,19.61*s],[11.34,-4.7,18.4*s],[7.45,-12.1,17.21*s],8)
    sweep(m,fold,[.22,.82,.95,1.24,1.29,1.42,1.1,.87,.24],[.33,.53,.98,1.07,1.34,1.1,1.03,.53,.22],c.lilac,6)
    const bang=bezier([17,16,7.13*s],[21.68,9.67,9.93*s],[21.37,4.61,12.22*s],[24.67,-3.16,5.5*s],7)
    sweep(m,bang,[1,3,3.01,2.67,2.31,2,1.01,.3],[1.5,2.4,3.11,2.73,1.94,1.56,1.12,.31],c.white,8)
    const fringe=bezier([16.82,15.71,4*s],[24.41,9.8,5.24*s],[25.42,5.16,6.6*s],[22.89,-2.7,3.23*s],7)
    sweep(m,fringe,[2.1,3,2.63,2.3,1.5,.93,.68,.31],[1.9,2.53,2.8,2.62,2.15,1.9,1.63,.16],c.pearl,7)
    ball(m,[16.75,11.3,16.26*s],1.37,1.64,1.58,c.light,6)
    ball(m,[18.62,13.5,12.81*s],.69,.98,.91,c.light,6)
    const lock=bezier([-11,6,14*s],[-20,-7,16*s],[-18,-19,14*s],[-31,-18,9*s],7)
    sweep(m,lock,[7,8,7,7,5.4,3.6,1.86,.28],[5,6,6,6,5,3,2,.4],c.pearl,8)
    camellia(m,s)
  }
  return m
}
export function pendants(m,p,angle){
  m.part=parts.drop
  for(const s of [1,-1]){
    const from=add(p,[-9.6,-3.7,24.91*s])
    const down=[Math.sin(angle),-Math.cos(angle),0]
    const at=t=>add(from,down,t)
    rod(m,from,at(12.8),.72,.69,c.gold,7)
    ball(m,at(3.9),1,1,1,c.brass,7)
    const d=at(14)
    ball(m,d,2.77,4.22,2.18,c.brass,8)
    ball(m,add(d,[0,.34,.64*s]),2.49,3.73,2,c.gold,8)
    rod(m,add(d,[-.6,1.76,2.53*s]),add(d,[-.6,-.7,2.53*s]),.69,.54,c.goldEdge,6)
  }
}
