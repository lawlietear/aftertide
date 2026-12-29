import {rin,stepPose,riseHeel,weightShift,turnFeet,flexion} from './actions.mjs'
export {actionCounts,cyclic,durations} from './actions.mjs'
import sections from './rin-form.json' with {type:'json'}
import {stretch,attachSections,V,rad,s,c,bone,box,tube,oval,wedge,loft,turn,orient,ik,point} from './mesh.mjs'

// All coordinates are in projected pixels at the source resolution. +X is forward.
function portrait(head){
  // The swept fringe, jaw and cheek volume are the fitted Blender sections.
  wedge(head,'porcelain',[5.01,-1.46,0],[6.05,-2.47,0],.8,.68)
  const eyes=[]
  for(const h of [-1,1]){
    const eye=bone(head,'temple'+h,[4.82,-.95,2.49*h])
    eyes.push(eye)
    turn(eye,0,-h*27,0)
    oval(eye,'lash',[.055,.08,0],[.47,1.25,1.46],null,8)
    oval(eye,'iris',[.43,-.34,-.15*h],[.35,.88,.91],null,8)
    box(eye,'lash',[.34,.83,.15*h],[.75,.74,3.17],[-h*12,0,0])
    wedge(eye,'lash',[.32,.66,.85*h],[.13,1.67,2.19*h],.58,.4)
    // Pendant lies in front of the back hair mass, below the blossom.
    wedge(head,'brocade',[-1.67,1.73,6.38*h],[-1.63,-5.53,6.29*h],.46,.34)
    oval(head,'gold',[-1.63,-5.12,6.29*h],[.85,1.29,.76],null,6)
  }
  const pos=[-.68,3.37,5.99]
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    oval(head,i%2?'garnet':'petal',[pos[0]+c(a)*1.86,pos[1]+s(a)*1.94,pos[2]],[1.91,1.56,1.29],[0,0,a/rad],7)
  }
  oval(head,'garnet',[-.68,3.37,7.12],[2.33,2.15,.94],null,8)
  oval(head,'gold',[-.68,3.37,7.93],[1.01,.93,.63],null,7)
  wedge(head,'plum',[-2.5,2.7,6.39],[-9.7,4.2,6.62],1.08,.74)
  wedge(head,'knot',[-2.4,2.5,6.36],[-10.17,-1.48,6.52],.93,.58)
  return eyes
}

function odachi(grip,length){
  const shaft=bone(grip,'tempered_steel')
  turn(shaft,0,0,-90)
  // Differential curvature of the spine and bright honed edge, then the angled kissaki.
  const rings=[4,10,21,33,43,49,52,54].map(x=>4+(x-4)*length)
  const spine=[0,-.7,-1.23,-1.11,-.57,.07,.46,1.24]
  loft(shaft,'ink',rings.map((x,i)=>[x,i===7?.07:1.32-.033*i,i===7?.05:.58,-spine[i]]),8)
  loft(shaft,'edge',rings.map((x,i)=>[x,i===7?.039:.82-.018*i,i===7?.06:.64,-spine[i]+(i===7?0:.48)]),8)
  for(const d of [-1,1]){
    for(let i=0;i<4;i++)box(grip,'chrome',[7+i*2.35,-.07-i*.12,d*.6],[1.4,.56,.24],[0,0,-8])
    box(grip,'gold',[5.16,0,d*.56],[3,2.55,.51])
  }
  tube(grip,'gripWrap',[-4.1,0,0],1,1,15,[0,0,90])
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
export function runner(library=rin){
  const root=bone(null,'root'),hip=bone(root,'pelvis')
  // Join the two rigid trunk sections inside the embroidered seam.
  // Preserve the original upper-body coordinates for the fitted meshes.
  const waist=bone(hip,'waist'),seam=8.18*library.torso
  const chest=bone(waist,'ribcage',[0,seam,0])
  const spine=bone(chest,'spine',[0,-seam,0])
  const head=bone(spine,'head',[.1,20,0])
  const eyes=portrait(head)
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
  const trains=[1,-1].map(h=>{
    const chain=[]
    for(let j=0;j<4;j++)chain.push(bone(chain.at(-1)??hip,'panel'+h+'_'+j,j?[0,-5.94,0]:[-2.15,2.82,h*3.07]))
    return chain
  })
  oval(hip,'velvet',[0,.38,0],[3.36,3.16,4.6])
  loft(waist,'velvet',[[0,3.39,4.25],[5,2.49,3.11],[8.42,3.04,3.67,.35]],12)
  loft(spine,'velvet',[[6.72,2.76,3.39,.18],[9,3.14,3.77,.41],[12,4.21,4.68,.58],[14.72,3.07,5.44],[16.4,2.3,3.41],[17.4,1.66,1.85]],12)
  loft(waist,'ink',[[1,3.55,4.27],[4.64,2.96,3.61],[7.17,3.15,3.85],[8.28,3.68,3.95]])
  tube(waist,'gold',[0,8.18,0],3.84,3.77,.61)
  tube(spine,'ink',[0,16.51,0],2.49,2.77,4.08)
  tube(spine,'gold',[0,17.58,0],2.75,2.75,.48)
  tube(spine,'ink',[0,18.03,0],2.73,2.73,.72)
  for(const h of [-1,1]){
    wedge(spine,'brocade',[4.37,12.8,h*1.89],[3.32,7.42,-.6*h],.62,.58)
    oval(hip,'plum',[-4.28,3.51,2.91*h],[2.65,2.41,2.12])
    wedge(hip,'knot',[-4.36,3.47,2.57*h],[-11.58,6.3,3.58*h],1.83,1.1)
  }
  tube(hip,'plum',[0,2.71,0],4.12,4.43,3.9)
  tube(hip,'knot',[0,3.23,0],4.42,4.49,1.57)
  for(const h of [-1,1]){
    oval(hip,'garnet',[.54,3.09,4.86*h],[1.85,2.09,1.58],null,7)
    oval(hip,'gold',[.69,3.56,6.03*h],[.82,.91,.6],null,6)
  }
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
    loft(thigh,'stocking',[[-13.4,1.46,1.26],[-10.74,1.68,1.51],[-4,2.43,2.13],[-.46,2.56,2.18],[.9,1.88,1.71]])
    tube(thigh,'ink',[0,-8.24,0],2.11,1.95,2.88)
    tube(thigh,'brocade',[0,-7.07,0],2.22,2.25,.68)
    loft(shin,'ink',[[-13.1,1.23,1.28],[-10.1,1.47,1.47],[-5,2.17,1.72,-.4],[-.1,1.84,1.57]])
    oval(shin,'velvet',[.91,-.42,0],[1.29,2.4,1.72])
    tube(shin,'plum',[0,-10.89,0],1.65,1.63,1.76)
    loft(shoe,'ink',[[-2.49,3.88,1.72,1.46],[-1.11,3.67,1.88,1.41],[.61,1.77,1.53,0]])
    box(shoe,'oxide',[1.39,-2.32,0],[7.62,.63,3.03])
    box(shoe,'gold',[4.51,-1.9,0],[1.32,1.22,2.34])
    // The sleeve begins inside the bell of the mantle. Its shoulder
    // cap follows the arm instead of showing a dark disk through the silk.
    oval(arm,'mantle',[0,-1.6,0],[2.22,2.96,2.25])
    tube(arm,'velvet',[0,-6.75,0],1.79,1.52,6.9)
    oval(elbow,'ink',[0,-.2,0],[1.84,1.97,1.65])
    tube(elbow,'velvet',[0,-4.23,0],1.84,1.31,8.64)
    tube(elbow,'plum',[0,-5,0],1.76,1.55,3.91)
    wedge(shin,'ink',[2.02,-4.02,side*.51],[1.57,-7.92,side*.51],.88,.81)
    box(elbow,'brocade',[1.32,-4.12,side*.77],[.78,4.8,.92])
    if(side>0)oval(hand,'ink',[0,-.34,0],[2.14,1.89,1.79])
    else{
      // Taper the balancing glove along the forearm, leaving a thumb
      // silhouette visible even when it is just a few screen pixels wide.
      loft(hand,'ink',[[-3.85,.52,.61,.92],[-2.36,1.28,1.07,.35],
        [-.68,1.67,1.32],[.84,1.46,1.14]],8)
      oval(hand,'velvet',[1.4,-.86,.13],[.76,1.27,.84])
    }
  }
  const sword=bone(limbs[0].hand,'odachi',[0,-.31,0])
  const profile=odachi(sword,library.blade)
  const tip=bone(sword,'edge_tip',[profile.at(-1).x,1.24,0]),heel=bone(sword,'edge_base',[4,-.83,0])
  attachSections(root,sections)
  const {legs,arms,torso}=library
  stretch(waist,torso)
  stretch(spine,torso)
  head.position.y*=torso
  for(const {thigh,shin,shoe,arm,elbow,hand} of limbs){
    arm.position.y*=torso
    for(const joint of [thigh,shin])stretch(joint,legs)
    for(const joint of [arm,elbow])stretch(joint,arms)
    shin.position.y*=legs
    shoe.position.y*=legs
    elbow.position.y*=arms
    hand.position.y*=arms
  }
  return {library,root,hip,waist,chest,head,eyes,spine,sword,tail,pom,tip,heel,limbs,hair,trains,strand,profile}
}

export function animate(m,action,t,flow) {
 const {root,hip,waist,chest,spine,head,limbs,sword}=m
 // A displayed half-turn may be restored as the equivalent (π, y, π)
 // Euler triplet. Clear the entire local frame before the next IK pass.
 root.rotation.set(0,0,0)
 const a=t*Math.PI*2,run=action==='run',dash=action==='dash',idle=action==='idle'
 const slide=action==='glide',bank=action==='bank',coast=action==='coast'
 const moving=run||slide,pace=moving?(flow?.gait??(slide?1:0)):0
 const clip=m.library.clips[action]
 const pivot=clip.turnStep?.(t)
 const ankles=clip.step?.(t)
 let frame=clip.sample(t,pace)
 if(flow)frame=flow.posture(frame)
 const [height,travel,lean,twist,hx,hy,hz,elev,sweep,lx,ly,lz,span]=frame
 const {legs,torso,arms}=m.library
 const shiftY=(height-2.69)*(legs-1),shiftX=travel*(legs-1)
 // Shift over the supporting hip. Pelvis and collar do not rotate as
 // one solid piece. Preserve the tilt when the step is interrupted.
 const inside=flow?.inside??-1
 const carve=bank?s(t*Math.PI):0
 let balance=moving?[-(7+2*pace)*c(a+.49),-3.4*c(a-.85),-.92*c(a-.45),3.4*c(a-.88),-1.8*c(a+.17),2.4*s(a-.57),1]:
   bank?[inside*12*s(2*Math.PI*t+.31)*carve,inside*7*carve,inside*1.32*carve,
     inside*10*carve,-inside*36*s(Math.PI*Math.min(1,t/.79)),inside*6*carve,0]:
   weightShift[action]?[...weightShift[action](t),0]:[twist*.08,0,0,0,0,0,0]
 const curl=moving?1.2-(4+2.9*pace)*c(a*2-1.73):idle?1.42*s(a-.8):
   flexion[action]?.(t)[0]??0
 balance.push(moving||idle||dash||bank||coast?1:0,curl)
 if(flow){
   if(flow.previousBalance&&flow.weight<1)
     balance=balance.map((q,j)=>q*flow.weight+flow.previousBalance[j]*(1-flow.weight))
   flow.balance=balance
 }
 const [pelvis,roll,sway,counter,gaze,nod,running,carrying,bend]=balance
 hip.position.set(travel+shiftX,height+shiftY,sway)
 turn(hip,roll,pelvis,0)
 waist.rotation.z=-(lean-bend*.39)*rad
 chest.rotation.set(counter*rad,(twist-pelvis)*rad,-bend*rad,'ZXY')
 root.updateMatrixWorld(true)
 const look=flow?c(flow.yaw):1
 orient(head,nod,-(idle?22:17)*look+twist*.11+gaze,-lean*.19-bend*.33+(idle?.5:5))
 for(const {thigh,shin,shoe,arm,elbow,hand,side} of limbs){
   // Only the leg roles change. The carrying arm and the anatomical
   // left and right sides keep their original orientation throughout.
   const lead=flow?.leadLeg??1,role=lead*side
   let x=span*role,y=2.65,z=side*3,rot=0,bootYaw=-side*7
   if(moving){
     const phase=(t+(side>0?.5:0))%1
     ;[x,y,rot]=stepPose(phase,pace)
     z=side*(3.33+1.69*s(phase*Math.PI)**2)
   }else{
     if(ankles){
       const leading=bank?inside:lead
       const j=side===leading?0:3
       x=ankles[j];y=ankles[j+1];rot=ankles[j+2]
     }else if(role<0){
       rot=-Math.min(57,Math.max(0,lean-14));y+=Math.min(3,-rot*.058)
     }
     if(pivot){
       const [gather,supportLift,leadLift,reach]=pivot
       if(role<0){
         // Boots keep their size on a shorter leg. Turn the supporting toe
         // in and place its contact point on the spin axis.
         const inward=10*rad
         x+=(-5*c(inward)/legs-x)*gather;z+=(-5*lead*s(inward)-z)*gather
         bootYaw-=17*lead*gather*(flow?.weight??1)
         y+=(2.65-y)*gather+supportLift;rot=rot*(1-gather)-supportLift*2.5
       }else{
         x+=(reach-x)*gather;z+=1.2*lead*gather
         y+=leadLift;rot+=leadLift*1.48
         if(t>.82){
           // As the hips finish unwinding, place the landing boot in the
           // final facing. The crossing foot catches before the other heel lifts.
           const u=Math.min(1,(t-.82)/.094),w=u*u*(3-2*u)
           const spin=clip.spin(t)*rad
           const dx=8.9*legs+5.18*c(7*rad),dz=side*(3+5.18*s(7*rad))
           const x0=dx*c(spin)-dz*s(spin)-5.18*c(bootYaw*rad)
           const z0=dx*s(spin)+dz*c(spin)+5.18*s(bootYaw*rad)
           x+=(x0/legs-x)*w;z+=(z0-z)*w
         }
       }
     }
     if(action==='plunge'){
       const jump= Math.max(0,height-23)
       x-=role>0?jump*.22:-jump*.077
       y+=jump*(role>0?1.38:1.1)
       rot+=role>0?jump*.27:-jump*1.32
     }
     if(action==='wheel'){
       const turn=s(Math.PI*Math.max(0,Math.min(1,(t-.36)/.4)))
       y+=turn*(role>0?5:11);rot-=turn*(role>0?7:37)
     }
     if(action==='pierce'&&role<0){
       const thrust=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-.28)/.56)))
       y+=thrust*7;rot-=thrust*14
     }
     if(action==='cut'&&role>0&&t<.5){
       const gather=s(Math.PI*t*2)**2
       x-=4.3*gather;y+=4.8*gather;rot-=24*gather
     }
     if(action==='cut'&&role<0){
       const push=s(Math.PI*Math.min(1,t/.79))
       x+=(8.7*push**2)*(1-Math.min(1,Math.max(0,(t-.35)/.18)))
       const free=s(Math.PI*Math.min(1,Math.max(0,(t-.374)/.49)))
       // Recover the trailing leg while the other boot is still loaded.
       // The next command can now drive from this foot or close the stance.
       const gather=Math.min(1,Math.max(0,(t-.615)/.335))
       const draw=gather*gather*(3-2*gather)
       x+=(-8.9-x)*draw
       y+=3.1*free+(2.69-y)*draw+1.85*s(Math.PI*gather)**2;rot=(rot-23*free)*(1-draw)
     }
     if(action==='rise'&&role<0){
       // Roll into the rising heel from the current guard. A direct
       // switch here moved the boot a full unit in a single sample.
       if(t>.293){
         const u=Math.min(1,(t-.293)/.081),k=u*u*(3-2*u)
         const [rx,ry,angle]=riseHeel(t)
         x+=(rx-x)*k;y+=(ry-y)*k;rot+=(angle-rot)*k
       }
       if(t>.283&&t<.625){
         const drive=s(Math.PI*(t-.283)/.342)**2
         y+=3.9*drive;rot-=13*drive
       }
     }else if(action==='rise'&&role>0&&t>.105&&t<5/11){
       // A short passing step on the ascent: the front knee comes up
       // before the rear toe releases, then lands on the impact beat.
       const stride=(t-.105)/(5/11-.105)
       const reach=s(Math.PI*stride)**2
       x+=.42*reach;y+=4.25*reach;rot-=16*reach
     }else if(action==='rise'&&role>0&&t>.56&&t<.94){
       const spring=s(Math.PI*(t-.56)/.38)**2
       x+=1.6*spring;y+=13.6*spring;rot-=48*spring
     }
     if(action==='rise'&&flow?.follow&&t>.71){
       const q=turnFeet(t),j=role>0?0:3
       const mix=Math.min(1,(t-.71)/.12)*flow.follow
       x+=(q[j]-x)*mix;y+=(q[j+1]-y)*mix;rot+=(q[j+2]-rot)*mix
     }
     if(action==='rise'&&flow?.follow&&t>.81&&role<0){
       const plant=flow.follow*Math.min(1,(t-.81)/.14)
       z+=(-.87*lead-z)*plant;bootYaw+=(-10*lead-bootYaw)*plant
     }
     if(flow?.spinEntry&&t<.36){
       const catchStep=flow.spinEntry*(1-Math.min(1,Math.max(0,(t-.17)/.19)))
       if(role<0){
         x+=(-4.91-x)*catchStep;y+=(2.69-y)*catchStep;rot*=1-catchStep
         z+=(-.87*lead-z)*catchStep;bootYaw+=(-10*lead-bootYaw)*catchStep
       }else{
         const pass=Math.min(1,t/.27)
         x+=(5.4+6.9*pass-x)*catchStep
         y+=(7.3+5.3*pass-y)*catchStep
         rot+=(-56+42*pass-rot)*catchStep
       }
     }
     if(bank){
       z=side*(3.33+(side===inside?2.76:3.42+6.8*carve*carve)*carve+(side===inside?1.46:0)*t)
       bootYaw-=inside*17*s(Math.PI*Math.min(1,t/.75))
     }
     if(action==='skate'){
       if(role<0){
         const gather=Math.sin(Math.PI*Math.min(t/.39,1))
         x+=4.1*gather;y+=2.2*gather;rot-=12*gather
       }
       const push=Math.sin(Math.PI*Math.max(0,Math.min(1,(t-.38)/.62)))
       if(role<0){
         const land=Math.min(1,Math.max(0,(t-.735)/.265))
         x+=8.5*push;x+=(-8.9-x)*land
         y+=8.2*push+(2.69-y)*land;rot=(rot-28*push)*(1-land)
       }
       else x-=3.5*push
     }
   }
   x*=legs
   y=2.69+(y-2.69)*legs
   if(moving){
     // Roll around a point on the sole, not around the ankle joint.
     const step=(t+(side>0?.5:0))%1
     const pivot=1-Math.min(1,Math.max(0,(step-.21)/.144))
     const dx=(5.18*(1-c(rot*rad))-2.635*s(rot*rad))*pivot*pivot
     x+=dx*c(bootYaw*rad);z-=dx*s(bootYaw*rad)
   }else{
     const from=point(thigh),reach=Math.sqrt(Math.max(0,(25.44*legs)**2-(from.y-y)**2-(from.z-z)**2))
     x=from.x+Math.sign(x-from.x)*Math.min(Math.abs(x-from.x),reach)
   }
   if(flow)[x,y,z,rot]=flow.foot(side,[x,y,z,rot],bootYaw)
   // Project the heel and toe onto the deck before solving the leg.
   // A pitched ankle alone is not a reliable floor contact.
   const bottom=2.66*c(rot*rad)+(rot<0?-5.36:2.49)*s(rot*rad)
   y=Math.max(y,bottom+.025)
   // The rolled boot cuff extends 2.86 units beyond the shin.
   // In a folded step the ankle can rise level with the hip. Bias the
   // knee down and out before the thigh-to-ankle axis aligns with +X.
   const fold=flow?Math.min(1,Math.max(0,(y-height+10)/7))*Math.min(1,Math.max(0,(travel-x-1)/6)):0
   // In a low guard the forearm descends beside the bent knee. Track
   // the knee over the boot instead of opening it into the elbow.
   const low=side>0||role>0?Math.min(1,Math.max(0,(24-height)/4))*Math.min(1,Math.max(0,(x-3)/6)):0
   ik(thigh,shin,V(x,y,z),V(1,-.84*fold,side*(.21+.26*fold-.22*low)),12.54*legs,false,3.14,flow?5.6-3.12*low:Infinity)
   orient(shoe,0,bootYaw,rot)
   const goal=side>0?V(hx,hy,hz):V(lx,ly,lz)
   const free=1-(flow?.spell?flow.pulse:0)
   const swing=(running+.49*(carrying-running))*free
   const pole=side>0?V(-.30,-.52,.80):V(-1,-1,-.64)
   if(side<0){
     // As the free hand crosses the shoulder in profile, let it travel
     // around the rib cage. A straight chord can invert the elbow plane.
     const shoulder=point(arm)
     // A quick change from backswing to reach must pass below the
     // shoulder. A straight blend cuts through the armpit and flips the elbow.
     if(flow&&flow.weight<1&&carrying){
       const swingPast=Math.max(0,1-((goal.x-shoulder.x)/13)**2)
       const slack=Math.max(0,Math.min(7.2,goal.y-shoulder.y+11))
       const drop=swingPast*slack*carrying*free*4*flow.weight*(1-flow.weight)
       goal.y-=drop
       goal.z-=drop*.22
     }
     const dx=goal.x-shoulder.x+shiftX+2,dy=goal.y-shoulder.y+shiftY
     const arc=14.5*Math.max(0,1-(dx*dx+dy*dy)/324)
     goal.z=Math.min(goal.z,shoulder.z-arc*(1-.73*swing))
   }
   if(flow&&side>0){
     // Keep the return arc outside the high collar and camellia. A low
     // forward lunge can also put the blade root level with the brow when
     // interrupted. Move the wrist target before IK, never the mesh alone.
     const dx=c(elev*rad)*c(sweep*rad),dy=s(elev*rad),dz=-c(elev*rad)*s(sweep*rad)
     const raised=Math.max(0,Math.min(1,(hy-height-1)/5))
     const folded=Math.max(0,Math.min(1,(-dx-.32)/.42))
     goal.z+=Math.max(0,11.85-goal.z)*raised*folded
     // Keep the elbow on the forward side while drawing the steel back.
     // As the guard passes the shoulder, the outboard wrist may align
     // with the normal bend pole. Give the elbow a separate lower path.
     const open=Math.max(0,Math.min(1,(goal.z-9)/4))*Math.max(0,Math.min(1,(dz-.24)/.56))
     pole.x+=1.17*folded*(1-.75*open)
     pole.y-=.19*folded+.83*open
     pole.z-=.34*open
     if(action==='cut'&&t<.5){
       // Lift the elbow out in front of the ribs. Let the wrist circle
       // outside the shoulder before the forearm opens on the downstroke.
       const press=Math.max(0,Math.min(1,(.50-t)/.112))
       pole.lerp(V(1.2,-.29,1.24),press)
     }
     const brow=point(head)
     const u=Math.max(4,Math.min(54,((brow.x-hx)*dx+(brow.y-hy)*dy)/Math.max(.01,dx*dx+dy*dy)))
     const distance=Math.hypot(hx+dx*u-brow.x,hy+dy*u-brow.y)
     if(distance<10.5&&dz*u>-2.8)
       goal.z=Math.max(goal.z,brow.z+Math.min(10.9,1.88*(10.5-distance))-dz*u)
   }
   // The elbow leads the hand on the return. Keep its bend in the
   // sagittal plane instead of flaring sideways as the wrist passes the ribs.
   const carry=(side>0?carrying**3:carrying)*free
   if(carry){
     const sh=point(arm)
     // On the way out of a stroke, turn the palm down before the elbow
     // falls back beside the guard.
     pole.lerp(V(goal.y-sh.y,sh.x-goal.x,side*4.8).normalize(),carry)
   }
   if(arms!==1||torso!==1||legs!==1){
     // Scale the original shoulder-to-wrist vector, preserving its direction.
     const shoulder=point(arm),rise=13.62*(torso-1),e=spine.matrixWorld.elements
     goal.add(V(shiftX+rise*e[4],shiftY+rise*e[5],rise*e[6])).sub(shoulder).multiplyScalar(arms).add(shoulder)
   }
   ik(arm,elbow,goal,pole,8.48*arms,true)
   if(side>0)orient(hand,0,0,0)
   else turn(hand,0,0,14+(moving?9*s(a+.35):dash?12*s(Math.PI*t):0))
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
 // Edge-on cuts are unreadable in the shallow street projection. Cant
 // the wrist outboard at the crest and return to the exact strike key.
 const crest=action==='cut'?(t-.311)/.189:action==='rise'?(t-5/11)/.256:0
 const toward=flow?s(flow.yaw):0
 const tilt=action==='rise'?34:toward>0?-27:23
 const bladeRoll=crest>0&&crest<1?tilt*s(Math.PI*crest)*toward**4:0
 orient(sword,bladeRoll,sweep,lift)
 const wind=idle?.095+(flow?.settling?.48*(1-flow.weight):0):moving?.49+pace*.45:dash?.84+.16*s(t*Math.PI):bank?.91-.34*s(t*Math.PI):coast?.88-.77*t:Math.min(1,Math.max(.18,(lean+10)*.011+(.5-.5*c(a))*.27))
 // A lifted blade trailing behind the shoulder bounds the space the hair
 // can swing through. Work in the same 3D frame as the solved wrist.
 const edge=sword.matrixWorld.elements
 const rear=-edge[0],side=edge[2],reach=Math.hypot(rear,side)
 const guard=flow&&rear>.18&&Math.abs(side)<1.5*rear&&edge[1]>-.56
 const bearing=guard?Math.atan2(side,rear)/rad:0
 const ease=guard?Math.min(1,(rear-.18)/.42,(edge[1]+.56)/.34,(1.5*rear-Math.abs(side))/.2):0
 // Long hair travels in an arc before its tapered ends follow the head.
 for(let k=0;k<m.hair.length;k++){
   const links=m.hair[k]
   let maxYaw=Infinity
   if(guard){
     links[0].updateWorldMatrix(true,false)
     const start=point(links[0])
     // Signed distance from this anchor to the vertical blade plane, less
     // half the lock thickness and the bevel. Keep the entire chain inside it.
     const gap=((grip.z-start.z)*rear+(grip.x-start.x)*side)/reach-[6.4,4.3,3.8][k]
     const extent=links.length*-links[1].position.y
     maxYaw=Math.max(-12,bearing+Math.atan2(gap,extent)/rad)+150*(1-ease)**2
   }
   for(let j=0;j<links.length;j++){
     const wave=a-j*1.17+k*.42+(moving?.54:0)
     const drag=wind*(j===0?1:.74+.22*c(wave))+.17*wind
     const bend=[51,25,19,35,76][j]+(k===1?-6:k===2?7:0)
     const crossing=flow&&action!=='tide'?Math.min(1,Math.abs(flow.swing))*Math.abs(s(flow.yaw)):0
     const toss=action==='skate'?s(Math.PI*Math.min(1,t*2)):0
     const loft=wind*(j===0?14:j===1?10:j===2?1:j===3?-14:-7)-crossing*(j<=1?17:11)
         +toss*(j<2?17:7)
     const theta=bend+(95-bend)*Math.min(drag,1)+loft+s(wave)*(4.2+j*2.94)+k*1.7*s(1.7*j+wave)+(k===1?-5:k===2?3:0)+(moving?s(2*a-j*.81-1.42)*(3+pace*2.8):dash?s(2*a-j*.67)*9:0)
     const guardSide=action==='tide'&&flow?Math.min(1,Math.abs(flow.swing))*21*Math.max(0,1-t/.38):0
     const facing=(bank?32*s(t*Math.PI*.95-j*.27)*s(t*Math.PI):0)-16-guardSide+(k===2?12:k===1?-12:0)*(1+crossing*1.49)-wind*(j<=1?6:0)
        +crossing*(flow?.swing>0?1:-1)*(k===1?0:23)
     const [az,pitch]=flow?flow.trail(k*5+j,j,facing,theta,maxYaw):[facing,theta]
     orient(links[j],0,az,-pitch)
   }
 }
 // The near hem fans out behind the same hip as the resting blade.
 // Keep its folded outer seam inside the plane through the solved steel.
 // Only the rearward part of the swing constrains the cloth.
 let hemLimit=Infinity
 if(flow&&rear>.06){
    const anchor=m.trains[0][0]
    anchor.updateWorldMatrix(true,false)
    const start=point(anchor)
    const gap=((grip.z-start.z)*rear+(grip.x-start.x)*side)/reach-4.52
    const span=m.trains[0].length*-m.trains[0][1].position.y
    hemLimit=Math.atan2(side,rear)/rad+Math.atan2(gap,span)/rad
    hemLimit=Math.max(-11,hemLimit)+138*Math.max(0,1-(rear-.06)/.34)**2
 }
 for(let k=0;k<2;k++)for(let j=0;j<m.trains[k].length;j++){
    const w=a-j*.72+1.5*k
    const theta=(k?42:27)+wind*(k?38:43)+s(w)*(6+3*j)+Math.max(0,19-height)*2.52
    const facing=(k?-1:1)*(18+wind*8)+(bank?36*s(Math.PI*t):0)
    const [az,pitch]=flow?flow.trail(15+k*4+j,j,facing,theta,k?Infinity:hemLimit):[facing,theta]
    orient(m.trains[k][j],0,az,-pitch)
 }
 if(clip.spin)root.rotation.y=clip.spin(t)*rad
 if(flow){
   if(action==='split'&&t<.5){
     // A reversed combo has already turned towards the new target.
     // Use its remaining momentum for the follow-through, not a second wind-up.
     root.rotation.y*=flow.reverseSpin?.12:1-.48*flow.haste
   }
   root.rotation.y+=(flow.fromSpin-root.rotation.y)*(1-flow.weight)
   flow.spin=Math.atan2(Math.sin(root.rotation.y),Math.cos(root.rotation.y))
 }
 root.updateMatrixWorld(true)
}

