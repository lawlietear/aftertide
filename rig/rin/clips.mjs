// Isolated exchange takes. Use the runtime controller at the simulation
// frequency, retain exact nonuniform keys and close the three cyclic takes.
// Gameplay never samples a GLB or reads the exported sprite pages.
import {Motion,interpolate} from './motion.mjs'
import {skeleton} from './bones.mjs'
import {techniques,contacts} from './techniques.mjs'
import {poses,cycle} from '../../side/poses.mjs'
import {bodySize} from '../../src/shared.ts'
import {finishMoves} from '../../src/odachi.ts'
import {hz} from './control.mjs'
import {rad,clamp,smooth} from './geometry.mjs'

export const durations={idle:1/.82,run:cycle(0)*bodySize/3.25/310,glide:cycle(1)*bodySize/3.25/465,dash:.183,bank:.233,coast:.206,
  cut:.31,rise:.29,split:.398,load:.56,iai:.34,skate:.255,tide:.4,hurt:.204,vent:.87,salute:1.04,
  ...Object.fromEntries(Object.entries(finishMoves).map(([name,move])=>[name,move.duration]))}
export const actions=Object.keys(durations)
export const cyclic=name=>['idle','run','glide'].includes(name)
const remap={run:'step',glide:'run',coast:'brake'}
export const keys=name=>(poses[remap[name]??name]??techniques[name]).map(r=>r[0])
const directory=new Map()
function build(name){
  const loop=cyclic(name),walk=name==='run'||name==='glide'
  const duration=durations[name],steps=Math.round(duration*hz)
  const controller=new Motion()
  const p={action:name,x:0,y:0,angle:0,moving:0,phase:0,dash:0,pace:name==='glide'?1:0,gait:name==='glide'?1:0,
    velocity:{x:walk?name==='glide'?465:310:0,y:0}}
  if(walk)controller.control.plan=remap[name]
  if(name==='iai'){
    controller.pose({...p,action:'load',phase:1},0,0)
    controller.control.plan='iai'
  }
  const samples=[],dt=duration/steps
  const phases=Array.from({length:steps+1},(_,j)=>j/steps)
  for(const t of [...keys(name),...contacts[name]??[]])phases[Math.round(t*steps)]=t
  let travelled=0
  for(let i=loop?-steps*2:0;i<=steps;i++){
    const j=i<0?(i%steps+steps)%steps:i,u=phases[j]
    p.phase=u;p.moving=u
    if(walk){
      // One full step pair per authored cycle. Keep the absolute world
      // point for each heel, including through the cycle boundary.
      travelled+=(j?u-phases[j-1]:i===-2*steps?0:1-phases[steps-1])*cycle(p.gait)*bodySize/3.25
      p.x=travelled
    }else if(name==='bank'){
      p.angle=-Math.PI*smooth((u+.035)/.80)
      p.x=39*Math.sin(Math.PI*u);p.y=-48*smooth(u)
    }else if(name==='dash')p.dash=(1-u)*duration
    const time=loop?(Math.floor(i/steps)+2+(i===steps?0:u))*duration:u*duration
    controller.pose(p,time,dt)
    if(i<0)continue
    const f=controller.frame
    samples.push(f)
  }
  if(loop){
    const first=samples[0],last=samples.at(-1)
    // The motion is periodic, the breeze is not. Dissolve just the
    // residual secondary drift between the two ends of an exported loop.
    for(let j=1;j<steps;j++){
      const f=samples[j],weight=smooth(phases[j])
      for(const key of ['pendant','sway','abduction','tilt','wind','skirt']){
        f[key]+=weight*(first[key]-last[key])
      }
      f.cloth=f.cloth.map((v,k)=>v+weight*(first.cloth[k]-last.cloth[k]))
      f.hair=f.hair.map((lock,k)=>lock.map((p,n)=>p.map((v,d)=>v+weight*(first.hair[k][n][d]-last.hair[k][n][d]))))
    }
    for(let j=0;j<steps;j++)samples[j].time=first.time+.16*Math.sin(2*Math.PI*phases[j])
    samples[steps]=first
  }
  return {samples,phases}
}
export function poseAt(name,phase,yaw=0){
  if(!directory.has(name))directory.set(name,build(name))
  const {samples,phases}=directory.get(name)
  const j=Math.max(1,phases.findIndex(t=>t>=clamp(phase)))
  const u=clamp((phase-phases[j-1])/(phases[j]-phases[j-1]))
  const p=u>=1?samples[j]:interpolate(samples[j-1],samples[j],u)
  return skeleton({...p,yaw:p.yaw+yaw*rad})
}
export function knots(name){
  if(!directory.has(name))directory.set(name,build(name))
  return directory.get(name).phases
}
