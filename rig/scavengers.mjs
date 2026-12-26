import {rad,V,point,s,c,box,tube,oval,wedge,bone,turn,orient,ik} from './mesh.mjs'
const sides=[1,-1],pi=Math.PI

// A litter of river salvage machines, each with a different silhouette and windup.
function tread(b,p,r,t=2.5){
  tube(b,'rubber',p,r,r,t,[90,0,0],12)
  for(let i=0;i<10;i++){
    const a=i*pi/5
    box(b,'iron',[p[0]+s(a)*r,p[1]+c(a)*r,p[2]],[r*.41,1.31,t+.05],[0,0,-i*36])
  }
  tube(b,'steel',p,r*.65,r*.65,t+.28,[90,0,0])
  tube(b,'oxide',p,r*.48,r*.48,t+.65,[90,0,0])
  tube(b,'ink',p,r*.28,r*.28,t+1,[90,0,0])
}
function piston(b,len,w=2) {
  tube(b,'steel',[0,-len*.5,0],w*.93,w*.63,len)
  tube(b,'rubber',[0,-len*.27,0],w*1.2,w*.92,len*.46)
  tube(b,'chrome',[0,-len*.72,0],w*.84,w*.76,1.7)
  oval(b,'iron',[0,0,0],[w*1.35,w*1.32,w*1.27])
}
function legPair(base,x,y,z,len,label,size){
  return sides.map(h=>{
    const thigh=bone(base,label+h,[x,y,z*h])
    const knee=bone(thigh,label+'_joint'+h,[0,-len,0])
    const paw=bone(knee,label+'_claws'+h,[0,-len,0])
    piston(thigh,len,size)
    piston(knee,len,size*.78)
    box(paw,'rubber',[.82,0,0],[size*2.91,size*1.54,size*2.01])
    for(const i of [-1,1])wedge(paw,'chrome',[size*1.42,.32,i*size*.59],[size*3.1,-size*.71,i*size*.6],size*.67,size*.41)
    return {thigh,knee,paw,h,len,size}
  })
}
function feet(legs,phase,reach,lift,pole,offset=0){
  for(const {thigh,knee,paw,h,len,size} of legs){
    const p=phase+(h===1?0:pi)
    const base=point(thigh)
    ik(thigh,knee,V(base.x+offset+c(p)*reach,size*.77+Math.max(0,s(p))*lift,base.z+h*.95),V(pole,0,h*.27),len)
    orient(paw,0,-h*9,Math.min(0,c(p)*16))
  }
}
function eye(b,p,scale=1){
  const mount=bone(b,'lens_'+b.name,p)
  mount.scale.setScalar(scale)
  oval(mount,'ink',[0,0,0],[2.74,4.37,4.72])
  oval(mount,'plasma',[1.1,0,0],[2.8,3.46,3.84])
  oval(mount,'hazard',[2.17,0,0],[2.14,2,2.13])
  oval(mount,'snow',[3.86,.18,0],[.84,1.08,1.25])
}
function mite(){
  const root=bone(null,'skitter'),body=bone(root,'motor')
  const legs=[-1,0,1].map(k=>legPair(body,k*4.3,0,4.6,6,'leg'+k,1.24))
  const head=bone(body,'tank',[1,2.18,0])
  oval(body,'iron',[0,0,0],[8.12,5.25,6.4])
  oval(head,'scale',[-.61,.42,0],[8.21,6.7,7.33])
  oval(head,'oxide',[-1.2,2.71,0],[7.64,5.32,6.97])
  box(head,'ink',[-2.8,6.64,0],[5.6,2.26,6.47],[0,0,6])
  tube(head,'iron',[-3.28,8,0],2.62,2.87,2.1)
  for(const h of sides){
    tube(head,'steel',[-2.23,2,6.25*h],3.36,3.36,1.43,[90,0,0])
    tube(head,'plasma',[-2.23,2,7.11*h],1.8,1.8,.58,[90,0,0])
    wedge(head,'bone',[3.37,3,h*3.56],[8.15,8.71,h*5.9],2.7,1.5)
    wedge(head,'steel',[6,-2,3.59*h],[10.83,-5.8,2.55*h],2.31,1.7)
  }
  eye(head,[6.29,.1,0],1.08)
  return {root,head,pose:(a,u)=>{
    body.position.y=7.43+Math.abs(s(a*2))*1.03-u*1.6
    turn(head,0,4*s(a),5*c(a*2)+u*21)
    root.updateMatrixWorld(true)
    legs.forEach((leg,k)=>feet(leg,a+pi*k,3.44,3.4,k===2?1:-1,k*2-2))
  }}
}
function hound(){
  const root=bone(null,'jackal'),belly=bone(root,'belly')
  const rump=bone(belly,'haunch',[-8,0,0]),heart=bone(belly,'heart',[6,1,0])
  const head=bone(heart,'skull',[9,4,0]),jaw=bone(head,'jaw',[2,-2,0])
  const tail=bone(rump,'wire',[-4,1,0])
  const legs=[legPair(rump,0,.85,3.82,8.98,'rear',1.92),legPair(heart,0,0,4.15,8.81,'fore',1.81)]
  oval(rump,'scale',[0,0,0],[6.89,5.74,5.14])
  oval(heart,'iron',[0,2,0],[9,7.32,6.38])
  box(belly,'ink',[0,0,0],[18,6,7],[0,0,10])
  tube(belly,'scale',[0,2,0],3.55,3.55,15,[0,0,101])
  for(const h of sides){
    for(let k=0;k<3;k++){
      box(belly,'bone',[k*2.94-5,.75,h*4.75],[1.41,6.22,1.31],[h*9,0,-29])
      wedge(heart,k===0?'bone':'scale',[4-k*2.06,6,h*2.9],[-4-k*4,12-k*.2,h*3.99],3.3,2.21)
    }
    tube(heart,'oxide',[1,3,h*5.86],4.38,4.37,2.1,[90,0,0])
    tube(heart,'iron',[1,3,h*7.13],3.13,3.14,1.18,[90,0,0])
    tube(heart,'plasma',[1,3,h*7.8],1.68,1.69,.42,[90,0,0])
    box(head,'plasma',[4,.6,h*3.52],[6.22,1.72,1.55],[0,0,-21])
    wedge(head,'bone',[-.92,3.6,h*2.84],[-4.99,10.1,h*5.17],2.25,1.6)
    wedge(head,'chrome',[8,-1,h*2],[8.92,-5.4,h*2],1.28,1)
  }
  oval(head,'rubber',[2,.2,0],[6,4.72,4.44])
  box(head,'bone',[5.12,2.54,0],[11.68,3.44,7.84],[0,0,-16])
  box(head,'ink',[10.43,.75,0],[2.57,2.49,5.31],[0,0,-16])
  box(jaw,'oxide',[4.72,-1,0],[10.06,2.03,5.27])
  for(let i=0;i<5;i++)box(tail,i%2?'oxide':'rubber',[-2.6*i,i*1.43,0],[4.7,2.23,1.9],[0,0,-28])
  wedge(tail,'plasma',[-11,6,0],[-17,7.2,0],1.95,1.38)
  return {root,head,pose:(a,u)=>{
    belly.position.y=12.9+c(2*a)*1.12-u*3.05
    turn(heart,0,0,-4+5*c(a*2)-u*28)
    turn(rump,0,0,-10*s(a))
    turn(tail,0,9*c(a),12*s(a)+5)
    turn(head,0,0,-8+4*s(a)+u*32)
    turn(jaw,0,0,-9-5*s(2*a)-u*28)
    root.updateMatrixWorld(true)
    feet(legs[0],a,8.54,6.8,1,-1.5)
    feet(legs[1],a+pi,8.25,7.1,-1,3.8)
  }}
}
function wasp(){
  const root=bone(null,'hornet'),head=bone(root,'camera')
  oval(head,'teal',[0,0,0],[7,7.8,7.4])
  oval(head,'iron',[1,-1,0],[7.54,5.29,8.01])
  eye(head,[6.33,-.4,0],1.3)
  const rails=[]
  for(const h of sides){
    const wing=bone(head,'vanes'+h,[-2,2,h*5.32])
    rails.push(wing)
    box(wing,'ink',[-2.1,.66,h*5.6],[6.8,4.1,10.53],[0,30*h,0])
    box(wing,'chalk',[-2.12,1.83,h*6.91],[8,3.12,12.5],[0,30*h,0])
    box(wing,'plasma',[-2.72,2.13,h*12.23],[7.05,2.15,2.4],[0,30*h,0])
    tube(wing,'rubber',[-5,-.38,h*10.33],3.4,2.5,5.66)
    tube(wing,'violet',[-5,-3.48,h*10.33],2.5,1.83,1.95)
    wedge(wing,'steel',[-3,0,h*6],[-13,-12,h*10],2.27,1.61)
    box(head,'bone',[3,4,4.78*h],[8.78,3.32,3.23],[0,0,-11])
    tube(head,'plasma',[1.6,-1,h*7.71],2.04,2.08,1.12,[90,0,0])
  }
  wedge(head,'ink',[-1,4.32,0],[-9,14,0],1.67,1)
  return {root,head,pose:(a,u)=>{
    head.position.y=20.75+2.19*s(a)-u*1.5
    turn(head,0,7*s(a),-8+8*c(a)+u*19)
    rails.forEach((w,k)=>turn(w,(k===0?1:-1)*(31*c(a*2)-30*u),0,0))
    root.updateMatrixWorld(true)
  }}
}

function ram(){
  const root=bone(null,'paver'),hip=bone(root,'hip'),spine=bone(hip,'bulk')
  const head=bone(spine,'mask',[7.4,16,0])
  const legs=legPair(hip,0,0,6.4,10.4,'leg',3.62)
  oval(spine,'iron',[0,8,0],[10,12,11])
  box(spine,'oxide',[0,10,0],[16,13,22])
  box(spine,'rubber',[7.25,9.43,0],[6.54,12.94,13.12])
  for(let k=0;k<4;k++)box(spine,'steel',[10.3,5.71+2.12*k,0],[1.68,1,11.62])
  const arms=[]
  for(const h of sides){
    const arm=bone(spine,'crane'+h,[1.15,13,h*12.37])
    const elbow=bone(arm,'clamp'+h,[0,-11,0])
    arms.push({arm,elbow,h})
    tread(arm,[0,0,0],8.4,7)
    piston(arm,12,4.05)
    piston(elbow,13,3.04)
    box(elbow,'oxide',[0,-8.1,.5*h],[12.3,14.4,10.48])
    box(elbow,'gold',[0,-9,.5*h],[12.41,6.77,10.88])
    for(let i=-1;i<=1;i++)box(elbow,'rubber',[i*3.75,-9,h*6],[2.27,6.8,.77],[0,0,24])
    box(elbow,'iron',[0,-15,.5*h],[12.8,4.8,10.09])
    box(elbow,'plasma',[6.21,-7,0],[.76,2.16,9.61])
    tube(spine,'steel',[-5,17,h*7.33],2.76,2.79,13.61)
    tube(spine,'rubber',[-5,23,h*7.33],3.12,3.01,3.11)
    box(head,'plasma',[3.21,.6,h*4.71],[6,2.43,2.21],[0,0,-19])
  }
  box(head,'rubber',[.87,-.81,0],[11.1,10.46,9.76])
  box(head,'gold',[1.22,4.36,0],[13.7,4.31,12.72],[0,0,-9])
  box(head,'plasma',[6.91,.38,0],[2.63,2.85,10.01])
  box(head,'snow',[8,.75,0],[.94,1.27,7.8])
  return {root,head,pose:(a,u)=>{
    hip.position.y=18.65+Math.abs(c(a))*2-u*1.8
    turn(spine,0,8*c(a),-8-4*s(a)+u*15)
    for(const {arm,elbow,h} of arms){
      turn(arm,h*-15,0,-17+19*h*s(a)+u*(h>0?157:94))
      turn(elbow,0,0,44+u*33)
    }
    root.updateMatrixWorld(true)
    feet(legs,a,7.1,4.96,1)
  }}
}
function reaper(){
  const root=bone(null,'reclaimer'),hull=bone(root,'excavator')
  const head=bone(hull,'furnace',[12,11,0])
  const legs=[-1,1].map(k=>legPair(hull,k*14,-2,13,17,'crawler'+k,4.26))
  const jaws=[],rotors=[]
  box(hull,'rubber',[0,1,0],[40,14,32])
  box(hull,'oxide',[0,9,0],[35,15,36])
  box(hull,'iron',[-5,15,0],[23,21,27])
  // Rear furnace and pipe manifolds remain visible when the machine charges upstage.
  box(hull,'steel',[-19,6,0],[5,16,28])
  box(hull,'ink',[-21.5,7,0],[2.4,12,25])
  for(let j=-2;j<=2;j++){
    box(hull,'scale',[-22.3,7,j*4.4],[2.1,10,2.7])
    box(hull,'hazard',[-22.8,8.3,j*4.4],[1.8,5.4,1.3])
  }
  for(let i=0;i<4;i++)box(hull,'rubber',[-14,18+i*2.45,0],[10,1.55,26])
  box(hull,'gold',[-14,15.9,0],[11,1.4,34])
  const mast=bone(hull,'radio',[-12,24,-12])
  box(mast,'ink',[0,8,0],[1.6,21,1.8],[0,0,9])
  box(mast,'plasma',[-1.5,18,0],[2.16,3,2.16])
  box(mast,'chrome',[-.5,8,0],[2.34,2.72,2.38])
  for(let i=0;i<3;i++)box(mast,'scale',[-5-i*5,15-i*.56,0],[5.3,5-i*.82,1.75],[0,0,-5+i*12])
  for(const side of sides){
    const g=bone(hull,'saw_arm'+side,[0,9,side*18])
    box(hull,'steel',[-10,17,side*15.7],[18,9,3.6])
    box(hull,'ink',[-11,16,side*18],[15,7,2.5])
    for(let j=0;j<3;j++)box(hull,'hazard',[-16+j*4,16,side*19.4],[2.12,4.5,1.22],[0,0,-18])
    box(hull,'rubber',[-12,6,side*16.3],[15,11,4],[0,0,-20])
    box(hull,'gold',[-13,8,side*18.5],[10.5,2.1,1.34],[0,0,-20])
    box(hull,'chrome',[-19,4,side*17.5],[3.33,10,2],[0,0,-8])
    box(g,'iron',[9,-1,0],[25,11,8])
    box(g,'gold',[8,2,0],[19,8,10])
    for(let l=0;l<4;l++)box(g,'ink',[1+l*4,2,5.07*side],[2.5,8,.7],[0,0,-27])
    const saw=bone(g,'rotor'+side,[21,-4,side*3])
    tread(g,[0,0,0],7.83,12)
    tube(saw,'ink',[0,0,0],13,13,6,[90,0,0],24)
    tube(saw,'oxide',[0,0,0],10.9,10.9,7,[90,0,0],16)
    tube(saw,'iron',[0,0,0],7.17,7.17,7.61,[90,0,0],12)
    tube(saw,'plasma',[0,0,0],4.93,4.93,8.25,[90,0,0])
    tube(saw,'ink',[0,0,0],3.21,3.21,8.56,[90,0,0])
    tube(saw,'hazard',[0,0,0],1.93,1.93,9.5,[90,0,0])
    for(let i=0;i<6;i++){
      const a=i*pi/3
      box(saw,'steel',[9.4*c(a),9.4*s(a),side*3.8],[3.6,2.24,1.38],[0,0,i*60])
      box(saw,'chrome',[9.8*c(a),9.8*s(a),side*4.21],[1.88,1.79,1.24])
    }
    for(let i=0;i<12;i++){
      const a=i*pi/6
      wedge(saw,'chrome',[11*c(a),11*s(a),0],[16.4*c(a+.24),16.4*s(a+.24),0],2.74,2.95)
    }
    rotors.push([g,saw])
    const jaw=bone(head,'mandible'+side,[2,-5,side*9])
    jaws.push(jaw)
    wedge(jaw,'bone',[6,-3,0],[22,1,-side*4],5.6,4.2)
    wedge(jaw,'chrome',[8,-5,0],[23,1,-side*4],2.63,4.09)
    tube(jaw,'steel',[4,-5,side*3.65],3.1,3.1,2.3,[90,0,0])
    wedge(head,'steel',[1,8,side*11.82],[20,16,side*13.95],4.22,3.62)
    wedge(head,'gold',[4,9,side*12.7],[17,16,side*13.8],3.21,3.16)
    box(jaw,'rubber',[2,-4,0],[16,6.32,6])
    for(let l=0;l<3;l++){
      tube(hull,'steel',[-12+l*6,21,side*10],2.7,3,21+l*3)
      tube(hull,'ink',[-12+l*6,29+l*1.5,side*10],3.21,3,3.64)
      tube(hull,'hazard',[-12+l*6,26+l*1.5,side*10],3.17,3,2.1)
    }
  }
  oval(head,'iron',[2,2,0],[13,13,15])
  box(head,'scale',[2,7,0],[20,9,28],[0,0,-10])
  box(head,'plasma',[12,5,0],[2,5,23],[0,0,-10])
  box(head,'oxide',[1,13,0],[19,5,27],[0,0,-11])
  box(head,'gold',[2,15.6,0],[17,1.39,19],[0,0,-11])
  for(let n=-1;n<=1;n++){
    box(head,'ink',[2,16.3,n*5],[10.7,1.54,3.41],[0,0,-11])
    box(head,'chrome',[-.2,16.9,n*5],[3.6,1.5,2.45],[0,0,-11])
  }
  box(head,'ink',[13,7,0],[3,4.89,23.6],[0,0,-14])
  box(head,'gold',[14.6,8.6,0],[1.5,1.5,21.99],[0,0,-14])
  box(head,'plasma',[14,5.2,0],[1.5,1.85,19.45])
  eye(head,[12,-1,0],2.43)
  for(let n=-2;n<=2;n++)wedge(head,'chrome',[10,-5,n*4],[16,-11,n*4],1.9,1.8)
  return {root,head,pose:(a,u)=>{
    hull.position.y=27+1.71*s(2*a)+3*u
    turn(hull,0,4*s(a),-3+4*s(a*2)+4*u)
    turn(head,0,5*c(a),3*c(a)+u*17)
    turn(mast,0,0,6*s(a*2)-u*13)
    rotors.forEach(([arm,w],i)=>{
      turn(arm,0,(i===0?-1:1)*13,-11+11*s(a+pi*i)+u*62)
      turn(w,0,0,a/rad*1.5)
    })
    jaws.forEach(b=>turn(b,0,0,-11-5*s(2*a)-u*24))
    root.updateMatrixWorld(true)
    legs.forEach((leg,i)=>feet(leg,a+pi*i,9,7.6,i===0?1:-1,i===0?-2:4))
  }}
}
export const machines=[mite,hound,wasp,ram,reaper]

// Damage clips run on the real hinge chains. Ground travel and ballistics
// are applied by combat.ts, leaving the shadow on the carriageway.
export function recoil(m,k,style,t){
  const ram=k===3,fly=k===2,boss=k===4
  const peak=style==='d'?Math.min(1,t*2.7)*Math.min(1,(1-t)*3.3):style==='u'?Math.sin(.22+2.53*t):Math.cos(t*4.65)*(1-t)
  const heavy=boss?.43:ram?.76:1
  const throwUp=style==='u',fold=style==='d'
  const force=peak*heavy
  const body=m.root.children[0]
  // Restore the neutral rotations not animated by a locomotion cycle.
  if(k<2||ram)body.rotation.set(0,0,0)
  if(ram)m.head.rotation.set(0,0,0)
  m.pose(-.27+t*.72,0)
  const pitch=throwUp?40:fold?-41:26
  body.rotation.z+=pitch*rad*force
  body.rotation.x+=rad*(throwUp?23:fold?42:14)*force
  if(!fly){
    body.position.y+=force*(throwUp?3:fold?-[4,7,0,10,12][k]:-2)
    m.head.rotation.z+=force*rad*(fold?-23:22)
  }
  m.root.traverse(b=>{
    if(!b.isBone)return
    if(b.name.includes('_joint'))b.rotation.z+=force*rad*(throwUp?38:-17)
    if(b.name.includes('_claws'))b.rotation.z+=force*rad*(throwUp?-39:32)
    if(b.name==='jaw')b.rotation.z-=force*rad*31
    if(b.name==='wire')b.rotation.z+=force*rad*41
    if(b.name.startsWith('vanes'))b.rotation.x+=force*rad*(b.name.endsWith('-1')?59:-59)
    if(b.name.startsWith('crane'))b.rotation.z+=force*rad*(throwUp?88:fold?54:65)
    if(b.name.startsWith('saw_arm'))b.rotation.z+=force*rad*(throwUp?50:fold?12:26)
    if(b.name.startsWith('mandible'))b.rotation.z-=force*rad*25
  })
  m.root.updateMatrixWorld(true)
  if(fly)return
  let min=Infinity
  m.root.traverse(b=>{
    if(!b.isMesh)return
    const a=b.geometry.attributes.position,e=b.matrixWorld.elements
    for(let i=0;i<a.count;i++)min=Math.min(min,e[1]*a.getX(i)+e[5]*a.getY(i)+e[9]*a.getZ(i)+e[13])
  })
  body.position.y-=min
  m.root.updateMatrixWorld(true)
}

