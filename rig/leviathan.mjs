import {bone,box,colors,loft,oval,ramps,s,c,turn,wedge} from './mesh.mjs'

// Loaded by the baker before it caches the palette. These nine ramps
// also leave room for the existing enemies in the 256-entry atlas.
const pigments={
  vesicle:'3a102e 8e2543 e14b41 ff865a',
  emberWall:'8b2633 d64a37 ff9145 ffdf8c',
  midnightFin:'111535 272851 414575 6e70a6',
  ivorySpine:'63474d aa7d67 ebd2aa fff2cb',
  godShale:'0b112b 1a2341 304363 506889',
  deadRib:'3c394d 766577 c6b1a4 f4e0ba',
  seaHeart:'135b82 239dad 69eedb e1fff2',
  trenchLimb:'15122d 30234a 53356e 865798',
  oldPlate:'4c3025 86532c ca863a f4bf6b'
}
for(const [name,shade] of Object.entries(pigments)){
  colors[name]=shade
  ramps[name]=shade.split(' ').map(rgb=>rgb.match(/../g).map(x=>parseInt(x,16)))
}

const pi=Math.PI,sides=[1,-1]
const smooth=t=>t*t*(3-2*t)
const impact=(style,t)=>style==='h'?c(4.5*t)*(1-t):s(pi*t)

function placeAboveDeck(root,clearance){
  root.updateMatrixWorld(true)
  let floor=Infinity
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.visible)return
    const p=mesh.geometry.attributes.position,e=mesh.matrixWorld.elements
    for(let i=0;i<p.count;i++)floor=Math.min(floor,e[1]*p.getX(i)+e[5]*p.getY(i)+e[9]*p.getZ(i)+e[13])
  })
  if(floor<clearance){
    root.position.y+=clearance-floor
    root.updateMatrixWorld(true)
  }
}

export function urchin(){
  const root=bone(null,'vesper_bladder'),mantle=bone(root,'inflation')
  root.scale.setScalar(.95)
  const head=bone(mantle,'mantle_core',[2.2,0,0])
  const bladder=bone(head,'sac')
  loft(bladder,'vesicle',[[-9.2,4.5,5.8,2.6],[-6.8,8.9,8.8,1.8],[-1,11.7,10.5,.6],[5.5,10,9,-.4],[8.6,6.34,5.74,-1.4]],13)
  loft(bladder,'emberWall',[[-7.2,3.89,6.43,5.6],[-4.6,6.5,10.5,4],[1.2,8.7,11,3.4],[5.2,9.1,8.2,1.6],[6.7,6.6,5.5,1.2]],15)
  for(const h of sides){
    wedge(bladder,'vesicle',[-4.7,1.36,8*h],[3.35,4.69,9.1*h],1.38,.88)
    wedge(bladder,'vesicle',[-5.7,-2.63,8*h],[3.68,-4.92,9.1*h],1.32,.69)
    oval(bladder,'velvet',[11.02,2.1,4.5*h],[1.85,2,1.63],null,10)
    oval(bladder,'oldPlate',[12.2,2.7,4.72*h],[.78,.73,.73],null,9)
    oval(bladder,'vesicle',[10.69,-2.7,4.76*h],[2.76,1.55,2.9],null,11)
  }
  oval(bladder,'oldPlate',[12.12,-1.36,0],[2.1,1.5,2.5],null,10)
  oval(bladder,'gold',[13.21,-1.16,0],[.71,.92,1.47],null,10)
  loft(mantle,'midnightFin',[[.9,10.5,7.8,-4],[5.8,10.4,7.3,-5.2],[8.7,9,5.3,-5],[10,4.4,3.41,-4.5]],12)
  const dorsal=bone(mantle,'dorsal_cowl',[-6.05,8.2,0])
  loft(dorsal,'midnightFin',[[0,6.48,3.13],[2.95,5.1,1.58,-1.9],[6.3,3.1,.92,-4.5],[8.8,.31,.25,-7.2]],9)
  wedge(dorsal,'ink',[-2.6,4.6,0],[-10.9,9.9,0],1.97,1.01)
  const vanes=sides.map(h=>{
    const b=bone(mantle,'tail_flute'+h,[-10.5,2.15,h*3.1])
    wedge(b,'midnightFin',[.78,.8,0],[-7.6,3.06,h*2.71],3.85,1.57)
    wedge(b,'midnightFin',[-3.01,1.3,.62*h],[-10.2,-1.3,h*4.88],2.37,.94)
    wedge(b,'ivorySpine',[-5.01,1.29,h*2.76],[-9.45,.34,h*4.19],.87,.49)
    return {b,h}
  })
  const spines=[]
  for(const h of sides){
    for(const [i,[x,y,z,dx,dy,dz]] of [
      [-7,6.4,5.4,-6.7,4.9,3.8],[-.5,7.4,5.8,-3.2,5.1,4.6],
      [5.8,5.65,5.3,3.84,4.13,4.35],[-5.8,2.5,9.1,-2.2,.98,6.12],
      [3.4,.23,10.2,1.7,-.78,6.1],[-4.1,-4.62,7.2,-3.5,-3.45,4.2]
    ].entries()){
      const b=bone(mantle,'fin_spine'+h+'_'+i,[x,y,z*h])
      const p=[dx,dy,dz*h]
      oval(b,'vesicle',[0,0,0],[2.25,1.79,2.14],null,9)
      wedge(b,'ivorySpine',[0,0,0],p,i===3||i===4?2.05:1.81,i>2?1.61:1.31)
      spines.push({b,h,i})
    }
  }
  const feelers=[]
  for(const h of sides)for(let i=0;i<2;i++){
    const b=bone(mantle,'oral_arm'+h+'_'+i,[i?5:-2.8,-4.7,h*(i?5.9:7.3)])
    const tip=bone(b,'oral_end'+h+'_'+i,[0,-4.6,0])
    loft(b,'midnightFin',[[-5,.91,.85],[-2.8,1.19,1.29],[.37,1.84,1.6]],8)
    loft(tip,'vesicle',[[-4.15,.1,.1,-.7],[-2.03,.71,.69,-.24],[.55,.99,.9]],8)
    feelers.push({b,tip,h,i})
  }
  const animate=(a,u,force=0,style='h')=>{
    const expand=smooth(u),rise=style==='u',fold=style==='d'
    root.position.y=0
    mantle.position.y=16.1+1.26*s(a)*(1-expand)+.88*expand+force*(rise?4.8:fold?-3.8:.9)
    mantle.scale.set(1+.18*expand-.14*force,1+.14*expand+.12*force,1+.23*expand-.14*force)
    turn(mantle,5*s(a)*(1-expand)+(fold?29:14)*force,4*c(a)*(1-expand),-5+5*c(a)*(1-expand)+expand*5+(rise?37:fold?-39:22)*force)
    bladder.scale.set(1+.063*s(a)*(1-expand)+.07*expand,1+.052*c(a)*(1-expand)+.12*expand,1+.09*expand)
    turn(dorsal,7*c(a)*(1-expand),0,-8*expand+(rise?36:-12)*force)
    for(const {b,h} of vanes)turn(b,h*(8*s(a+h)*(.9-expand*.65)+19*expand),h*(7*c(a)+15*force),12*force)
    for(const {b,h,i} of spines)turn(b,h*(-20+27*expand)*.59,h*(5-8*expand),h*3*s(a+i)-force*(rise?32:12)*(i<3?1:.68))
    for(const {b,tip,h,i} of feelers){
      turn(b,h*(9+5*c(a+h)-12*expand),0,-18-i*8+11*s(a+i+h)-expand*21-force*(rise?43:11))
      turn(tip,h*5*s(a+.6),0,10*c(a+i)+expand*31+force*32)
    }
    placeAboveDeck(root,.65)
  }
  return {root,head,pose:(a,u)=>animate(a,u),recoil:(style,t)=>animate(t*pi*.67,0,impact(style,t),style)}
}

function coralCrown(head,h){
  const tall=h===1
  const brow=bone(head,'ivory_crown'+h,[1,10.3,h*7.6])
  loft(brow,'deadRib',[[0,6.7,4.75], [5.21,6.15,5.01,-2.3,h*1.1],
    [11.2,5.93,4.16,-6.31,h*3.0],[18.65,3.8,2.73,-13.4,h*6.32],
    [tall?24.8:20.2,1.9,1.8,-17.9,h*6.6],[tall?27:21.8,.15,.14,-20.8,h*7.7]],11)
  wedge(brow,'ivorySpine',[1.69,5.2,h*2.67],[-16.4,tall?22.1:17.5,h*8.9],4.27,2.91)
  wedge(brow,'ivorySpine',[-10.7,14.1,h*6.1],[-7.3,tall?28.8:24.06,h*12.2],3.32,2.44)
  wedge(brow,'deadRib',[-4.8,8.16,h*2.96],[4.54,18.2,h*9.12],3.04,2.56)
  wedge(brow,'ivorySpine',[-6.7,11.46,h*3.9],[-24.1,15.44,h*11.98],3.19,2.02)
  return brow
}

function ribWing(body,h){
  const hinge=bone(body,'scapula'+h,[-15.6,6.9,h*13.6])
  oval(hinge,'godShale',[1.4,-.1,0],[6.2,7.3,5.6],null,10)
  wedge(hinge,'deadRib',[1.6,-2.7,0],[-4.7,9.6,h*6.4],3.7,2.87)
  const fins=[]
  for(let i=0;i<3;i++){
    const a=bone(hinge,'suspended_rib'+h+'_'+i,[-2.6-i*6.44,7.5-i*5.83,h*(8.6+i*2.34)])
    const len=[31.4,27.2,22.7][i]
    loft(a,i===1?'ivorySpine':'deadRib',[
      [-1.0,3.6,2.8,1.7],[4.64,3.89,3.39,1.0],[len*.48,2.97,2.72,-5.94],
      [len*.77,2.48,2.1,-10.2],[len,1.3,1.45,-15.23],[len+1,.18,.47,-15.89]
    ],10)
    wedge(a,'ivorySpine',[.65,5.64,h*.99],[-11.85,len*.81,h*1.43],2.49,1.26)
    if(i!==2){
      // The tendons end in a second drifting piece with a visible gap.
      const broken=bone(a,'rib_islet'+h+'_'+i,[-18.8,len+4.6,h*.94])
      loft(broken,'deadRib',[[-2.26,1.56,1.23], [1.9,2.58,1.5,-1.18],[5.8,1.41,.96,-3.02],[8.53,.25,.32,-4.24]],8)
      wedge(a,'seaHeart',[-14.45,len-2.6,0],[-16.63,len+2.1,h*.21],.81,.57)
      fins.push({a,broken,i})
    }else fins.push({a,i})
  }
  return {hinge,fins,h}
}

function sinew(body,i,anchor,lengths,widths){
  let parent=body
  return lengths.map((len,j)=>{
    const b=bone(parent,'void_sinew'+i+'_'+j,j?[0,-lengths[j-1],0]:anchor)
    const w=widths[j],end=widths[j+1]
    oval(b,'trenchLimb',[0,0,0],[w,w*.86,w*.88],null,9)
    loft(b,j%2?'trenchLimb':'midnightFin',[
      [-len-.5,end,end*.86],[-len*.55,(end+w)*.49,(end+w)*.42],[.48,w,w*.86]
    ],9)
    if(j<lengths.length-1){
      const outside=i%2===0?1:-1
      wedge(b,'trenchLimb',[.21,-.5,w*outside*.79],[-.35,-len*.75,w*outside*.87],w*.52,w*.34)
      oval(b,j===1?'seaHeart':'godShale',[-w*.71,-len*.39,w*outside*.42],[w*.29,w*.54,w*.34],null,8)
    }
    parent=b
    return b
  })
}

export function leviathan(){
  const root=bone(null,'sea_saint_ossuary'),body=bone(root,'hollow_trunk')
  root.scale.set(1,.72,1)
  const head=bone(body,'crown_skull',[17.6,15.8,0])
  loft(body,'godShale',[[-19.5,10.7,12.2,-5.5],[-12,20.7,17.2,-7],
    [5.68,24,20,-8.3],[15.25,21.9,17.6,-8.0],[24.44,13.56,10.9,-6.35],[29.28,5.7,5.8,-7.8]],15)
  loft(body,'midnightFin',[[-16.25,9.2,11.4,-16.6],[-10.7,14.2,14.2,-15.3],
    [4.64,20,16.0,-16.3],[12.23,20.45,13.75,-18.6],[22.1,10,8,-17.6]],13)
  for(const h of sides){
    // Old armor underneath the new scapula, large enough to read as a
    // surviving mechanical plate beneath the crushed rib assembly.
    box(body,'velvet',[-12.6,-1.81,h*19.2],[22.1,14.2,5.1],[h*12,7*h,17])
    box(body,'oldPlate',[-15.8,1.72,h*20.64],[14.2,8.32,4.13],[h*8,5*h,17])
    wedge(body,'godShale',[-28.36,5.57,h*12.8],[-44.07,14.2,h*6.49],6.33,4.18)
    wedge(body,'oldPlate',[-22.9,-1.15,h*21.25],[-11.84,-4.82,h*24.2],2.12,1.4)
    wedge(body,'ink',[-21.63,16.6,h*13.9],[-7.48,10.27,h*19.01],2.32,1.74)
    wedge(body,'midnightFin',[-22.46,15.4,h*14.6],[-10.51,7.43,h*19.87],2.11,1.25)
    wedge(body,'seaHeart',[-12.44,9.69,h*19.27],[-4.35,3.84,h*19.31],.82,.63)
    for(let i=0;i<3;i++){
      wedge(body,'trenchLimb',[-20.1+i*7.4,-13.3+i*2.5,h*11.4],[-18.2+i*8.1,-21+i*2.75,h*19.32],4.35-i*.53,3.05)
    }
  }
  const core=bone(body,'exposed_heart',[2.5,-5.41,0])
  loft(core,'teal',[[-15.8,.42,.64,4.68],[-10.72,6.1,10.4,2.5],
    [-2.2,10.6,15.84,1.6],[8.5,10.2,14.8,-.4],[15.6,4.26,7.26,-3.15]],12)
  loft(core,'seaHeart',[[-12.2,2.1,3.35,8.7],[-8.11,5.1,9.2,7.3],[-1.59,8.27,13.88,5.62],
    [5.82,8.27,13.17,4.64],[11.6,5.74,9.08,1.4],[14.26,1.7,2.61,-.72]],11)
  oval(core,'ice',[12.16,1.3,0],[3.68,7.66,7.92],null,15)
  for(const h of sides){
    wedge(core,'seaHeart',[7.8,-6.1,h*10.7],[1.48,4.39,h*14.93],2.32,1.7)
    wedge(body,'deadRib',[12.5,-14.67,h*12.28],[15.37,-4.63,h*17.84],4.68,2.91)
    wedge(body,'deadRib',[6.23,13.06,h*12.3],[11.48,6.19,h*18.4],3.92,2.84)
  }

  loft(head,'godShale',[[-12.18,8.1,10,9.32],[-7.2,16.22,12.9,8.4],[-.28,16.4,13.7,7.64],
    [10.84,12.7,11.3,4.5],[15.5,6.12,6.7,3.07]],12)
  loft(head,'deadRib',[[2.94,12.22,12.52,6.6],[7.78,14.1,12.14,5.8],[13.9,10.61,9.26,3.31],[16.12,5.4,3.97,2.88]],10)
  oval(head,'ink',[16.67,-5.12,.11],[10.1,8.1,10.5],null,13)
  oval(head,'seaHeart',[23.28,-7.81,.25],[4.94,4.95,5.62],null,12)
  oval(head,'led',[26.33,-8.25,.25],[1.34,2.58,2.97],null,12)
  const crowns=sides.map(h=>({h,joint:coralCrown(head,h)}))
  for(const h of sides){
    // Cheek blades leave the iris band open on either flank.
    wedge(head,'ivorySpine',[4.94,7.12,h*11.4],[22.2,1.53,h*8.82],4.82,2.92)
    wedge(head,'deadRib',[6.8,-4.6,h*9.46],[20.35,-19.47,h*8.52],4.79,2.63)
    wedge(head,'ivorySpine',[19.45,-13.11,h*9.17],[25.13,-20.45,h*6.18],2.78,2.21)
    for(const [i,[x,y,z]] of [[5.4,1.83,11.76],[12.58,-.71,11.86],[19.16,-3.92,9.47]].entries()){
      const socket=bone(head,'lower_eye'+h+'_'+i,[x,y,h*z])
      turn(socket,h*12,-h*24,-22)
      oval(socket,'velvet',[0,0,0],[4.76,2.54,2.51],null,9)
      oval(socket,'seaHeart',[.48,-.5,h*1.2],[3.73,1.6,1.69],null,11)
      oval(socket,'led',[1.07,-.66,h*2],[2.21,.65,.62],null,9)
    }
  }

  const wings=sides.map(h=>ribWing(body,h))
  const arms=[
    [-17,-15,-14,-115,5],[-15,-14,15,115,5],
    [6,-14,15,49,5],[9,-13,-15,-44,5],[-18,-15,2,169,4],
    [16,-9,2,10,4],[-2,-15,18,94,4]
  ].map(([x,y,z,yaw,n],i)=>{
    const len=(n===5?[10.8,11.5,10.6,9.25,6.7]:[9.6,9.2,8.35,6.2]).map(k=>k*(i===1?1.08:1))
    const widths=n===5?[5.5,4.84,4.02,3.02,1.89,.18]:[4.03,3.43,2.57,1.53,.14]
    return {chain:sinew(body,i,[x,y,z],len,widths),yaw,i}
  })
  const animate=(a,u,force=0,style='h')=>{
    const gather=smooth(Math.min(1,u/.68))
    const thrust=smooth(Math.max(0,(u-.68)/.32))
    const rise=style==='u',fold=style==='d'
    root.position.y=0
    body.position.set(-4.2*gather+17.6*thrust,41.2+2.95*s(a)-4.1*gather+3.7*thrust+force*(rise?3.87:fold?-4.5:0),0)
    turn(body,4*s(a)*(1-gather)+(fold?-11:9)*force,4.6*s(a)*(1-gather),-4.2+3.5*c(a)-9*gather-8*thrust+force*(rise?14:fold?-17:9))
    turn(head,2.3*s(a),-12+7*c(a)*(1-gather)-7*gather,-8+3.7*s(a)+14*gather-24*thrust+(rise?13:fold?-19:-7)*force)
    core.scale.set(1+.09*s(2*a)+.08*thrust,1-.17*gather+.26*thrust,1-.18*gather+.29*thrust)
    for(const {h,joint} of crowns){
      turn(joint,h*(4.57*s(a+h)+9*gather-14*thrust),h*3.7*s(a),-8*gather+10*thrust+force*7)
    }
    for(const {hinge,fins,h} of wings){
      turn(hinge,h*(16+9*s(a+h*.48)-25*gather+29*thrust+13*force),h*(12+11*gather-16*thrust),8+5*s(a+h)+13*gather-13*thrust)
      for(const {a:rib,broken,i} of fins){
        turn(rib,h*(33+i*15+8*s(a+h+i)-16*gather+5*thrust),h*(7-i*6),15+i*8+7*s(a-i))
        if(broken)turn(broken,h*12*s(a-i),h*(8+7*c(a+i)),13*s(a+i)+11*thrust)
      }
    }
    for(const {chain,yaw,i} of arms)chain.forEach((b,j)=>{
      const w=a-i*1.12-j*.64
      if(j===0)turn(b,8*s(w),-yaw+(i%2?15:-15)*gather+12*s(w),49+14*s(w)-16*gather+22*thrust-16*force)
      else turn(b,7*c(w),7*s(w)+thrust*11,(j===chain.length-1?54:-15)+21*s(w)+gather*10+thrust*13+force*(rise?-14:15))
    })
    placeAboveDeck(root,.35)
  }
  return {root,head,pose:(a,u)=>animate(a,u),recoil:(style,t)=>animate(t*1.64,0,impact(style,t)*.76,style)}
}
