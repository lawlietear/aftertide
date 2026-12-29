// Test every painted triangle in the sword's own coordinates. Its curved
// profile is built from 26 connected, convex, tapered octagonal sections.
// For a candidate triangle, clip the triangle against all ten planes of
// the actual section. A segment-to-joint distance can miss the hem or flyaways.
import {Mesh,parts,sub,dot,cross,rad,add,rotate,mag} from '../rig/rin/geometry.mjs'
import {makeHead,pendants} from '../rig/rin/crown.mjs'
import {intersect} from './camellia-limbs.mjs'
import {costume} from '../rig/rin/coat.mjs'
import {spec,bladeLength,lockLengths} from '../side/figure.mjs'
const crowns=[0,1,2].map(makeHead)
const taper=Array.from({length:27},(_,i)=>(2.78-.73*i/26)*(i===26?.084:i===25?.76:1))
const sides=Array.from({length:8},(_,j)=>[Math.cos((j+.5)*Math.PI/4),Math.sin((j+.5)*Math.PI/4)/.29])
const lip=Math.cos(Math.PI/8),len=bladeLength/26
const sag=Array.from({length:27},(_,i)=>i/26*(1-i/26)*(17+35*i/26))
const x=new Float32Array(12000),y=x.slice(),z=x.slice()
const ids=new Uint8Array(12000)
function clip(points,a,b,c,d){
  let u=points.at(-1),p=u[0]*a+u[1]*b+u[2]*c+d
  const result=[]
  for(const v of points){
    const q=v[0]*a+v[1]*b+v[2]*c+d
    if((p<0)!==(q<0)){
      const t=p/(p-q)
      result.push([u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,u[2]+(v[2]-u[2])*t])
    }
    if(q<0)result.push(v)
    p=q;u=v
  }
  return result
}
const ptr=i=>[x[i],y[i],z[i]]
function inside(i,j,k,curve){
  if(Math.min(z[i],z[j],z[k])>.81||Math.max(z[i],z[j],z[k])<-.81)return false
  const first=Math.max(0,Math.floor(Math.min(x[i],x[j],x[k])/len))
  const last=Math.min(25,Math.floor(Math.max(x[i],x[j],x[k])/len))
  if(first>last)return false
  const left=Math.min(y[i],y[j],y[k]),right=Math.max(y[i],y[j],y[k])
  if(left>13||right< -13)return false
  for(let n=first;n<=last;n++){
    const a=curve*sag[n],b=curve*sag[n+1]
    if(left>Math.max(a,b)+taper[n]||right<Math.min(a,b)-taper[n])continue
    let list=clip([ptr(i),ptr(j),ptr(k)],-1,0,0,n*len)
    if(!list.length)continue
    list=clip(list,1,0,0,-(n+1)*len)
    if(!list.length)continue
    for(const [co,si] of sides){
      const slope=((a-b)*co+(taper[n]-taper[n+1])*lip)/len
      list=clip(list,slope,co,si,-n*len*slope-a*co-taper[n]*lip+.00001)
      if(!list.length)break
    }
    if(list.length>=3)return true
  }
  return false
}

export function inspect(b){
  const {blade,head,f}=b
  const normal=cross(blade.axis,blade.cross)
  const layers=costume(b,f.yaw)
  const jewelry=new Mesh()
  pendants(jewelry,[0,0,0],f.pendant*rad-f.tilt)
  let floor=Infinity,lowest,skull=Infinity,closest
  const touched=new Set()
  const ct=Math.cos(f.tilt),st=Math.sin(f.tilt),co=Math.cos(f.look),si=Math.sin(f.look)
  function scan(mesh,onHead){
    const {faces,nodes}=mesh
    if(nodes.length>ids.length)throw Error('Probe capacity')
    for(let i=0;i<faces.length;i+=5)ids[faces[i]]=ids[faces[i+1]]=ids[faces[i+2]]=faces[i+4]
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i]
      const p=onHead?add(head,rotate([ct*a[0]-st*a[1],ct*a[1]+st*a[0],a[2]],f.look)):a
      if(p[1]<floor){floor=p[1];lowest=ids[i]}
      const u=sub(p,blade.heel)
      x[i]=dot(u,blade.axis);y[i]=dot(u,blade.cross);z[i]=dot(u,normal)
      const id=ids[i]
      if(id>=parts.arm&&id<parts.leg||id===parts.grip||id===parts.guard){
        const l=p[0]-head[0],v=p[1]-head[1],r=p[2]-head[2]
        const dx=l*co+r*si,dz=r*co-l*si
        const dist=((ct*dx+st*v)/18)**2+((ct*v-st*dx)/21)**2+(dz/16.5)**2
        if(dist<skull){skull=dist;closest=id}
      }
    }
    for(let i=0;i<faces.length;i+=5){
      const part=faces[i+4]
      if(part>=parts.grip)continue
      if(inside(faces[i],faces[i+1],faces[i+2],-blade.axis[0]))touched.add(part)
    }
  }
  scan(layers,false);scan(jewelry,true)
  const h=sub(head,blade.heel),s=dot(h,blade.axis)
  if(s> -47&&s<bladeLength+47&&Math.abs(dot(normal,h))<47&&Math.abs(dot(blade.cross,h))<57)scan(crowns[f.blink],true)
  let error=0
  const segment=(a,q,l)=>{error=Math.max(error,Math.abs(mag(sub(a,q))-l))}
  for(const limb of b.legs){
    segment(limb.start,limb.knee,spec.thigh);segment(limb.end,limb.knee,spec.shin)
  }
  for(const limb of [b.near,b.far]){
    segment(limb.start,limb.elbow,spec.upperArm)
    segment(limb.joint,limb.elbow,spec.forearm)
    segment(limb.joint,limb.wrist,spec.palm)
  }
  for(const [k,points] of b.hair.entries()){
    for(let j=1;j<points.length;j++)segment(points[j-1],points[j],lockLengths[k]/20)
  }
  segment(blade.heel,blade.tip,bladeLength)
  return {floor,lowest,skin:intersect(layers),skull:Math.sqrt(skull),closest,parts:[...touched],error,
    grip:f.bind>=.998?mag(sub(b.far.wrist,b.blade.at(-21))):0}
}
