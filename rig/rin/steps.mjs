import {groundLock} from './tracks.mjs'
import {smooth} from './geometry.mjs'
import {footSpan,toeX} from '../../side/poses.mjs'
import {spec} from '../../side/figure.mjs'

const reach=spec.thigh+spec.shin-.57
// The boot has a real world-space pivot. When a new command or a wall
// carries the pelvis beyond reach, let the heel come up and take another
// step. Continuing to drag the old anchor makes the hips jump on release.
export class Step {
  lock=groundLock()
  held=false
  blocked=false
  fade=0
  x=0
  z=0
  solve(j,q,request,world,change,center){
    const sign=j?-1:1,index=11+3*j
    const {root,yaw}=world
    const x=q[index],pitch=q[index+2]
    const width=Math.sqrt(Math.max(61,10.24**2-(q[4]*.46)**2))
    const offset=toeX(pitch)
    // Turn the travelling foot path into the actual line of advance.
    // Keep a little separation through the passing position.
    const along=Math.tan(world.route)
    const lane=sign*world.open*(1-center)+along*Math.max(0,Math.min(47,x+offset))*(1-smooth(q[index+1]/24))
    const z=sign*width*(1-center)+lane
    const lateral=this.z*(this.held?1:smooth(this.fade/7))
    const anchor=[x,0,z+lateral]
    if(change){
      // The profile join already includes the forward correction. Keep
      // the resolved lateral one as well, even across a second interrupt.
      // A new contact captures this location rather than the nominal lane.
      // If the previous plant just exceeded the available reach, do
      // not reacquire it for one tick on entering the running cycle.
      this.blocked=this.blocked&&world.push===j&&this.fade>0
      if(!this.blocked){
        this.fade=lateral?7:0
        this.rise=Math.min(8,Math.abs(lateral)*.2)
        this.z=lateral
      }
      if(!this.held||!request)this.lock.clear()
      this.x=0
    }
    if(!request)this.blocked=false
    let plant=request&&!this.blocked
    if(plant){
      const target=this.lock.target(anchor,[offset,0],root,yaw,1,true)
      const dx=target[0]-x,dz=target[2]-z
      const hip=q[0]-sign*q[4]*.46
      const dy=Math.max(0,q[1]-footSpan(pitch)-2.7)
      const span=Math.hypot(target[0]-hip,dy,target[2]-sign*width)
      if(span>reach||Math.hypot(dx,dz)>49||sign*(target[2]-(target[0]+offset)*along)<4.4-center*6){
        plant=false;this.blocked=true
      }else{
        this.fade=0
        this.x=dx;this.z=dz
      }
    }
    if(!plant&&this.held){
      this.lock.clear()
      if(!change){
        this.fade=7
        this.rise=this.blocked?Math.min(16,Math.abs(this.x)*.4+5):0
      }
    }
    this.held=plant
    if(plant)q[index+1]=0
    else if(this.fade>0){
      const u=1-this.fade--/7
      q[index+1]=Math.max(q[index+1],this.rise*Math.sin(Math.PI*u))
    }
    const k=plant?1:smooth(this.fade/7)
    q[index]+=this.x*k
    return [plant,-sign*width*center+lane+this.z*k]
  }
}
