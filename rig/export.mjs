// Exchange version of the same articulated model used by bake.mjs.
// Bind each hard-surface piece to its own bone without changing its bind geometry.
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {writeFile} from 'node:fs/promises'
import {runner,animate,actionCounts,cyclic,durations} from './runner.mjs'

globalThis.FileReader=class Reader{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}
const rig=runner()
animate(rig,'idle',0)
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
const clips=[]
for(const [name,n] of Object.entries(actionCounts)){
  const duration=durations[name]
  const times=[],values=bones.map(()=>({p:[],q:[]}))
  const steps=(cyclic.includes(name)?n:n-1)*5
  for(let j=0;j<=steps;j++){
    times.push(j/steps*duration)
    animate(rig,name,j/steps)
    bones.forEach((b,i)=>{
      const old=values[i].q,q=b.quaternion.toArray()
      const flip=old.length&&q.reduce((sum,k,j)=>sum+k*old[old.length-4+j],0)<0
      old.push(...q.map(k=>flip?-k:k))
      values[i].p.push(...b.position.toArray())
    })
  }
  const tracks=[]
  bones.forEach((b,i)=>{
    const {p,q}=values[i]
    tracks.push(new T.VectorKeyframeTrack(b.name+'.position',times,p))
    tracks.push(new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,q))
  })
  clips.push(new T.AnimationClip(name,duration,tracks))
}
animate(rig,'idle',0)
const result=await new GLTFExporter().parseAsync(scene,{binary:true,animations:clips})
await writeFile('rig/Rin-Aftertide.glb',new Uint8Array(result))
console.log('Rin-Aftertide.glb',{bones:bones.length,triangles:indices.length/3,parts:pieces.length,actions:clips.map(a=>a.name)})

