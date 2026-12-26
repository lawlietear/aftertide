import * as T from 'three'
import {rangeRandom,sin,type P} from './shared.ts'
import {block,blockH,blockW,localBlocks,blockAt,districts,type Block,type Island} from './blocks.ts'
import {setVert,setFrag} from './shaders.ts'

const quads=[[22,312,774,668],[872,69,1478,721],[1600,47,2251,724],[20,1034,785,1317],[861,948,1486,1420],[1537,906,2291,1418]]
const cars=[[214,10,1557,551],[52,596,1604,1190],[29,1233,1644,1804]]
const ink=0x11121f, iron=0x272537
type XYZ=[number,number,number]
export type Lamp=P & {height:number;warm:boolean;size:number;hue?:string}
// A street is built once when it enters the surrounding 3 x 3 neighbourhood.
export function viaduct(uniforms:T.ShaderMaterialParameters['uniforms']){
  const positions:number[]=[],paint:number[]=[],flags:number[]=[],uv:number[]=[]
  const lamps:Lamp[]=[]
  let overhead=false
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry()
  const matrix=new T.Matrix4(),q=new T.Quaternion()
  const p=new T.Vector3(),n=new T.Vector3(),scale=new T.Vector3()
  function draw(geom:T.BufferGeometry,pt:XYZ,dim:XYZ,col:number,panel=-1,rot:T.Quaternion|null=null,glow=0,brightness=1){
    const i=geom.index!,a=geom.attributes
    const art=panel>=20,car=panel>=10&&!art,x=art?null:car?cars[panel-10]:panel>=4?quads[panel-4]:null
    matrix.compose(p.set(...pt),rot??q.identity(),scale.set(...dim))
    for(let idx=0;idx<i.count;idx++){
      const v=i.getX(idx)
      p.fromBufferAttribute(a.position,v).applyMatrix4(matrix)
      positions.push(p.x,p.y,p.z)
      let u=a.uv.getX(v),s=a.uv.getY(v)
      const k=art?5+Math.floor((panel-20)/4):panel===-2?4:car?3:panel>=4?2:panel>=0?1:0
      if(art){
        const cell=(panel-20)%4
        u=(cell%2)*.5+.003+u*.494
        s=(cell<2?.5:0)+.003+s*.494
      }else if(x){
        u=(x[0]+(x[2]-x[0])*u)/(car?1664:2304)
        s=1-(x[3]-(x[3]-x[1])*s)/(car?1856:1536)
      }else if(panel>=0){
        u=(panel%2)*.5+.009+u*.482
        s=(panel<2?.5:0)+.009+s*.482
      }
      uv.push(u,s)
      n.fromBufferAttribute(a.normal,v)
      if(rot)n.applyQuaternion(rot)
      const light=geom===plane||glow?brightness:brightness*(.77+Math.max(-n.x*.41+n.y*.9+n.z*.17,-.31)*.68)
      paint.push(((col>>16)&255)/255*light,((col>>8)&255)/255*light,(col&255)/255*light)
      flags.push(k,glow+(overhead?8:0))
    }
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,panel=-1,glow=0){
    draw(cube,[x,y,z],[w,h,d],color,panel,null,glow)
  }
  function line(a:XYZ,b:XYZ,width:number,col=ink){
    const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const len=dir.length()
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
    draw(cube,[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5],[width,len,width],col,-1,rot)
  }
  function cable(a:XYZ,b:XYZ,droop:number,width:number){
    let prev=a
    for(let i=1;i<=16;i++){
      const k=i/16
      const end:XYZ=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k-droop*sin(k*Math.PI),a[2]+(b[2]-a[2])*k]
      line(prev,end,width);prev=end
    }
  }
  function prop(i:number,x:number,z:number,w:number,base=0,tint=1){
    const v=quads[i],h=w*(v[3]-v[1])/(v[2]-v[0])
    draw(plane,[x,base+h*.5,z],[w,h,1],0xfffaff,i+4,null,0,tint)
  }
  const mat=new T.ShaderMaterial({uniforms,vertexShader:setVert,fragmentShader:setFrag,side:T.DoubleSide,transparent:true,forceSinglePass:true})
  function seal(){
    const geometry=new T.BufferGeometry()
    for(const [name,arr,n] of [['position',positions,3],['paint',paint,3],['flags',flags,2],['uv',uv,2]] as const){
      geometry.setAttribute(name,new T.Float32BufferAttribute(arr,n))
      arr.length=0
    }
    return new T.Mesh(geometry,mat)
  }
  const mesh=new T.Group()
  const loaded=new Map<string,{chunk:T.Mesh;points:Lamp[]}>()
  const lane=-669,deck=49
  const mirror=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI*.5)
  function island(q:Island,b:Block,spots:Lamp[],random:()=>number){
    const {x,y:z,kind:k}=q,col=districts[b.id],w=q.width*(k<8?.84:1)
    const light=(dx:number,h:number,dz:number,size:number,hue:string)=>{
      spots.push({x:x+dx,y:z+dz,height:h,size,warm:false,hue})
    }
    // A solid footing and setback behind each facade. The contact shadow is
    // in the pavement plane; the windows sit at the front of the structure.
    const wide=q.r+q.span
    const depth=q.r*1.74
    if(k!==2&&k<15)box(x,1.9,z,wide*2+17,4,depth+17,0x484557,2)
    if(k!==2&&k<15)box(x,4.5,z,wide*2+3,6,depth,0x332b42,2)
    if(k<8){
      const height=w*(k===6?1.24:1.075)
      if(k!==2&&k!==3&&k!==7){
        box(x,18,z-10,wide*1.55,22,depth*.77,0x574054,2)
        box(x,29,z-11,wide*1.67,5,depth*.8,ink)
      }
      draw(plane,[x,0.18,z+height*.57+6],[w,height*1.14,1],0xfffaff,k+20,mirror,-2)
      draw(plane,[x,height*(k===1||k===3?.45:k===4||k===5||k===7?.39:.425)+2,z+6],[w,height,1],0xfffaff,k+20)
      if(k===2){
        light(0,height*.63,6,82,'#ff6997')
        for(let j=-1;j<=1;j+=2){
          box(x+j*50,28,z+10,9,54,10,ink)
          box(x+j*50,55,z+10,15,21,13,0xff6821,-1,1.1)
          box(x+j*50,69,z+10,23,5,20,ink)
          light(j*50,56,10,38,'#ff7320')
        }
      }else if(k===3){
        for(const side of [-1,1])light(w*.31*side,height*.53,6,43,'#ff6016')
      }else{
        const point=[[.01,.55],[-.09,.79],[0,0],[0,0],[0,.5],[-.03,.47],[-.02,.742],[.18,.34]][k]
        light(w*point[0],height*point[1],7,58,col.hue)
      }
    }else if(k>=15){
      // Keep the contact line on the footing. Each pair of atlas rows has
      // a different transparent gutter below the rubble.
      const j=k-15,panel=28+j
      const height=w*[.745,.923,.91,1.01,1.06,.96,.96,.913][j]
      const foot=j<2?.446:j<4?.426:.453
      draw(plane,[x,.21,z+height*.54+8],[w,height*1.12,1],0xfffaff,panel,mirror,-2)
      draw(plane,[x,height*foot+.3,z+7],[w,height,1],0xfffaff,panel)
      const point=[
        [-.381,.237,'#ffa346'],[-.014,.606,'#ff883e'],[-.086,.39,'#34ffd7'],[.095,.112,'#ff7824'],
        [.194,.373,'#ff9421'],[-.087,.351,'#39eadf'],[-.235,.434,'#ff7229'],[-.084,.517,'#ff3489']
      ] as const
      const [dx,h,y]=point[j]
      light(w*dx,height*h,9,j===2?53:j===7?46:39,y)
      if(j===3||j===5)light(w*(j===3?-.16:.35),height*.84,7,29,'#f23322')
      // Broken, sloping concrete on the ground. Keep all protrusions
      // inside the collision capsule and outside the moving lane.
      for(let i=0;i<24;i++){
        const u=(random()-.5)*wide*1.92,z0=z+random()*q.r,ht=4+random()*13
        const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),(random()-.5)*.79)
        draw(cube,[x+u,ht*.39,z0],[6+random()*24,ht,6+random()*11],i%4?0x635567:0xad6746,2,rot)
      }
    }else if(k===14){
      const h=w*.423
      box(x,h*.5+4,z,w,h,depth,0xb7abb0,0)
      box(x,h+7,z,w+4,8,depth+4,0x654c5e)
      for(let j=-5;j<=5;j++)box(x+j*w*.089,h+13,z,5,6,depth,0x372e3d)
      for(const side of [-1,1]){
        box(x+side*(w*.5-4),h*.5+4,z+depth*.51,8,h,5,iron)
        box(x+side*(w*.5-14),h+13,z+depth*.4,11,7,10,0xff3e0d,-1,1.52)
      }
    }else prop(k-8,x,z+6,w,2,.94)
    // Furniture follows the obstacle footprint, leaving a clear cross street.
    const lampX=(random()>.5?1:-1)*Math.max(7,wide-12)
    const h=122+random()*112,sign=lampX>0?1:-1
    if(k!==2&&k!==13&&k!==12&&k!==17&&k!==18&&k!==21&&k!==20){
      const px=x+lampX,pz=z+23,rail=k===9||k===10||k===14
      box(px,h/2,pz,7,h,7,iron)
      line([px,h-42,pz],[px+sign*53,h,pz],5)
      box(px+sign*35,h,pz,75,6,13,0x151328)
      box(px+sign*56,h-5,pz,34,5,12,rail?0x88faff:col.lights,-1,1.6)
      for(let i=0;i<3;i++)box(px,29+7*i,pz,8,4,9,0xe18b41)
      light(lampX+sign*56,h-5,23,48,rail?'#54eaff':col.hue)
    }
    if(k!==2&&k!==3&&k!==6&&k<15){
      const a=z+q.r+1
      box(x,5,a,wide*1.92,9,9,0xb1a59a,2)
      for(let j=-1;j<=1;j+=2){
        const u=j*wide*.77
        box(x+u,13,a,38,8,8,col.lights,-1,.6)
        light(u,13,q.r+1,24,col.hue)
      }
    }
    if(k===2||k===3){ // A few irregular low stones at the roots.
      for(let i=0;i<11;i++){
        const dx=(random()-.5)*wide*1.82
        box(x+dx,5,z+random()*q.r,8+random()*16,8+random()*16,11,0x685c6b,2)
      }
    }
  }
  function build(b:Block){
    const spots:Lamp[]=[],rand=rangeRandom(b.seed),col=districts[b.id]
    for(const q of b.islands)island(q,b,spots,rand)
    const z=b.y+lane
    // Elevated evacuation line. It only occludes the distance. The lower road
    // is continuous beneath its spans and reveals itself on approach.
    overhead=true
    box(b.x,deck-12,z,blockW,24,134,0x34293a,-2)
    for(const dz of [-64,64]){
      box(b.x,deck+18,z+dz,blockW,5,4,0x5b4756)
      box(b.x,deck+9,z+dz,blockW,3,4,iron)
    }
    for(let i=0;i<12;i++){
      const x=b.x-blockW/2+i*168
      box(x,deck+10,z+64,5,25,6,iron)
      box(x,deck+22,z+65,8,5,4,col.lights,-1,1.24)
      box(x+84,deck-13,z+70,167,13,5,0x988390,2)
      if(i%3===1){
        box(x,41,z-24,44,90,48,0x7c7183,2)
        box(x,79,z-25,112,16,64,iron)
        box(x,91,z+73,42,5,6,col.lights,-1,1.25)
      }
    }
    if(b.id!==3&&b.id!==4){
      const h=281+rand()*96
      for(let i=0;i<3;i++){
        const px=b.x+(i-1)*732-88,a=h+24*sin(i*2+b.id)
        box(px,(a+deck)*.5,z+22,8,a-deck,11,ink)
        box(px,a-13,z+23,81,5,7,iron)
        for(const j of [-30,0,30])box(px+j,a-5,z+22,4,20,4,iron)
        if(i<2){
          const end=h+24*sin((i+1)*2+b.id)
          cable([px,a,z+25],[px+732,end,z+25],60+rand()*27,2.4)
          cable([px+24,a-11,z+25],[px+756,end-11,z+25],88+rand()*26,1.55)
        }
      }
    }
    overhead=false
    const chunk=seal()
    chunk.renderOrder=-2;mesh.add(chunk)
    return {chunk,points:spots}
  }
  let last:Block|undefined
  // Each street crossing brings in three new neighbouring cells. Build
  // one mesh per frame during the approach instead of all three at once.
  function prepare(here:Block,p:P){
    const dx=p.x-here.x,dy=p.y-here.y
    const x=Math.abs(dx)>blockW/2-367?Math.sign(dx):0
    const y=Math.abs(dy)>blockH/2-330?Math.sign(dy):0
    if(!x&&!y)return
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      const col=here.col+x+b,row=here.row+y+a,key=col+'/'+row
      if(loaded.has(key))continue
      const cell=build(block(col,row))
      cell.chunk.visible=false;loaded.set(key,cell)
      return
    }
  }
  function stream(p:P,t:number){
    const here=blockAt(p)
    if(last===here)prepare(here,p)
    else{
      last=here
      const active=new Set<string>()
      lamps.length=0
      for(const b of localBlocks(p)){
        const id=b.col+'/'+b.row
        active.add(id)
        let zone=loaded.get(id)
        if(!zone){zone=build(b);loaded.set(id,zone)}
        zone.chunk.visible=true
        lamps.push(...zone.points)
      }
      for(const [id,zone] of loaded)if(!active.has(id)){
        mesh.remove(zone.chunk);zone.chunk.geometry.dispose();loaded.delete(id)
      }
    }
    const path=t*463-2413
    const x=path+Math.round((p.x-path)/6720)*6720
    const z=blockH*Math.floor((p.y-lane-80)/blockH)
    convoy.visible=Math.abs(p.x-x)<3180&&p.y-(z+lane)<1150
    convoy.position.set(x,0,z)
    return here
  }
  overhead=true
  const beacons:Lamp[]=[]
  for(const [kind,origin,length,lightX,lightY] of [[0,0,241,.55,.92],[1,-425,332,.896,.78],[2,-925,386,.88,.84]]){
    const z=lane+26-kind*9
    const u=cars[kind],height=length*(u[3]-u[1])/(u[2]-u[0])
    // The artwork sits on the near side of a narrower chassis. Depth cuts it
    // against the damaged bridge in front, without projecting light over it.
    box(origin-length*.034,deck+31,z-24,length*.795,32,47,ink)
    box(origin-length*.037,deck+2,z-17,length*.924,2.6,51,0x15101e)
    draw(plane,[origin,deck+height*.5,z],[length,height,1],0xfffbff,kind+10)
    beacons.push({x:origin+(lightX-.5)*length,y:z,height:deck+lightY*height,warm:true,size:kind===0?37:23})
    beacons.push({x:origin+length*.454,y:z+1,height:deck+height*.37,warm:true,size:23})
  }
  const convoy=seal()
  // Reset the elevated-lane tag before streaming the very first district.
  overhead=false
  convoy.renderOrder=-1
  return {mesh,lamps,convoy,beacons,stream}
}
