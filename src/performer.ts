import * as T from 'three'
import {Motion,density,steel} from '../rig/rin/motion.mjs'
import {atlas,type Pose} from './pose.ts'
import {type Player,bodySize} from './shared.ts'
import {EdgeTrail} from './edge.ts'
import type {Stage} from './stage.ts'

// Current pose and five independent history layers. Capturing a new
// afterimage touches one layer, even when the other four are still visible.
const cell=atlas.cell*density
// Upload a moving native-resolution window around the solved geometry.
// The floor pivot stays in the original cell on both the GPU and CPU.
const historySide=512
function tile(size:number){
  const data=new Uint8Array(size*size*4)
  return {size,data,words:new Uint32Array(data.buffer),map:new T.DataTexture(data,size,size)}
}
type DashMark={x:number;y:number;phase:number;root:number[];belt:number[]}
export {bodySize}
export class Performer{
  private motion=new Motion()
  readonly edge=new EdgeTrail()
  // Only the current dash owns a streak. Save the two solved points at
  // the combat rate so the path survives a turn, a hit stop or a 30 Hz draw.
  private trace:DashMark[]=[]
  wake:DashMark[]=[]
  private solved=-1
  private windows=[256,320,384,historySide].map(tile)
  private history=new Uint8Array(historySide*historySide*5)
  private dirty?:number[]
  private source?:Uint32Array
  private zMap!:Uint8Array
  private bounds:number[]=[]
  map=this.windows[0].map
  trails=new T.DataArrayTexture(this.history,historySide,historySide,5)
  mask=document.createElement('canvas')
  private ink=this.mask.getContext('2d')!
  private image?:ImageData
  fraction?:number
  private shown=1
  private blending=false
  private last=-1
  private slot=0
  constructor(){
    this.mask.width=this.mask.height=cell
    this.trails.format=T.RedFormat
    this.map.needsUpdate=this.trails.needsUpdate=true
  }
  reset(){
    this.motion.reset();this.edge.reset();this.trace.length=this.wake.length=0
    this.last=this.solved=-1;this.slot=0
    this.fraction=undefined;this.blending=false
  }
  // Advance all articulated parts on combat ticks. Rasterize only the final
  // pose of a display interval, never a second pose during a hit stop.
  advance(p:Player,t:number,dt:number){
    if(t===this.solved)return
    const a=p.action
    this.blending=this.solved>=0&&(a==='run'||a==='glide'||a==='bank'||a==='coast'||a==='dash')
    if(this.blending)this.motion.rememberPose()
    this.solved=t
    this.motion.pose(p,t,dt)
    const frame=this.motion.sockets()
    if(a!=='dash'||(this.trace.at(-1)?.phase??0)>=p.phase)this.trace.length=0
    if(a==='dash')this.trace.push({x:p.x,y:p.y,phase:p.phase,root:frame.tail,belt:frame.hip})
    this.edge.sample(p,t,this.motion,frame)
  }
  sample(p:Player,t:number,dt:number,previous:Pose){
    this.advance(p,t,dt)
    const mix=this.blending?this.fraction??1:1
    const repeat=t===this.last&&(this.fraction===undefined||mix===this.shown)
    this.fraction=undefined
    if(repeat)return previous
    this.shown=mix
    this.last=t
    const {pixels,zMap,materialIds,yaw,sockets,box}=this.motion.raster(mix)
    // The live end of the exposure must follow the interpolated world
    // position, even on a zero-step display. Never replace a fixed sample.
    const end=this.trace.at(-1)
    if(end){
      const prev=this.trace.at(-2)?.phase??0
      // Four 120 Hz substeps can leave ~1e-15 of the next step. Replace
      // the last endpoint in that case, or it appears twice at 30 Hz.
      const last=mix<1e-8?-2:-1
      this.wake=this.trace.slice(last-10,last)
      this.wake.push({x:p.x,y:p.y,phase:prev+(end.phase-prev)*mix,root:sockets.tail!,belt:sockets.hip!})
    }else this.wake.length=0
    this.image??=new ImageData(new Uint8ClampedArray(pixels.buffer as ArrayBuffer),cell)
    // Also clear last frame's exposed fringe when a low lunge contracts.
    const [left,top,width,height]=box,[x,y,w,h]=this.dirty??box
    const lx=Math.min(x,left),ly=Math.min(y,top)
    this.ink.putImageData(this.image,0,0,lx,ly,Math.max(x+w,left+width)-lx,Math.max(y+h,top+height)-ly)
    this.dirty=box
    this.zMap=zMap
    const span=Math.max(width,height)+8
    const {size:windowSize,map,words,data}=this.windows.find(t=>t.size>=span)??this.windows.at(-1)!
    this.map=map
    words.fill(0)
    // Light only the visible bevel. A screen-space line between the two
    // sockets would cross the braid or shin even when the guard is hidden.
    const pulse=this.edge.pulse
    const ox=left-Math.floor((windowSize-width)/2),oy=top-Math.floor((windowSize-height)/2)
    this.bounds=[left-ox,top-oy,width,height]
    const source=this.source??=new Uint32Array(pixels.buffer)
    for(let y=top;y<top+height;y++){
      const start=y*cell+left
      let target=(y-oy)*windowSize+left-ox
      for(let i=start,end=start+width;i<end;i++,target++){
        if(!zMap[i])continue
        words[target]=source[i]
        if(pulse>0&&materialIds[i]===steel){
          const k=target*4
          data[k]+=pulse*(255-data[k])
          data[k+1]+=pulse*(255-data[k+1])
          data[k+2]+=pulse*(255-data[k+2])
        }
      }
    }
    this.map.needsUpdate=true
    return {...sockets,box:[ox/density,oy/density,windowSize/density,windowSize/density],x:0,y:0,id:-1,sign:1,yaw}
  }
  drawMask(c:CanvasRenderingContext2D){
    const [x,y,w,h]=this.dirty!
    c.drawImage(this.mask,x,y,w,h,x/density-atlas.axis,y/density-atlas.base,w/density,h/density)
  }
  drawEdge(c:CanvasRenderingContext2D,w:Stage,p:Player,t:number,blue:boolean){
    this.edge.draw(c,w,p,t,this.zMap,blue)
  }
  remember(running:boolean,frame:Pose){
    this.slot=this.slot%5+1
    // Echoes need only a colour ramp and a red accent. Reserve 0 for
    // clear pixels, 255 for the accent; keep all motion at native density.
    const offset=(this.slot-1)*historySide*historySide
    this.history.fill(0,offset,offset+historySide*historySide)
    const [left,top,w,h]=this.bounds,{width}=this.map.image,src=this.map.image.data!
    // Every trail layer is the same size, even when the active tile changes.
    const pad=(historySide-width)/2
    for(let y=top;y<top+h;y++){
      let j=offset+(pad+y)*historySide+pad+left
      for(let i=y*width+left,end=i+w;i<end;i++,j++){
        if(!src[i*4+3])continue
        const r=src[i*4]*.972,g=src[i*4+1]
        this.history[j]=running?r-g*.976>=.23*255?255:Math.min(g+1,254)
          :r>=.72*255?255:1
      }
    }
    this.trails.addLayerUpdate(this.slot-1)
    this.trails.needsUpdate=true
    const [x,y]=frame.box,side=historySide/density
    const box=[x-pad/density,y-pad/density,side,side]
    return {slot:this.slot+1,f:{...frame,box}}
  }
}
