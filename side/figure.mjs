import {step,clamp,mix,rad,add,d,lerp,smooth} from './ink.mjs'
import {footSpan,sole} from './poses.mjs'
export const headLength=51,crown=26
export const spec={height:218,thigh:47.6,shin:48.2,upperArm:31.8,forearm:25.9,palm:9.2}
const {thigh,shin,upperArm,forearm,palm}=spec
const down=(p,a,l)=>step(p,0,-l,a*rad)
const reach=thigh+shin-.09
function leg(start,[x,gap,pitch],pin){
  // Limit ankle recovery under the hip before the leg folds into its
  // singularity. A horizontal swing can keep its full authored arc.
  const minimum=footSpan(pitch)
  const ceiling=start[1]-38+Math.min(1,Math.abs(x-start[0])/57)**2*24
  const end=[x,Math.max(minimum,Math.min(ceiling,minimum+gap))]
  const dist=d(start,end)
  const ease=pin||gap<.1?.28:1.64
  if(dist>reach-ease){
    // Relax the horizontal reach near extension, never stretch a shin.
    const long=reach-ease*Math.exp((reach-ease-dist)/ease)
    const dy=start[1]-end[1]
    end[0]=start[0]+Math.sign(x-start[0])*Math.sqrt(Math.max(0,long*long-dy*dy))
  }
  const len=d(start,end)
  const a=.5*(len+(thigh*thigh-shin*shin)/len)
  const b=Math.sqrt(Math.max(0,thigh*thigh-a*a))
  const knee=step(start,a,b,Math.atan2(end[1]-start[1],end[0]-start[0]))
  const toe=step(end,sole.toe,-sole.y,pitch*rad),heel=step(end,sole.heel,-sole.y,pitch*rad)
  return {start,knee,end,toe,heel,pitch}
}
function arm(start,a,b,outward=0){
  // When the free hand crosses the hips the elbow sweeps away from
  // the torso. Its screen projection shortens but both bone lengths hold.
  const pitch=outward*rad,extend=Math.cos(pitch)
  const elbow=down(start,a,upperArm*extend)
  const joint=down(elbow,b,forearm*extend),wrist=down(joint,b,palm*extend)
  const dz=Math.sin(pitch)
  const depths=[0,upperArm*dz,(upperArm+forearm)*dz,(upperArm+forearm+palm)*dz]
  return {start,elbow,joint,wrist,angle:b,depths}
}
function handOnHilt(chain,to,weight){
  const {start,wrist}=chain,end=lerp(wrist,to,weight)
  const a=upperArm,b=forearm+palm
  const r=clamp(d(start,end),Math.abs(a-b)+.01,a+b-.01)
  const angle=Math.atan2(end[1]-start[1],end[0]-start[0])
  const elbowAngle=angle-Math.acos(clamp((r*r+a*a-b*b)/(2*r*a),-1,1))
  const elbow=step(start,a,0,elbowAngle)
  const goal=step(start,r,0,angle)
  const u=Math.atan2(goal[1]-elbow[1],goal[0]-elbow[0])
  return {start,elbow,joint:step(elbow,forearm,0,u),wrist:goal,angle:u/rad+90}
}
// Solve from controls, not from the previous rendered image. Shoulder and
// hip rotation counter each other. The gaze leads instead of tracking the belt.
export function solve(q,support=[],bind=0,splay=0){
  const [x,y,lower,chest,twist,u,v,fu,fv,arc,plane]=q
  const legsQ=[q.slice(11,14),q.slice(14,17)]
  const offset=-.46*twist
  let height=y,minimum=0
  for(let j=0;j<2;j++){
    const [ax,gap,pitch]=legsQ[j],ankle=footSpan(pitch)+Math.max(0,gap)
    const dx=x+(j?-offset:offset)-ax
    const r=support[j]?reach-.37:reach-.16
    if(Math.abs(dx)<r&&support[j])height=Math.min(height,ankle+Math.sqrt(r*r-dx*dx))
    height=Math.min(height,ankle+reach-.09)
    // Prevent a horizontal shin from carrying the knee into the floor.
    const floor=10,under=Math.sqrt(Math.max(0,shin**2-(ankle-floor)**2))
    const side=clamp(dx-under,0,thigh)
    if(ankle<shin+floor)minimum=Math.max(minimum,floor+Math.sqrt(thigh**2-side**2))
  }
  const hip=[x,Math.max(height,minimum)]
  const legs=legsQ.map((pair,j)=>leg(add(hip,j?-offset:offset,0),pair,support[j]))
  // On a deep step the pelvis tucks under the lower ribs as the knee
  // rises. Preserve the orientation of the shoulders, and both leg
  // lengths. Blend the last few degrees to avoid a hard hinge.
  let bend=lower
  for(const {start,knee} of legs){
    const thighAngle=Math.atan2(knee[1]-start[1],knee[0]-start[0])/rad
    const closing=bend+thighAngle-22
    if(closing>-5)bend-=closing>=5?closing:(closing+5)**2/20
  }
  const waist=step(hip,0,21,-bend*rad)
  const shoulders=step(waist,0,25,-chest*rad)
  const neck=step(shoulders,0,12,-chest*rad)
  const head=step(neck,0,26.83,-rad*(chest*.26+2))
  const near=arm(add(shoulders,twist,twist*.14+8*bind),u,v)
  let far=arm(add(shoulders,-twist,-twist*.14+8*bind),fu,fv,-splay)
  const blade=odachi(near.wrist,arc,plane)
  if(bind)far=handOnHilt(far,blade.at(-16),bind)
  return {hip,waist,shoulders,neck,head,near,far,legs,blade,twist,chest,lower:bend,q,spec,bind}
}

export const bladeRoot=12.7,bladeLength=176.5
export function odachi(wrist,angle,bank){
  const a=angle*rad
  // When recovering through blade-down take the tip out towards the
  // viewer instead of clipping it flat against the ground.
  const vertical=-Math.sin(a)*(bladeRoot+bladeLength)
  const floor=vertical>0?Math.acos(clamp((wrist[1]-7)/vertical,0,1)):0
  const b=Math.max(bank*rad,floor),turn=Math.sin(a)<0?-1:1
  const axis=[Math.cos(a),Math.sin(a)*Math.cos(b),Math.abs(Math.sin(a))*Math.sin(b)]
  const cross=[-Math.sin(a),Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b)*turn]
  const at=(x,y=0)=>[wrist[0]+axis[0]*x+cross[0]*y,wrist[1]+axis[1]*x+cross[1]*y,30+axis[2]*x+cross[2]*y]
  return {angle,bank:b/rad,at,axis,cross,wrist,heel:at(bladeRoot),tip:at(bladeRoot+bladeLength)}
}
export function bladePoint(b,t){
  // Negative local sag on the right, positive when carried behind the back.
  return b.at(bladeRoot+t*bladeLength,-b.axis[0]*t*(1-t)*(17+35*t))
}

// One mass of hair with a lighter flyaway and a separate lower point.
// The retained 120 Hz samples include even a very short interruption.
export const lockLengths=[119,110,103]
export function silk(f,history=[],time=0){
  const past=t=>history[Math.max(0,history.length-1-t)]??f
  const locks=[]
  for(let k=0;k<3;k++){
    const n=20,len=lockLengths[k]
    const points=[add(f.head,-16+k, -9-k)]
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,delay=Math.round(t*(18+k*3))
      const p=past(delay),prev=past(delay+4)
      const slope=(p.head[1]-prev.head[1])*.25
      const wind=clamp(p.wind??0)
      const phase=(p.time??time)*4.1-t*4.65
      const lift=clamp(-slope*3,-17,21)*t
      const stride=15*Math.sin(6.283*(p.beat??0)-3.1*t-.5*k)*wind
      const ripple=(9+6*t)*Math.sin(phase+k*.56)*t
      // Pitch from the downward vertical. The hook at the end never
      // inherits the neck's velocity instantly.
      const rest=12+65*Math.sin(Math.PI*t)+5*Math.sin(8*t-1.7)
      const flying=97+11*Math.sin(7*t-1.6)+14*Math.cos(8*t+1.43*phase)
      let tilt=mix(rest,flying,wind)+lift+stride+ripple+(p.flare??0)*t
      tilt-=(1-.45*wind)*62*smooth((t-.77)/.23)
      if(k===1)tilt-=7.8+10*smooth((t-.69)/.31)
      if(k===2)tilt+=39*Math.sin(Math.PI*t*1.06)-4
      const force=clamp((f.pull??0)*.4+(past(1).pull??0)*.62+(p.pull??0)*.42)
      const drift=95+18*(f.air??0)+14*Math.sin(6.6*t-2.68)-9*k
      const comb=k===2?drift+17+27*Math.cos(Math.PI*(t-.18)):drift
      tilt=mix(tilt,comb,force*(1-.54*smooth((t-.72)/.28)))
      // A narrow S travels towards the tip after each push-off.
      // The fine lock bends earlier than the heavier underlayer.
      const travel=smooth((wind-.2)/.7)
      const wave=2*Math.PI*(p.beat??0)+2.15*t-.79*k
      const combBack=(k===2?8:k===1?5:15)*Math.sin(7.23*t-2.60+.62*k)
      tilt+=travel*(combBack-(k===1?3:6)+8*Math.sin(wave)*t-(k===1?11:19)*smooth((t-.74)/.26))
      const tail=points.at(-1)
      if(tail[1]<32)tilt=Math.max(tilt,88-(tail[1]-8)*.78)
      points.push(down(tail,-clamp(tilt,-54,159),len/n))
    }
    locks.push(points)
  }
  const cloth=[]
  for(let j=0;j<=10;j++){
    const p=past(j+2),b=past(j+6)
    const wave=Math.sin(2*Math.PI*(p.beat??0)+j*.24-2.5)
    const lift=clamp((b.hip[1]-p.hip[1])*.42,-7,7)+.22*(p.flare??0)
    const turn=(b.chest-p.chest)*.16
    cloth.push(1.15*Math.sin(4*time+.43*j)+(wave*6.4+lift)*(p.skirt??p.wind??0)+turn+(f.air??0)*5.9)
  }
  const prev=past(4),pendant=clamp(-3-(f.wind??0)*22+(prev.head[0]-f.head[0])*.83+1.8*Math.sin(time*3.9),-56,28)
  return {hair:locks,cloth,pendant}
}
