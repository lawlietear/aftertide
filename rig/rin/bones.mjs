import {spec,bladeRoot,bladeLength,lockLengths} from '../../side/figure.mjs'
import {sole,footSpan} from '../../side/poses.mjs'
import {add,sub,scale,dot,normal,cross,lerp,mag,clamp,mix,smooth,rad,rotate,Z} from './geometry.mjs'

const {thigh,shin}=spec
const point=(p,z)=>[p[0],p[1],z]
const projectToPlane=(axis,dir)=>normal(add(axis,dir,-dot(axis,dir)))

// Keep the true segment lengths even when locking the toe introduces
// an out-of-plane ankle offset at a high-speed change of direction.
export function elbow(start,end,a,b,pole){
  const v=sub(end,start),d=clamp(mag(v),Math.abs(a-b)+.01,a+b-.015)
  const along=normal(v)
  const x=(a*a-b*b+d*d)/(2*d)
  const y=Math.sqrt(Math.max(0,a*a-x*x))
  const ortho=projectToPlane(pole,along)
  return add(add(start,along,x),ortho,y)
}
function leg(l,side,z,shift,sway,swing){
  const start=point(l.start,z+sway)
  // Recover the heel in a shallow outward arc. A flexed knee tracks
  // under the hip, so the ankle can be read around it from the front.
  const gap=Math.max(0,l.end[1]-footSpan(l.pitch))
  const open=smooth(gap/19)*swing
  // The recovering heel travels outside the knee. Turn the toes back
  // underneath the hip before the foot comes through to land.
  const crouch=smooth((85-start[1])/22)
  const lift=mix(smooth((gap-1)/19),smooth(gap/5),crouch)
  const kick=smooth((start[0]-l.end[0]-24)/37)*lift*smooth((swing-.23)/.39)
  const end=point(l.end,z+shift+side*mix(13.45*open,19.2+4.6*crouch,kick))
  shift=end[2]-start[2]
  const dx=end[0]-start[0],dy=end[1]-start[1]
  const allowed=Math.sqrt(Math.max(0,(thigh+shin-.03)**2-dy*dy))
  const planar=Math.hypot(dx,shift)
  if(planar>allowed){
    end[0]=start[0]+dx*allowed/planar
    end[2]=start[2]+shift*allowed/planar
  }
  const span=Math.hypot(dx,dy)
  const pole=[-dy,dx,side*(.12-.247*open-.16*kick)*span]
  // Let a deeply bent knee open laterally while it clears the
  // waistband, including on the centered supporting toe of a spin.
  const fold=smooth((l.knee[1]-l.start[1]+11)/26)
  const closing=smooth((10-side*end[2])/10)
  pole[2]+=side*(.29*fold+.24*closing)*span
  const knee=elbow(start,end,thigh,shin,pole)
  const p=l.pitch*rad
  const roll=side*mix(.38*open,-.31,kick)
  const forward=rotate([Math.cos(p),Math.sin(p),0],roll),up=rotate([-Math.sin(p),Math.cos(p),0],roll)
  const lateral=rotate(Z,roll)
  const shoe=(x,y,z=0)=>add(add(add(end,forward,x),up,y),lateral,z)
  const toe=shoe(sole.toe,-sole.y),heel=shoe(sole.heel,-sole.y)
  return {start,knee,end,axis:forward,up,lateral,pitch:l.pitch,toe,heel,shoe}
}
function arm(l,side,z,reach){
  const start=point(l.start,z)
  const dz=l.depths?.[3]??0
  const rise=reach*side+dz
  const k=Math.sqrt(Math.max(0,1-(rise/(spec.upperArm+spec.forearm+spec.palm))**2))
  const p=k/Math.sqrt(Math.max(.0001,1-(dz/(spec.upperArm+spec.forearm+spec.palm))**2))
  const at=(v,u)=>[start[0]+(v[0]-start[0])*p,start[1]+(v[1]-start[1])*p,z+u*rise]
  const len=spec.upperArm+spec.forearm+spec.palm
  return {start,elbow:at(l.elbow,spec.upperArm/len),joint:at(l.joint,1-spec.palm/len),wrist:at(l.wrist,1),angle:l.angle}
}
export function curved(wrist,along,side){
  const at=(u,v=0,w=0)=>add(add(add(wrist,along,u),side,v),normal(cross(along,side)),w)
  const heel=at(bladeRoot),tip=at(bladeRoot+bladeLength)
  const bend=scale(side,-along[0])
  const edge=t=>add(lerp(heel,tip,t),bend,t*(1-t)*(17+35*t))
  return {axis:along,cross:side,wrist,tip,heel,at,edge}
}

// The wrists come together only once both elbows have swept outside
// the temples. The free hand goes round the forehead along the far side.
// Interpolate directions through early lift; keep the original bone lengths.
function reach(l,start,wrist,pole,weight){
  if(weight<=0)return
  const u=spec.upperArm,v=spec.forearm+spec.palm
  const delta=sub(wrist,start)
  const end=add(start,normal(delta),clamp(mag(delta),v-u+.01,u+v-.025))
  const pivot=elbow(start,end,u,v,pole)
  const upper=normal(lerp(sub(l.elbow,l.start),sub(pivot,start),weight))
  const lower=normal(lerp(sub(l.wrist,l.elbow),sub(end,pivot),weight))
  l.start=lerp(l.start,start,weight)
  l.elbow=add(l.start,upper,u)
  l.joint=add(l.elbow,lower,spec.forearm)
  l.wrist=add(l.elbow,lower,v)
}
const gripSpan=21
// The elbow has to pass the actual thigh, not just its side elevation.
// Swing both arm segments outward about their own joint while retaining
// the authored flexion in profile and the original two bone lengths.
function clearance(arm,sign,leg,hip,chest,pouch,air,shaft){
  const {start,elbow,wrist}=arm
  const pose=(point,limb,radius)=>{
    const x=limb[0]-point[0],y=limb[1]-point[1],dz=sign*(limb[2]-point[2])
    const d=Math.sqrt(x*x+y*y)
    return smooth((radius+16-d)/16)*Math.max(0,dz+radius-(limb===pouch?.427:.23)*d*d/radius)
  }
  const thigh=lerp(leg.start,leg.knee,.56)
  const calf=lerp(leg.knee,leg.end,.34)
  const torso=lerp(hip,chest,.48)
  const skirt=(p,radius)=>{
    const x=p[0]-hip[0],y=p[1]-hip[1]
    const side=sign*(p[2]-hip[2])
    const flare=32.4-(11-5.6*air)*smooth((y+5)/24)
    const bank=radius+flare-(.008-.003*air)*x*x
    const space=smooth((52+radius-Math.abs(x))/15)*smooth((y+31+radius)/14)*smooth((24+3*air+radius-y)/13)
    return Math.max(0,bank-side)*space
  }
  const away=(p,r)=>Math.max(skirt(p,r),pose(p,thigh,r+13),pose(p,leg.knee,r+10),pose(p,calf,r+8),
    pose(p,hip,r+16),pose(p,torso,r+17),pouch?Math.max(pose(p,pouch,r+6.6),shaft?pose(p,chest,r+18):0):pose(p,chest,r+18))
  let push,reach
  if(shaft){
    reach=Math.max(away(add(wrist,shaft,-25),4.2),away(add(wrist,shaft,-13),4.2))
    push=reach*.22
  }else{
    const mid=away(lerp(elbow,wrist,.53),7)
    push=Math.max(away(elbow,10),mid*.65)
    reach=Math.max(away(wrist,8),mid)
  }
  if(push<=0&&reach<=0)return
  const setup=(a,b,z,len)=>{
    const side=clamp(z,-.86*len,.86*len)
    const k=Math.sqrt(len*len-side*side)/Math.max(.0001,Math.hypot(b[0]-a[0],b[1]-a[1]))
    return [(b[0]-a[0])*k,(b[1]-a[1])*k,side]
  }
  const upper=setup(start,elbow,elbow[2]-start[2]+sign*push,spec.upperArm)
  const end=add(start,upper)
  const lower=setup(elbow,wrist,wrist[2]-end[2]+sign*reach,spec.forearm+spec.palm)
  arm.elbow=end
  arm.joint=add(end,lower,spec.forearm/(spec.forearm+spec.palm))
  arm.wrist=add(end,lower)
}

function arms(f,head,shoulderZ,legs,hip,shoulders,waist){
  const shift=head[2]
  // Clear the flared skirt on the way in and on the return. Get the
  // forearm out first so the guard doesn't drag through the belt.
  const low=f.near.wrist[1]-f.hip[1]
  const hipPass=smooth((80-Math.abs(f.near.wrist[0]-f.hip[0]))/53)*
    smooth((26-low)/28)*smooth((low+61)/27)
  // On a depth attack the gloved hand and the rear elbow would collapse
  // into one column. Lead from the shoulder into the outside lane. Blend
  // the eight primary views continuously across their compass boundaries.
  const depth=Math.sin(f.yaw),z=depth*depth,diagonal=4*z*(1-z)
  const out=(z*(1-.18*depth)+diagonal*.19)*(1-smooth(f.bind/.42))
  const send=smooth((f.near.wrist[0]-head[0]+6)/48)
  const open=smooth((head[0]-f.far.wrist[0]-24)/69)
  const outside=26.8+hipPass*(7.4-shift)+out*(5+send*10)
  const near=arm(f.near,1,shoulderZ+shift,outside-shoulderZ)
  // The open arm sweeps behind the shoulder on a separate line from
  // the loose hair, then folds back alongside the ribs on recovery.
  const sweep=smooth((head[0]-f.far.wrist[0]-20)/44)*smooth((f.far.wrist[1]-head[1]+89)/39)
  // During a short reverse draw the open hand must pass under the
  // swinging locks before opening laterally, not drive into the hair.
  const clear=smooth((head[1]-f.far.wrist[1]-3)/41)
  const far=arm(f.far,-1,-shoulderZ+shift,6.5+sweep*(18-12*smooth(f.splay/27))+out*(3+open*14)*clear*(1-smooth(f.splay/26)))
  const yawB=-f.lower*.69*rad
  const pouch=add(waist,[-7*Math.cos(yawB)+8.7*Math.sin(yawB),-7*Math.sin(yawB)-8.7*Math.cos(yawB),21.8])
  const air=smooth((Math.max(legs[0].knee[1],legs[1].knee[1])-hip[1]+43)/21)
  clearance(near,1,legs[0],hip,shoulders,pouch,air)
  clearance(far,-1,legs[1],hip,shoulders,null,air)
  const bind=f.bind
  const rel=sub(near.wrist,head)
  const high=smooth((near.elbow[1]-near.start[1]-12)/15)
  const peak=Math.max(high*smooth((38-rel[0])/19),bind)
  const over=smooth((rel[0]+9)/43)
  if(peak){
    const shoulder=add(head,[mix(-15-1.6*bind,5,over),-23.4+1.85*bind,22.2+1.45*bind+4.8*Math.sin(Math.PI*over)])
    const target=add(head,[rel[0]-4.1*bind,rel[1]+bind*1.42+3.3*over,
      mix(33,5.77,bind)+over*9])
    const pole=[mix(-.93,.65,over),0,mix(.39,.94,smooth((rel[0]+18)/24))]
    reach(near,shoulder,target,pole,peak)
  }
  let {axis}=f.blade
  // Parallel-transport the bevel with the cutting edge. Switching the sign
  // of an almost-flat blade used to turn the knuckles by 160° in one tick.
  const angle=f.blade.angle*rad
  const flat=[Math.cos(angle),Math.sin(angle),0],rim=[-flat[1],flat[0],0]
  const swing=cross(flat,axis),twist=cross(swing,rim)
  let side=add(add(rim,twist),cross(swing,twist),1/(1+dot(flat,axis)))
  // Carry the edge to the sword side, away from the back leg. Roll the
  // grip diagonally overhead to give both hands their own hold.
  // Incline a forehand cut out of the sagittal plane. It reads as a
  // slice from front/back too and clears the outside of the lead knee.
  const slice=(f.action==='cut'?.281:f.action==='rise'?.187:f.action==='cross'?.24:
    f.action==='plunge'?.226:f.action==='iai'?.238:0)*smooth((axis[0]-.38)/.59)
  const yaw=mix(.217*axis[0]*Math.max(0,-axis[0])+slice,-.558,smooth((bind-.18)/.82))
  axis=rotate(axis,yaw);side=rotate(side,yaw)
  // A cancel can return the hand ahead of the blade. Turn out at the
  // wrist before the cutting edge can retrace the forearm.
  const back=normal(sub(near.elbow,near.wrist))
  const curl=(1-.95*bind)*smooth((dot(back,axis)-.51)/.36)
  if(curl>0){
    axis=normal(add(axis,Z,.92*curl))
    side=projectToPlane(side,axis)
  }
  if(!bind)clearance(near,1,legs[0],hip,shoulders,pouch,air,axis)
  const blade=curved(near.wrist,axis,side)
  const join=blade.at(-gripSpan)
  const lift=Math.max(bind,high*smooth((far.elbow[1]-far.start[1]+6)/20))
  if(lift){
    const shoulder=add(head,[14+bind,-22.5+bind*2,-24.76-bind*.9])
    const unhook=f.action==='iai'?4*bind*(1-bind):0
    const goal=add(head,[36.5-11*bind-22*unhook,far.wrist[1]-head[1]+4-8*unhook,-26-8*unhook])
    const hold=smooth((bind-.47)/.523)
    const hand=lerp(goal,join,hold)
    hand[0]+=6*Math.sin(Math.PI*hold)
    hand[2]-=14*Math.sin(Math.PI*hold)
    reach(far,shoulder,hand,[.568,0,-.84],lift)
  }
  // On releasing the hilt the other hand comes around the outside.
  // Preserve both lengths even if the release is interrupted mid-pass.
  const away=smooth((far.elbow[1]-head[1]+26)/17)*
    smooth((36-Math.abs(far.elbow[0]-head[0]))/18)*(1-smooth((bind-.42)/.45))
  if(away){
    const out=normal(add(sub(far.elbow,far.start),Z,-17*away))
    const step=sub(add(far.start,out,spec.upperArm),far.elbow)
    for(const point of [far.elbow,far.joint,far.wrist]){
      point[0]+=step[0];point[1]+=step[1];point[2]+=step[2]
    }
  }
  // After the two-handed lift the open palm travels below the loose
  // hair. Lead the counter-swing with the elbow before extending the arm.
  const backReach=head[0]-far.wrist[0]
  const sweepDown=.32*smooth((backReach-3)/44)*smooth((far.wrist[1]-head[1]+34)/34)
  if(sweepDown>0){
    const cs=Math.cos(sweepDown),sn=Math.sin(sweepDown)
    for(const p of [far.elbow,far.joint,far.wrist]){
      const x=p[0]-far.start[0],y=p[1]-far.start[1]
      p[0]=far.start[0]+cs*x-sn*y
      p[1]=far.start[1]+sn*x+cs*y
    }
  }
  // During flight the free forearm sweeps inward, across the
  // direction of travel. Open the palm before the planted step.
  if(f.action==='dash'){
    const reach=smooth((far.wrist[0]-hip[0]-60)/23)*smooth(f.phase/.31)*(1-smooth((f.phase-.75)/.25))
    const dir=normal(add(sub(far.wrist,far.elbow),[0,8,16],reach))
    far.joint=add(far.elbow,dir,spec.forearm)
    far.wrist=add(far.elbow,dir,spec.forearm+spec.palm)
  }
  return {near,far,blade,pouch}
}
export function skeleton(f){
  const sway=f.sway??0,lean=f.lean??0
  const chest=lean*31+sway*.18
  const hip=point(f.hip,sway),waist=point(f.waist,sway*.67+lean*15),shoulders=point(f.shoulders,chest)
  const neck=point(f.neck,chest),head=point(f.head,chest)
  const shoulderZ=Math.sqrt(Math.max(48,16.25**2-f.twist*f.twist))
  const hipZ=Math.sqrt(Math.max(61,10.24**2-(f.twist*.46)**2))
  const open=f.abduction??.24
  const legs=f.legs.map((l,j)=>leg(l,j?-1:1,j?-hipZ:hipZ,f.sideSlip?.[j]??0,sway,open))
  const {near,far,blade,pouch}=arms(f,head,shoulderZ,legs,hip,shoulders,waist)
  // When the blade is behind the back it occupies the near-side lane.
  // Limit tangents into that lane from the roots, retaining the strand
  // lengths and the full follow-through when steel has already passed.
  const carrying=smooth((-blade.axis[0]-.085)/.61)
  const turning=smooth((Math.abs(f.lag?.[19]??0)-.12)/.47)
  const highLane=smooth(((f.lift??0)-.42)/.43)*smooth((head[1]-blade.heel[1]-8)/21)
  const shoulderPass=arm=>{
    const x=head[0]-arm.elbow[0],y=arm.elbow[1]-head[1]
    const armBack=smooth((x-14)/21)*smooth((y+74)/32)*smooth((-y-7)/14)
    const palmBack=smooth((head[0]-arm.wrist[0]-35)/22)*smooth((arm.wrist[1]-head[1]+61)/36)
    const sideClear=smooth((Math.abs(head[2]-arm.elbow[2])-20)/11)
    const wristClear=smooth((Math.abs(head[2]-arm.wrist[2])-21)/12)
    return Math.max(armBack*(1-sideClear*(1-turning)),palmBack*smooth((head[1]-arm.wrist[1]+3)/25)*(1-wristClear*(1-turning)))
  }
  const release=smooth((head[0]-far.wrist[0]-26)/26)*smooth((far.wrist[1]-head[1]+42)/32)
  const across=Math.max(shoulderPass(near),shoulderPass(far),f.lift??0,release)
  const liftRoot=3.6*smooth((f.chest-39)/23)
  const hair=[]
  const overShoulder=smooth((f.chest+.5)/48)
  const breeze=smooth((f.wind-.27)/.53)*(1-turning)*(1-smooth((across-.21)/.54))
  f.hair.forEach((points,k)=>{
    const root=add(head,[-16-k,liftRoot-8-k,k===0?0:k===1?-3:4])
    const positions=[root],spacing=lockLengths[k]/(points.length-1)
    for(let j=1;j<points.length;j++){
      const t=j/(points.length-1)
      const a=points[j-1],b=points[j],dx=b[0]-a[0],dh=b[1]-a[1]
      const offset=f.lag?.[j]??0
      const open=Math.sin(f.yaw+offset)**4
      const gust=(k===0?.69:k===1?.51:.80)*f.wind*open
      const crosswind=(.12+.16*f.wind+gust)*(.39+.61*smooth(t*2))
      const sideways=crosswind+.18*Math.sin(f.time*2.58-5*t)+.094*Math.sin(13*t)+
        (k-1)*(.17+.26*t*t)*Math.cos(f.time*3.15-6*t)
      // The lower lock settles sooner while the top lock keeps travelling
      // around the turn. Their projected lengths do not vanish together.
      const flex=Math.abs(f.lag?.[19]??0)
      const drop=k===1?.36*flex*Math.sin(Math.PI*t):0
      const loose=offset*(k===1?.044:k===2?1.49:1.31)+sideways*(k===1?1-.73*flex:1)
      // The high locks clear the weapon during the first half of a turn.
      // Preserve their angular momentum while the lower lock follows.
      const lane=k===1?0:k===2?1:.89
      const limit=carrying*(1-highLane*lane*turning)
      const turn=loose<0?mix(loose,.189*Math.tanh(loose/.189),limit):loose
      const strand=rotate([dx*Math.cos(drop)-dh*Math.sin(drop),dh*Math.cos(drop)+dx*Math.sin(drop),0],turn)
      const length=mag(strand)
      const height=across*(1-smooth((t-.33)/.39))
      const target=.315*release+.55*Math.cos(4.47*t-.21)+.084*Math.sin(f.time*8-9*t)+(k===0?.19:k===1?.076:.46)
      const lift=height*smooth((target-strand[1]/length+.15)/.46)
      let tangent=normal(lerp(scale(strand,1/length),[-.94,target,-.08*turn],lift))
      // Keep the roots clear of the back of the collar. The lower lock
      // can drop freely once it has swept beyond the nape.
      const rearward=.67*(1-smooth((j-1)/6))
      if(rearward>0&&tangent[0]>-rearward)tangent=normal([-rearward,tangent[1],tangent[2]])
      // While the character is travelling in a straight line the
      // lower strand trails the main wave. Relax this constraint
      // during a turn so that both ends can sweep in separate arcs.
      let tilt=tangent[1]
      if(k===1&&breeze){
        const gap=1+14*smooth((t-.025)/.69)
        const follow=clamp((hair[0][j][1]-gap-positions.at(-1)[1])/length,-.91,.91)
        tilt=mix(tilt,Math.min(follow,tilt),breeze*.76)
      }
      const until=1-smooth((j-4)/7)
      const slope=-1+(.80+(k===1?0:k===2?.27+.35*breeze:.27))*overShoulder*until
      tilt=Math.max(tilt,slope)
      if(tilt!==tangent[1]){
        const xz=Math.hypot(tangent[0],tangent[2]),radius=Math.sqrt(1-tilt*tilt)
        tangent=xz>1e-7?[tangent[0]*radius/xz,tilt,tangent[2]*radius/xz]:[-radius,tilt,0]
      }
      // An interpolated guide may shorten near a loop seam. Only its
      // direction feeds the material strand, never its interpolated length.
      positions.push(add(positions.at(-1),tangent,spacing))
    }
    hair.push(positions)
  })
  return {f,hip,waist,shoulders,neck,head,legs,near,far,blade,hair,pouch,carry:across}
}
