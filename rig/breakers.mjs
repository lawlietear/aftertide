// Five silhouettes for the long tide. +X is the direction of travel.
// The same moving hinges are posed at the alert, hit, launch and fall keys.
import './leviathan.mjs' // ivorySpine, oldPlate and deadRib pigment ramps
import {bone,oval,wedge,loft,tube,box,turn,colors,ramps,s,c} from './mesh.mjs'

const pigments={
  gulf:'0d132d 142c54 1b5482 3f97aa',
  seaGlass:'13344f 117787 1fc2bb 9dffdf',
  kelp:'102835 1a5855 338761 95c963',
  lime:'53834d 9ed45e e9f671 ffffd1',
  ember:'461325 942232 f06127 ffa03d',
  molten:'cf3c23 ff8421 ffd54e fff8c7',
  brake:'171423 343141 575664 777b86',
  patina:'242537 30464e 527375 81b1a0',
  lotus:'451340 70296f bb509e f7a3cf',
  duskWing:'1a1436 31235c 5c4396 a787cf',
  duskLine:'5351b4 9c86e3 e5a7fa fff0fb'
}
for(const [key,tints] of Object.entries(pigments)){
  colors[key]=tints
  ramps[key]=tints.split(' ').map(hex=>hex.match(/../g).map(x=>parseInt(x,16)))
}
const sides=[-1,1],pi=Math.PI
function model(root,head,set){
  // Ground according to the lowest *solid* point, never the bone origin.
  const pose=(t,u,hit=0,fall=0)=>{
    root.position.y=0
    set(t,u*u*(3-2*u),hit,fall)
    root.updateMatrixWorld(true)
    let low=0
    root.traverse(m=>{
      if(!m.isMesh)return
      const p=m.geometry.attributes.position.array,a=m.matrixWorld.elements
      for(let j=0;j<p.length;j+=3)low=Math.min(low,a[1]*p[j]+a[5]*p[j+1]+a[9]*p[j+2]+a[13])
    })
    if(low<0){root.position.y=.14-low;root.updateMatrixWorld(true)}
  }
  return {root,head,pose,recoil:(style,u)=>pose(1.81*u,0,style==='h'?c(u*4.8)*(1-u):s(u*pi),style==='d'?-1:style==='u'?1:0)}
}
function pupil(m,pos,r,color){
  const b=bone(m,'eye',pos)
  oval(b,'ink',[0,0,0],[r,r*.99,r],null,11)
  oval(b,color,[r*.31,0,0],[r*.87,r*.81,r*.74],null,12)
  oval(b,'black',[r*.85,0,0],[r*.43,r*.68,r*.26])
  oval(b,'led',[r*.93,r*.37,r*.31],[r*.23,r*.23,r*.24])
  return b
}
function ribbon(b,pos,dims,thick,inks){
  return dims.map((len,j)=>{
    b=bone(b,'joint'+j,j?[0,-dims[j-1],0]:pos)
    const w=thick*(1-.72*j/dims.length)
    loft(b,inks[j%inks.length],[[-len-.15,w*.68,w*.68],[-.65*len,w,w],[w*.45,w,w]],7)
    return b
  })
}

// Two white lances and a deep notch. Each wing folds backwards one joint
// at a time. The lateral vanes align with the pair of parallel firing lanes.
export function sailRay(){
  const root=bone(null,'sailRay'),body=bone(root,'keel'),head=bone(body,'face',[8,1,0])
  oval(body,'gulf',[-1,0,0],[19,6.3,12],null,15)
  oval(body,'seaGlass',[1,-2,0],[16,4.7,11],null,13)
  wedge(body,'gulf',[1,4,0],[-20,17,0],6,2)
  wedge(body,'ice',[.4,5,0],[-16,16,0],1.5,.83)
  const core=pupil(head,[7,.3,0],5,'ice')
  // Twin lateral exhausts are visible from behind as well as in profile.
  for(const h of sides){
    oval(body,'ink',[-10,3.4,h*5],[6,2,3.1],[0,h*14,0])
    for(let j=0;j<3;j++)box(body,'ice',[-9-j*2.8,5.32-j*.42,h*(5-j*.31)],[1.1,1.1,4],[0,h*18,0])
    wedge(body,'seaGlass',[-8.3,3,h*3.8],[-20,7,h*10],2.1,1.9)
  }
  const wings=sides.map(h=>{
    const rib=bone(body,'wing'+h,[0,.25,h*6])
    const panel=bone(rib,'sail'+h)
    turn(panel,h*90)
    loft(panel,'gulf',[[0,15,3.8],[8,16.5,3.2,-1],[17,12.3,2.3,-4],[25,7.4,1.2,-10],[32,1,.4,-18]],9)
    wedge(rib,'seaGlass',[11,1.3,h*6],[-16,1.5,h*31],3.4,1.6)
    wedge(rib,'ice',[6,2.4,h*10],[-11,1.65,h*27],1.1,.6)
    for(let j=0;j<3;j++){
      wedge(rib,j?'gulf':'seaGlass',[-10-j,0,h*(6+5*j)],[-24-j*2,-1,h*(10+5*j)],3.25,1)
      oval(rib,j?'seaGlass':'led',[-5-j*2,3.1-.45*j,(7+5*j)*h],[1.8,.91,1.26])
    }
    const spear=bone(rib,'lance'+h,[7,0,h*9])
    oval(spear,'ink',[1,0,0],[10,3.5,3.5])
    oval(spear,'seaGlass',[1,.6,0],[8.9,3.1,3.1])
    tube(spear,'ice',[5,0,0],3.95,3.86,2.3,[0,0,90])
    wedge(spear,'snow',[6,0,0],[25,0,0],2.2,2.4)
    wedge(spear,'ice',[5,1.8,0],[20,1.3,0],1.1,.8)
    return {rib,spear,h}
  })
  const tail=ribbon(body,[-14,0,0],[9,10,10,9],2.1,['teal','seaGlass','gulf','ice'])
  wedge(tail[3],'ice',[0,-7,0],[0,-15,0],1.7,.8)
  return model(root,head,(t,u,hit,fall)=>{
    body.position.y=32+3*s(t)-4*u+hit*7*fall
    turn(body,5*s(t+.3)+hit*19,0,3*c(t)+hit*(fall<0?-41:20))
    turn(head,0,-24-10*s(t),0)
    core.scale.y=1+.35*u
    for(const {rib,spear,h} of wings){
      turn(rib,-h*((17*s(t)-13)*(1-u)-8*u+hit*22),-h*(14-13*u),0)
      turn(spear,0,h*(13*(1-u)+3),-4+4*u)
      spear.position.x=7+6*u; spear.position.y=2.5*u
    }
    tail.forEach((b,j)=>turn(b,12*s(t-j*.8),0,(j?0:-89)+12*c(t-j*.77)-hit*11))
  })
}

// A wave of glowing vertebrae travels from nape to tail. Three pairs of
// walking blades per side reach outside the body's undulating spine.
export function fuseWorm(){
  const root=bone(null,'fuseWorm'),neck=bone(root,'neck',[17,0,0]),head=bone(neck,'jaw',[2,0,0])
  oval(head,'velvet',[0,0,0],[10,8.4,9.2],null,12)
  oval(head,'brake',[-1.4,3,0],[10,6,10],null,10)
  const mandibles=[]
  for(const h of sides){
    wedge(head,'gold',[5,5,4*h],[14,12,8*h],2.3,1.5)
    const jaw=bone(head,'jaw'+h,[5,-2,h*5.5])
    mandibles.push({h,jaw})
    oval(jaw,'ember',[1,0,0],[3.45,3.4,3])
    wedge(jaw,'ivorySpine',[1,0,0],[12,-2,h*1.3],2.95,2.05)
    wedge(jaw,'ivorySpine',[9,-2,h*1.3],[12,.3,-h*3.41],1.83,1.72)
    oval(head,'ink',[6.9,2,6.6*h],[3.8,2.8,2.62],[0,h*21,0])
    oval(head,'molten',[8.21,2.5,7*h],[2.76,1.86,2.1],[0,h*20,0])
  }
  const chain=[]
  let last=neck
  for(let j=0;j<7;j++){
    const b=bone(last,'spine'+j,[-(j===0?8:7.3),0,0]),r=8.6-j*.8
    oval(b,'ember',[0,-.2,0],[6.4,r*.84,r+.38],null,11)
    oval(b,'iron',[-.9,1,0],[5.42,r*.96,r+.68],[0,0,13],10)
    wedge(b,'ember',[0,r*.66,0],[-3.5,r*(j%2?1.51:1.94),0],2.39,1.85)
    const flare=oval(b,'molten',[.1,r*.99,0],[1.41,r*.39,1.13],null,8)
    const legs=sides.map(h=>{
      const foot=bone(b,'sickle'+h,[1,-1,h*(r-.7)])
      wedge(foot,'oxide',[0,0,0],[0,-.5,h*5],2.6,1.9)
      wedge(foot,'bone',[0,0,h*4],[-2,-r*.96,h*8],1.44,1.36)
      oval(foot,'molten',[.5,.9,h*1.2],[1.58,r*.43,1.36])
      return foot
    })
    last=b;chain.push({b,legs,flare})
  }
  wedge(last,'molten',[-1,0,0],[-11,4,0],1.9,2)
  return model(root,head,(t,u,hit,fall)=>{
    neck.position.y=11+2*s(t)+12*u+3*hit*fall
    turn(neck,0,11*s(t),21*u+hit*12)
    turn(head,0,-9,5+8*c(t)+21*u+hit*(fall===-1?-53:13))
    for(const {h,jaw}of mandibles)turn(jaw,0,-h*(8+5*s(2*t)+26*u),-7*u)
    chain.forEach(({b,legs,flare},j)=>{
      const v=t-j*1.03
      turn(b,4*s(v),13*s(v+.34)*(1-u)+u*11,6*c(v)+(j===0?-3:j===3?-21:0)*u+(j===1?-15:0)*hit)
      flare.scale.y=1.8+(1+u)*(.5+.5*s(v))*3
      legs.forEach((l,k)=>turn(l,(k?1:-1)*(10+10*s(v+k*pi)),28*c(v+k*pi),-16))
    })
  })
}

// A hinged, bioluminescent shelter. Dark veins and a downward-facing
// lime lantern distinguish its restorative pulse from a damage circle.
export function lantern(){
  const root=bone(null,'lantern'),head=bone(root,'bell')
  loft(head,'kelp',[[-6,15,14],[-2,18,17],[5,14,13],[11,7,7],[13,1.3,1.3]],12)
  loft(head,'lime',[[-7,15,14],[-5,18,17],[-3.5,18,17]],14)
  loft(head,'seaGlass',[[7,12,12],[10,9,9],[13,5,5],[18,.3,.3]],10)
  oval(head,'lime',[0,12.6,0],[4.5,4.4,4.5])
  const eye=pupil(head,[16.45,1.64,0],4.5,'lime')
  const heart=bone(head,'lanternCore',[0,-8,0])
  oval(heart,'lime',[0,-4,0],[7,10.5,7],null,13)
  tube(heart,'kelp',[0,-10,0],6.2,5.23,2.4,null,12)
  oval(heart,'led',[0,-14,0],[2.9,4.3,2.9])
  const arms=[]
  for(let i=0;i<6;i++){
    const radial=bone(head,'branch'+i)
    turn(radial,0,60*i+6)
    // Copper ribs follow the dome. Raised spots stay visible at game size.
    wedge(radial,'gulf',[5,12,0],[17,-3,0],2.3,2.1)
    wedge(radial,'lime',[6.5,12,0],[17.6,.6,0],1.32,.82)
    oval(radial,'seaGlass',[11.35,6.7,0],[3.8,2.4,3])
    const cap=bone(radial,'rib',[0,0,0])
    wedge(cap,'kelp',[8,7,0],[22,-11,0],3.9,3)
    wedge(cap,'lime',[10,7,0],[22.5,-10,0],.91,1.1)
    oval(cap,'brake',[17.4,-2,0],[2,2.8,2.4])
    oval(cap,'lime',[18.6,-1.3,0],[1.5,1.8,1.3])
    const cord=ribbon(radial,[10,-5,0],[6,7,6,5],1.55,['seaGlass','kelp','kelp','lime'])
    oval(cord[3],'lime',[0,-5,0],[1.8,3,1.8])
    arms.push({cap,cord})
  }
  const hooks=sides.map(h=>{
    const leaf=bone(head,'antenna'+h,[0,7,6*h])
    wedge(leaf,'kelp',[0,0,0],[-3,14,h*8],3.4,1.84)
    wedge(leaf,'lime',[-3,11,h*6],[-1,21,h*4],1.85,1.4)
    return {h,leaf}
  })
  return model(root,head,(t,u,hit,fall)=>{
    head.position.y=39+s(t)*4+7*u+hit*5*fall
    turn(head,3*c(t),-11+8*s(t),4*s(t)+hit*(fall<0?-35:21))
    eye.scale.y=.76+.12*c(2*t)+u*.53
    heart.scale.setScalar(1+.16*c(t)+u*.31)
    hooks.forEach(({leaf,h})=>turn(leaf,h*(12*c(t)+16*u),7,6*c(t)))
    arms.forEach(({cord,cap},i)=>{
      turn(cap,0,0,u*23-5+4*s(t))
      cord.forEach((b,j)=>turn(b,8*c(t-j*.6),0,13*s(t+i-j*.73)+(j===0?16+u*32:-3-u*4)))
    })
  })
}

// A diver fused to half a crab shell. The black-edged ivory prow is a
// frontal shield. At contact the two shell doors part and the face lowers.
export function breaker(){
  const root=bone(null,'breaker'),torso=bone(root,'breast'),head=bone(torso,'helmet',[4,14,0])
  loft(torso,'brake',[[-12,8,9],[-5,13,13],[8,13.65,17,-1],[13,9,12,-3]],10)
  loft(torso,'patina',[[-12,11,12],[-5,14,15],[.5,9.2,12]],9)
  oval(head,'iron',[.1,1.3,0],[10,10,11],null,12)
  oval(head,'oldPlate',[0,3,0],[10,9.6,11],null,12)
  box(head,'ink',[8.2,2,0],[4.1,6,17])
  box(head,'ember',[10.5,2,0],[1,3,14]);box(head,'molten',[11.1,2,0],[1.6,2,8])
  wedge(head,'bone',[-6,6,0],[-1,19,0],3,1.6)
  tube(head,'brake',[0,2,0],11.23,11.25,3.1,null,12)
  box(head,'molten',[11.86,2,0],[2.6,3,11])
  // A glowing, exposed valve on the back indicates the unarmoured side.
  const valve=bone(torso,'valve',[-13,2,0])
  tube(valve,'ink',[0,0,0],10.9,11,7,[0,0,90],10)
  tube(valve,'oldPlate',[-4,0,0],9.3,9.8,2.1,[0,0,90],10)
  tube(valve,'ink',[-5.32,0,0],6,6,1.6,[0,0,90],10)
  const furnace=oval(valve,'hazard',[-6.35,0,0],[2.4,4.8,4.8])
  oval(valve,'molten',[-7.57,0,0],[1.72,3.2,1.98])
  for(const h of sides){
    box(torso,'iron',[-7.1,5,12*h],[12.8,10,8],[0,0,14])
    for(let i=0;i<3;i++)box(torso,'ember',[-12.11+i*.6,7.3-2.7*i,12*h],[3.3,1.28,8.5],[0,0,12])
  }
  const limbs=sides.map(h=>{
    const leg=bone(root,'foot'+h,[1,0,h*9])
    box(leg,'brake',[0,8,0],[13,13,10])
    box(leg,'iron',[2,3,0],[17,6,13])
    box(leg,'patina',[5,6,0],[12,4,12])
    box(leg,'chrome',[8,3,0],[3,4,13.6])
    box(leg,'oldPlate',[0,9,h*5.34],[10,3.1,2])
    oval(torso,'oldPlate',[-3,9,h*12],[10.65,8.2,8.6])
    wedge(torso,'deadRib',[-2,10,h*17],[-8,21,h*22],3.9,2.9)
    tube(torso,'ink',[-4,9,h*19.35],4.8,4.8,3.75,[90,0,0])
    tube(torso,'molten',[-4,9,h*21.34],2.8,2.8,1.3,[90,0,0])
    const arm=bone(torso,'bulwark'+h,[0,7,h*13])
    oval(arm,'brake',[6,-2,0],[11,6,7])
    const shield=bone(arm,'shell'+h,[15,-5,h*.1])
    turn(shield,0,h*33,0)
    loft(shield,'patina',[[-21,1.75,2.1,-2],[-10,5,9],[3,6,11],[13,5.4,11],[21,2,6,-2]],8)
    loft(shield,'deadRib',[[-17,1,1.4,2],[-6,4.8,7.2,2.1],[6,5.8,7.8,2.1],[15,3,8,2.4],[23,.2,.7,-1]],7)
    box(shield,'brake',[6.7,2,0],[2,4,16],[21,0,0])
    box(shield,'ember',[7.8,2,.2],[1,1.8,11],[21,0,0])
    box(shield,'oldPlate',[7.7,9,h*1.4],[2.25,10.5,3.4],[0,0,6])
    wedge(shield,'ink',[6.4,-3,-3*h],[3,-14,-1*h],1.6,2.3)
    wedge(shield,'hazard',[8,8,-1*h],[9,2,h*4],1.4,1.44)
    oval(shield,'molten',[8.6,2,h*.33],[1.55,1.26,3.3])
    for(let j=0;j<3;j++)wedge(shield,'bone',[0,11-j*9,7*h],[3,17-j*8,13*h],2.63,1.95)
    return {h,leg,arm,shield}
  })
  return model(root,head,(t,u,hit,fall)=>{
    torso.position.y=23+1.27*c(t*2)+2*u+3*hit*fall
    turn(torso,4*c(t),8*s(t)*(1-u),-6+10*u+hit*(fall<0?-41:23))
    turn(head,0,-18*s(t)*.33,-8*u+13*hit)
    turn(valve,17*s(t*2)+74*u,0,0)
    furnace.scale.y=4.8+.44*s(t*2)+u
    for(const {h,leg,arm,shield}of limbs){
      leg.position.x=h*7*s(t)*(1-u)+u*h*6
      leg.position.y=4*Math.max(0,h*c(t))*(1-u)
      turn(leg,0,-h*9,0)
      turn(arm,-7*h,-h*23*u,12*c(t)*h*(1-u)-18+39*u-hit*16)
      turn(shield,0,h*(32+13*u),19-26*u)
    }
  })
}

export function eclipseMoth(){
  const root=bone(null,'eclipseMoth'),body=bone(root,'thorax'),head=bone(body,'head',[6,4,0])
  oval(body,'duskWing',[-5,-3,0],[6,17,6],[0,0,-33],12)
  for(let i=0;i<4;i++)oval(body,i%2?'duskLine':'lotus',[-8-i*1.93,-8-i*2.8,0],[4-i*.52,1.9,4-i*.52],[0,0,-33])
  oval(head,'velvet',[0,0,0],[7,7,7])
  pupil(head,[3.2,1.4,0],4.2,'molten')
  const wings=sides.map(h=>{
    const sweep=bone(body,'wing'+h,[0,4,h*4])
    const panel=bone(sweep,'wingLeaf')
    turn(panel,h*90,0,0)
    loft(panel,'duskWing',[[0,5,2],[9,11,2,-2],[20,14,1.6,-3],[30,10,1.2,-4],[37,1,.48,1]],9)
    loft(panel,'lotus',[[1,2.8,.4,0,-h*1.43],[16,7,.74,0,-h*1.5],[28,5,.6,0,-h*1.4],[35,1,.28,1,-h*.85]],9)
    for(const g of sides){
      oval(panel,'ink',[-3,21,g*1.77],[7,7.2,.63])
      oval(panel,'duskLine',[-3,21,g*2.12],[5.2,5.3,.61])
      oval(panel,'violet',[-2,21,g*2.7],[3.6,3.8,.57])
      oval(panel,'ink',[-2,21,g*3.1],[1.54,2.68,.43])
      wedge(panel,'duskLine',[3,5,g*2],[6,26,g*1.4],1.3,.76)
      oval(panel,'molten',[-3.1,22.3,g*3.51],[1.42,1.45,.32])
      for(let j=0;j<3;j++)oval(panel,'duskLine',[-12+j,17.9+j*4,g*1.6],[1.37,1.56,.83])
    }
    const fin=bone(body,'silk'+h,[-2,-2,4*h])
    oval(fin,'duskWing',[-9,0,12*h],[10.5,1.4,15.6],[0,32*h,0])
    wedge(fin,'lotus',[-5,0,16*h],[-29,1,25*h],4.21,1.4)
    wedge(head,'duskLine',[0,4,3*h],[7,16,9*h],1.7,1)
    oval(head,'molten',[7,16,9*h],[1.6,1.8,1.6])
    wedge(body,'duskLine',[2,2,3*h],[-6,-10,h*6],1.35,1.34)
    oval(body,'lotus',[-7,4,h*3],[4.6,5.3,3.7])
    oval(body,'molten',[-10.5,4,h*3],[2.23,1.8,1.8])
    const silk=ribbon(fin,[-11,.7,19*h],[7,6,7],1.42,['lotus','violet','duskLine'])
    return {h,sweep,fin,silk}
  })
  return model(root,head,(t,u,hit,fall)=>{
    body.position.y=35+4*s(2*t)+4*u+hit*5*fall
    turn(body,0,-22-5*c(t),6+5*s(t)+hit*(fall<0?-50:33))
    for(const {h,sweep,fin,silk} of wings){
      turn(sweep,-h*(29+38*s(t*2)*(1-u)+29*u),h*(9-18*u),-22+hit*28)
      turn(fin,-h*(4+23*s(2*t-.88)-19*u),-h*8,-6)
      silk.forEach((j,i)=>turn(j,h*12,0,-43+11*s(t-i)))
    }
  })
}
export const breakers=[sailRay,fuseWorm,lantern,breaker,eclipseMoth]
