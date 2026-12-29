// Only used to export and inspect the exchange model. The live rig
// itself has no Three.js dependency. Every joint is built in actor space
// before its transform is made local to its real parent.
import * as T from 'three'
import {add,scale,clamp,rad,frame,Mesh,Z} from './geometry.mjs'
import {makeHead,pendants} from './crown.mjs'
import {costume} from './coat.mjs'
import {density} from './raster.mjs'

const vector=p=>new T.Vector3(...p)
const basis=(x,y,z)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4()
  .makeBasis(vector(x),vector(y),z?vector(z):vector(x).cross(vector(y)))).normalize()
const hinge=(a,b)=>{
  const [up,x,z]=frame(a,b)
  return basis(x,up,z)
}
const roll=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a)
const turn=a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-a)
const direction=a=>[Math.cos(a),Math.sin(a),0]
const world=(basis,p,offset)=>vector(offset).applyQuaternion(basis).add(vector(p)).toArray()

class BoundMesh extends Mesh{
  links=[]
  bind(name,other=name,weight=1){this.link=[name,other,weight]}
  vertex(p){
    this.links.push(this.link)
    return super.vertex(p)
  }
  hem(points){this.panels=points}
  append(mesh,name,transform){
    this.bind(name)
    const n=this.nodes.length
    for(const point of mesh.nodes)this.vertex(transform(point))
    for(let i=0;i<mesh.faces.length;i+=5){
      const f=mesh.faces
      this.part=f[i+4]
      this.tri(n+f[i],n+f[i+1],n+f[i+2],f[i+3])
    }
  }
}
export function exchange(b,surface=false){
  const parts=new Map()
  function joint(name,parent,p,q=new T.Quaternion(),size=1){
    const position=vector(p).multiplyScalar(1/density)
    const prior=parts.get(parent),inverse=prior?.q.clone().invert()
    parts.set(name,{parent,p:position,q,
      position:prior?position.clone().sub(prior.p).applyQuaternion(inverse):position,
      quaternion:prior?inverse.multiply(q):turn(b.f.yaw),
      scale:new T.Vector3(size,size,size)})
  }
  const {f,hip,waist,shoulders,neck,head,blade}=b
  const mesh=costume(b,0,'full',new BoundMesh())
  joint('root',null,[0,0,0])
  joint('hip','root',hip)
  joint('waist','hip',waist,roll(-.69*f.lower*rad))
  const twist=Math.asin(clamp(f.twist/16.25,-.95,.95))
  const d=direction(-f.chest*rad),up=[-d[1],d[0],0]
  const front=add(scale(d,Math.cos(twist)),Z,-Math.sin(twist))
  joint('ribcage','waist',waist,basis(front,up))
  joint('collar','ribcage',add(waist,up,32.2),roll(-f.chest*rad))
  joint('shoulder_line','ribcage',shoulders)
  joint('neck','shoulder_line',neck,hinge(neck,head))
  const hairline=turn(f.look).multiply(roll(f.tilt))
  joint('head','neck',head,hairline)
  if(surface)mesh.append(makeHead(0),'head',p=>world(hairline,head,p))
  for(const s of [1,-1]){
    const anchor=[-9.6,-3.7,24.91*s],name='pendant'+(s>0?'R':'L')
    const position=world(hairline,head,anchor)
    joint(name,'head',position,hairline.clone().multiply(roll(f.pendant*rad-f.tilt)))
    if(surface){
      const both=new Mesh()
      pendants(both,[0,0,0],f.pendant*rad-f.tilt)
      const half=new Mesh(),map=new Map()
      for(let i=0;i<both.faces.length;i+=5){
        const [a,v,c,tone,part]=both.faces.slice(i,i+5)
        if(both.nodes[a][2]*s<=0)continue
        half.part=part
        for(const key of [a,v,c])if(!map.has(key))map.set(key,half.vertex(both.nodes[key]))
        half.tri(map.get(a),map.get(v),map.get(c),tone)
      }
      mesh.append(half,name,p=>world(hairline,head,p))
    }
  }
  for(const [j,l]of b.legs.entries()){
    joint('thigh'+j,'hip',l.start,hinge(l.start,l.knee))
    joint('shin'+j,'thigh'+j,l.knee,hinge(l.knee,l.end))
    joint('shoe'+j,'shin'+j,l.end,basis(l.axis,l.up,l.lateral))
    joint('toe'+j,'shoe'+j,l.toe)
  }
  for(const [j,l]of [b.near,b.far].entries()){
    joint('shoulder'+j,'shoulder_line',l.start,hinge(l.start,l.elbow))
    joint('elbow'+j,'shoulder'+j,l.elbow,hinge(l.elbow,l.wrist))
    joint('wrist'+j,'elbow'+j,l.joint,hinge(l.elbow,l.wrist))
    joint('grip'+j,'wrist'+j,l.wrist,hinge(l.joint,l.wrist))
  }
  const closed=f.bind>.68||f.action==='run'||f.action==='step'
  const bend=f.action==='bank'?1.06*Math.sin(Math.PI*f.phase):0
  joint('empty_hand','grip1',b.far.wrist,roll(bend).multiply(hinge(b.far.joint,b.far.wrist)),closed?.51:1)
  const steel=basis(blade.axis,blade.cross)
  joint('hilt','grip0',b.near.wrist,steel)
  joint('edge_base','hilt',blade.heel,steel)
  for(let i=1;i<26;i++)joint('steel'+i,'edge_base',blade.edge(i/26),steel)
  joint('edge_tip','edge_base',blade.tip,steel)
  for(const [j,p]of mesh.panels.entries())joint('panel'+j,'waist',p)
  for(const [k,lock]of b.hair.entries()){
    const tag=['lockA','lockB','lockC'][k]
    let normal=Z
    for(let j=0;j<lock.length;j++){
      const [axis,x,z]=frame(lock[Math.max(0,j-1)],lock[Math.min(lock.length-1,j+1)],normal)
      normal=z
      joint(tag+j,j?tag+(j-1):'head',lock[j],basis(x,axis,z))
    }
  }
  return {parts,mesh:surface?mesh:undefined}
}
