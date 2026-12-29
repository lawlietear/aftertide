// Run with node rig/rin/export.mjs, from the Rustwake root.
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {density} from './raster.mjs'
import {poseAt,knots,keys,actions,durations} from './clips.mjs'
import {exchange} from './exchange.mjs'

globalThis.FileReader=class{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const {parts,mesh}=exchange(poseAt('idle',0),true)
const scene=new T.Scene()
const bones=new Map()
for(const [name,part] of parts){
  const bone=new T.Bone()
  bone.name=name
  bone.position.copy(part.position);bone.quaternion.copy(part.quaternion)
  bone.scale.copy(part.scale)
  if(part.parent)bones.get(part.parent).add(bone)
  else scene.add(bone)
  bones.set(name,bone)
}
const joints=[...bones.values()]
const ids=new Map([...bones.keys()].map((name,i)=>[name,i]))
const position=[],indices=[],color=[],joint=[],weight=[],pairs=new Map()
function vertex(i,tone){
  const key=i*0x1000000+tone
  const existing=pairs.get(key)
  if(existing!==undefined)return existing
  const index=position.length/3
  const [a,b,f]=mesh.links[i]
  assert(ids.has(a)&&ids.has(b),a+' '+b)
  position.push(...mesh.nodes[i].map(x=>x/density))
  color.push(...new T.Color(tone).toArray())
  joint.push(ids.get(a),ids.get(b),0,0)
  weight.push(f,1-f,0,0)
  pairs.set(key,index)
  return index
}
for(let i=0;i<mesh.faces.length;i+=5){
  const [a,b,c,tone]=mesh.faces.slice(i,i+4)
  indices.push(vertex(a,tone),vertex(b,tone),vertex(c,tone))
}
const geometry=new T.BufferGeometry()
geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joint,4))
geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4))
geometry.setIndex(indices)
const actor=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
actor.name='Rin_Camellia'
actor.userData={source:'rig/rin',nativePixelsPerUnit:density,poses:Object.fromEntries(actions.map(name=>[name,keys(name)]))}
scene.add(actor)
scene.updateMatrixWorld(true)
actor.bind(new T.Skeleton(joints))
const marks=joints.filter(b=>!/^panel|^steel|^lock[A-C](?!10$|20$)/.test(b.name))
const point=new T.Vector3(),up=new T.Vector3(0,1,0)
function exceeds(left,right,mid){
  for(const j of joints){
    const a=left.parts.get(j.name),b=right.parts.get(j.name)
    j.position.lerpVectors(a.position,b.position,.5)
    j.quaternion.slerpQuaternions(a.quaternion,b.quaternion,.5)
    j.scale.lerpVectors(a.scale,b.scale,.5)
  }
  joints[0].updateMatrixWorld(true)
  for(const j of marks){
    point.setFromMatrixPosition(j.matrixWorld).applyAxisAngle(up,mid.yaw)
    if(point.distanceTo(mid.parts.get(j.name).p)*density>.22)return true
  }
  return false
}
// Remove redundant local keys. The limit for a shoulder or wrist is
// tighter than for a strand, as it can affect the entire weapon.
function thin(times,values,q,name){
  const soft=/^(lock|panel|steel)/.test(name)
  const threshold=q?(soft?.00046:.00019):(soft?.009:.004)
  const keep=new Set([0,values.length-1])
  const tmp=values[0].clone()
  function visit(start,end){
    let k=-1,peak=threshold
    for(let i=start+1;i<end;i++){
      const t=(times[i]-times[start])/(times[end]-times[start])
      if(q)tmp.slerpQuaternions(values[start],values[end],t)
      else tmp.lerpVectors(values[start],values[end],t)
      const error=q?tmp.angleTo(values[i]):tmp.distanceTo(values[i])
      if(error>peak){k=i;peak=error}
    }
    if(k===-1)return
    keep.add(k);visit(start,k);visit(k,end)
  }
  visit(0,values.length-1)
  return [...keep].sort((a,b)=>a-b)
}
const clips=[]
for(const name of actions){
  // Refine the recorded keys for interchange. These subdivisions are
  // positions on the existing curves, never additional authored poses.
  const seek=t=>{
    const b=poseAt(name,t)
    return {t,yaw:b.f.yaw,parts:exchange(b).parts}
  }
  const list=[seek(0)]
  function refine(a,b){
    const mid=seek((a.t+b.t)/2)
    const dist=a.parts.get('edge_tip').p.distanceTo(b.parts.get('edge_tip').p)
    if(b.t-a.t>1/4096&&(dist>7.5||exceeds(a,b,mid))){
      refine(a,mid);refine(mid,b)
    }else list.push(b)
  }
  for(const t of knots(name).slice(1))refine(list.at(-1),seek(t))
  const poses=list.map(key=>key.parts)
  const seconds=list.map(key=>key.t*durations[name]),tracks=[]
  for(const [node,base] of parts){
    for(const field of ['position','quaternion','scale']){
      const q=field==='quaternion'
      const values=poses.map(p=>p.get(node)[field])
      if(values.every(v=>q?Math.abs(v.dot(base[field]))>1-1e-11:v.distanceTo(base[field])<1e-6))continue
      const data=[],indices=thin(seconds,values,q,node)
      let prior
      for(const i of indices){
        const a=values[i].toArray()
        if(q&&prior&&a.reduce((s,n,i)=>s+n*prior[i],0)<0)for(let i=0;i<4;i++)a[i]*=-1
        data.push(...a);prior=a
      }
      const Type=q?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
      tracks.push(new Type(node+'.'+field,indices.map(i=>seconds[i]),data))
    }
  }
  clips.push(new T.AnimationClip(name,durations[name],tracks))
}
// The interpolation probe mutates the live skeleton. Restore the bind pose
// before exporting, including channels constant in just one of the takes.
for(const [name,part] of parts){
  const bone=bones.get(name)
  bone.position.copy(part.position)
  bone.quaternion.copy(part.quaternion)
  bone.scale.copy(part.scale)
}
scene.updateMatrixWorld(true)
const result=await new GLTFExporter().parseAsync(scene,{binary:true,animations:clips,trs:true})
writeFileSync('rig/Rin-Camellia.glb',new Uint8Array(result))
console.log('Rin-Camellia.glb',result.byteLength,'bytes',joints.length,'joints',clips.length,'actions',indices.length/3,'triangles')
