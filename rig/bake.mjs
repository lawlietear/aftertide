import {writeFile} from 'node:fs/promises'
import sharp from 'sharp'
import {runner,animate,actionCounts,cyclic} from './runner.mjs'
import {machines,recoil} from './scavengers.mjs'
import {urchin,leviathan} from './leviathan.mjs'
import {abyssMachines,abyssRecoil,winchSnail} from './abyss.mjs'
import {breakers} from './breakers.mjs'
import {render,CELL,AXIS,BASE} from './raster.mjs'

// Only side-on measurements are needed by the player rules. Every
// camera angle is now generated on the moving rig, including reversals.
const frames=[],groups={},yaws=[0]
const hero=runner()
function bake(model,name,count,angles,loop,pose){
  groups[name]={start:frames.length,count,angles,loop}
  for(const yaw of angles)for(let i=0;i<count;i++){
    pose(i/(loop?count:count-1))
    frames.push(render(model,yaw))
  }
}
for(const [name,count] of Object.entries(actionCounts))
  bake(hero,name,count,yaws,cyclic.includes(name),t=>animate(hero,name,t))
const creatures=machines.concat(abyssMachines,[urchin,leviathan,winchSnail],breakers)
creatures.forEach((f,k)=>{
  const m=f()
  const angles=[-63,-24,14,47,78]
  bake(m,'m'+k,8,angles,true,t=>m.pose(t*Math.PI*2,0))
  bake(m,'w'+k,5,angles,false,t=>m.pose(t*Math.PI/2,t))
  for(const type of ['h','u','d'])bake(m,type+k,7,angles,false,t=>k<machines.length?recoil(m,k,type,t):abyssRecoil(m,type,t))
})
// Pack tight rectangles. Store the origin of the virtual untrimmed frame so
// a mirrored body, sword, fabric and depth all stay in the same pixel space.
const width=3584,pad=2
const meta=frames.map(({sockets,box})=>({...sockets,box,x:0,y:0}))
let x=pad,y=pad,row=0
for(const f of [...meta].sort((a,b)=>b.box[3]-a.box[3])){
  const [l,t,w,h]=f.box
  if(x+w+pad>width){x=pad;y+=row+2*pad;row=0}
  f.x=x-l;f.y=y-t
  row=Math.max(row,h);x+=w+2*pad
}
const height=y+row+pad
if(height>4096)throw Error('Atlas exceeds 4096px')
const portrait=Buffer.alloc(width*height*4),z=Buffer.alloc(width*height)
for(const [i,{pixels,zMap}] of frames.entries()){
  const {x,y,box:[l,t,w,h]}=meta[i]
  for(let j=t;j<t+h;j++){
    const o=(y+j)*width+x+l,b=j*CELL+l
    portrait.set(pixels.subarray(4*b,4*(b+w)),4*o)
    z.set(zMap.subarray(b,b+w),o)
  }
}
await sharp(portrait,{raw:{width,height,channels:4}}).webp({lossless:true,effort:6}).toFile('art/actors.webp')
await sharp(z,{raw:{width,height,channels:1}}).toColourspace('b-w').png({compressionLevel:9}).toFile('art/depth.png')
await writeFile('art/anim.json',JSON.stringify({cell:CELL,width,height,base:BASE,axis:AXIS,groups,frames:meta})+'\n')
console.log({frames:frames.length,width,height})

