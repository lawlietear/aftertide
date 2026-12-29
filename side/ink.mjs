// Integer coverage, one sample per native pixel. The outer contour is added
// once, after clipping each cel's shadow and light to its own silhouette.
export const rgb=s=>parseInt(s.slice(0,2),16)|parseInt(s.slice(2,4),16)<<8|parseInt(s.slice(4,6),16)<<16|0xff000000
export const mix=(a,b,t)=>a+(b-a)*t
export const clamp=(t,lo=0,hi=1)=>Math.max(lo,Math.min(hi,t))
export const smooth=t=>(t=clamp(t),t*t*(3-2*t))
export const rad=Math.PI/180
export const add=([x,y],u,v)=>[x+u,y+v]
export const step=([x,y],u,v,t=0)=>[x+u*Math.cos(t)-v*Math.sin(t),y+u*Math.sin(t)+v*Math.cos(t)]
export const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
export const unit=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],k=Math.hypot(x,y)||1;return [x/k,y/k]}
export const norm=(a,b)=>{const [x,y]=unit(a,b);return [-y,x]}
export const shift=([x,y],[u,v],k)=>[x+u*k,y+v*k]
export const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function curve(a,b,c,n=8){
  const pts=[a]
  for(let i=1;i<n;i++){
    const t=i/n,r=1-t
    pts.push([r*r*a[0]+2*r*t*b[0]+t*t*c[0],r*r*a[1]+2*r*t*b[1]+t*t*c[1]])
  }
  pts.push(c)
  return pts
}
// Contour ribbon with width measured perpendicular to a moving centreline.
export function ribbon(spine,widths,start=-1,end=1){
  const a=[],b=[]
  for(let i=0;i<spine.length;i++){
    const p=spine[i],n=norm(spine[i?i-1:0],spine[Math.min(spine.length-1,i+1)])
    a.push(shift(p,n,widths[i]*start))
    b.push(shift(p,n,widths[i]*end))
  }
  return a.concat(b.reverse())
}
export class Ink {
  constructor(w,h,cx,base){
    this.w=w;this.h=h;this.cx=cx;this.base=base
    this.data=new Uint32Array(w*h)
    this.clip=new Int16Array(w*h)
    this.hits=new Float64Array(180)
    this.clear()
  }
  clear(){
    this.data.fill(0)
    this.clip.fill(0)
    this.id=0
    this.left=this.w;this.right=0;this.top=this.h;this.bottom=0
  }
  // Y points up. No interpolation or blurred PNG scaling at any zoom level.
  fill(c,points,keep=false){
    const {w,h,cx,base,data,hits,clip}=this
    let lo=Infinity,hi=-Infinity
    for(const p of points){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1])}
    const min=Math.max(0,Math.ceil(base-hi-.5)),max=Math.min(h,Math.ceil(base-lo-.5))
    const id=keep?this.id:++this.id
    this.top=Math.min(this.top,min);this.bottom=Math.max(this.bottom,max)
    for(let j=min;j<max;j++){
      const y=base-j-.5
      let count=0
      for(let i=0,p=points.at(-1);i<points.length;i++){
        const q=points[i]
        if((p[1]<y)!==(q[1]<y)){
          const x=p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1])
          let k=count++
          while(k&&hits[k-1]>x){hits[k]=hits[k-1];k--}
          hits[k]=x
        }
        p=q
      }
      for(let i=0;i<count;i+=2){
        const l=Math.max(0,Math.ceil(cx+hits[i]-.5)),r=Math.min(w,Math.ceil(cx+hits[i+1]-.5))
        if(l>=r)continue
        this.left=Math.min(this.left,l);this.right=Math.max(this.right,r)
        const a=j*w+l,b=j*w+r
        if(keep){
          for(let p=a;p<b;p++)if(clip[p]===id)data[p]=c
        }else if(this.luminous&&c&&(c>>>24)<255){
          const alpha=c>>>24
          for(let p=a;p<b;p++){
            const col=data[p]
            if(!col){data[p]=c;continue}
            // Straight-alpha over prevents a fading glint from erasing
            // the white core of the steel it is crossing.
            const back=(255-alpha)*(col>>>24)/255,opacity=back+alpha
            const q=alpha/opacity,r=1-q
            data[p]=Math.round((c&255)*q+(col&255)*r)|
              Math.round((c>>8&255)*q+(col>>8&255)*r)<<8|
              Math.round((c>>16&255)*q+(col>>16&255)*r)<<16|Math.round(opacity)<<24
          }
        }else{
          data.fill(c,a,b);clip.fill(id,a,b)
        }
      }
    }
  }
  shade(c,pts){this.fill(c,pts,true)}
  dot(c,[x,y],rx,ry=rx,keep=false){
    const pts=[]
    for(let j=0;j<16;j++)pts.push([x+rx*Math.cos(j*Math.PI/8),y+ry*Math.sin(j*Math.PI/8)])
    this.fill(c,pts,keep)
  }
  line(c,a,b,w=1){this.fill(c,ribbon([a,b],[w/2,w/2]))}
  stamp(tile,where){
    const x=Math.round(this.cx+where[0])+tile.x,y=Math.round(this.base-where[1])+tile.y
    this.left=Math.min(this.left,x);this.right=Math.max(this.right,x+tile.w)
    this.top=Math.min(this.top,y);this.bottom=Math.max(this.bottom,y+tile.h)
    for(let j=0;j<tile.h;j++){
      let at=x+(y+j)*this.w
      for(let i=0;i<tile.w;i++,at++){
        const col=tile.paint[j*tile.w+i]
        if(col)this.data[at]=col
      }
    }
  }
  // One contour for the *union* of overlapping anatomical pieces. This
  // avoids internal lines or pinholes when an elbow or knee folds tightly.
  group(col,fn){
    const {left,right,top,bottom,w,h,clip,data}=this
    const mark=this.id+1
    this.left=w;this.right=0;this.top=h;this.bottom=0
    fn()
    const l=Math.max(1,this.left-1),r=Math.min(w-1,this.right+1)
    for(let y=Math.max(1,this.top-1);y<Math.min(h-1,this.bottom+1);y++){
      const end=y*w+r
      for(let i=y*w+l;i<end;i++)
        if(clip[i]<mark&&(clip[i-1]>=mark||clip[i+1]>=mark||clip[i-w]>=mark||clip[i+w]>=mark||
          (clip[i-w-1]>=mark&&clip[i+w-1]>=mark)||(clip[i-w+1]>=mark&&clip[i+w+1]>=mark)))data[i]=col
    }
    this.left=Math.min(left,l);this.right=Math.max(right,r)
    this.top=Math.min(top,this.top-1);this.bottom=Math.max(bottom,this.bottom+1)
  }
}
