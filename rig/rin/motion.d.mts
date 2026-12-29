import type {Player} from '../../src/shared.ts'
import type {Pose} from '../../src/pose.ts'
export const density:number
export const steel:number
export class Motion {
  constructor()
  reset():void
  visualPhase:number
  contacts:readonly number[]
  sockets():{bend:number[];hip:number[];heel:number[];tip:number[];tail:number[];sign:number;yaw:number}
  rememberPose():void
  raster(fraction?:number):ReturnType<Motion['sample']>
  pose(player:Player,time:number,dt:number):number
  sample(player:Player,time:number,dt:number):{
    pixels:Uint8Array;zMap:Uint8Array;materialIds:Uint8Array;box:number[];yaw:number
    sockets:Omit<Pose,'id'|'sign'|'yaw'|'box'|'x'|'y'>
  }
}
