import {Mesh,parts,colors as c,rad,TAU,Z,normal,frame,scale,add,sub,mag,lerp,cross,clamp,smooth,mix,ring,cap,loft,sweep,rod,ball,ribbon} from './geometry.mjs'
const atAngle=angle=>[Math.cos(angle),Math.sin(angle),0]

// Blend the ink ramps through a turn. Avoid swapping the lit and
// shaded limb colours across a single pixel of the front/back bearing.
function tint(a,b,t){
  if(t===0)return a
  if(t===1)return b
  const channel=n=>Math.round(mix((a>>n)&255,(b>>n)&255,t))<<n
  return channel(0)|channel(8)|channel(16)
}
function leg(m,limb,j,far,plain){
  const {start:a,knee:b,end:d,axis,up,shoe,lateral}=limb
  const skin=tint(c.porcelain,c.peach,far),shadow=tint(c.peach,c.rose,far)
  m.part=parts.leg+j
  m.bind?.('thigh'+j)
  const thigh=frame(a,b),shin=frame(b,d)
  const [u,F,S]=thigh
  loft(m,a,[
    [-4,0,9.1,8.3,c.shade],[9,0,10.8,9.31,c.shade],[18.2,0,11.5,9.5,plain?skin:shadow],
    [23,0,11.1,9.45,skin],[30,.1,9.7,8.6,skin],
    [41,.58,8.26,7.33,skin],[47,0,7.32,6.92,skin]
  ],13,u,F,S)
  m.bind?.('shin'+j)
  ball(m,b,7.56,7.54,6.93,skin,10)
  const [v,f,s]=shin
  loft(m,b,[
    [-1,0,6.73,6.51,skin],[7,.35,6.94,6.81,skin],[17,1.04,7.52,7.01,skin],
    [22,1.46,7.18,6.87,skin],[32,1.02,5.94,5.95,skin],[43,.25,4.81,5,skin],
    [48,0,4.76,4.72,skin]
  ],13,v,f,s)
  ball(m,d,4.78,5.25,4.78,skin,9)
  // Two continuous red ribbons around the ankle. The sole itself
  // rotates about the ankle so that heel and toe are always resolvable.
  for(const sign of [-1,1]){
    const path=[[],[]]
    for(let k=0;k<=16;k++){
      const t=k/16,q=TAU*t
      for(let i=0;i<2;i++){
        const h=41.95+sign*3.97*Math.cos(q)+2.73*i
        const r=5.68-.132*(h-39)
        path[i].push(add(add(add(b,v,h),f,r*Math.cos(q)),s,(r+.18)*Math.sin(q)))
      }
    }
    ribbon(m,...path,tint(c.red,c.ruby,far))
  }
  m.part=parts.shoe+j
  m.bind?.('shoe'+j)
  loft(m,d,[[-.3,0,4.8,4.47,skin],[-3.8,.8,5.91,4.72,skin],
    [-6.1,2.32,7.1,4.95,skin],[-9,3.9,8.82,5.14,skin]],12,up,axis,lateral)
  const color=tint(c.sole,c.wine,far)
  loft(m,d,[[-4.75,-2.5,3.34,4.47,color],[-6.9,-.41,5.51,5.62,color],
    [-8.67,5.86,11.32,6.65,color],[-11.63,5.97,11.29,6.59,c.line],
    [-12.69,6,11.01,6.07,c.line]],14,up,axis,lateral)
  ball(m,shoe(12.56,-8.41),4.71,3.32,6.54,tint(c.rubyShade,c.sole,far),11,up,axis,lateral)
}

function tunic(m,b){
  const {f,waist:w,neck,head}=b
  m.part=parts.neck
  m.bind?.('neck')
  rod(m,add(neck,[-1,-5.2,0]),add(head,[-1,-13,0]),6.98,7.62,c.peach,11)
  const twist=Math.asin(clamp(f.twist/16.25,-.95,.95))
  const dir=atAngle(-f.chest*rad)
  const up=[-dir[1],dir[0],0]
  const F=add(scale(dir,Math.cos(twist)),Z,-Math.sin(twist))
  const S=add(scale(dir,Math.sin(twist)),Z,Math.cos(twist))
  m.part=parts.jacket
  m.bind?.('ribcage')
  const rings=[[0,0,10.8,13.56],[5,.9,11,13.99],[12,1.6,13.2,15.11],
    [18,2.45,14.44,16.71],[24,.8,13.2,18.76],[29,-.2,12.85,17.6],
    [32,-1.2,10.44,14.8],[35,-1,8.2,10.1]]
  let last
  const belt=atAngle(-.69*f.lower*rad)
  for(const [h,x,r,z]of rings){
    // The hem belongs to the belt. With a deep lean the lower part of
    // the jacket folds at the waist instead of piercing a raised thigh.
    const weight=clamp(h/18)
    const fore=lerp(belt,F,weight),side=lerp(Z,S,weight)
    m.bind?.('ribcage','waist',weight)
    const frame=add(add(w,up,h),fore,x)
    const row=ring(m,frame,scale(fore,r),scale(side,z),24)
    if(last)m.join(last,row,(i,n)=>{
      const t=(i+.5)/n,wrap=Math.min(t,1-t)
      if(wrap<(h>27?.12:.085))return c.velvet
      if(wrap>.462)return c.cuff
      return t>.5?c.cuff:c.sleeve
    })
    else cap(m,row,frame,c.velvet)
    last=row
  }
  // The short jacket lifts along the collarbones as the arms go up.
  // Form a continuous sleeve cap even with both hands above the crown.
  for(const [i,j] of [[b.near,1],[b.far,-1]]){
    const fixed=add(add(w,up,25.2),S,10.6*j)
    const delta=mag(sub(i.start,fixed))
    if(delta<7.2&&!m.bind)continue
    m.bind?.(j>0?'shoulder0':'shoulder1')
    const join=lerp(i.start,i.elbow,.09)
    const tone=j>0?c.sleeve:c.cuff
    rod(m,fixed,join,8.62,7.71,tone,11)
    ball(m,i.start,8.49,8.73,8.64,tone,10)
  }
  m.bind?.('collar')
  const collar=add(w,up,32.2)
  loft(m,collar,[[0,0,10.7,13.11,c.velvet],[4,0,9.41,10.4,c.velvet],
    [8,0,7.41,8.23]],16,up,dir,Z)
}
// Local support plane of each thigh. The hem may float away from
// this tangent, but a high step has to carry the cloth up with it.
function drape(leg){
  const {start,knee}=leg
  const dx=knee[0]-start[0],dy=knee[1]-start[1],dz=knee[2]-start[2]
  const horizontal=Math.hypot(dx,dz)
  if(horizontal<6)return ()=>-Infinity
  const x=dx/horizontal,z=dz/horizontal,grade=dy/horizontal
  const weight=smooth((horizontal-6)/8),slope=Math.sqrt(1+grade*grade)
  return p=>{
    const a=p[0]-start[0],b=p[2]-start[2]
    const v=a*x+b*z,across=Math.abs(a*z-b*x)
    const radius=13.8-2.14*smooth((v-24)/18)
    const height=v*grade+radius*Math.sqrt(Math.max(0,1-(across/13.5)**2))*slope
    return start[1]+mix(-60,height,weight*smooth((v+6)/13)*smooth((16-across)/5))
  }
}
function skirt(m,b,plain){
  const {f,hip,legs,waist}=b
  const front=atAngle(-f.lower*rad*.69),up=[-front[1],front[0],0]
  const belt=(x,y,z)=>add(add(add(waist,front,x),up,y),Z,z)
  m.part=parts.skirt
  if(plain){
    loft(m,hip,[[-10,0,12.75,18.3,c.navy],[4,0,13,18.88,c.navy],[20,0,12,15]],16,up,front,Z)
  }else{
    // A flared shell. A raised thigh changes the position and height of
    // the front seam; the hem follows the delayed breeze at the back.
    const a=legs.map(l=>Math.atan2(l.knee[0]-l.start[0],l.start[1]-l.knee[1]))
    const lead=clamp((Math.max(...a)-.3)/1.13),aft=clamp((-Math.min(...a)-.28)/.85)
    const spread=Math.max(clamp((f.lower-12)/55)*.52+f.skirt*.48,lead*.63,aft*.83)
    const floor=legs.map(drape)
    const n=32,lower=[],upper=[]
    for(let j=0;j<n;j++){
      const phi=TAU*j/n,v=Math.cos(phi),z=Math.sin(phi),w=(1-v)*.5
      const reach=v>0?28+11.5*lead:31+17.5*spread
      const swing=f.cloth[Math.round(w*10)]+z*1.8*Math.sin(f.time*6-3*w)
      const y=mix(-21+34*lead,-26+31*spread,w)
        -(3+9*spread)*Math.sin(Math.PI*w)+(4+7*spread)*Math.sin(w*TAU)*Math.sin(w*Math.PI)
        +swing
      const flare=25.3+4*spread+1.79*Math.sin(5*phi-f.time)
      upper.push(belt(11.08*v,-.95,14.1*z))
      // Let the panel over the lowered leg hang down. The opposite
      // knee raises its own side rather than the entire skirt.
      const low=smooth((hip[1]-legs[z>0?0:1].knee[1]-2)/21)
      const hem=add(hip,[reach*v,Math.min(y,10.5+6*w-21*z*z*low),flare*z])
      hem[1]=Math.max(hem[1],floor[0](hem),floor[1](hem))
      lower.push(hem)
    }
    m.hem?.(lower)
    let last
    const levels=[0,.25,.55,.78,.862,.946,1]
    for(let k=0;k<levels.length;k++){
      const u=levels[k]
      const row=[]
      for(let j=0;j<n;j++){
        const a=TAU*j/n
        const p=lerp(upper[j],lower[j],u),round=Math.sin(u*Math.PI)
        p[0]+=round*Math.cos(a)*1.92
        p[2]+=round*Math.sin(a)*4.12
        p[1]+=round*1.33
        m.bind?.('panel'+j,'waist',u)
        row.push(m.vertex(p))
      }
      if(last)m.join(last,row,i=>{
        if(k===5)return c.red
        if(k===6)return c.shade
        if(i===4&&k<=2)return c.red
        return i>=16?c.shade:i===11||i===7?c.skirt:c.navy
      })
      last=row
    }
    m.part=parts.inner
    const lip=lower.map((p,j)=>{
      m.bind?.('panel'+j,'hip',.86)
      return m.vertex(lerp(add(p,[0,-4,0]),hip,.14))
    })
    m.join(last,lip,c.hem)
    m.bind?.('hip')
    cap(m,lip,add(hip,[0,-6,0]),c.hem)
    m.part=parts.pouch
    m.bind?.('waist')
    const bag=b.pouch
    // A short folded leather loop fixes the satchel to the waist even
    // when the flared side of the skirt falls away from it.
    const loop=[-1,1].map(s=>[belt(-7+3.6*s,1.42,12.3),belt(-7+3.6*s,1.21,16.25),belt(-7+3.6*s,-2.9,21.8)])
    ribbon(m,...loop,c.crease)
    loft(m,bag,[[8,0,6.42,2.77,c.leather],[6.5,0,8,4.1,c.bagEdge],
      [1,0,8.66,4.33,c.crease],[-.87,0,8.39,4.29,c.leather],
      [-6.86,0,7.84,3.71,c.leather],[-8.25,0,4.81,2.2]],12,up,front,Z)
  }
  m.part=parts.body
  m.bind?.('waist')
  loft(m,waist,[[3.48,0,12.1,14.84,c.ink],[1.93,0,12.33,15.14,c.velvet],
    [-2.8,0,12.88,15.35,c.line],[-3.6,0,12.72,15.39]],19,up,front,Z)
}

function arm(m,l,j,far){
  const {start,elbow,joint,wrist}=l
  const [u,x,z]=frame(start,elbow),[v,s,t]=frame(elbow,joint)
  const skin=tint(c.porcelain,c.peach,far),linen=tint(c.sleeve,c.cuff,far)
  m.part=parts.arm+j
  m.bind?.('elbow'+j)
  loft(m,elbow,[[-2,0,5.72,6,skin],[7,0,5.61,5.94,skin],[18,0,4.81,4.8,skin],
    [25.9,0,3.84,3.83]],11,v,s,t)
  m.part=parts.sleeve+j
  m.bind?.('shoulder'+j)
  loft(m,start,[[-8.21,0,3.2,3.6,linen],[-5,0,7.68,7.6,linen],[0,0,8.81,8.73,linen],
    [7.1,0,8.62,8.54,c.line],[8.05,0,9.3,9.21,c.velvet],[10.82,0,9.53,9.4,tint(c.red,c.ruby,far)],
    [14,0,9.5,9.45,c.velvet],[17.24,0,9.45,9.32,c.line],[18.35,0,8.55,8.51,linen],
    [21.47,0,8.94,8.9,linen],[26.61,0,10.61,10.3,linen],[31.21,0,9.88,10.05,linen],
    [35,0,7,7,c.cuff],[36,0,3.92,4]],13,u,x,z)
  m.bind?.('elbow'+j)
  loft(m,elbow,[[-2,0,7.9,7.86,c.cuff],[.9,0,8.51,8.27,linen],[4.9,0,7.67,7.67,c.seam],[6.52,0,6.08,6.56]],11,v,s,t)
  m.part=parts.glove+j
  rod(m,add(joint,v,-3),wrist,4.46,4.07,c.ink)
  ball(m,wrist,4.94,5.23,4.67,c.velvet,8)
}
function fingers(m,f,b){
  const {blade,far}=b
  m.part=parts.hand
  m.bind?.('hilt')
  for(let i=0;i<4;i++){
    const finger=d=>blade.at(-3.7+2.5*i,3.1,d)
    rod(m,finger(-1.6),finger(3.83),1.21,1.22,c.porcelain,7)
    ball(m,finger(3.81),1.19,1.7,1.33,c.blush,6)
  }
  m.part=parts.hand+1
  m.bind?.('empty_hand')
  if(f.bind>.68||f.action==='run'||f.action==='step'){
    ball(m,far.wrist,5.66,5.4,5.41,c.velvet,9)
    const dir=normal(sub(far.wrist,far.joint))
    ball(m,add(far.wrist,dir,3.74),4.34,4.12,4.31,c.blush,9)
  }else{
    const u=normal(sub(far.wrist,far.joint))
    const bend=f.action==='bank'?1.06*Math.sin(Math.PI*f.phase):0
    const dir=[u[0]*Math.cos(bend)-u[1]*Math.sin(bend),u[1]*Math.cos(bend)+u[0]*Math.sin(bend),u[2]]
    const perp=normal(cross(dir,Z)),open=f.action==='idle'||f.action==='brake'?.31:1
    for(let j=0;j<4;j++){
      const start=add(add(far.wrist,dir,3),perp,(j-1.5)*2.13)
      const tip=add(add(far.wrist,dir,[8.35,12.39,11,9][j]),perp,(j-1.5)*4*open-1.6*(1-open))
      const mid=add(lerp(start,tip,.62),perp,1.04)
      rod(m,start,mid,1.4,1.13,c.porcelain,6)
      rod(m,mid,tip,1.15,.7,c.porcelain,5)
    }
  }
}
function hair(m,b){
  const {hair:locks}=b
  m.part=parts.hair
  const taper=[7.8,8.5,9.6,10.45,11.35,12.3,12.75,13,13.2,13.1,12.5,12,11.2,10.8,9.8,8.6,7.2,5.62,4.1,2.2,.24]
  sweep(m,locks[0],taper,taper.map(x=>x*1.01),c.white,11,Z,'lockA')
  sweep(m,locks[1],taper.map(x=>x*.96),taper.map(x=>x*.96),c.lilac,10,Z,'lockB')
  m.part=parts.fly
  const fly=[4,4,4.1,3.6,3.2,3.12,2.7,2.28,2.05,1.88,1.85,1.89,1.85,1.75,1.54,1.51,1.42,1.24,.83,.56,.12]
  sweep(m,locks[2],fly,fly.map(x=>x*1.21),c.white,6,Z,'lockC')
}
function katana(m,b){
  const {blade}=b,{axis,cross:across,at}=blade
  m.part=parts.grip
  m.bind?.('hilt')
  rod(m,at(-25),at(12),2.88,2.72,c.iris,8)
  for(let j=-23;j<11;j+=4.33)rod(m,at(j),at(j+.98),3.04,2.97,c.velvet,7)
  m.part=parts.guard
  rod(m,at(9.94),at(14.2),8.29,8.33,c.brass,13)
  rod(m,at(10.86),at(13.41),8.46,8.49,c.gold,13)
  m.part=parts.blade
  let last
  const normalZ=normal(cross(axis,across))
  for(let i=0;i<=26;i++){
    m.bind?.(i===0?'edge_base':i===26?'edge_tip':'steel'+i)
    const t=i/26,p=blade.edge(t)
    const w=(2.78-.73*t)*(i===26?.084:i===25?.76:1)
    const next=ring(m,p,scale(across,w),scale(normalZ,w*.29),8)
    if(last)m.join(last,next,q=>q===0||q===7?c.steel:q>=2&&q<=5?c.frost:c.silver)
    last=next
  }
}
export function costume(b,yaw,view='full',m=new Mesh()){
  const plain=view==='body'
  const shade=(a,b)=>clamp(.5+1.71*Math.cos(yaw)+.024*Math.sin(yaw)*(a[0]-b[0]))
  const arms=shade(b.near.elbow,b.far.elbow),legs=shade(b.legs[0].knee,b.legs[1].knee)
  if(!plain)hair(m,b)
  leg(m,b.legs[1],1,legs,plain);leg(m,b.legs[0],0,1-legs,plain)
  tunic(m,b);skirt(m,b,plain)
  arm(m,b.near,0,1-arms);arm(m,b.far,1,arms)
  if(!plain)katana(m,b)
  fingers(m,b.f,b)
  return m
}
