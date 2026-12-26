import {Stage} from './stage.ts'
import type {Combat} from './combat.ts'
import {Effects} from './effects.ts'

export class Camera {
  world:Stage
  effects=new Effects()
  ctx:CanvasRenderingContext2D
  motion=true
  fade=0
  constructor(stage:HTMLCanvasElement,overlay:HTMLCanvasElement){
    this.world=new Stage(stage)
    this.ctx=overlay.getContext('2d')!
  }
  resize(w:number,h:number,quality=1){
    this.world.resize(w,h,quality)
    const c=this.ctx,r=Math.min(1.45,Math.max(1,h/720))
    c.canvas.width=Math.round(this.world.width*r)
    c.canvas.height=Math.round(720*r)
    c.setTransform(c.canvas.width/this.world.width,0,0,c.canvas.height/720,0,0)
    c.imageSmoothingEnabled=false
  }
  reset(g:Combat){
    this.world.reset(g.p);this.effects=new Effects()
  }
  draw(g:Combat,dt:number,wall:number,extra?:()=>void){
    const f=this.effects,w=this.world,c=this.ctx
    f.step(dt,wall,this.motion)
    for(const e of g.cues)f.receive(e)
    g.cues.length=0
    w.draw(g,dt,f.lights(),f.shake,this.motion?f.zoom:0,f.flash,this.fade)
    c.clearRect(0,0,w.width,720)
    f.paint(c,w,g,extra,this.motion)
  }
}
