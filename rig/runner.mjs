import {V,rad,s,c,bone,box,tube,oval,wedge,loft,turn,orient,ik,keys,point} from './mesh.mjs'

// All coordinates are in projected pixels at the source resolution. +X is forward.
function portrait(head){
  loft(head,'porcelain',[[-4.9,1.44,1.3,3.35],[-3.87,3.38,3.28,1.78],[-1.7,4.57,4.39,.96],[1.36,5.01,4.79],[4.32,2.69,3.45]],12)
  wedge(head,'porcelain',[4.4,-1.4,0],[6.03,-2.1,0],.89,.67)
  oval(head,'pearl',[-1.39,1.97,0],[6.23,5.38,6.16],null,14)
  oval(head,'silk',[-3.47,-.2,0],[3.94,4.95,5.11])
  for(const h of [-1,1]){
    const eye=bone(head,'temple'+h,[5.11,-.84,2.42*h])
    turn(eye,0,-h*30,0)
    box(eye,'ink',[.09,.14,0],[1.02,2.21,1.74])
    box(eye,'amber',[.6,-.39,0],[.62,1.27,1.19])
    box(eye,'ink',[.39,.87,.31*h],[.68,.79,2.57],[h*-16,0,0])
    wedge(head,'haze',[.87,3.44,h*4.25],[2.25,-5.81,h*4.68],1.71,1.01)
    wedge(head,'frost',[1.59,3.5,h*4.04],[1.78,-8.7,h*4.29],1.26,1.14)
    wedge(head,'moon',[-1.2,2.7,h*4.95],[-5.21,-5.81,h*4.94],2.06,1.31)
    wedge(head,'pearl',[2.1,3.2,h*4.31],[5.21,.62,h*3.89],1.57,1.35)
    if(h<0){oval(head,'garnet',[-1.54,2.6,-5.63],[2.94,3.1,1.68]);oval(head,'amber',[-1.54,2.6,-7.04],[1.07,1.2,.79])}
    wedge(head,'plum',[-1.65,2.54,5.6*h],[-10,1.12,6.5*h],1.38,.88)
    wedge(head,'brocade',[-1.4,1,6.05*h],[-2.3,-5.2,6.4*h],.48,.48)
    oval(head,'gold',[-2.3,-5.1,6.28*h],[.76,1.12,.79])
    wedge(head,'silk',[-1.2,2,4.46*h],[-2.15,-9.11,5.32*h],2.07,1.09)
    wedge(head,'pearl',[2.63,4.7,h*1.3],[5.26,.55,h*3.45],2.03,1.37)
    wedge(head,'pearl',[1.85,5.11,1.2*h],[3.21,-2.2,4.39*h],1.28,.89)
    wedge(head,'pearl',[-1.12,5.3,h*2.68],[-8.46,-1,h*4.17],1.95,1.16)
  }
  wedge(head,'pearl',[3,4.14,-.18],[5.99,-.46,-1.01],1.82,.91)
  wedge(head,'pearl',[.64,5.43,.2],[-5.42,7.73,1],1.03,.4)
  wedge(head,'pearl',[1.84,4.75,-2.1],[7.02,2.9,-3.04],.91,.53)
  const pos=[-1.86,2.78,5.57]
  for(let i=0;i<5;i++){
    const a=i*1.2566
    oval(head,i%2?'plum':'garnet',[pos[0]+c(a)*1.72,pos[1]+s(a)*1.71,pos[2]],[1.97,1.83,1.12])
  }
  oval(head,'gold',[-1.84,2.77,6.61],[1.29,1.29,.9])
  wedge(head,'plum',[-2.5,2.7,5.95],[-9.1,4.5,6],1.18,.79)
  wedge(head,'knot',[-2.4,2.5,6.03],[-8.3,.2,6.38],.89,.44)
}

function odachi(grip){
  const shaft=bone(grip,'tempered_steel')
  turn(shaft,0,0,-90)
  // Differential curvature of the spine and bright honed edge, then the angled kissaki.
  const rings=[4,10,21,33,43,49,52,54]
  const spine=[0,-.7,-1.23,-1.11,-.57,.07,.46,1.24]
  loft(shaft,'ink',rings.map((x,i)=>[x,i===7?.07:1.32-.033*i,i===7?.05:.58,-spine[i]]),8)
  loft(shaft,'edge',rings.map((x,i)=>[x,i===7?.039:.82-.018*i,i===7?.06:.64,-spine[i]+(i===7?0:.48)]),8)
  for(const d of [-1,1]){
    for(let i=0;i<4;i++)box(grip,'chrome',[7+i*2.35,-.07-i*.12,d*.6],[1.4,.56,.24],[0,0,-8])
    box(grip,'gold',[5.16,0,d*.56],[3,2.55,.51])
  }
  tube(grip,'velvet',[-4.1,0,0],1,1,15,[0,0,90])
  for(let i=0;i<7;i++)tube(grip,'plum',[-10.52+i*2.06,0,0],1.08,1.08,1.22,[0,0,72])
  tube(grip,'gold',[-11.66,0,0],1.23,1.23,1.04,[0,0,90])
  tube(grip,'gold',[3.29,0,0],4.11,4.11,1.37,[0,0,90],14)
  tube(grip,'ink',[2.78,0,0],3.87,3.87,.66,[0,0,90],14)
  tube(grip,'gold',[-2.48,0,0],2.21,2.21,.76,[0,0,90])
  // The belly of a curved blade can be lower than the point. Retain the
  // extremes of every cross-section for the floor constraint below.
  return rings.map((x,i)=>{
    const hi=spine[i]+(i===7?.07:1.32-.033*i)
    const lo=spine[i]-(i===7?.07:1.3-.018*i)
    return {x,hi,lo}
  })
}

// Three overlapping locks, each tapering to a separate tip. Their roots stay
// inside the hair cap. The narrow lower panels start under the obi.
function lock(parent,name,anchor,widths,depths,len,paint){
  const links=[]
  for(let j=0;j<widths.length-1;j++){
    const b=bone(parent,name+j,j?[0,-len,0]:anchor)
    const w=widths[j],n=widths[j+1],d=depths[j],e=depths[j+1]
    loft(b,Array.isArray(paint)?paint[j]:paint,[[-len-.46,n,e],[-len*.54,(w+n)*.52,(d+e)*.54],[.38,w,d]],9)
    links.push(b);parent=b
  }
  return links
}
export function runner(){
  const root=bone(null,'root'),hip=bone(root,'pelvis'),spine=bone(hip,'spine')
  const head=bone(spine,'head',[.1,20,0])
  portrait(head)
  const pom=bone(head,'hair_anchor',[-4.41,1,0])
  const hair=[
    lock(pom,'fall_', [0,.3,-.1],[3.72,3.83,3.65,3.13,1.75,.05],[5.32,5.17,4.92,3.5,1.62,.09],8.87,['pearl','pearl','pearl','haze','haze']),
    lock(pom,'under_', [1.77,-.91,-2.59],[2.31,2.8,2.49,1.78,1.38,.11],[2.98,2.44,2.18,1.61,.95,.08],7.32,'haze'),
    lock(pom,'wisp_', [.3,1.07,2.68],[1.75,1.63,1.35,1.11,.07],[2.74,2.35,1.43,1.14,.08],9.76,'pearl')
  ]
  // Two narrow layers taper with their own parent lock.
  wedge(hair[1][3],'moon',[.33,-1,-.4],[2.84,-12.11,-.1],1.13,.86)
  wedge(hair[0][3],'pearl',[-.6,-1,1.07],[-3.72,-13.31,1.44],1.19,.96)
  const strand=bone(hair[0].at(-1),'hair_tip',[0,-8.87,0])
  const tail=bone(hip,'obi_knot',[-4.5,3.06,0])
  const trains=[1,-1].map(h=>lock(hip,'panel'+h+'_',[-2.15,2.82,h*3.07],[2,3.25,3.57,2.28,.14],[2.1,2.23,2.1,1.56,.1],5.94,h>0?'hem':'lining'))
  // Crimson lining and an ivory dart keep the two tails readable at speed.
  for(const [i,panel] of trains.entries()){
    const side=i?-1:1
    for(let j=0;j<3;j++){
      box(panel[j],'lining',[-1.34,-2.9,side*1.81],[2.29,6.29,.79])
      box(panel[j],'brocade',[1.72,-2.86,side*1.71],[.51,6.16,.61])
    }
    wedge(panel[3],'lining',[-.96,0,side*1.3],[-1.45,-6.23,0],1.86,1.01)
  }
  oval(hip,'velvet',[0,.38,0],[3.36,3.16,4.6])
  loft(spine,'velvet',[[0,3.39,4.25],[5,2.49,3.11],[9,3.14,3.77,.41],[12,4.21,4.68,.58],[14.72,3.07,5.44],[16.4,2.3,3.41],[17.4,1.66,1.85]],12)
  loft(spine,'ink',[[1,3.55,4.27],[4.64,2.96,3.61],[7.17,3.15,3.85],[8.28,3.68,3.95]])
  tube(spine,'gold',[0,8.18,0],3.84,3.77,.61)
  tube(spine,'ink',[0,16.51,0],2.49,2.77,4.08)
  tube(spine,'gold',[0,17.81,0],2.69,2.69,.53)
  for(const h of [-1,1]){
    box(spine,'silk',[3.32,12.11,1.68*h],[2.4,9.52,2.22],[h*37,0,-7])
    wedge(spine,'brocade',[3.27,14.53,3.46*h],[3.6,7.27,-.53*h],.94,.74)
    oval(spine,'knot',[2.88,14.86,4.12*h],[1.45,1.38,1.24])
    box(spine,'hem',[.37,13.89,4.27*h],[5.46,2.91,2.51],[h*-16,0,4])
    box(spine,'lining',[.31,13.21,h*5.53],[4.94,.8,.69],[0,0,4])
    box(spine,'silk',[-2.39,12.11,3.36*h],[1.98,8.19,2.1],[h*17,0,13])
    oval(hip,'plum',[-4.28,3.51,2.91*h],[2.65,2.41,2.12])
    wedge(hip,'knot',[-4.36,3.47,2.57*h],[-11.58,6.3,3.58*h],1.83,1.1)
  }
  tube(hip,'plum',[0,2.71,0],4.12,4.43,3.9)
  tube(hip,'knot',[0,3.23,0],4.42,4.49,1.57)
  box(hip,'gold',[4.26,3.23,0],[1.29,1.86,2.32])
  const limbs=[]
  for(const side of [1,-1]){
    const thigh=bone(hip,'thigh'+side,[0,0,2.36*side])
    const shin=bone(thigh,'shin'+side,[0,-12.94,0])
    const shoe=bone(shin,'boot'+side,[0,-12.54,0])
    const arm=bone(spine,'shoulder'+side,[0,13.62,side*4.96])
    const elbow=bone(arm,'forearm'+side,[0,-9.4,0])
    const hand=bone(elbow,'glove'+side,[0,-8.48,0])
    limbs.push({thigh,shin,shoe,arm,elbow,hand,side})
    loft(thigh,'velvet',[[-13.4,1.46,1.26],[-10.74,1.68,1.51],[-4,2.43,2.13],[-.46,2.56,2.18],[.9,1.88,1.71]])
    tube(thigh,'ink',[0,-8.24,0],2.11,1.95,2.88)
    tube(thigh,'gold',[0,-7.07,0],2.22,2.25,.75)
    loft(shin,'ink',[[-13.1,1.23,1.28],[-10.1,1.47,1.47],[-5,2.17,1.72,-.4],[-.1,1.84,1.57]])
    oval(shin,'velvet',[.91,-.42,0],[1.29,2.4,1.72])
    tube(shin,'plum',[0,-10.89,0],1.65,1.63,1.76)
    loft(shoe,'ink',[[-2.49,3.88,1.72,1.46],[-1.11,3.67,1.88,1.41],[.61,1.77,1.53,0]])
    box(shoe,'oxide',[1.39,-2.32,0],[7.62,.63,3.03])
    box(shoe,'gold',[4.51,-1.9,0],[1.32,1.22,2.34])
    oval(arm,'velvet',[0,-1.09,0],[2.32,2.54,2.09])
    tube(arm,'hem',[0,-3.11,0],2.61,2.13,4.21)
    tube(arm,'lining',[0,-4.61,0],2.76,2.37,1.35)
    tube(arm,'velvet',[0,-5.28,0],2.23,1.52,9.6)
    oval(elbow,'ink',[0,-.2,0],[1.84,1.97,1.65])
    tube(elbow,'velvet',[0,-4.23,0],1.84,1.31,8.64)
    tube(elbow,'plum',[0,-5,0],1.76,1.55,3.91)
    tube(elbow,'gold',[0,-6.8,0],1.53,1.53,.93)
    box(shin,'moon',[1.5,-5.42,side],[.62,6.3,.7],[0,0,-4])
    box(elbow,'brocade',[1.32,-4.12,side*.77],[.78,4.8,.92])
    oval(hand,'ink',[0,-.34,0],[2.14,1.89,1.79])
  }
  const sword=bone(limbs[0].hand,'odachi',[0,-.31,0])
  const profile=odachi(sword)
  const tip=bone(sword,'edge_tip',[54,1.24,0]),heel=bone(sword,'edge_base',[4,-.83,0])
  return {root,hip,head,spine,sword,tail,pom,tip,heel,limbs,hair,trains,strand,profile}
}

// Phase, hip Y/X, spinal pitch and twist, right hand XYZ, blade elevation/yaw,
// left hand XYZ, foot spread. Contacts land at 12/24, 10/22, 16/32.
const guard=[25.8,0,7,14,6,23,7,199,8,6,29,-6,8.9]
const low=[19,4,46,39,24,17,5,-16,12,-10,31,-7,16]
const high=[25,0,6,11,4,37,9,146,3,11,29,-6,9]
// The load ends exactly where the release begins. The steel sweeps
// outboard (+Z) before the wrist crosses the hip, keeping it clear of
// the head and waist even when a quick tap abbreviates the load.
const loaded=[14,-5,43,-41,2,14,10,178,11,9,17,4,18]
const attacks={
 // Shake water from the blade outside the right shoulder, then lower
 // the wrist. The boots stay planted as the left hand returns to the sash.
 salute:[
 [0,...guard],
 [.12,24.2,-1,13,-17,3,24,10,182,18,10,30,-6,8.9],
 [.26,25.2,-1,2,-24,6,37,13,147,21,8,36,-5,8.9],
 [.39,25.5,0,-3,-13,9,44,11,103,16,6,37,-5,8.9],
 [.46,25.5,0,-3,-10,10,44,11,97,13,6,37,-5,8.9],
 [.515,24.7,1,5,11,17,38,10,61,8,5,34,-6,8.9],
 [.575,21.4,2,28,42,25,20,7,-9,4,-6,29,-8,8.9],
 [.63,21.8,2,26,43,24,18,8,-14,-3,-7,29,-7,8.9],
 [.71,22.6,2,20,27,19,20,11,-9,-46,0,26,-6,8.9],
 [.83,24.4,1,10,10,12,23,12,4,-119,6,28,-5,8.9],
 [.94,25.6,0,4,11,7,23,8,17,-164,5,29,-5,8.9],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 plunge:[
 [0,...guard],
 [.10,17,-3,44,-31,0,16,10,185,15,12,22,-6,13],
 [.22,28,0,18,-22,4,37,12,143,14,14,34,-6,10],
 [.33,44,3,-2,-9,6,62,11,118,12,10,53,-8,13],
 [.42,48,5,8,4,11,67,10,89,7,8,55,-7,15],
 [.50,33,6,30,26,21,50,9,50,3,0,45,-9,18],
 [.58,12,9,64,49,33,13,5,-9,4,-8,24,-6,21],
 [.65,11,10,69,54,34,10,4,-11,19,-6,26,-8,21],
 [.77,13,8,57,34,27,12,9,-5,-55,-1,28,-6,19],
 [.88,18,3,32,12,18,19,13,9,-135,8,25,-5,14],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 wheel:[
 [0,...guard],
 [.10,18,-4,32,-34,-1,21,10,179,10,13,24,-5,15],
 [.23,15,-2,39,-43,6,18,14,175,39,12,17,-5,17],
 [.295,17,2,32,2,21,25,15,175,102,7,22,-7,17],
 [.36,18,5,35,48,32,21,4,2,0,-8,31,-7,17],
 [.46,24,4,19,54,26,31,6,10,5,-12,34,-7,12],
 [.56,29,1,8,48,21,36,6,16,8,-12,33,-7,10],
 [.66,25,4,21,40,28,33,7,11,4,-10,31,-7,16],
 [.76,13,8,63,51,33,15,5,0,1,-8,30,-8,21],
 [.85,15,6,49,29,28,12,9,3,-43,-5,27,-6,17],
 [.93,22,1,26,11,16,19,14,5,-115,8,26,-7,14],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 cross:[
 [0,...low],
 [.105,13,1,59,19,21,7,10,-6,39,-2,25,-5,17],
 [.27,13,-1,58,-36,13,8,12,-7,72,7,22,-6,19],
 [.35,14,0,58,4,26,12,12,6,35,3,26,-7,20],
 [.41,20,7,34,44,31,32,5,36,-4,-9,32,-8,19],
 [.52,26,5,9,35,17,50,8,79,6,-7,33,-7,15],
 [.605,22,4,18,-8,16,44,12,66,29,6,27,-6,17],
 [.68,14,9,61,48,33,16,6,-10,0,-6,29,-7,21],
 [.74,13,9,66,53,33,11,6,-8,-24,-10,31,-7,20],
 [.89,20,2,37,22,15,19,14,7,-112,5,26,-6,15],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 pierce:[
 [0,...low],
 [.12,15,-3,36,-12,14,19,12,2,11,13,26,-6,16],
 [.24,12,-8,43,-46,4,19,11,4,6,17,17,-4,19],
 [.32,13,-7,49,-37,11,18,10,2,1,18,17,-4,20],
 [.45,14,6,67,25,30,18,7,2,0,-3,29,-7,20],
 [.53,14,10,67,48,34.1,18,4,2,0,-6,29,-8,20],
 [.65,16,8,58,48,34,19,5,4,3,-9,28,-7,20],
 [.78,21,5,41,32,27,22,9,9,-26,-6,29,-7,16],
 [.90,23,2,23,14,16,23,13,14,-103,7,29,-5,12],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 load:[
 [0,...guard],
 [.21,21,-1,25,4,7,19,8,190,8,12,24,-3,12],
 [.42,17,-2,41,-17,8,16,9,182,8,12,19,2,16],
 [.67,15,-4,47,-37,4,14,10,177,9,10,17,4,18],
 [1,...loaded]],
 iai:[
 [0,...loaded],
 [.106,12,-6,46,-46,2,13,11,175,17,12,14,3,19],
 [.177,13,-4,56,-22,9,14,14,174,44,14,12,1,20],
 [.22,13,0,59,9,19,16,16,173,95,7,14,-6,21],
 [.286,13,5,62,35,27,17,13,175,151,-5,27,-7,21],
 [1/3,12,8,64,52,33,18,5,175,180,-6,29,-8,21],
 [.424,13,10,67,55,32,21,3,164,202,-7,28,-9,21],
 [.57,15,9,59,50,30,22,5,164,194,-6,29,-8,20],
 [.72,17,6,49,29,24,21,11,175,143,-1,27,-7,18],
 [.84,21,3,38,7,15,19,14,186,75,5,26,-6,15],
 [1,...guard]],
 skate:[
 [0,15,6,63,-26,3,13,9,183,8,16,13,-6,19],
 [.11,12,4,68,-39,1,10,10,181,18,17,8,-6,20],
 [.21,11,4,63,-17,10,10,13,179,52,16,6,-6,21],
 [.3,11,6,58,14,21,12,15,178,115,6,15,-8,21],
 [.4,13.3,8,60,53,32,13,6,181,180,-5,29,-7,21],
 [.54,15.2,10,59,56,33,21,5,163,202,-6,27,-7,20],
 [.69,20,9,40,52,31,24,4,161,188,-6,29,-8,16],
 [.81,21,6,40,47,29,19,6,181,172,-7,30,-8,15],
 [1,19,4,46,39,24,17,5,196,192,-10,31,-7,16]],
 tide:[
 [0,...guard],
 [.12,19,-2,26,-14,3.5,25,14,153,22,11,24,-5,12],
 [.2,17,-3,32,-33,-4,31,15,137,24,12,21,-5,13],
 [.31,17,1,34,20,16,32,14,98,-37,9,17,-5,14],
 [.39,17,3,42,47,27,28,8,21,-26,1,21,-7,14],
 [.5,20,2,25,54,28,28,1,-2,-7,-6,27,-7,12],
 [.64,22,1,16,47,24,26,4,-8,-14,-5,32,-7,11],
 [.73,20,0,18,22,19,22,9,-10,-58,0,28,-8,12],
 [.83,19,0,19,0,11,20,14,-5,-145,7,27,-6,13],
 [.92,22,-1,14,4,7,21,11,8,-169,9,27,-6,11],
 [1,25.8,0,7,14,6,23,7,19,-172,6,29,-6,8.9]],
 cut:[
 [0,...guard],
 [.14,23,-2,21,-14,.7,24,8,176,7,9,27,-6,10],
 [.29,16,-5,29,-42,-9,31,8.9,143,8,14,25,-4,15.5],
 [.35,15,-5,18,-48,-11,34,10.1,130,7,14,25,-4,17],
 [.414,17,-3,13,-23,-3,44,10.5,89,-7,12,22,-5,18],
 [.46,16,1,33,24,18,41,8,44,-4,5,17,-5,19],
 [.50,14,8,56,44,34,17.6,5.1,-4,0,1,23,-6,20],
 [.574,13,10,69,51,34,13,4,-14,17,-5,32,-7,20],
 [.66,14,10,66,53,33,9,4,-10,44,-6,32,-9,20],
 [.79,15,8,59,43,30,10,6,-10,35,-7,30,-6,19],
 [1,...low]],
 rise:[
 [0,...low],
 [.2,14,2,65,20,25,10,7,-10,36,-5,31,-4,18],
 [.35,12,-1,67,5,24,6,9,-6,25,-3,31,-6,18.5],
 [5/11,17,5,42,34,30,19,5,10,-3,-7,28,-6,18.5],
 [.52,22,7,22,48,27,35,5,46,3,-7,23,-8,17],
 [.64,30,6,-9,36,15,53,7,82,5,-6,28,-5,14],
 [.73,30,4,-14,25,7,56,10,107,4,-4,29,-6,13],
 [.84,27,2,-4,22,4,50,10,122,2,6,31,-6,12],
 [1,...high]],
 split:[
 [0,...high],
 [.12,20,-3,32,-32,-7,34,10,168,4,7,30,-4,12],
 [.21,15,-3,43,-44,-6,26,10,194,24,14,23,-5,15],
 [.3,16,-2,51,-41,3,31,12,176,41,17,20,-4,15],
 [.38,16,0,47,-25,10,32,14,135,-20,13,17,-5,16],
 [.43,18,1,27,10,14,32,15,27,-67,4,17,-4,17],
 [.5,15,4,50,54,32,24,3,0,0,1,21,-6,20],
 [.64,16,2,45,51,27,26,4,3,6,-9,30,-5,18],
 [.73,20,-1,21,40,23,28,2,-8,20,-6,34,-8,14],
 [.83,21,-2,22,-13,15,21,12,9,-74,9,34,-6,12],
 [.94,23,0,16,-1,4,22,10,189,16,8,32,-6,11],
 [1,...guard]],
 dash:[
 [0,19,-4,41,-16,-3,20,8,191,7,14,24,-4,14],
 [.115,13,-1,63,-32,-4,23,8,178,9,20,20,-5,19],
 [.28,15,5,59,-31,-3,14,9,187,9,28,20,-5,19],
 [.63,14,6,64,-30,-2,12,10,184,8,31,17,-5,20],
 // Land low enough to bank without a second lift of the head.
 [.81,12.5,6.8,69,-23,4,12,9,177,9,27,17,-4,21],
 [1,15,4.7,58,-12,6,16,9,187,9,20,19,-7,17]],
 coast:[
 [0,16,7,54,-14,6,13,8,182,11,11,15,-5,19],
 [.21,14,8,61,-27,8,11,9,184,5,24,7,-6,20],
 [.48,16,7,52,-31,2,13,9,186,4,15,11,-5,18],
 [.78,21,3,31,-4,3,18,8,190,6,9,19,-5,14],
 [1,...guard]],
 bank:[
 [0,16,6,59,-10,4,15,9,183,9,12,19,-5,18],
 [.16,12,6,61,-31,1,9,11,184,9,21,6,-6,20],
 [.32,11,-1,48,-55,-8,8,12,185,11,22,5,-7,21],
 [.48,12,-7,29,-59,-12,12,10,187,15,14,16,-6,21],
 [.61,14,-4,22,-51,-8,13,12,190,19,14,21,-5,21],
 [.82,13,2,56,-24,0,12,9,185,6,19,7,-6,20],
 [1,16,6,59,-10,4,15,9,183,9,12,19,-5,18]],
 hurt:[
 [0,...guard],
 [.18,20,-5,-36,5,5,28,10,209,7,6,40,-6,14],
 [.36,16,-8,-30,-17,1,25,11,199,10,2,34,-4,16],
 [.67,17,-6,21,-10,6,22,9,196,11,10,24,-4,14],
 [1,...guard]],
 vent:[
 [0,...guard],
 [.135,18,-1,34,-17,7,16,8,191,11,11,21,-1,13],
 [.29,13,-4,49,-32,2,14,10,176,7,10,19,4,17],
 [.395,12,-6,39,-42,3,12,9,181,11,10,16,5,19],
 [.464,15,7,68,54,35,22,5,6,9,-8,30,-8,21],
 [.59,13,10,72,54,32,17,6,-11,27,-5,31,-7,21],
 [.74,15,9,64,48,29,13,6,-11,64,-4,33,-7,20],
 [.87,17,7,48,28,16,12,12,15,-91,10,28,-7,18],
 [.94,21,4,24,18,9,19,10,184,21,10,27,-6,13],
 [1,...guard]]
}
export const actionCounts={idle:14,run:20,cut:25,rise:23,split:33,dash:17,hurt:12,vent:25,glide:20,bank:19,coast:16,load:15,iai:31,skate:21,tide:29,plunge:34,wheel:41,cross:36,pierce:30,salute:46}
export const cyclic=['idle','run','glide']
export const durations={idle:1/.91,run:102.3/310,cut:.346,rise:.32,split:.45,dash:.183,hurt:.204,vent:.87,glide:161.2/465,bank:.233,coast:.206,load:.52,iai:.34,skate:.255,tide:.4,plunge:.454,wheel:.52,cross:.367,pierce:.321,salute:1.04}

// Match the planted shoe to travel along the ground. Push off the toe,
// fold the knee and extend just before contact.
function stepPose(t,pace){
 const span=66+38*pace,land=9.46+6.27*pace
 if(t<=.21)return [land-t*span,2.69,0]
 return keys(t,[
   [.21,land-.21*span,2.69,0],
   [.25,land-.25*span+.55,5.67,-27],
   [.34,-12.9-5.15*pace,11.75,-56],
   [.435,-16.35-4.02*pace,15.44,-68],
   [.53,-12.8-2*pace,18.43,-72],
   [.63,-5.63,16.46,-50],
   [.723,4.3+1.72*pace,13.73,-17],
   [.82,12.55+4.32*pace,9.4,8],
   [.91,land+3.77,6.48,10],
   [.97,land+span*.03,3.89,4],
   [1,land,2.69,0]
 ])
}

export function animate(m,action,t,flow) {
 const {root,hip,spine,head,limbs,sword}=m
 root.rotation.y=0
 const a=t*Math.PI*2,run=action==='run',dash=action==='dash',idle=action==='idle'
 const slide=action==='glide',bank=action==='bank',coast=action==='coast'
 const moving=run||slide,pace=moving?(flow?.gait??(slide?1:0)):0
 let frame
 if(idle)frame=[guard[0]+s(a)*.44,0,7+c(a)*1.18,14,6,23+.85*s(a),7,199+s(a)*1.61,8,6,29+s(a)*.7,-6,8.9]
 else if(moving){
    // The hips rise on push-off. Keep the head quieter than the pelvis
    // and the free arm opposed to the advancing foot.
    const beat=2*a-1.04
    const hip=24.17-2.27*pace-(1.87+.3*pace)*c(beat)
    const lean=21+14.8*pace-(2.42+1.49*pace)*c(beat-.24)
    const arm=s(a-.22)
    frame=[hip,.54+2.38*pace+.64*s(beat),lean,-3-8*pace+16.5*arm,
      3.42-2.8*pace+3.98*arm,22.02-4.73*pace+1.59*c(a),8.72,
      193-4.6*pace+3.1*s(a-.48),10+2.44*c(a),
      14.74+4.2*pace-7.85*arm,25.19-5.74*pace+4.3*c(a),-8.44,14]
 }
 else frame=keys(t,attacks[action])
 if(flow)frame=flow.posture(frame)
 const [height,travel,lean,twist,hx,hy,hz,elev,sweep,lx,ly,lz,span]=frame
 hip.position.set(travel,height,0)
 turn(hip,bank?9*s(t*Math.PI):moving?(2.2+pace)*s(a):0,twist*.08,0)
 spine.rotation.set((moving?1.88*s(a):0)*rad,twist*.92*rad,-lean*rad,'ZXY')
 root.updateMatrixWorld(true)
 const look=flow?c(flow.yaw):1
 orient(head,bank?5*s(t*Math.PI):0,-(idle?22:17)*look+twist*.11-(bank?18*s(t*Math.PI):0),-lean*.19+(idle?.5:5))
 for(const {thigh,shin,shoe,arm,elbow,hand,side} of limbs){
   let x=span*side,y=2.65,z=side*3,rot=0
   if(moving){
     const phase=(t+(side>0?.5:0))%1
     ;[x,y,rot]=stepPose(phase,pace)
     z=side*(3.33+1.69*s(phase*Math.PI)**2)
   }else{
     if(side<0){
       rot=-Math.min(57,Math.max(0,lean-14));y+=Math.min(3,-rot*.058)
       if(dash){rot=-42;y+=9*s(t*Math.PI)}
     }
     if(dash&&side>0){y+=5.3*s(t*Math.PI);x-=10*s(t*Math.PI);rot=18*s(t*Math.PI)}
     if(action==='plunge'){
       const jump= Math.max(0,height-23)
       x-=side>0?jump*.22:-jump*.077
       y+=jump*(side>0?1.38:1.1)
       rot+=side>0?jump*.27:-jump*1.32
     }
     if(action==='wheel'){
       const turn=s(Math.PI*Math.max(0,Math.min(1,(t-.36)/.4)))
       y+=turn*(side>0?5:11);rot-=turn*(side>0?7:37)
     }
     if(action==='pierce'&&side<0){
       const thrust=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-.28)/.56)))
       y+=thrust*7;rot-=thrust*14
     }
     if(action==='rise'&&height>24)y+=Math.max(0,height-25.15)*(side>0?1.91:1.02)
     if(bank){
       z=side*(3+5.5*s(t*Math.PI))
       if(side>0)rot=13*s(t*Math.PI)
       if(side<0)y=3.8+2.5*c(t*Math.PI*2)**2
     }
     if(action==='skate'){
       if(side<0){
         const gather=Math.sin(Math.PI*Math.min(t/.39,1))
         x+=4.1*gather;y+=2.2*gather;rot-=12*gather
       }
       const push=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-.38)/.62)))
       if(side<0){x+=8.5*push;y+=8.2*push;rot-=28*push}
       else x-=3.5*push
     }
     if(coast&&side<0)rot=-24-22*s(t*Math.PI)
     const from=point(thigh),reach=Math.sqrt(Math.max(0,25.44**2-(from.y-y)**2-(from.z-z)**2))
     x=from.x+Math.sign(x-from.x)*Math.min(Math.abs(x-from.x),reach)
   }
   if(flow)[x,y,z,rot]=flow.foot(side,[x,y,z,rot])
   // Project the heel and toe onto the deck before solving the leg.
   // A pitched ankle alone is not a reliable floor contact.
   const bottom=2.66*c(rot*rad)+(rot<0?-5.36:2.49)*s(rot*rad)
   y=Math.max(y,bottom+.025)
   ik(thigh,shin,V(x,y,z),V(1,0,side*.21),12.54)
   orient(shoe,0,-side*7,rot)
   ik(arm,elbow,side>0?V(hx,hy,hz):V(lx,ly,lz),side>0?V(-.30,-.52,.80):V(-.42,-.48,-.77),8.48,true)
   orient(hand,0,0,0)
 }
 sword.updateWorldMatrix(false,false)
 const grip=point(sword)
 let lift=elev
 for(const {x,lo,hi} of m.profile){
   const y=elev>90?hi:lo
   const d=Math.hypot(x,y)
   if(grip.y-d>.78)continue
   const edge=Math.asin(Math.min(1,(grip.y-.78)/d))/rad,offset=Math.atan2(y,x)/rad
   lift=elev>90?Math.min(lift,180+edge-offset):Math.max(lift,-edge-offset)
 }
 orient(sword,0,sweep,lift)
 const wind=idle?.09+(flow?.settling?.58*(1-flow.weight):0):moving?.68+pace*.32:dash?1:bank?.99-.51*s(t*Math.PI):coast?1-.86*t:Math.min(1,Math.max(.18,(lean+10)*.011+(.5-.5*c(a))*.27))
 // Long hair travels in an arc before its tapered ends follow the head.
 for(let k=0;k<m.hair.length;k++){
   const links=m.hair[k]
   for(let j=0;j<links.length;j++){
     const wave=a-j*1.19+k*.69+(moving?.54:0)
     const drag=wind*(j===0?1:.74+.22*c(wave))+.17*wind
     const bend=[45,27,36,59,85][j]+(k===1?-13:k===2?9:0)
     const crossing=flow&&action!=='tide'?Math.min(1,Math.abs(flow.swing))*Math.abs(s(flow.yaw)):0
     const toss=action==='skate'?s(Math.PI*Math.min(1,t*2)):0
     const loft=wind*(j===0?15:j===1?8:j===2?0:-9)-crossing*(j<=1?17:11)
         +toss*(j<2?17:7)
     const theta=bend+(95-bend)*Math.min(drag,1)+loft+s(wave)*(6+j*3.85)+k*3*s(1.7*j+wave)+(k===1?-7:k===2?5:0)+(moving?s(2*a-j*.81-1.42)*(3+pace*2.8):dash?s(2*a-j*.67)*9:0)
     const guardSide=action==='tide'&&flow?Math.min(1,Math.abs(flow.swing))*21*Math.max(0,1-t/.38):0
     const facing=(bank?39*s(t*Math.PI*.95-j*.27)*s(t*Math.PI):0)-16-guardSide+(k===2?12:k===1?-12:0)*(1+crossing*1.49)-wind*(j<=1?6:0)
        +crossing*(flow?.swing>0?1:-1)*(k===1?0:23)
     const [az,pitch]=flow?flow.trail(k*5+j,j,facing,theta):[facing,theta]
     orient(links[j],0,az,-pitch)
   }
 }
 for(let k=0;k<2;k++)for(let j=0;j<m.trains[k].length;j++){
    const w=a-j*.72+1.5*k
    const theta=(k?38:29)+wind*(k?43:37)+s(w)*(6+4*j)+Math.max(0,19-height)*3.64
    const facing=(k?-1:1)*(18+wind*8)+(bank?36*s(Math.PI*t):0)
    const [az,pitch]=flow?flow.trail(15+k*4+j,j,facing,theta):[facing,theta]
    orient(m.trains[k][j],0,az,-pitch)
 }
 if(action==='wheel'){
   const [spin]=keys(t,[[0,0],[.13,38],[.215,81],[.36,0],[.46,-87],[.56,-185],[.66,-266],[.76,-360],[.83,-393],[.9,-379],[1,-360]])
   root.rotation.y=spin*rad
 }
 if(action==='tide'){
   const [spin]=keys(t,[[0,0],[.2,48],[.31,11],[.42,-96],[.58,-283],[.75,-355],[1,-360]])
   root.rotation.y=spin*rad
 }
 if(action==='split'){
   const [spin]=keys(t,[[0,0],[.12,33],[.24,117],[.30,151],[.39,114],[.50,0],[.63,-135],[.74,-225],[.83,-320],[1,-360]])
   root.rotation.y=spin*rad
 }
 if(flow){
   root.rotation.y+=(flow.fromSpin-root.rotation.y)*(1-flow.weight)
   if(action==='split'&&t<.5&&flow.reverseSpin){
     // A reversed combo has already turned towards the new target.
     // Use its remaining momentum for the follow-through, not a second wind-up.
     root.rotation.y*=.12
   }
   flow.spin=Math.atan2(Math.sin(root.rotation.y),Math.cos(root.rotation.y))
 }
 root.updateMatrixWorld(true)
}

