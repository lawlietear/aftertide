// Transparent, native-scale interchange pages. A cell keeps its own floor
// pivot, nonuniform phase and hand/weapon sockets. No scaling, filtering or FX.
import sharp from 'sharp'
import {mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {Raster,axis,base,cell,density} from './raster.mjs'
import {drawCharacter} from './motion.mjs'
import {actions,keys,durations,cyclic,poseAt} from './clips.mjs'
import {contacts} from './techniques.mjs'
import {inspect} from '../../verification/camellia-geometry.mjs'

const out='rig/camellia',proof='verification/tides12'
for(const target of [out,proof])mkdirSync(target,{recursive:true})
const canvas=new Raster(),angles=[0,45,90,135,180,225,270,315]
const book={density,viewPitch:12,axes:'x right, y down, z toward viewer, relative to floor pivot, native pixels',angles,
  order:'direction index * phases.length + phase index',actions:{}}
const report={actions:0,poses:0,images:0,decoded:0,largest:0,bytes:0,probes:0,faults:[],digests:{}}
for(const name of actions){
  const phases=keys(name),images=[]
  const group=book.actions[name]={image:name+'.png',seconds:durations[name],cyclic:cyclic(name),
    phases,events:contacts[name]??[],frames:[]}
  for(const angle of angles)for(const phase of phases){
    const b=poseAt(name,phase,angle)
    const p=inspect(b);report.probes++
    if(p.parts.length||p.skin.length||p.floor<0||p.error>.001||p.skull<1||p.grip>.65)report.faults.push([name,phase,angle,p])
    const shot=drawCharacter(canvas,b)
    const [x,y,w,h]=shot.box
    assert(x>0&&y>0&&x+w<cell-1&&y+h<cell-1,name+' cropped')
    const src=Buffer.from(shot.pixels.buffer),data=Buffer.alloc(w*h*4)
    for(let i=0;i<h;i++){
      const at=((y+i)*cell+x)*4
      src.copy(data,i*w*4,at,at+w*4)
    }
    const socket=p=>p.map(n=>+(n*density).toFixed(3))
    const {tip,heel,head,hip,palm,footing}=shot.sockets
    const frame={pivot:[axis-x,base-y],tip:socket(tip),heel:socket(heel),palm:socket(palm),head:socket(head),
      hip:socket(hip),feet:footing.map(socket)}
    images.push({w,h,data,frame})
    group.frames.push(frame)
  }
  const rows=[]
  let width=0,height=1
  for(const {w,h,frame}of images.slice().sort((a,b)=>b.h-a.h)){
    let row=rows.find(r=>r.x+w+1<=3584)
    if(!row){row={x:1,y:height};rows.push(row);height+=h+2}
    frame.rect=[row.x,row.y,w,h]
    row.x+=w+2
    width=Math.max(width,row.x)
  }
  const target=Buffer.alloc(width*height*4)
  for(const {frame:{rect:[x,y,w,h]},data}of images){
    for(let j=0;j<h;j++)data.copy(target,((y+j)*width+x)*4,j*w*4,(j+1)*w*4)
  }
  const path=out+'/'+group.image
  const result=await sharp(target,{raw:{width,height,channels:4}}).png({compressionLevel:8}).toFile(path)
  const {data,info}=await sharp(path).raw().toBuffer({resolveWithObject:true})
  assert.equal(info.channels,4);assert(data.equals(target))
  group.width=width;group.height=height
  report.actions++;report.poses+=phases.length
  report.images+=images.length;report.decoded+=images.length
  report.largest=Math.max(report.largest,width,height)
  report.bytes+=result.size
  report.digests[name]=createHash('sha256').update(data).digest('hex')
}
writeFileSync(out+'/atlas.json',JSON.stringify(book)+'\n')
writeFileSync(proof+'/atlas.json',JSON.stringify(report,null,2)+'\n')
const {digests,...stats}=report
console.log(stats)
assert.equal(report.faults.length,0)
assert(report.largest<=4096)
