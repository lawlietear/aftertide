// The models face local +X, +Y is up, +Z is the sword side.
// Solid pieces are parented to individual Three.js bones, like a segmented suit.
import * as T from 'three'
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rad=Math.PI/180, s=Math.sin, c=Math.cos
export const colors={
 silk:'65537d afa1c1 f1ddca fff3dc',
 lining:'350d30 802344 c5334c fd846c',
 moon:'3e344e 776e98 b9afd4 f3e9fa',
 frost:'766f9d c1badc fbf2ec fffef6',
 sash:'551331 b8253e f64244 ffa458',
 brocade:'65402f b6784a f6c273 fff8d4',
 pearl:'827caa bfbad9 eae5ef fff8ed',
 haze:'594e82 8c83ac c7bdda ece2f7',
 hem:'4a3657 84709a b9aac3 e6dabf',
 garnet:'530824 a00825 ca1826 e84637',
 amber:'7c3228 d95e1c ff9a31 ffc34a',
 porcelain:'c99897 eacbbb f1ddc9 f9e6d7',
 plum:'270d2a 7a1536 ba0e35 f1363b',
 knot:'b1092f d31737 ff3334 ff8055',
 edge:'93bad6 cfeaff f3ffff ffffff',
 velvet:'0c0819 181222 272033 40394b',
 ink:'080917 111122 1c1c2f 282a3e',
 rubber:'080915 17152a 24233b 39344a',
 pants:'110f21 242137 323450 4b5570',
 steel:'161627 353246 585670 8897a4',
 chrome:'33283a 646276 b1b6be fff2ca',
  orange:'9f1527 e43a10 ff651b ffb132',
 gold:'82311c c77b21 ffb631 fff5a0',
  skin:'af4936 f08855 ffbd83 ffe0b8',
 snow:'766583 b8b3c6 fff3d8 fffff4',
 chalk:'5b4f69 94869a d5d1c9 fff4d6',
 ice:'087c9d 21e3ed 94fffc f0ffff',
 led:'79ffff a6ffff e4ffff ffffff',
 hazard:'fe1830 ff5224 ffa632 fffaaa',
 plasma:'ba0643 ff0b53 ff3851 ffe476',
 bone:'413142 806461 ab9280 ffcc91',
 scale:'241831 58223f 8e2538 d83a30',
 iron:'141526 202337 383c50 55546a',
 violet:'372558 6e4295 d572ef ffc0f0',
 oxide:'2c182d 6f3441 b45839 f59139',
 teal:'0b1730 0e3a4d 216477 54a9ad',
 black:'050511 090811 0e0c17 17131c'
}
export const ramps=Object.fromEntries(Object.entries(colors).map(([k,v])=>[k,v.split(' ').map(a=>a.match(/../g).map(i=>parseInt(i,16)))]))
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
export function ik(first,second,target,pole,lowerLen,bendFrame=false){
  const start=point(first),a=second.position.length(),b=lowerLen
  const ray=target.clone().sub(start)
  const len=T.MathUtils.clamp(ray.length(),Math.abs(a-b)+.025,a+b-.004)
  ray.normalize()
  const along=(a*a+len*len-b*b)/(2*len)
  const perp=pole.addScaledVector(ray,-pole.dot(ray)).normalize()
  const elbow=ray.clone().multiplyScalar(along).addScaledVector(perp,Math.sqrt(Math.max(0,a*a-along*along)))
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

