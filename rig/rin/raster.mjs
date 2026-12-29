import {rad,colors,parts,clamp,Mesh} from './geometry.mjs'
export const density=4,cell=184*density,axis=92*density,base=128*density
export const pitch=12*rad,cp=Math.cos(pitch),sp=Math.sin(pitch)
const pack=c=>(c>>16&255)|(c&0xff00)|(c&255)<<16|0xff000000
const line=pack(colors.line),soft=pack(colors.shade)

export function project(p,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw),d=p[0]*s+p[2]*c
  return [p[0]*c-p[2]*s,p[1]*cp-d*sp,d*cp+p[1]*sp]
}
// Reuse the costume index buffer. Its topology can change at a cuff,
// a hand closing around the hilt, or a switch to body-only review.
class CostumeMesh extends Mesh{
  restart(){this.count=this.index=0;this.part=1;return this}
  vertex(p){
    this.nodes[this.count]=p
    return this.count++
  }
  tri(a,b,c,color,side=0){
    const i=this.index,buf=this.faces
    buf[i]=a;buf[i+1]=b;buf[i+2]=c;buf[i+3]=color;buf[i+4]=this.part
    this.facing[i/5]=side
    this.index+=5
  }
}
const empty=-8192
// The same grid is used for all directions. One actual Z per centre,
// hard colour ramps and a single outside contour after visibility.
export class Raster{
  constructor(size=cell,x=axis,y=base){
    this.size=size;this.x=x;this.y=y
    this.mesh=new CostumeMesh()
    this.rgb=new Uint32Array(size*size)
    this.pixels=new Uint8Array(this.rgb.buffer)
    this.depth=new Float32Array(size*size).fill(empty)
    this.id=new Uint8Array(size*size)
    this.zMap=new Uint8Array(size*size)
    this.xyz=new Float32Array(3*2048)
    this.top=this.bottom=0
    this.clear()
  }
  clear(){
    const a=Math.max(0,this.top-2)*this.size,b=(this.bottom+3)*this.size
    this.rgb.fill(0,a,b);this.depth.fill(empty,a,b)
    this.id.fill(0,a,b);this.zMap.fill(0,a,b)
    this.left=this.top=this.size;this.right=this.bottom=0
  }
  paint(mesh,yaw=0,center=[0,0,0],rotation=0,tilt=0){
    const {nodes,faces,facing,count=nodes.length,index=faces.length}=mesh
    if(this.xyz.length<nodes.length*3)this.xyz=new Float32Array(3*(nodes.length+512))
    const coords=this.xyz
    const c=Math.cos(yaw+rotation),s=Math.sin(yaw+rotation)
    const ct=Math.cos(tilt),st=Math.sin(tilt)
    const [tx,ty,tz]=project(center,yaw)
    const ox=this.x+tx,oy=this.y-ty
    let l=this.left,r=this.right,t=this.top,b=this.bottom
    for(let i=0;i<count;i++){
      const v=nodes[i],x=v[0]*ct-v[1]*st,y=v[1]*ct+v[0]*st,z=v[2],d=x*s+z*c
      const dx=ox+x*c-z*s,dy=oy-y*cp+d*sp
      coords[i*3]=dx
      coords[i*3+1]=dy
      coords[i*3+2]=tz+d*cp+y*sp
      if(dx<l)l=dx;if(dx>r)r=dx
      if(dy<t)t=dy;if(dy>b)b=dy
    }
    this.left=Math.floor(l);this.right=Math.ceil(r)
    this.top=Math.floor(t);this.bottom=Math.ceil(b)
    const {size,depth,rgb,id}=this
    for(let k=0;k<index;k+=5){
      const a=3*faces[k],j=3*faces[k+1],o=3*faces[k+2]
      const ax=coords[a],ay=coords[a+1],az=coords[a+2]
      const bx=coords[j],by=coords[j+1],bz=coords[j+2]
      const cx=coords[o],cy=coords[o+1],cz=coords[o+2]
      const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx
      // Cull only the inward face of closed solids. Painted ribbons,
      // eyelashes, pleats and other two-sided surfaces keep side zero.
      if(det*facing[k/5]<0)continue
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(size,Math.ceil(Math.max(ax,bx,cx)-.5))
      if(x0>=x1)continue
      const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(size,Math.ceil(Math.max(ay,by,cy)-.5))
      if(y0>=y1)continue
      if(Math.abs(det)<.00001)continue
      const up=vy/det,vp=-uy/det,du=-vx/det,dv=ux/det
      const shade=pack(faces[k+3]),part=faces[k+4],dz=bz-az,ez=cz-az
      let firstU=(x0+.5-ax)*up+(y0+.5-ay)*du,firstV=(x0+.5-ax)*vp+(y0+.5-ay)*dv
      for(let y=y0;y<y1;y++,firstU+=du,firstV+=dv){
        let u=firstU,v=firstV
        for(let i=y*size+x0,end=y*size+x1;i<end;i++,u+=up,v+=vp){
          if(u<-.00001||v<-.00001||u+v>1.00001)continue
          const z=az+u*dz+v*ez
          if(z>=depth[i]){
            depth[i]=z;rgb[i]=shade;id[i]=part
          }
        }
      }
    }
  }
  finish(){
    const {size:w,depth:z,id,pixels,rgb,zMap}=this
    const left=Math.max(1,this.left-1),right=Math.min(w-1,this.right+1)
    const top=Math.max(1,this.top-1),bottom=Math.min(w-1,this.bottom+1)
    const off=[-1,1,w,-w]
    let min=w,max=0,first=w,last=0
    for(let y=top;y<bottom;y++){
      let rowMin=w,rowMax=-1
      for(let i=y*w+left,n=y*w+right;i<n;i++){
        const g=id[i]
        if(!g){
          if(!(id[i-1]|id[i+1]|id[i-w]|id[i+w]))continue
          let winner=z[i-1]>=z[i+1]?i-1:i+1
          if(z[i+w]>z[winner])winner=i+w
          if(z[i-w]>z[winner])winner=i-w
          const other=id[winner]
          if(other===parts.hair||other===parts.fly)continue
          rgb[i]=line;zMap[i]=clamp((128+z[winner]*2/density+.5)|0,1,255)
        }else{
          zMap[i]=clamp((128+z[i]*2/density+.5)|0,1,255)
          if(g>=parts.neck||g===parts.head||g===parts.fringe||g===parts.hair){
            for(let j=0;j<4;j++){
              const k=i+off[j],o=id[k]
              if(!o||g===o||o===parts.eye||o===parts.nose||o===parts.drop)continue
              const depth=z[k]-z[i]
              if(depth>5&&o!==parts.hair&&o!==parts.fly&&o!==parts.fringe){
                if(g===parts.head&&(o===parts.ornament||o===parts.pins))continue
                rgb[i]=o===parts.blade?soft:line
                break
              }
            }
          }
        }
        const x=i-y*w
        if(rowMin===w)rowMin=x
        rowMax=x
      }
      if(rowMax!==-1){
        if(rowMin<min)min=rowMin;if(rowMax>max)max=rowMax
        if(y<first)first=y;last=y
      }
    }
    return {box:[min,first,max-min+1,last-first+1],pixels,zMap,materialIds:id}
  }
}
