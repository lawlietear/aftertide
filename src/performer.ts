import * as T from 'three'
import {Motion,density} from '../rig/motion.mjs'
import {atlas,type Pose} from './pose.ts'
import type {Player} from './shared.ts'

// Current pose and five independent history layers. Capturing a new
// afterimage touches one layer, even when the other four are still visible.
const cell=atlas.cell*density
const tile=cell*cell*4
export {bodySize} from './shared.ts'
export class Performer{
  private motion=new Motion()
  private data=new Uint8Array(tile)
  private history=new Uint8Array(tile*5)
  map=new T.DataTexture(this.data,cell,cell)
  trails=new T.DataArrayTexture(this.history,cell,cell,5)
  mask=document.createElement('canvas')
  private ink=this.mask.getContext('2d')!
  private image=this.ink.createImageData(cell,cell)
  private last=-1
  private slot=0
  constructor(){
    this.mask.width=this.mask.height=cell
    this.map.needsUpdate=this.trails.needsUpdate=true
  }
  reset(){this.motion.reset();this.last=-1;this.slot=0}
  sample(p:Player,t:number,dt:number,previous:Pose){
    if(t===this.last&&!dt)return previous
    this.last=t
    const {pixels,zMap,yaw,sockets}=this.motion.sample(p,t,dt)
    this.image.data.set(pixels)
    this.ink.putImageData(this.image,0,0)
    this.data.set(pixels)
    for(let i=0;i<zMap.length;i++)this.data[i*4+3]=zMap[i]
    this.map.needsUpdate=true
    return {...sockets,box:[0,0,atlas.cell,atlas.cell],x:0,y:0,id:-1,sign:1,yaw}
  }
  remember(){
    this.slot=this.slot%5+1
    this.history.set(this.data,(this.slot-1)*tile)
    this.trails.addLayerUpdate(this.slot-1)
    this.trails.needsUpdate=true
    return this.slot+1
  }
}
