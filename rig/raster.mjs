// Orthographic software baking with subpixel z-buffer, hard palette ramps
// and independent coverage for every pose. The output depth serves the cloth pass.
import {facialPass} from './features.mjs'
import {Matrix4,Vector3} from 'three'
import {ramps,rad} from './mesh.mjs'
export const CELL=184, BASE=128, AXIS=92
// The live rig uses a finer grid than the packed enemy atlas.
const cache=new Map()
// Discard cached per-material colours only after editing the palette.
export function clearPaletteCache(){cache.clear()}
export function render(model,yaw,tilt=12,density=1,fullSockets=density>1){
  if(!cache.has(density))cache.set(density,rasterizer(CELL*density,BASE*density,AXIS*density,density))
  return cache.get(density)(model,yaw,tilt,fullSockets)
}
function rasterizer(CELL,BASE,AXIS,density){
const SS=3,N=CELL*SS,area=N*N
const color=new Uint32Array(area), depth=new Float32Array(area), idx=new Int16Array(area)
const light=new Vector3(-.53,.79,.31).normalize()
const pack=([r,g,b])=>(r|g<<8|b<<16|255<<24)>>>0
const ink=pack([10,8,23]),names=Object.keys(ramps)
const packs=names.map(k=>ramps[k].map(pack))
// Give a recoloured sub-part its own paint ID without splitting a single
// coverage vote at the seam. The winning sample still carries its own paint.
const voteAs={gripWrap:'velvet'}
const group=names.map((name,i)=>voteAs[name]?names.indexOf(voteAs[name]):i)
function raster(p,ia,ib,ic,id){
  const ax=p[ia],ay=p[ia+1],az=p[ia+2]
  const u=p[ib]-ax,v=p[ib+1]-ay,w=p[ib+2]-az
  const q=p[ic]-ax,r=p[ic+1]-ay,t=p[ic+2]-az
  const nz=u*r-v*q
  // Closed, outward-wound character solids. Projected Y points down,
  // hence a visible front face has a negative signed area.
  if(density>1?nz>=-.00001:Math.abs(nz)<.00001)return
  const minX=Math.max(0,Math.ceil(Math.min(ax,p[ib],p[ic])-.5)),maxX=Math.min(N-1,Math.floor(Math.max(ax,p[ib],p[ic])-.5))
  const minY=Math.max(0,Math.ceil(Math.min(ay,p[ib+1],p[ic+1])-.5)),maxY=Math.min(N-1,Math.floor(Math.max(ay,p[ib+1],p[ic+1])-.5))
  if(maxX<minX||maxY<minY)return
  const inv=1/nz,dx=v*t-w*r,dy=w*q-u*t
  let intensity=(light.x*dx-light.y*dy+light.z*nz)*(nz<0?-1:1)/Math.sqrt(dx*dx+dy*dy+nz*nz)
  intensity+=Math.min(0,(az/SS+1.1)*.07)
  const clr=packs[id][intensity>.78?3:intensity>.16?2:intensity>-.35?1:0]
  const da=r*inv,db=-v*inv,dc=da+db,x0=minX+.5-ax
  const narrow=maxX-minX>11&&(maxX-minX)*(maxY-minY)>2*Math.abs(nz)
  for(let y=minY;y<=maxY;y++){
    const y0=y+.5-ay
    let a=(x0*r-y0*q)*inv,b=(y0*u-x0*v)*inv
    // Long diagonal blades can leave most of their bounding box empty.
    // Skip the leading margin conservatively and let the edge tests settle ties.
    let first=minX
    if(narrow){
      let skip=0
      if(a<-.000001&&da>0)skip=(-.000001-a)/da
      if(b<-.000001&&db>0)skip=Math.max(skip,(-.000001-b)/db)
      if(a+b>1.000001&&dc<0)skip=Math.max(skip,(1.000001-a-b)/dc)
      if(skip>maxX-minX+1)continue
      first+=Math.floor(skip);a+=da*(first-minX);b+=db*(first-minX)
    }
    for(let x=first,offs=y*N+x;x<=maxX;x++,offs++,a+=da,b+=db){
      // A triangle has only one span per row. Once a half-plane is
      // outside and moving away from the edge, skip the rest of the row.
      if(a<-.000001){if(da<=0)break;continue}
      if(b<-.000001){if(db<=0)break;continue}
      if(a+b>1.000001){if(dc>=0)break;continue}
      const z=az+a*w+b*t
      if(z>=depth[offs]){depth[offs]=z;color[offs]=clr;idx[offs]=id}
    }
  }
}
const finishFace=facialPass(CELL,BASE,AXIS,density,names,packs)
const inkID=names.indexOf('ink'),glow=names.indexOf('edge')
// The offline baker keeps every frame. Live frames are copied straight
// into a texture, so one set of scratch buffers serves the whole run.
const scratch=new Uint32Array(CELL*CELL)
// Used by the glint pass and diagnostics. Zero is the contour or background.
// One-based material IDs disambiguate identical RGB ramps after edits.
const materialIds=new Uint8Array(scratch.length)
const live=density>1?{dst:new Uint32Array(scratch.length),z:new Uint8Array(scratch.length)}:null
const votes=new Int16Array(names.length),used=new Int16Array(9)
let previousTop=0,previousEnd=area
return function frame(model,yaw,tilt,fullSockets){
  const mat=new Matrix4().makeRotationX(tilt*rad).multiply(new Matrix4().makeRotationY(-yaw*rad))
  const project=(b,point=new Vector3())=>{
    const p=point.applyMatrix4(b.matrixWorld).applyMatrix4(mat)
    return [p.x,-p.y,p.z].map(n=>Math.round(n*10)*.1)
  }
  depth.fill(-1e6,previousTop,previousEnd);idx.fill(-1,previousTop,previousEnd)
  let left=N,right=0,top=N,bottom=0
  const m=new Matrix4()
  model.root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.visible)return
    const g=mesh.geometry
    const arr=g.attributes.position.array, coords=g.userData.projected??=new Float32Array(arr.length)
    const e=m.multiplyMatrices(mat,mesh.matrixWorld).elements
    for(let k=0;k<arr.length;k+=3){
      const x=arr[k],y=arr[k+1],z=arr[k+2]
      coords[k]=(AXIS+(x*e[0]+y*e[4]+z*e[8]+e[12])*density)*SS
      coords[k+1]=(BASE-(x*e[1]+y*e[5]+z*e[9]+e[13])*density)*SS
      coords[k+2]=(x*e[2]+y*e[6]+z*e[10]+e[14])*SS
      left=Math.min(left,coords[k]);right=Math.max(right,coords[k])
      top=Math.min(top,coords[k+1]);bottom=Math.max(bottom,coords[k+1])
    }
    const index=g.index.array, id=names.indexOf(mesh.material.name)
    for(let i=0;i<index.length;i+=3)raster(coords,3*index[i],3*index[i+1],3*index[i+2],id)
  })
  materialIds.fill(0)
  const pixels=scratch.fill(0),zMap=live?live.z.fill(0):new Uint8Array(pixels.length)
  const x0=Math.max(0,Math.floor(left/SS)),x1=Math.min(CELL,Math.ceil(right/SS))
  const y0=Math.max(0,Math.floor(top/SS)),y1=Math.min(CELL,Math.ceil(bottom/SS))
  previousTop=y0*SS*N;previousEnd=y1*SS*N
  for(let y=y0;y<y1;y++)for(let x=x0,o=y*CELL+x0;x<x1;x++,o++){
    const start=(y*SS)*N+x*SS
    const center=start+N+1,mid=idx[center]
    // Six identical samples settle the vote, including with the edge
    // pigment bonus. Six empty samples cannot cover a pixel.
    if(mid===idx[start]&&mid===idx[start+1]&&mid===idx[start+2]&&
       mid===idx[center-1]&&mid===idx[center+1]){
      if(mid>=0){
        pixels[o]=color[center]
        materialIds[o]=mid+1
        zMap[o]=Math.max(1,Math.min(255,Math.round(depth[center]/SS*2+128)))
      }
      continue
    }
    let count=0,best=0,off=start,cnt=0
    for(let j=0;j<9;j++) {
      const p=start+(j%3)+(j/3|0)*N,paint=idx[p]
      if(paint<0)continue
      const id=group[paint]
      count++
      if(!votes[id])used[cnt++]=id
      const n=(votes[id]+=2+(j===4?1:0))+(id===glow?3:id===inkID?1:0)
      if(n>=best){best=n;off=p}
    }
    for(let j=0;j<cnt;j++)votes[used[j]]=0
    if(count<4)continue
    if(mid>=0&&group[mid]===group[idx[off]])off=center
    pixels[o]=color[off]
    materialIds[o]=idx[off]+1
    zMap[o]=Math.max(1,Math.min(255,Math.round(depth[off]/SS*2+128)))
  }
  if(model.eyes&&model.details!==false)finishFace(model,mat,materialIds,pixels)
  const dst=live?live.dst:pixels.slice()
  if(live)dst.set(pixels)
  let l=CELL,r=0,t=CELL,b=0
  for(let y=Math.max(1,y0-1);y<Math.min(y1+1,CELL-1);y++)for(let x=Math.max(1,x0-1);x<Math.min(x1+1,CELL-1);x++){
    const o=y*CELL+x
    if(!pixels[o]){
      const hit=pixels[o+1]||pixels[o-1]||pixels[o+CELL]||pixels[o-CELL]
      if(!hit)continue
      dst[o]=ink
      zMap[o]=zMap[o+1]||zMap[o-1]||zMap[o+CELL]||zMap[o-CELL]
    }
    l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b)
  }
  if(density===1&&(l<=1||t<=1||b>=CELL-2||r>=CELL-2))throw Error('Baked sprite outside cell: '+[l,t,r,b])
  const sockets=Object.fromEntries(['tail','pom','tip','heel','head','hip','strand'].filter(n=>model[n]).map(n=>[n,project(model[n])]))
  if(model.limbs){
    if(fullSockets)sockets.palm=project(model.limbs[1].hand)
    sockets.soles=model.limbs.map(l=>project(l.shoe,new Vector3(1,-2.65,0)))
    if(fullSockets)sockets.footing=model.limbs.map(l=>{
      const heel=new Vector3(-2.42,-2.635,0),toe=new Vector3(5.18,-2.635,0)
      const boot=l.shoe,heelY=heel.clone().applyMatrix4(boot.matrixWorld).y,toeY=toe.clone().applyMatrix4(boot.matrixWorld).y
      const q=heelY+.05<toeY?heel:toeY+.05<heelY?toe:new Vector3(1,-2.635,0)
      return [...project(boot,q),Math.min(heelY,toeY)]
    })
    sockets.stance=model.limbs.map(l=>{
      const v=new Vector3(3,-2.65,0).applyMatrix4(l.shoe.matrixWorld)
      return [Math.round(v.x*10)/10,Math.round(v.z*10)/10]
    })
  }
  return {pixels:new Uint8Array(dst.buffer),zMap,materialIds,box:[l,t,r-l+1,b-t+1],sockets}
}
}

