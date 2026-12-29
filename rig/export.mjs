// Exchange version of the game's articulated player.
// Bind each hard-surface piece to its own bone without changing its bind geometry.
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {parseArgs} from 'node:util'
import {createLibrary} from './actions.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {Motion} from './motion.mjs'

globalThis.FileReader=class Reader{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const {values:{profile,out}}=parseArgs({options:{profile:{type:'string'},out:{type:'string'}}})
if(profile&&!out)throw Error('Custom profiles require --out <new.glb>')
const actor=new Motion(profile?createLibrary(JSON.parse(await readFile(profile,'utf8'))):undefined)
const rig=actor.rig
// Sample an isolated pose with the same arm, ankle and knee constraints
// as the live character. Do not introduce play history into exchange clips.
function sample(name,t){
  actor.reset()
  actor.pose({action:name,x:0,y:0,angle:0,moving:t,phase:t,
    dash:0,gait:name==='glide'?1:0},name==='idle'?t/.91:0,0)
}
sample('idle',0)
const bones=[],pieces=[]
rig.root.traverse(node=>{
  if(node.isBone)bones.push(node)
  if(node.isMesh)pieces.push(node)
})
const positions=[],indices=[],joints=[],weights=[],colors=[]
for(const piece of pieces){
  const boneIndex=bones.indexOf(piece.parent)
  const offset=positions.length/3
  const g=piece.geometry,vertices=g.getAttribute('position')
  for(let i=0;i<vertices.count;i++){
    const v=new T.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(piece.matrixWorld)
    positions.push(v.x,v.y,v.z)
    colors.push(...piece.material.color.toArray())
    joints.push(boneIndex,0,0,0);weights.push(1,0,0,0)
  }
  for(const i of g.index.array)indices.push(offset+i)
  piece.removeFromParent()
}
const geom=new T.BufferGeometry()
geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
geom.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
geom.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
geom.setIndex(indices)
geom.computeVertexNormals()
const normal=geom.getAttribute('normal')
for(let i=0;i<normal.count;i++)if(normal.getX(i)===0&&normal.getY(i)===0&&normal.getZ(i)===0)normal.setXYZ(i,0,1,0)

const scene=new T.Scene(),surf=new T.SkinnedMesh(geom,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.07,side:T.DoubleSide}))
surf.name='Rin_K07'
scene.add(surf,rig.root)
scene.updateMatrixWorld(true)
surf.bind(new T.Skeleton(bones))
// GLB stores local rotations. Keep the authored poses and contacts intact,
// then subdivide only where quaternion interpolation loses the actual shape.
// Sample tips, ankles and hinges in model space so long lever arms count.
const marks=[rig.head,rig.waist,rig.hip,rig.tip,rig.strand,...rig.trains.map(chain=>chain.at(-1)),
  ...rig.limbs.flatMap(l=>[l.arm,l.elbow,l.hand,l.shin,l.shoe])]
function seek(name,t){
  sample(name,t)
  return {t,position:bones.map(b=>b.position.clone()),rotation:bones.map(b=>b.quaternion.clone()),
    points:marks.map(b=>new T.Vector3().setFromMatrixPosition(b.matrixWorld))}
}
function misses(a,b,mid){
  for(let i=0;i<bones.length;i++){
    bones[i].position.lerpVectors(a.position[i],b.position[i],.5)
    bones[i].quaternion.slerpQuaternions(a.rotation[i],b.rotation[i],.5)
  }
  rig.root.updateMatrixWorld(true)
  const v=new T.Vector3()
  return marks.some((b,i)=>v.setFromMatrixPosition(b.matrixWorld).distanceTo(mid.points[i])>.1)
}
const clips=[]
for(const [name,clip] of Object.entries(rig.library.clips)){
  const duration=clip.seconds
  const times=[],values=bones.map(()=>({p:[],q:[]}))
  const store=key=>{
    times.push(key.t*duration)
    bones.forEach((b,i)=>{
      const old=values[i].q,q=key.rotation[i].toArray()
      const flip=old.length&&q.reduce((sum,k,j)=>sum+k*old[old.length-4+j],0)<0
      old.push(...q.map(k=>flip?-k:k))
      values[i].p.push(...key.position[i].toArray())
    })
  }
  const span=(a,b)=>{
    const mid=seek(name,(a.t+b.t)*.5)
    // Check at least 48 spans per cycle, cap subdivision on a sharp bend.
    const step=b.t-a.t
    if(step>1/48||step>1/4096&&misses(a,b,mid)){
      span(a,mid);span(mid,b)
    }else store(b)
  }
  const phases=[...new Set([...clip.keys,...clip.contacts,1])].sort((a,b)=>a-b)
  let left=seek(name,phases[0])
  store(left)
  for(const t of phases.slice(1)){
    const right=seek(name,t)
    span(left,right)
    left=right
  }
  const tracks=[]
  bones.forEach((b,i)=>{
    const {p,q}=values[i]
    tracks.push(new T.VectorKeyframeTrack(b.name+'.position',times,p).optimize())
    tracks.push(new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,q).optimize())
  })
  clips.push(new T.AnimationClip(name,duration,tracks))
}
sample('idle',0)
const result=await new GLTFExporter().parseAsync(scene,{binary:true,animations:clips})
await writeFile(out??'rig/Rin-Aftertide.glb',new Uint8Array(result),out?{flag:'wx'}:undefined)
console.log(out??'Rin-Aftertide.glb',{bones:bones.length,triangles:indices.length/3,parts:pieces.length,actions:clips.map(a=>a.name)})

