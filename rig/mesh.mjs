// The models face local +X, +Y is up, +Z is the sword side.
// Solid pieces are parented to individual Three.js bones, like a segmented suit.
import * as T from 'three'
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rad=Math.PI/180, s=Math.sin, c=Math.cos
import preset from './palette.json' with {type:'json'}
export const colors={...preset}
export const ramps={}
export function setRamp(key,value){
  if(!Object.hasOwn(preset,key)||typeof value!=='string'||!/^([0-9a-fA-F]{6} ){3}[0-9a-fA-F]{6}$/.test(value))
    throw Error('Invalid four-tone ramp: '+key)
  colors[key]=value.toLowerCase()
  ramps[key]=colors[key].split(' ').map(a=>a.match(/../g).map(i=>parseInt(i,16)))
}
for(const [k,v] of Object.entries(colors))setRamp(k,v)
let geoIndex=0
const mats={}
export function bone(parent,name,pos=[0,0,0]) {
  const b=new T.Bone()
  b.name=name
  b.position.set(...pos)
  if(parent)parent.add(b)
  return b
}
function part(b,geo,key,pos,rot){
  if(!mats[key])mats[key]=new T.MeshBasicMaterial({color:'#'+colors[key].split(' ')[2],side:T.DoubleSide,name:key})
  const mesh=new T.Mesh(geo,mats[key])
  mesh.name=key+'_'+(++geoIndex)
  mesh.position.set(...pos)
  if(rot)mesh.rotation.set(...rot.map(i=>i*rad))
  b.add(mesh)
  return mesh
}
// Bake scale into the attached solids, never into the joint (IK needs orthonormal frames).
export function stretch(bone,factor){
  if(factor===1)return
  for(const mesh of bone.children){
    if(!mesh.isMesh)continue
    mesh.updateMatrix()
    mesh.geometry.applyMatrix4(mesh.matrix)
    mesh.geometry.scale(1,factor,1)
    mesh.position.set(0,0,0)
    mesh.quaternion.identity()
    mesh.scale.set(1,1,1)
  }
}
export function attachSections(root,sections){
  for(const [name,parts] of Object.entries(sections)){
    const parent=root.getObjectByName(name)
    if(!parent?.isBone)throw Error('Missing costume joint: '+name)
    for(const [key,[pos,index]] of Object.entries(parts)){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geometry.setIndex(index)
      part(parent,geometry,key,[0,0,0])
    }
  }
}
export function box(b,key,p,d,r){return part(b,new T.BoxGeometry(...d),key,p,r)}
export function oval(b,key,p,d,r,n=9){
  const k=part(b,new T.SphereGeometry(1,n,Math.max(4,Math.floor(n*.62))),key,p,r)
  k.scale.set(...d)
  return k
}
export function tube(b,key,p,r1,r2,len,rot,n=8){
  return part(b,new T.CylinderGeometry(r1,r2,len,n),key,p,rot)
}
// Stacked ellipses. A ring is [height, x radius, z radius, fore/aft offset, lateral offset].
export function loft(b,key,rings,n=10){
  const pts=[],idx=[]
  for(let j=0;j<rings.length;j++){
    const [y,rx,rz,dx=0,dz=0]=rings[j]
    for(let i=0;i<n;i++){
      const a=2*Math.PI*(i+.5)/n
      pts.push(dx+rx*c(a),y,dz+rz*s(a))
      if(j>0){
        const l=(j-1)*n+i,r=(j-1)*n+(i+1)%n
        idx.push(l,l+n,r,r,l+n,r+n)
      }
    }
  }
  const top=(rings.length-1)*n
  for(let i=1;i<n-1;i++)idx.push(0,i,i+1,top,top+i+1,top+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setIndex(idx)
  return part(b,g,key,[0,0,0])
}
export function wedge(b,key,p0,p1,wide,deep){
  const end=V(...p1),a=V(...p0),size=a.distanceTo(end)
  const f=tube(b,key,a.clone().lerp(end,.5).toArray(),.045,wide,size,null,6)
  f.scale.z=deep/wide
  f.quaternion.setFromUnitVectors(V(0,1,0),end.sub(a).normalize())
  return f
}
export function turn(b,rx=0,ry=0,rz=0){b.rotation.set(rx*rad,ry*rad,rz*rad,'YXZ')}
export function place(b,x,y,z){b.position.set(x,y,z)}
export function point(b,x=0,y=0,z=0){return V(x,y,z).applyMatrix4(b.matrixWorld)}
export function absolute(b,q){
  b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q))
  // Solve each bone once. Mesh descendants update together at the end
  // of the pose instead of being walked for every parent rotation.
  b.updateWorldMatrix(false,false)
}
// Articulated limbs extend along -Y. Solve the elbow/knee plane from a bend pole.
export function ik(first,second,target,pole,lowerLen,bendFrame=false,jointFloor=-Infinity,outerLimit=Infinity){
  const start=point(first),a=second.position.length(),b=lowerLen
  const ray=target.clone().sub(start)
  const len=T.MathUtils.clamp(ray.length(),Math.abs(a-b)+.025,a+b-.004)
  ray.normalize()
  const along=(a*a+len*len-b*b)/(2*len)
  const perp=pole.addScaledVector(ray,-pole.dot(ray)).normalize()
  const radius=Math.sqrt(Math.max(0,a*a-along*along))
  // Deep heel recovery can send the bend pole sideways when the ankle
  // points almost straight back. Constrain the cuff on the same IK circle.
  const centerZ=start.z+ray.z*along
  if(centerZ+radius*perp.z>outerLimit){
    const flat=Math.hypot(ray.x,ray.y)
    if(radius*flat>1e-6){
      const z=T.MathUtils.clamp((outerLimit-centerZ)/(flat*radius),-1,1)
      const forward=V(-ray.y/flat,ray.x/flat,0)
      const side=V(-ray.x*ray.z/flat,-ray.y*ray.z/flat,flat)
      perp.copy(side).multiplyScalar(z).addScaledVector(forward,Math.sqrt(1-z*z))
    }
  }
  const centerY=start.y+ray.y*along
  if(centerY+radius*perp.y<jointFloor){
    // The knee is free to move around the hip–ankle axis. Pick the nearest
    // admissible point on that circle, preserving both lengths and the foot.
    const flat=Math.hypot(ray.x,ray.z)
    if(radius*flat>1e-6){
      const up=V(-ray.x*ray.y/flat,flat,-ray.z*ray.y/flat)
      const rim=V(-ray.z/flat,0,ray.x/flat)
      const y=T.MathUtils.clamp((jointFloor-centerY)/(flat*radius),-1,1)
      const side=perp.dot(rim)<0?-1:1
      perp.copy(up).multiplyScalar(y).addScaledVector(rim,side*Math.sqrt(1-y*y))
    }
  }
  const elbow=ray.clone().multiplyScalar(along).addScaledVector(perp,radius)
  const fore=ray.clone().multiplyScalar(len).sub(elbow)
  function aim(segment,dir){
    const dy=dir.normalize().negate()
    // Use one continuous lateral reference. Flipping a projected pole at
    // x=0 would put a 180-degree roll between two otherwise valid poses.
    const dx=V().crossVectors(dy,bendFrame?V().crossVectors(ray,perp):V(0,0,1)).normalize()
    const dz=V().crossVectors(dx,dy).normalize()
    absolute(segment,new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(dx,dy,dz)))
  }
  aim(first,elbow);aim(second,fore)
}
export function orient(b,rx,ry,rz){
  absolute(b,new T.Quaternion().setFromEuler(new T.Euler(rx*rad,ry*rad,rz*rad,'YXZ')))
}
export function keys(t,rows) {
  let j=1
  while(j<rows.length-1&&t>rows[j][0])j++
  const a=rows[j-1],z=rows[j],u=T.MathUtils.clamp((t-a[0])/(z[0]-a[0]),0,1)
  return a.slice(1).map((v,k)=>v+(z[k+1]-v)*u)
}

