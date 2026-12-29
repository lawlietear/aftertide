// Render the exported GLB next to the same pose sampled by the game renderer.
// This is an animation check. There are no game events or generated in-betweens.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Camera} from '../src/camera.ts'
import {Combat} from '../src/combat.ts'
import {finishMoves} from '../src/odachi.ts'
import {contactPhase} from '../src/pose.ts'
import {art,loadAssets} from '../src/assets.ts'
import {bodySize} from '../src/shared.ts'
import {poseAt,keys} from '../rig/rin/clips.mjs'
import {Motion} from '../rig/rin/motion.mjs'

const W=1536,H=864,half=W/2,fps=30
const target=document.querySelector('#demo')
const c=target.getContext('2d',{alpha:false})
const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,alpha:true})
renderer.setSize(half,H,false)
renderer.setClearColor(0,0)
const scale=4.16,cam=new T.OrthographicCamera(-half/(2*scale),half/(2*scale),574/scale,(574-H)/scale,1,710)
const [file]=await Promise.all([
 new GLTFLoader().loadAsync(new URL('../rig/Rin-Camellia.glb',import.meta.url).href),loadAssets(),
 document.fonts.load('normal 22px Head'),document.fonts.load('800 22px Numeral')
])
const rig=file.scene,model=rig.getObjectByName('Rin_Camellia')
const joints=model.skeleton.bones.length
if(joints!==150||!rig.getObjectByName('waist')||!rig.getObjectByName('ribcage')||file.animations.length!==20)
  throw Error('Missing joints or clips')
model.material.flatShading=true
model.material.needsUpdate=true
scene.add(rig)
const mixer=new T.AnimationMixer(rig)
const clips=Object.fromEntries(file.animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
const lamp=(x,y,z,color,intensity)=>{
 const l=new T.DirectionalLight(color,intensity)
 l.position.set(x,y,z)
 scene.add(l)
}
lamp(-50,75,75,0xffd19b,2.7)
lamp(30,24,-80,0x4aafff,3.1)
lamp(5,-40,10,0x9e4547,.44)
lamp(49,32,51,0xfff1da,1.07)
scene.add(new T.HemisphereLight(0xd1e8ff,0x674463,.97))
const floor=new T.GridHelper(500,48,0x52637b,0x2b3d56)
floor.material.transparent=true
floor.material.opacity=.35
floor.material.depthWrite=false
scene.add(floor)
const stage=document.createElement('canvas'),effects=document.createElement('canvas')
const shot=new Camera(stage,effects)
// Show the isolated authored take on the game camera. Live foot planting
// during free play still uses the player's actual movement and input buffer.
class Isolated extends Motion{
 pose(p){
  this.bones=poseAt(p.action,p.phase,p.angle*180/Math.PI)
  this.frame=this.bones.f;this.yaw=this.frame.yaw
  this.visualPhase=p.phase
  return this.yaw*180/Math.PI
 }
}
shot.world.actor.motion=new Isolated()
const sim=new Combat(11704),player=sim.p
shot.resize(1280,720,1)
const steps=[
 ['idle','待机',84],['run','轻步',67],['cut','下斩',30],['rise','上挑',28],
 ['split','回旋',40],['dash','闪避',22],['hurt','受击',22],['vent','过载',53],
 ['glide','奔跑',63],['bank','漂移',42],['coast','收势',37],
 ['load','蓄力',37],['iai','拔刀',58],['skate','滑斩',44],['tide','逆潮',55],
 ['plunge','落星',52],['wheel','千瓣绯旋',60],['cross','交错斩',46],['pierce','穿云',42],['salute','振刀',55]
]
const count=steps.reduce((s,row)=>s+row[2],0)
const ink='#060e17',cream='#fff2dc',ice='#60f5ff',orange='#ff7423'
const sans='"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
const clamp=v=>Math.min(1,Math.max(0,v))
const S=t=>t*t*(3-2*t)
let track,previous=-1
function write(s,x,y,font,color,align='left'){
 c.fillStyle=color;c.font=font;c.textAlign=align;c.fillText(s,x,y)
}
function line(x,y,u,v,color,width){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
 c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function flat(x,y,w,h,color){
 c.fillStyle=color;c.fillRect(x,y,w,h)
}
function halo(x,y,rx,ry,rgba){
 c.save();c.translate(x,y);c.scale(rx,ry)
 const light=c.createRadialGradient(0,0,0,0,0,1)
 light.addColorStop(0,rgba);light.addColorStop(1,'#00000000')
 c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore()
}
function skeleton(alpha){
 c.save()
 const pos=new T.Vector3()
 function point(j){
  j.getWorldPosition(pos);pos.project(cam)
  return [(pos.x+1)*half*.5,(1-pos.y)*H*.5]
 }
 const joints=model.skeleton.bones.filter(b=>!/root|pendant|lock|edge_|steel|panel|empty_hand|collar|ribcage/.test(b.name))
 c.globalAlpha=alpha
 for(const b of joints){
   if(!b.parent?.isBone||b.parent.name==='root')continue
   const [x,y]=point(b),[u,v]=point(b.parent)
   line(x,y,u,v,'#051721',6)
   line(x,y,u,v,ice,2.35)
 }
 for(const b of joints){
   const [x,y]=point(b)
   c.beginPath();c.arc(x,y,4.3,0,Math.PI*2);c.fillStyle=cream;c.fill();c.lineWidth=2;c.strokeStyle='#0c1e25';c.stroke()
 }
 c.restore()
}
// Keep the model readable through follow-through. The annotation is sampled
// from the rendered tip sockets and never used as a collision volume.
const trace=[]
function tipTrail(frame,key){
 const [u,v]=shot.world.current.tip
 trace[frame]=[half*1.5+scale*u,574+scale*v]
 const dots=trace
 c.save()
 c.lineCap='round'
 for(let i=1;i<=frame;i++){
   if(!dots[i-1]||!dots[i])continue
   const alpha=clamp(1-(frame-i)/13)
   if(!alpha)continue
   c.globalAlpha=alpha*.68
   line(...dots[i-1],...dots[i],'#a01722',6)
   line(...dots[i-1],...dots[i],'#ffe68f',2.8)
   c.globalAlpha=alpha
   const [x,y]=dots[i]
   c.fillStyle=cream;c.beginPath();c.arc(x,y,2.8,0,Math.PI*2);c.fill()
 }
 const [x,y]=dots[frame]
 c.globalAlpha=1
 c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fillStyle=ice;c.fill()
 if(frame>=key&&frame-key<6&&dots[key]){
   const [u,v]=dots[key]
   c.globalAlpha=1-(frame-key)/6
   c.strokeStyle=cream;c.lineWidth=3.2
   c.beginPath();c.arc(u,v,13+(frame-key)*3,0,Math.PI*2);c.stroke()
   c.fillStyle=orange;c.beginPath();c.arc(u,v,6,0,Math.PI*2);c.fill()
 }
 c.restore()
}
function tick(i){
 let start=0,j=0
 while(j<steps.length-1&&start+steps[j][2]<=i){start+=steps[j][2];j++}
 const [act,_,span]=steps[j],u=(i-start)/(span-1)
 sim.time=47/.91+i/fps
 const contact=contactPhase[act]??finishMoves[act]?.contact
 const landing=Math.round(contact*(span-1))
 const strike=!!contact
 const step=strike&&i-start===landing?contact:u
 const pose=act==='idle'?u*2%1:act==='run'?u*3.3%1:act==='glide'?u*2.7%1:step
 const yaw=act==='idle'?(-71+94*S(clamp(u*1.49))):act==='run'?23-35*S(u):20
 const angle=yaw*Math.PI/180
 const orientation=angle
 if(track!==clips[act]){
  trace.length=0
  if(track)track.stop()
  track=clips[act].reset().setLoop(T.LoopOnce,1)
  track.clampWhenFinished=true;track.play()
 }
 track.time=pose*track.getClip().duration
 mixer.update(0)
 cam.position.set(Math.sin(orientation)*168,Math.tan(Math.PI/15)*168,Math.cos(orientation)*168)
 cam.lookAt(0,0,0);cam.updateMatrixWorld(true)
 renderer.render(scene,cam)
 const x=-550+clamp((i-84)/66)*436+clamp((i-249)/21)*321+clamp((i-346)/62)*498
 Object.assign(player,{x,y:-151,action:act,dash:act==='dash'&&u<1?.1:0,angle,phase:pose,moving:pose,gait:act==='glide'?1:0})
 const dt=(i-previous)/fps
 if(i===0||dt<0||dt>.18||i===start){shot.reset(sim);trace.length=0}
 // Static clip study. Disable the game transition from the preceding
 // action, and present each authored pose at its actual playback time.
 shot.world.actor.reset()
 shot.draw(sim,1/fps,1/fps)
 const a=shot.world.project(player)
 const tip3D=model.skeleton.bones.find(b=>b.name==='edge_tip').getWorldPosition(new T.Vector3()).project(cam)
 const [tx,ty]=shot.world.current.tip
 const delta=Math.hypot(half*tip3D.x*.5-tx*scale,H*(.5-.5*tip3D.y)-574-ty*scale)/scale
 window.maxTipError=Math.max(window.maxTipError??0,delta)
 if(!Number.isFinite(delta)||delta>.35)throw Error('Live and exported blade mismatch '+[act,i,delta])
 flat(0,0,W,H,ink)
 halo(389,448,672,518,'#20384c')
 halo(394,319,439,366,'#71372d99')
 halo(386,574,174,28,'#030509fa')
 c.drawImage(renderer.domElement,0,0)
 const bones=act==='idle'?clamp((u-.16)*8)*clamp((.83-u)*7):act==='run'?clamp((u-.5)*8)*clamp((1-u)*7):act==='rise'?.79:0
 if(bones>0)skeleton(bones)
 const k=scale/(a.k*bodySize)
 c.save();c.beginPath();c.rect(half,0,half,H);c.clip()
 c.imageSmoothingEnabled=false
 for(const canvas of strike?[stage]:[stage,effects])c.drawImage(canvas,Math.round(half*1.5-a.x*k),Math.round(574-a.y*k),1280*k,720*k)
 if(strike)tipTrail(i-start,landing)
 c.restore()
 const grad=c.createLinearGradient(0,0,0,H)
 for(const [v,s] of [[0,'#040913'],[.14,'#070e1bbb'],[.34,'#00000000'],[.66,'#00000000'],[.84,'#030c17bb'],[1,ink]])grad.addColorStop(v,s)
 flat(0,0,W,H,grad)
 flat(half-1,0,2,H,'#cae7ff40')
 const cap=119
 for(const h of [0,half]){
  const left=h===0
  flat(h+46,58,5,61,left?orange:ice)
  write(left?'01    /    GLB':'02    /    HD-2D',h+72,74,'800 19px Numeral',left?orange:ice)
  write(left?'三维骨骼动作':'像素角色与衣发跟随',h+71,cap,'900 32px '+sans,cream)
  const annotation=keys(act).length+' 个主姿势'+(strike?'  ·  接触 '+Math.round(contact*100)+'%':'')
  write(left?joints+' 根骨骼':annotation,h+half-41,cap,'600 18px '+sans,'#becbd5','right')
 }
 flat(0,733,W,131,'#060e18ef')
 flat(0,733,W,2,'#465972')
 flat(0,733,W*(i+1)/count,4,orange)
 c.imageSmoothingEnabled=true
 c.drawImage(art.logo,36,770,192,64)
 write('凛  /  '+String(j+1).padStart(2,'0')+'   ·   '+steps.length,248,811,'800 23px '+sans,cream)
 const section=j<10?0:10
 for(let q=section;q<Math.min(steps.length,section+10);q++){
  const x=442+(q-section)*108
  if(q===j){flat(x-11,777,5,40,orange)}
  write(steps[q][1],x,800,'800 23px '+sans,q===j?cream:'#9badbd')
  write(steps[q][0].toUpperCase(),x,823,'800 13px Numeral',q===j?orange:'#7b8b9c')
 }
 previous=i
}
window.captureMotion=i=>{tick(i);return target.toDataURL('image/jpeg',.975).split(',')[1]}
window.motionFrames=count
if(!new URL(location.href).searchParams.has('capture')){
 let origin
 const next=t=>{
  if(!origin)origin=t
  const i=Math.floor((t-origin)*fps/1000)%count
  if(i!==previous)tick(i)
  requestAnimationFrame(next)
 }
 requestAnimationFrame(next)
}
