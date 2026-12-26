// Local +X is forward, +Y is up. The solid lobes overlap their hinges.
import {V,point,s,c,loft,oval,wedge,box,tube,bone,turn,orient,ik,colors,ramps} from './mesh.mjs'

// The bake imports these pigments before the first software rasterizer is created.
const pigments={
  abyssIndigo:'10142f 202b53 374a7a 667aa2',
  abyssFlesh:'191734 3b2a62 635197 a385c3',
  abyssFringe:'102747 205269 389791 76e6b7',
  clawShell:'131021 25182e 462e56 79557f',
  clawCoral:'411126 84223e d34a53 ff9270',
  clawIvory:'584039 957248 e0b676 fff1b1',
  crownShell:'160c23 2b1639 432653 754385',
  crownMembrane:'291135 4c245a 794184 b073ab',
  crownVein:'371737 702b60 a8548b e38ca8'
}
for(const [key,shade] of Object.entries(pigments)){
  colors[key]=shade
  ramps[key]=shade.split(' ').map(rgb=>rgb.match(/../g).map(x=>parseInt(x,16)))
}

const sides=[-1,1],pi=Math.PI,deg=180/pi
const pulse=(t,style)=>style==='h'?c(4.2*t)*(1-t):s(t*pi)
const smooth=t=>t*t*(3-2*t)

function floor(root,clearance=.3){
  let base=Infinity
  root.updateMatrixWorld(true)
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    const p=mesh.geometry.attributes.position,e=mesh.matrixWorld.elements
    for(let i=0;i<p.count;i++)base=Math.min(base,e[1]*p.getX(i)+e[5]*p.getY(i)+e[9]*p.getZ(i)+e[13])
  })
  if(base<clearance){
    root.position.y+=clearance-base
    root.updateMatrixWorld(true)
  }
}

// Taper around each joint with an overlapping oval at the hinge. Sparse
// nodules keep the limbs readable at the atlas resolution.
function tendril(parent,name,anchor,lengths,widths,paint,light){
  let joint=parent
  return lengths.map((len,i)=>{
    const b=bone(joint,name+'_'+i,i?[0,-lengths[i-1],0]:anchor)
    const w=widths[i],next=widths[i+1]
    loft(b,paint[i%paint.length],[[-len-.35,next,next*.92],[-len*.52,(w+next)*.52,(w+next)*.46],[w*.55,w,w*.94]],9)
    if(i>0)oval(b,paint[(i-1)%paint.length],[0,-.1,0],[w,w,w*.92],null,8)
    if(light&&i<lengths.length-1){
      oval(b,light,[-w*.77,-len*.55,0],[w*.31,w*.64,w*.5],null,9)
      oval(b,'velvet',[-w*.91,-len*.55,0],[w*.18,w*.29,w*.21],null,8)
    }
    joint=b
    return b
  })
}

function tideEye(){
  const root=bone(null,'tide_eye'),bell=bone(root,'bell'),head=bone(bell,'gaze',[8,.5,1.9])
  turn(head,0,-36,0)
  loft(bell,'abyssIndigo',[[-7,10,11,-1],[-4,18,18,-2],[.8,21,20,-3],[6.9,16,16,-5],[10.2,8.5,9,-5]],13)
  loft(bell,'abyssFlesh',[[-5.1,12,10,-2],[-3.2,18.1,18.2,-2],[-.9,20.1,19.3,-3],[1.2,17.8,17,-3]],15)
  loft(bell,'abyssIndigo',[[5.2,16.4,15.2,-4],[8.2,15.2,13.6,-5],[11.1,8.8,7.9,-5],[12.1,3.3,3.2,-5]],11)
  for(const h of sides){
    for(let i=0;i<4;i++){
      const x=-14+i*4.4,z=(7.2+i*1.56)*h
      wedge(bell,i===1?'abyssFringe':'abyssFlesh',[x,7.41-i*.66,z],[x+4.3,5.3-i*.37,z+3.3*h],1.26,.74)
    }
  }
  oval(bell,'abyssFringe',[-7,-6.4,0],[11.2,3.2,11.8],null,12)
  for(const h of sides)for(let i=0;i<4;i++){
    const x=-12+i*4.5,z=(16.1-Math.abs(i-1)*.54)*h
    wedge(bell,'abyssFringe',[x+1.8,-1.1,z],[x-1.7,-5.1,z*.8],1.24,.68)
  }
  // One protruding cornea with the dark pupillary slit contained by its iris.
  oval(head,'ink',[5.25,0,0],[7.8,10.6,11.9],null,14)
  oval(head,'violet',[7.75,0,0],[6.55,9.25,10.2],null,18)
  oval(head,'abyssFringe',[9.7,0,0],[5.4,8.25,9.3],null,17)
  oval(head,'ice',[11.5,.2,0],[4.42,6.3,7.8],null,17)
  oval(head,'ink',[14.25,.04,.05],[2.34,4.37,3.52],null,14)
  oval(head,'led',[15.9,1.92,2.07],[.88,1.13,1.25],null,12)
  const lens=bone(head,'fixation',[16.08,.14,0])
  oval(lens,'led',[0,0,0],[1.15,1.15,5.3],null,12)
  lens.scale.setScalar(.02)

  const fins=sides.map(h=>{
    const fin=bone(bell,'mantle_fin'+h,[-5,.1,11.4*h])
    const skin=bone(fin,'membrane'+h)
    turn(skin,h*90,0,0)
    loft(skin,'abyssIndigo',[[0,16,2.6,-1],[7,14.2,2.1,-4],[16,7.2,1.1,-12],[22,1.3,.6,-17],[24,.12,.09,-19]],10)
    loft(skin,'abyssFlesh',[[1,12.1,.84,-1],[7,13.7,1.04,-4],[16,7.38,.78,-12],[22,1.45,.38,-17]],10)
    const tip=bone(fin,'fin_tip'+h,[-16,.42,19*h])
    wedge(tip,'abyssFringe',[-1,0,-3*h],[-7,-1.7,7*h],3.54,.73)
    for(let i=0;i<3;i++){
      const x=-1-i*5.2,z=(5.4+i*4.1)*h
      wedge(fin,'abyssFringe',[x+3,.45,z-h],[x-6,1,z+1.4*h],1.57,.65)
      oval(fin,'ice',[x-2,-.55,z],[.9,.78,1.28],null,9)
    }
    return {fin,tip,h}
  })
  const feelers=[
    [[5,-6,7],[5,5.8,6.4],[1.1,.9,.65,.18]],
    [[5,-6,-7],[5,5.8,6.4],[1.1,.9,.65,.18]],
    [[-.5,-7.3,1.3],[7.4,7.3,6.7,5.3],[2.75,2.1,1.55,.92,.18]],
    [[-8,-6,6.4],[6.6,6,5.3,4.6],[1.87,1.5,1.04,.68,.15]],
    [[-8,-6,-6.4],[6.6,6,5.3,4.6],[1.87,1.5,1.04,.68,.15]],
    [[-14,-5,0],[6.4,6.4,5.8],[1.9,1.48,.81,.15]]
  ].map(([at,len,w],i)=>tendril(bell,'stinger'+i,at,len,w,i<2?['abyssFringe','ice']:['abyssIndigo','abyssFringe','abyssFlesh'],i<2?undefined:'ice'))
  const animate=(a,u,hit=0,style='h')=>{
    const focus=smooth(u)
    root.position.y=0
    bell.position.y=32.1+s(a)*2.4+focus*1.3+(style==='u'?5:style==='d'?-5:1.5)*hit
    turn(bell,6*s(a)*(.99-focus)+18*hit,5*c(a)*(1-focus),-5+5*c(a)*(1-focus)+9*focus+(style==='d'?-30:24)*hit)
    turn(head,0,-36+s(a)*4*(1-focus),3*c(a)*(1-focus)-4*hit)
    head.scale.set(1+focus*.06,1+focus*.17,1+focus*.17)
    lens.scale.set(1,.1+.9*focus,.2+.8*focus)
    lens.visible=u>.24
    for(const {fin,tip,h} of fins){
      turn(fin,h*(11*s(a+h*.47)+44*focus-18*hit),h*(-12*focus+12*hit),3*s(a))
      turn(tip,h*(13*s(a-.43)+13*focus),h*5*s(a),0)
    }
    feelers.forEach((chain,i)=>chain.forEach((b,j)=>{
      const w=a-i*.72-j*.49,h=i%2?1:-1
      turn(b,(j===0?h*9:0)+9*s(w)+h*focus*(j===0?16:-6),5*c(w),-18+(j===0?-7:6)*s(w)+focus*(j===0?-25:22)+hit*(j===0?28:13))
    }))
    floor(root,1.3)
  }
  return {root,head,pose:(a,u)=>animate(a,u),recoil:(style,t)=>animate(t*1.7,0,pulse(t,style),style)}
}

function coral(b,origin,side,scale){
  const joint=bone(b,'coral_'+side,origin)
  joint.scale.setScalar(scale)
  const tips=[[-6,9,.7*side],[1.8,11,2.2*side],[-2.2,6.9,5.2*side]]
  tips.forEach((top,i)=>{
    const base=[-1.2+i*.82,0,side*(i-1)*1.08]
    const fork=top.map((x,j)=>x*.53+base[j]*.47)
    wedge(joint,'clawCoral',base,top,2.23,1.82)
    wedge(joint,'clawCoral',fork,[top[0]+(i===1?4.1:-1.6),top[1]-1.05,top[2]+2*side],1.43,1.07)
    oval(joint,'clawCoral',top,[.61,.73,.63],null,8)
  })
}

function shoreClaw(){
  const root=bone(null,'shore_claw'),shell=bone(root,'carapace'),head=bone(shell,'face',[8,.85,0])
  loft(shell,'velvet',[[-5,12,10,-2],[-3,16,12.6,-2],[2.2,17,14.2,-3],[6.2,15.1,13.7,-5],[8.8,8.1,8.7,-6]],13)
  loft(shell,'clawShell',[[2,14.7,13.2,-5],[5.9,15.4,13.2,-5],[9.8,11.3,9.1,-6],[12.3,6.8,4.3,-7]],11)
  oval(head,'ink',[2,-.95,0],[8,5.6,9.3],null,12)
  for(const h of sides){
    for(let i=0;i<4;i++){
      const x=-16+i*6.7,th=2.7+s(i*pi/4)*1.4
      wedge(shell,i%2?'iron':'velvet',[x,5.7,h*(9.6+th*.2)],[x-3.1,2.1,h*(14.9+s(i)*2)],4.14,2.45)
      wedge(shell,'clawShell',[x-1.1,5.75,12*h],[x+3.1,3.2,14*h],1.63,1.13)
    }
    wedge(shell,'clawCoral',[-9.6,4.06,13.4*h],[-6.24,1.89,15.2*h],1.46,1.02)
    oval(shell,'clawCoral',[-3.4,4,13.9*h],[1.36,1.48,.92],null,9)
    oval(head,'amber',[6.15,1.9,5.1*h],[2.6,1.21,2.13],null,12)
    oval(head,'gold',[7.95,2.11,5.7*h],[.8,.65,.98],null,10)
    wedge(head,'bone',[4.2,-2.8,h*3.6],[11.3,-1.4,h*6.13],2.22,1.48)
  }
  coral(shell,[-11,9.4,3.8],1,1.02)
  coral(shell,[-10,7.6,-5.4],-1,.68)

  const arms=sides.map(h=>{
    const arm=bone(shell,'cheliped'+h,[6.25,2.1,h*10.3])
    const elbow=bone(arm,'claw_forearm'+h,[9.4,.3,h*3.3])
    const palm=bone(elbow,'claw_base'+h,[10.7,0,h*1.6])
    palm.scale.setScalar(h>0?1.1:.86)
    oval(arm,'velvet',[3.7,0,h*1.75],[7.1,3.32,4.57],null,10).rotation.y=-h*.36
    oval(arm,'clawShell',[2.1,1.9,1.5*h],[5.08,2.05,3.2],null,10)
    oval(elbow,'iron',[3.4,.4,.7*h],[7.62,4.22,4.03],null,12)
    wedge(elbow,'clawShell',[1.3,2.25,h*1.1],[9.41,3.71,h*3.2],2.85,2.24)
    oval(palm,'velvet',[1,.8,0],[8.5,6.8,6.1],null,12)
    oval(palm,'clawShell',[.72,2.75,.9*h],[7.32,4.96,5.36],null,12)
    wedge(palm,'clawCoral',[0,2.28,h*4.52],[6.7,3.01,h*4.55],2.54,1.16)
    wedge(palm,'clawShell',[-4.2,5.58,1.56*h],[4.8,5.03,4.9*h],2.54,1.64)
    const fingers=sides.map(j=>{
      const f=bone(palm,'pincer_'+h+'_'+j,[5.9,j*3.18,0])
      const len=j>0?15.1:12.9
      wedge(f,j>0?'clawShell':'velvet',[-2.1,0,0],[len*.76,j*2.27,0],3.76,2.85)
      wedge(f,'clawIvory',[1.2,-j*.7,0],[len*.83,j*.76,0],2.94,2.06)
      wedge(f,'clawIvory',[len*.65,j*.68,0],[len,-j*2,0],1.68,1.22)
      for(let i=0;i<4;i++){
        const x=3.1+i*2.22
        wedge(f,'clawIvory',[x,-j*.46,0],[x+1.21,-j*(2.88-i*.15),0],1.17,1.18)
      }
      return {f,j}
    })
    return {arm,elbow,palm,fingers,h}
  })
  const legs=[]
  for(const h of sides)for(let i=0;i<3;i++){
    const x=-12+i*7.5,z=(10.2+i*.61)*h
    const thigh=bone(shell,'scuttle'+h+'_'+i,[x,-2.2,z])
    const knee=bone(thigh,'hock'+h+'_'+i,[0,-10.9,0])
    const pad=bone(knee,'pad'+h+'_'+i,[0,-10.2,0])
    loft(thigh,'clawShell',[[-10.8,1.35,1.63],[-4.7,2.23,2.25],[.4,2.54,2.6]],9)
    oval(knee,'velvet',[0,.2,0],[2.15,2.29,2.3],null,9)
    loft(knee,'velvet',[[-10.5,.87,.86],[-5,1.54,1.45],[.6,1.84,1.88]],8)
    wedge(pad,'bone',[-.29,.15,0],[2.12,-.74,h*.82],1.03,1.23)
    legs.push({thigh,knee,pad,h,i,x})
  }
  const animate=(a,u,hit=0,style='h')=>{
    const warn=smooth(u),step=1-.74*warn
    root.position.y=0
    shell.position.y=12+Math.abs(s(a))*1.14-warn*1.96+hit*(style==='u'?4:style==='d'?-2.6:0)
    turn(shell,5*c(a)*step+(style==='d'?-16:9)*hit,4*s(a)*step,-2+2*c(2*a)*step+9*warn+hit*(style==='u'?21:style==='d'?-14:-12))
    turn(head,0,4*c(a)*step,6*warn)
    for(const {arm,elbow,palm,fingers,h} of arms){
      turn(arm,h*(3+warn*7),-h*(15+27*warn)+h*(-9+3*c(a))*hit,3+11*s(a+h*1.5)*step+14*warn+hit*(style==='u'?24:-19))
      turn(elbow,h*(6+3*c(a)-h*8*warn),h*(17-11*warn),-4+4*s(a+h)*step+(13+7*h)*warn-8*hit)
      turn(palm,h*9,0,1+6*warn)
      for(const {f,j} of fingers)turn(f,0,0,j*(10+5*c(a+h)*step+29*warn+hit*(style==='u'?14:-5)))
    }
    root.updateMatrixWorld(true)
    for(const {thigh,knee,pad,h,i,x} of legs){
      const w=a+i*pi*.74+(h<0?pi:0)
      const target=V(x+2.5+(5.3+c(i)*1.2)*c(w)*step,.99+Math.max(0,s(w))*4.8*step,(22.1+3.8*s(i)+2.8*c(w)*step)*h)
      ik(thigh,knee,target,V(.41,.39,h*.83),10.2)
      orient(pad,0,-h*24,Math.max(0,s(w))*11*step)
    }
    floor(root)
  }
  return {root,head,pose:(a,u)=>animate(a,u),recoil:(style,t)=>animate(t*2.5,0,pulse(t,style),style)}
}

function abyssMother(){
  const root=bone(null,'abyss_mother'),mantle=bone(root,'mantle')
  const head=bone(mantle,'crown',[8.1,14.2,.8])
  loft(mantle,'crownShell',[[-8,12,13,-4],[-4,18.5,18,-5],[6,18,20,-5],[14,12,15,-4],[19,6.8,8,-3]],14)
  loft(mantle,'crownMembrane',[[-5,10.9,13.7,-5],[2,17.7,18,-4],[13,11.6,15.3,-4],[18,6.4,9.7,-3]],13)
  for(const h of sides){
    for(let i=0;i<4;i++){
      wedge(mantle,i%2?'crownMembrane':'crownShell',[-12+i*4.7,11.7-i,11*h],[-22+i*7,21.1-i*.52,17*h],3.35,2.5)
      oval(mantle,'crownVein',[-12+i*4.7,8-i,15.7*h],[2.22,2.95,1.18],null,10)
    }
  }
  for(const h of sides)for(let i=0;i<2;i++){
    const x=-11+7*i,z=(17.4+1.2*i)*h
    oval(mantle,'crownShell',[x,6.7+3*i,z],[2.64,2.99,2.57],null,9)
    oval(mantle,'crownVein',[x,6.7+3*i,z+1.1*h],[1.89,2.02,1.89],null,11)
    oval(mantle,'gold',[x-.24,6.94+3*i,z+2.33*h],[.73,.96,.84],null,9)
  }
  oval(head,'crownShell',[5.5,0,0],[8.9,15.1,15.6],null,15)
  oval(head,'crownMembrane',[9.5,0,0],[7.5,11.9,12.9],null,17)
  oval(head,'crownShell',[11.4,0,0],[6.65,10.2,10.9],null,18)
  oval(head,'gold',[14.1,.2,0],[4.8,8.3,8.9],null,19)
  oval(head,'amber',[17.2,.2,0],[2.4,6.5,5.45],null,15)
  const core=bone(head,'gold_core',[18.9,.2,0])
  oval(core,'brocade',[0,0,0],[1.36,5.9,3.22],null,15)
  oval(core,'snow',[.96,.72,0],[.76,4.66,1.21],null,12)
  for(let i=0;i<9;i++){
    const a=(i+.38)*2*pi/9,y=c(a),z=s(a)
    const side=bone(head,'ocellus_'+i,[9.9+1.4*c(i*2),y*12.2,z*12.6])
    oval(side,'crownShell',[0,0,0],[2.28,2.65,2.53],null,9)
    oval(side,'crownVein',[1.37,0,0],[1.54,2.09,2.19],null,11)
    oval(side,'gold',[2.49,.19,0],[.81,1.06,.88],null,10)
  }
  const petals=Array.from({length:7},(_,i)=>{
    const a=i*2*pi/7+.18,h=(i%2?1:-1),size=.83+.17*c(a*2)+.15*Math.max(0,c(a))
    const joint=bone(head,'sepal_'+i,[1.9,10.2*c(a),10.2*s(a)])
    joint.scale.setScalar(size)
    loft(joint,'crownShell',[[0,4.4,5.6],[5.1,4.78,6.4,-.7],[13.5,2.6,5.6,-3],[20.7,1.86,4.45,-3.8],[25,1.1,2.7,-2.4],[27,.15,.25,-.7]],11)
    loft(joint,'crownMembrane',[[1,2.48,4.7,3.1],[7,2.35,4.9,3.1],[15.8,1.47,4.25,-.9],[23.2,1.06,2.63,-1.1],[25.5,.6,1.86,-.8]],10)
    wedge(joint,'crownVein',[6.12,4.7,1.85*h],[-1,18.4,.73*h],2.15,1.37)
    wedge(joint,'crownVein',[-.12,14.8,-1.96*h],[.4,25.7,.43*h],1.41,1.06)
    return {joint,a,h}
  })
  const arms=Array.from({length:8},(_,i)=>{
    const a=i*2*pi/8+.21,lb=i%2===1
    const len=lb?[7,6.2,6,5.9]:[9.5,8.2,7.4,6.3,4.8]
    const widths=lb?[3.9,3.0,2.37,1.42,.16]:[5,4.27,3.36,2.52,1.49,.16]
    const bones=tendril(mantle,'feeding_arm'+i,[12*c(a)-3,-2.9,14*s(a)],len,widths,lb?['crownShell','crownMembrane']:['crownShell','crownMembrane','crownVein'],'crownVein')
    return {bones,a,i}
  })
  const animate=(a,u,hit=0,style='h')=>{
    const open=smooth(u)
    root.position.y=0
    mantle.position.y=21.1+1.46*s(a)+open*3+hit*(style==='u'?4.4:style==='d'?-4.3:.8)
    turn(mantle,4*s(a)+hit*9,5*c(a)*(1-open),2.4*c(a)+open*6+hit*(style==='u'?16:style==='d'?-18:-13))
    turn(head,2.7*s(a),-35+5*s(a)*(1-open),4.3+10*open-8*hit)
    core.scale.set(1,1-.23*open,.72+1.04*open)
    for(const {joint,a:r,h} of petals){
      turn(joint,r*deg+5*s(a+r),h*4,-42+9*s(a+r)*(1-open)+63*open+hit*(style==='d'?-28:17))
    }
    for(const {bones,a:r,i} of arms)bones.forEach((b,j)=>{
      const w=a+r*1.7-j*.65
      if(j===0)turn(b,4*c(w),-r*deg+8*s(w),66+13*s(w)+17*open-16*hit)
      else turn(b,8*s(w),8*c(w)+(i%2?1:-1)*6*open,(j===1?-13:j===bones.length-1?37:-18)+16*s(w)+open*17-14*hit)
    })
    floor(root)
  }
  return {root,head,pose:(a,u)=>animate(a,u),recoil:(style,t)=>animate(t*1.34,0,pulse(t,style),style)}
}

// A salvage winch carried as a shell. Both flanges and the spiral of
// cable turn on one axle. The siphon opens inside the crown before a pulse.
export function winchSnail(){
  const root=bone(null,'winch_snail'),mantle=bone(root,'mantle',[0,16,0])
  const head=bone(mantle,'siphon',[13,1,0]),drum=bone(mantle,'shell',[-6.5,9,0])
  loft(mantle,'abyssIndigo',[[-10,12,8,1],[-7,19,12,2],[1,21,13],[9,14,10,-3]],12)
  oval(mantle,'abyssFringe',[7,-5,0],[15,6,12],null,12)
  // The cast iron housing, brass rims, and a strand buried in the shell.
  tube(drum,'iron',[0,0,0],16.1,16.1,19,[90,0,0],14)
  for(let j=0;j<9;j++){
    const a=j*2*pi/9
    box(drum,'steel',[c(a)*16.3,s(a)*16.3,0],[1.2,3.8,15],[0,0,j*40])
    for(const h of sides){
      box(drum,j%3===0?'gold':'oxide',[c(a)*17.2,s(a)*17.2,3.4*h],[1.2,2.1,7.8],[h*24,0,j*40])
    }
  }
  const spurs=[]
  for(const h of sides){
    tube(drum,'oxide',[0,0,10*h],18.3,18.3,3.8,[90,0,0],12)
    tube(drum,'brocade',[0,0,12*h],16.6,16.6,1.2,[90,0,0],11)
    tube(drum,'abyssIndigo',[0,0,12.5*h],14.8,14.8,1.8,[90,0,0],13)
    const points=Array.from({length:22},(_,j)=>{
      const a=j*.42-.94,r=14.6-j*.56
      return [c(a)*r,s(a)*r,13.37*h]
    })
    for(let j=1;j<points.length;j++){
      const a=V(...points[j-1]),b=V(...points[j]),v=b.clone().sub(a)
      const winding=tube(drum,j<6?'clawIvory':j<14?'abyssFringe':'ice',a.lerp(b,.5).toArray(),1.7,1.84,v.length()+.68,null,7)
      winding.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())
    }
    tube(drum,'rubber',[0,0,14*h],3.4,3.4,2.6,[90,0,0])
    tube(drum,'gold',[0,0,15.5*h],1.86,1.86,1.3,[90,0,0])
    for(let j=0;j<6;j++){
      const a=j*pi/3
      box(drum,'iron',[c(a)*17.8,s(a)*17.8,10*h],[3.5,4.8,4.8],[0,0,j*60])
      box(drum,'chrome',[c(a)*17.7,s(a)*17.7,12.6*h],[1.7,2.1,1.3],[0,0,j*60])
    }
    for(let j=0;j<3;j++){
      const joint=bone(mantle,'spine_'+h+'_'+j,[-15-j*2,11-j*3,6*h])
      wedge(joint,'teal',[0,0,0],[-10,11-j*4,7*h],5,3.6)
      wedge(joint,'clawIvory',[-6,6-j*2,4*h],[-18+j,18-j*6,(10+j)*h],3.4,1.5)
      spurs.push({joint,h,j})
    }
  }
  oval(head,'crownShell',[3,0,0],[10,10,11],null,12)
  const pupil=bone(head,'beacon',[10,0,0])
  oval(pupil,'garnet',[0,0,0],[3.7,7,9],null,11)
  oval(pupil,'hazard',[2.4,0,0],[3.8,6,7.4],null,12)
  oval(pupil,'ink',[6.1,0,0],[1.2,5.3,1.47],null,8)
  oval(pupil,'snow',[6.5,1.7,2.3],[1.4,1.5,1.4])
  const jaws=[]
  for(let j=0;j<7;j++){
    const a=j*2*pi/7
    const jaw=bone(head,'saw_'+j,[5,7*c(a),8*s(a)])
    loft(jaw,'crownVein',[[-1,3.3,4.1],[3.6,4.2,4.6],[8,1.5,3.3,-2],[10.3,.4,1,-1]],8)
    wedge(jaw,'clawIvory',[-.3,4,0],[4.9,13,0],2.4,1.8)
    jaws.push({jaw,a})
  }
  const cords=Array.from({length:8},(_,j)=>{
    const a=pi*.25*j+.23
    const joints=tendril(mantle,'tow_'+j,[c(a)*12,-4,s(a)*9],[10,8,8,7,5],[4,3.6,2.9,2.2,1.4,.36],['teal','abyssIndigo','abyssFringe'])
    return {a,joints}
  })
  function animate(t,u,hit=0,style=''){
    const open=smooth(u),bob=s(t)
    root.position.y=0
    mantle.position.y=15.6+bob*1.15+open*2+hit*(style==='d'?-5:1.8)
    turn(mantle,2*c(t),-4*s(t),1.8*bob-7*open+hit*(style==='u'?24:style==='d'?-21:-13))
    turn(drum,0,0,7*bob+open*123-22*hit)
    turn(head,4*c(t),-22+6*bob,open*19-4*bob)
    pupil.scale.set(1,.78+.62*open+.12*c(2*t),1.07+.21*open)
    for(const {joint,h,j} of spurs)turn(joint,7*h*s(t+j),0,10*bob-16*open)
    for(const {jaw,a} of jaws)turn(jaw,a*deg+3*bob,0,-65+36*open+4*s(t+a))
    for(const {a,joints} of cords)joints.forEach((joint,k)=>{
      const r=12*s(t*2+a-k*.82)
      if(!k)turn(joint,0,-a*deg,47+7*s(t+a)+open*9)
      else turn(joint,5*c(t+a),r*.62,(k===1?27:k===2?24:k===3?22:32)+r+hit*7)
    })
    floor(root)
  }
  return {root,head,pose:(a,u)=>animate(a,u),recoil:(style,t)=>animate(t*1.7,0,pulse(t,style),style)}
}

export const abyssMachines=[tideEye,shoreClaw,abyssMother]
export const abyssRecoil=(model,style,t)=>model.recoil(style,t)
