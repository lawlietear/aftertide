import type {Player} from '../src/shared.ts'
import type {Pose} from '../src/pose.ts'
export const density:number
export class Motion {
  reset():void
  sample(player:Player,time:number,dt:number):{
    pixels:Uint8Array;zMap:Uint8Array;box:number[];yaw:number
    sockets:Omit<Pose,'id'|'sign'|'yaw'|'box'|'x'|'y'>
  }
}
