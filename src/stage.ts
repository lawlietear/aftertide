import * as T from 'three'
import {clamp,mix,sin,unitScale,foeModel,type P,type View,type Glow} from './shared.ts'
import {pose,art,atlas,type Pose} from './assets.ts'
import {waveTime,finale} from './run.ts'
import {Performer,bodySize} from './performer.ts'
import {viaduct,type Lamp} from './viaduct.ts'
import {type Block,districts,localBlocks,type Island} from './blocks.ts'
import * as shader from './shaders.ts'
import road from './road.glsl?raw'

const crop=(f:Pose)=>{
  const [x,y,w,h]=f.box
  return [x,atlas.cell-y-h,x+w,atlas.cell-y] as const
}
const focal=360/Math.tan(15*Math.PI/180)
const pitch=.535,co=Math.cos(pitch),si=Math.sin(pitch)
function texture(key:string,pixel=false,wrap=false){
  const t=new T.Texture(art[key])
  if(pixel){t.generateMipmaps=false;t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter}
  if(wrap)t.wrapS=t.wrapT=T.MirroredRepeatWrapping
  t.needsUpdate=true
  return t
}
function batch(schema:Record<string,number>,vs:string,fs:string,uniforms:T.ShaderMaterialParameters['uniforms']){
  const g=new T.InstancedBufferGeometry(),p=new T.PlaneGeometry(1,1)
  g.setIndex(p.index)
  for(const item of ['position','uv'])g.setAttribute(item,p.getAttribute(item))
  for(const [k,n] of Object.entries(schema)){
    g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(512*n),n).setUsage(T.DynamicDrawUsage))
  }
  const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,depthWrite:false,transparent:true}))
  mesh.frustumCulled=false
  return mesh
}
function finish(mesh:ReturnType<typeof batch>,count:number){
  mesh.geometry.instanceCount=count
  for(const a of Object.values(mesh.geometry.attributes))if(a instanceof T.InstancedBufferAttribute){
    a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true
  }
}
function pass(source:string,uniforms:T.ShaderMaterialParameters['uniforms'],vertexShader=shader.quadVert){
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:source,depthTest:false,depthWrite:false
  }))
  quad.frustumCulled=false
  return quad
}
export type Contact={leader:number;targets:Set<number>;age:number;heavy:boolean;accent:boolean}
type Walker={p:P;f:Pose;altitude?:number;size:number;light:number;shade:number;vanish:number;alpha:number;hero:number}
export class Stage {
  renderer:T.WebGLRenderer
  camera=new T.PerspectiveCamera(30,16/9,1,7000)
  scene=new T.Scene()
  actor=new Performer()
  private flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private buffer=new T.WebGLRenderTarget(1,1)
  private blurA=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  private blurB=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  private composition=new T.Scene()
  private bloom=new T.Scene()
  private blurInfo={inputMap:{value:this.buffer.texture},axis:{value:new T.Vector2()},threshold:{value:1}}
  private common={
    viewSize:{value:new T.Vector2()},focus:{value:new T.Vector2(.5,.48)},shift:{value:new T.Vector2()},
    stepUV:{value:new T.Vector2()},skySpan:{value:1},clockTime:{value:0},hero:{value:new T.Vector2()},sunX:{value:.32},
    hurt:{value:0},blast:{value:0},fade:{value:0},blink:{value:0},
    motion:{value:new T.Vector2()},rush:{value:0},truck:{value:0},
    districtLight:{value:new T.Vector3(1,.59,.23)},impactLight:{value:new T.Vector3()},
    zoneIds:{value:new Float32Array(9)},zoneCentre:{value:new T.Vector2()},
    feet:{value:Array.from({length:9},()=>new T.Vector4())},
    dusk:{value:0},redfront:{value:0},storm:{value:0},
    sheet:{value:new T.Vector4(atlas.width,atlas.height,atlas.cell,1-atlas.base/atlas.cell)},
    actorRect:{value:new T.Vector4()},
    lights:{value:Array.from({length:10},()=>new T.Vector4())},hues:{value:Array.from({length:10},()=>new T.Vector3())}
  }
  private skyFloor={value:0}
  private ground:T.Mesh
  private stream:ReturnType<typeof viaduct>['stream']
  sector?:Block
  islands:Island[]=[]
  private shadow:ReturnType<typeof batch>
  private units:ReturnType<typeof batch>
  private cx=0
  private cy=-126
  private eyeX=0
  private eyeY=-126
  private d=focal
  width=1280
  height=720
  lamps:Lamp[]
  convoy:T.Mesh
  beacons:Lamp[]
  quality=1
  sun=.32
  skySpan=1
  night=0
  redfront=0
  current=pose('idle',0,0)
  history:{f:Pose;p:P;born:number;bank:boolean;running:boolean;slot:number}[]=[]
  private trail=0
  constructor(canvas:HTMLCanvasElement){
    this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
    const common=this.common,sky=texture('horizon',false,true);sky.wrapT=T.ClampToEdgeWrapping
    const moon=texture('moonwater',false,true)
    moon.wrapT=T.ClampToEdgeWrapping
    const ocean=texture('abyss-sky',false,true);ocean.wrapT=T.ClampToEdgeWrapping
    const backdrop=pass(shader.skyFrag,{...common,skyFloor:this.skyFloor,sky:{value:sky},moon:{value:moon},ocean:{value:ocean}},shader.skyVert)
    backdrop.renderOrder=-1000;this.scene.add(backdrop)
    const ground=this.ground=new T.Mesh(new T.PlaneGeometry(6600,3140),new T.ShaderMaterial({
      uniforms:{...common,road:{value:texture('road',false,true)},sky:{value:sky},ocean:{value:ocean},surface:{value:texture('surface')}},
      vertexShader:shader.groundVert,fragmentShader:road,transparent:true
    }))
    ground.renderOrder=-16;ground.rotation.x=-Math.PI*.5;this.scene.add(ground)
    const {mesh,lamps,convoy,beacons,stream}=viaduct({...common,panels:{value:texture('panels')},junk:{value:texture('junk')},fleet:{value:texture('convoy')},quays:{value:texture('quays')},relays:{value:texture('relays')},wrecks:{value:texture('wrecks')},remnants:{value:texture('remnants')}})
    this.stream=stream
    this.scene.add(mesh,convoy);this.lamps=lamps
    this.convoy=convoy;this.beacons=beacons
    this.units=batch({placement:4,frame:4,params:4,region:4},shader.unitVert,shader.unitFrag,{
      ...common,units:{value:texture('actors',true)},playerMap:{value:this.actor.map},trails:{value:this.actor.trails}})
    this.units.material.side=T.DoubleSide;this.units.material.forceSinglePass=true
    this.shadow=batch({rect:4,opacity:2},shader.shadowVert,shader.shadowFrag,{})
    this.shadow.material.side=T.DoubleSide;this.shadow.material.forceSinglePass=true
    this.shadow.renderOrder=2;this.units.renderOrder=3
    this.scene.add(this.units,this.shadow)
    this.bloom.add(pass(shader.blurFrag,this.blurInfo))
    this.composition.add(pass(shader.compositeFrag,{...common,imageMap:{value:this.buffer.texture},bloom:{value:this.blurB.texture}}))
  }
  resize(w:number,h:number,quality=1){
    this.quality=quality
    this.width=720*w/h
    this.skySpan=this.common.skySpan.value=.4+.6*T.MathUtils.smoothstep(w/h,.46,1.45)
    const iw=Math.round(this.width*quality),ih=Math.round(720*quality)
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
    this.renderer.setSize(iw,ih,false)
    this.buffer.setSize(iw,ih)
    for(const t of [this.blurA,this.blurB])t.setSize(Math.ceil(iw/4),Math.ceil(ih/4))
    this.common.viewSize.value.set(iw,ih)
    this.common.stepUV.value.set(1/iw,1/ih)
  }
  reset(p:P){
    this.cx=p.x
    this.cy=p.y-194
    this.eyeX=this.cx;this.eyeY=this.cy
    this.actor.reset();this.history=[];this.trail=0
  }
  project(p:P,height=0){
    const z=p.y-this.eyeY,k=focal/Math.max(228,this.d-z*co-height*si)
    return {x:this.width/2+(p.x-this.eyeX)*k,y:360+(z*si-height*co)*k,k}
  }
  screen(p:P,h=0){
    const a=this.project(p)
    a.y-=h*a.k
    return a
  }
  unproject(x:number,y:number,h=0){
    const v=y-360,z=(v*this.d+h*focal)/(focal*si+v*co)
    return {x:this.eyeX+(x-this.width/2)*(this.d-z*co)/focal,y:this.eyeY+z}
  }
  private light(view:View,points:Glow[]){
    const t=view.time, lamps=this.lamps
      .filter(l=>Math.abs(l.x-this.cx)<this.width*.82&&Math.abs(l.y-this.cy)<893)
      .sort((a,b)=>Math.abs(a.x-this.cx)+Math.abs(a.y-this.cy)*.69-Math.abs(b.x-this.cx)-Math.abs(b.y-this.cy)*.69)
    const lightList=points.slice(0,5)
    for(const l of lamps){
      if(lightList.length===10)break
      const tint=l.hue?parseInt(l.hue.slice(1),16):0x55dbee
      lightList.push({...l,r:l.size*4.61,power:.89+.065*sin(t*16.4+l.x),rgb:[(tint>>16)/255,((tint>>8)&255)/255,(tint&255)/255]})
    }
    const u=this.common
    const flash=u.impactLight.value.set(0,0,0)
    for(const point of points){
      const fall=point.power*clamp(1-Math.hypot(point.x-view.p.x,point.y-view.p.y)/308)
      flash.x+=point.rgb[0]*fall;flash.y+=point.rgb[1]*fall;flash.z+=point.rgb[2]*fall
    }
    flash.clampScalar(0,1.32)
    const closest=this.islands.filter(q=>Math.abs(q.x-view.p.x)<this.width*.87&&Math.abs(q.y-view.p.y)<1060)
    for(let i=0;i<u.feet.value.length;i++){
      const a=closest[i]
      u.feet.value[i].set(a?.x??999999,a?.y??999999,a?.span??0,a?(a.r+78):0)
    }
    for(let i=0;i<10;i++){
      const l=lightList[i]
      this.common.lights.value[i].set(l?.x??0,l?.y??0,l?.r??1,l?.power??0)
      if(l)this.common.hues.value[i].fromArray(l.rgb)
    }
  }
  private crowds(v:View,dt:number,contact?:Contact,motion=true){
    const cards:Walker[]=[],a=this.units.geometry.attributes,b=this.shadow.geometry.attributes
    const shade=(p:P,w:number,h:number,o:number,slant=0)=>{
      b.rect.setXYZW(n,p.x,p.y,w,h)
      b.opacity.setXY(n++,o,slant)
    }
    let n=0
    const sweep=T.MathUtils.smoothstep(v.outro??0,.11,.43)
    for(const e of v.foes){
      if(sweep===1)break
      const u=this.project(e)
      if(e.hp<=0||u.x< -220||u.y< -30||u.x>this.width+220||u.y>1040)continue
      const model=foeModel(e.kind,e.changed)
      // A committed, uninterruptible wind-up must still show the attack organ.
      // Start launches and knockdowns on their first loaded hinge pose.
      const progress=e.react>0?1-e.react/e.duration:1
      const reaction=progress+(e.reaction==='d'?.21:e.reaction==='u'?.115:0)*(1-progress)**2
      const f=e.wind>0?pose('w'+model,1-e.wind/e.windMax,e.angle)
        :e.react>0?pose(e.reaction+model,reaction,e.angle):pose('m'+model,e.moving,e.angle)
      const size=unitScale[model],op=clamp(e.spawn*5)*clamp((e.y-v.p.y+772)/154)*(1-sweep)
      shade(e,e.radius*3.43,e.radius*1.7,.72*op*(1-e.lift*.008))
      shade({x:e.x+10,y:e.y+22},e.radius*3.42,e.radius*2.8,.37*op,26)
      let flash=e.kind===4?clamp(e.flash*11)**2*.31:clamp(e.flash*12)**1.7*.754
      if(contact?.targets.has(e.id)){
        const focus=e.id===contact.leader
        const strike=clamp(1-contact.age/(contact.heavy?.049:.029))
        // Negative light encodes a short ink silhouette, never a global flash.
        if(contact.accent&&focus&&strike)flash=-strike*(e.wind>0?.57:1)
        else flash*=(focus?1:contact.targets.size>3?.29:.61)*clamp(1.18-contact.age*6.4)
      }
      cards.push({p:e,f,size,altitude:e.lift,hero:0,light:flash,shade:e.wind>0?.13+.14*sin(v.time*27):e.slow>0?-.27:0,vanish:1-op,alpha:1})
    }
    for(const u of v.urchins){
      shade(u,53,25,.47)
      const f=pose('u8',.25+.22*sin(u.age*17),u.angle)
      cards.push({p:u,f,size:unitScale[8],altitude:u.speed?14+9*sin(u.age*5):0,hero:0,light:.17,shade:-.51,vanish:0,alpha:1})
    }
    for(const d of v.wrecks){
      const t=d.age/d.life,q=clamp(t/.74)
      const f=q<1?pose('u'+d.kind,.08+q*.91,d.angle):pose('d'+d.kind,(t-.74)/.39,d.angle)
      const altitude=d.h*(1-q)+d.rise*q*(1-q)*4
      const size=unitScale[d.kind]
      const op=clamp(1-(t-.55)*2.25)
      shade(d,size*34,size*14,.52*op*(1-altitude*.005))
      cards.push({p:d,f,size,altitude,hero:0,light:clamp(1-d.age*19)*.91,shade:.31,vanish:1-op,alpha:1})
    }
    const p=v.p
    shade(p,48,20,p.dash>0?.38:.73)
    shade({x:p.x+11,y:p.y+19},42,67,.36,19)
    finish(this.shadow,n)
    this.current=this.actor.sample(p,v.time,dt,this.current)
    this.units.material.uniforms.playerMap.value=this.actor.map
    const foot=this.project(p),screen=this.common.viewSize.value
    const sx=screen.x/this.width,sy=screen.y/720,scale=bodySize*foot.k
    const [x,y,side]=this.current.box,span=side*scale
    const pivotX=foot.x+(x+side/2-atlas.axis)*scale
    const pivotY=720-foot.y+(atlas.base-y-side*atlas.base/atlas.cell)*scale
    this.common.actorRect.value.set(pivotX*sx,pivotY*sy,span*sx,span*sy)
    // A running echo is a past pose left at its actual world location.
    // Its clock follows the simulation, including pauses and hit-stop.
    const running=motion&&p.action==='glide'&&(p.gait??0)>.54
    this.trail-=dt
    if(dt>0&&this.trail<=0&&(running||p.action==='skate'||p.action==='iai'&&p.phase<.49||p.action==='pierce'&&p.phase<.64||p.action==='plunge'&&p.phase<.57||p.dash>0||p.action==='bank'||p.action==='coast'&&p.skid>.68)){
      const bank=!p.dash
      this.trail=running?.05:bank?.057:.042
      this.history.push({p:{x:p.x,y:p.y},born:v.time,bank,running,...this.actor.remember(running,this.current)})
    }
    this.history=this.history.filter(g=>v.time-g.born<(g.running?.186:g.bank?.103:.142))
    for(const g of this.history){
      const age=v.time-g.born
      const f=age/(g.running?.186:g.bank?.103:.142)
      if(f<=0)continue
      const trail=g.running?.225*T.MathUtils.smoothstep(age,.006,.037)*(1-T.MathUtils.smoothstep(age,.028,.186))
        *(p.dash?1-clamp(p.phase/.26):1):(.13+(g.bank?0:.075))*(1-f)**1.61
      if(trail<.006)continue
      cards.push({p:g.p,f:g.f,size:bodySize,hero:g.slot,light:0,shade:g.running?-2.4:g.bank?-1.84:-1,vanish:0,alpha:trail})
    }
    cards.push({p,f:this.current,size:bodySize,hero:1,light:clamp(p.flash*12),shade:0,vanish:0,alpha:1})
    cards.sort((a,b)=>Number(b.hero>1)-Number(a.hero>1)||a.p.y-b.p.y||a.hero-b.hero)
    let j=0
    for(const mirror of [true,false])for(const card of cards){
      const {p:pos,f,size,hero,light,shade:tint,vanish,alpha}=card
      if(mirror&&alpha<1)continue
      a.placement.setXYZW(j,pos.x,pos.y,card.altitude??0,size*atlas.cell)
      a.region.setXYZW(j,...crop(f))
      const cover=!mirror&&!hero&&alpha===1&&pos.y>p.y&&pos.y-p.y<420&&Math.abs(p.x-pos.x)<240
      a.frame.setXYZW(j,f.x,atlas.height-atlas.cell-f.y,f.sign,cover?-1:hero)
      a.params.setXYZW(j,light,tint,vanish,mirror?-.67:alpha)
      j++
    }
    finish(this.units,j)
  }
  draw(v:View,dt:number,lights:Glow[]=[],shake:P={x:0,y:0},zoom=0,blast=0,fade=0,contact?:Contact,motion=true){
    const p=v.p,u=this.common
    const here=this.stream(p,v.time)
    if(this.sector!==here){
      this.sector=here
      const around=localBlocks(p)
      this.islands=around.flatMap(b=>b.islands)
      u.zoneCentre.value.set(here.col,here.row)
      around.forEach((b,i)=>u.zoneIds.value[i]=b.id)
    }
    const light=districts[here.id].lights
    const tint=u.districtLight.value,amt=dt>0?1-Math.exp(-dt*2.8):1
    if(dt>0||v.time===0)tint.set(mix(tint.x,(light>>16)/255,amt),mix(tint.y,((light>>8)&255)/255,amt),mix(tint.z,(light&255)/255,amt))
    u.truck.value=this.convoy.position.x
    this.ground.position.set(p.x,0,p.y)
    u.rush.value=Math.max(p.pace,p.skid);u.motion.value.set(p.velocity.x,p.velocity.y).normalize()
    this.cx=mix(this.cx,p.x+p.velocity.x*.157,1-Math.exp(-dt*8.95))
    this.cy=mix(this.cy,p.y-194+p.velocity.y*.137,1-Math.exp(-dt*9.94))
    // Even a long recall should finish inside the readable strip of the screen.
    this.cx=clamp(this.cx,p.x-this.width*.276,p.x+this.width*.276)
    this.cy=clamp(this.cy,p.y-338,p.y+117)
    this.eyeX=this.cx+shake.x;this.eyeY=this.cy+shake.y
    this.d=focal*(1-zoom)*Math.max(1,985/this.width)
    this.camera.position.set(this.eyeX,si*this.d,this.eyeY+co*this.d)
    this.camera.lookAt(this.eyeX,0,this.eyeY)
    // The road is opaque from 510 units north of the player. Clip only
    // pixels guaranteed to be covered, keeping a margin for subpixel edges.
    const edge=this.project({x:p.x,y:p.y-500})
    const covers=(3300-Math.abs(this.eyeX-p.x))*edge.k>=this.width*.5+2&&this.project({x:p.x,y:p.y+1570}).y>=722
    this.skyFloor.value=covers?clamp(1-(edge.y+2)/720):0
    const spot=this.project(p)
    u.hero.value.set(p.x,p.y)
    u.focus.value.set(spot.x/this.width,1-(spot.y-43)/720)
    const roam='tour' in v&&v.tour
    const pressure=v.pressure??0
    const smooth=T.MathUtils.smoothstep
    // The first tide darkens the highway. Two passing fronts leave a
    // clear blue interval before the eclipse and the evacuation sunrise.
    const phase=(v.time+pressure*10)/waveTime
    const morning=roam?0:smooth(v.time,finale-17,finale)
    const night=roam?.5-.5*Math.cos(v.time*.073):pressure===2?1:
      pressure===1?smooth(v.time,-21,65):smooth(v.time,35,111)
    const fog=here.id===2?.95:here.id===6?.63:here.id===5?.36:0
    const escape=v.outro??0
    if(dt>0||!v.time)this.night=mix(this.night,Math.max(night,fog)*(1-.61*morning),amt)
    if(escape)this.night=(1-.61*morning)*(1-smooth(escape,.28,1.07))
    u.dusk.value=this.night
    const front=.43*smooth(phase,1.85,2.7)*(1-smooth(phase,3.05,3.94))
      +.62*smooth(phase,4.61,5.55)*(1-smooth(phase,6,6.88))
      +smooth(phase,7.63,8.94)
    this.redfront=u.redfront.value=roam?0:front*(1-morning)*(1-smooth(escape,.12,.61))
    const strike=v.time%6.667
    u.storm.value=motion?this.night*(.64*Math.exp(-strike*15)+.27*Math.exp(-Math.abs(strike-.19)*25))*(1-.8*morning):0
    u.shift.value.set(Math.sin(this.eyeX*.00027)*.193-.169,Math.sin(-this.eyeY*.00083)*.036+this.night*.119)
    const sunset=.5+(.289-.5-u.shift.value.x)/(.799*this.skySpan)
    const eclipse=.5+(.283-.47-(u.shift.value.x+.169)*.31*this.skySpan)/(1.093*this.skySpan)
    u.sunX.value=this.sun=mix(sunset,eclipse,T.MathUtils.smoothstep(this.night,.31,.92))
    u.clockTime.value=v.time
    u.hurt.value=clamp(p.hurt*3.43)
    u.fade.value=fade;u.blast.value=blast
    u.blink.value=p.boost>0?.58:p.inv>0?.43+.4*sin(v.time*35):0
    this.light(v,lights)
    this.crowds(v,dt,contact,motion)
    const r=this.renderer
    r.setRenderTarget(this.buffer);r.render(this.scene,this.camera)
    const uniforms=this.blurInfo
    uniforms.inputMap.value=this.buffer.texture;uniforms.threshold.value=1
    uniforms.axis.value.set(1.5/this.blurA.width,0)
    r.setRenderTarget(this.blurA);r.render(this.bloom,this.flat)
    uniforms.inputMap.value=this.blurA.texture;uniforms.threshold.value=0
    uniforms.axis.value.set(0,1.5/this.blurA.height)
    r.setRenderTarget(this.blurB);r.render(this.bloom,this.flat)
    r.setRenderTarget(null);r.render(this.composition,this.flat)
  }
}
