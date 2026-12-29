// Surface check on live triangle groups. Contacts at an exact seam and
// coplanar edges are ignored. This does not test fully enclosed volumes.
import {colors,parts} from '../rig/rin/geometry.mjs'
const block=16
const pool=Array.from({length:12000},()=>({l:0,r:0,t:0,b:0,a:0,z:0,p:null,q:null,r0:null}))
const boxes=Array.from({length:1200},()=>({l:0,r:0,t:0,b:0,a:0,z:0,u:0,v:0}))
const labels={}
for(const [key,i] of Object.entries(parts)){
 labels[i]=key
 if(i>=20&&i<32)labels[i+1]=key+'B'
}
function shapes(mesh){
 const groups=Array.from({length:35},()=>[])
 const {nodes,faces}=mesh
 let i=0,n=0
 for(let k=0;k<faces.length;){
   const id=faces[k+4]
   if(id<8||id>=34){k+=5;continue}
   const f=boxes[n++]
   f.u=i;groups[id].push(f)
   f.l=f.t=f.a=Infinity;f.r=f.b=f.z=-Infinity
   while(faces[k+4]===id&&i-f.u<block){
     const a=nodes[faces[k]],b=nodes[faces[k+1]],c=nodes[faces[k+2]],h=pool[i++]
     h.id=id;h.p=a;h.q=b;h.r0=c;h.rgb=faces[k+3]
     h.l=Math.min(a[0],b[0],c[0]);h.r=Math.max(a[0],b[0],c[0])
     h.t=Math.min(a[1],b[1],c[1]);h.b=Math.max(a[1],b[1],c[1])
     h.a=Math.min(a[2],b[2],c[2]);h.z=Math.max(a[2],b[2],c[2])
     f.l=Math.min(f.l,h.l);f.r=Math.max(f.r,h.r);f.t=Math.min(f.t,h.t);f.b=Math.max(f.b,h.b)
     f.a=Math.min(f.a,h.a);f.z=Math.max(f.z,h.z)
     k+=5
   }
   f.v=i
 }
 return groups
}
const test=(e,f)=>e.l<f.r&&e.r>f.l&&e.t<f.b&&e.b>f.t&&e.a<f.z&&e.z>f.a
function line(p,q,t){
 const a=t.p,b=t.q,c=t.r0
 const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2]
 const rx=c[0]-a[0],ry=c[1]-a[1],rz=c[2]-a[2]
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2]
 const u=y*rz-z*ry,v=z*rx-x*rz,w=x*ry-y*rx
 const d=ux*u+uy*v+uz*w
 if(Math.abs(d)<1e-7)return
 const dx=p[0]-a[0],dy=p[1]-a[1],dz=p[2]-a[2],s=(dx*u+dy*v+dz*w)/d
 if(s<=0||s>=1)return
 const h=dy*uz-dz*uy,j=dz*ux-dx*uz,k=dx*uy-dy*ux,r=(x*h+y*j+z*k)/d
 if(r<=0||s+r>=1)return
 const f=(rx*h+ry*j+rz*k)/d
 if(f>.0001&&f<.9999)return [p[0]+f*x,p[1]+f*y,p[2]+f*z]
}
const trace=(a,b)=>line(a.p,a.q,b)||line(a.q,a.r0,b)||line(a.r0,a.p,b)
function between(a,b){
 for(const u of a)for(const v of b){
   if(!test(u,v))continue
   for(let i=u.u;i<u.v;i++){
     const x=pool[i]
     if(!test(x,v))continue
     for(let j=v.u;j<v.v;j++){
       const y=pool[j]
       if(!test(x,y))continue
       const overlap=trace(x,y)||trace(y,x)
       if(overlap){
         // The shorts sit inside the waistband and around both hips.
         if((y.id===28||y.id===29)&&y.rgb===colors.shade&&
           (x.id===14||x.id===11||x.id===12||x.id===13||x.id===28))continue
         if(x.id===28&&x.rgb===colors.shade&&y.id===29)continue
         return overlap
       }
     }
   }
 }
}
// Test exposed skin and the moving garment surfaces. The dark lining
// closes at the seat. It is not a separate opaque obstacle to the legs.
const lower=[28,29,30,31],fore=[20,21,24,25,26,27,32,33]
const tests=[]
for(const i of [...fore,22,23])for(const j of [8,9])tests.push([i,j])
for(const i of lower)for(const j of [11,12,13,22,23,...fore])tests.push([j,i])
for(const i of fore)for(const j of [11,12,13])tests.push([i,j])
for(const i of [28,30])for(const j of [29,31])tests.push([i,j])
for(const i of [...fore,22,23,8,9])for(const j of [14,15])tests.push([i,j])
for(const i of [8,9])for(const j of [11,12,13,...lower])tests.push([i,j])
for(const i of [20,22,24,26])for(const j of [21,23,25,27])tests.push([i,j])
for(const j of lower)tests.push([14,j])
export function intersect(mesh){
 const groups=shapes(mesh),collisions=[]
 for(const [a,c] of tests){
    const pos=between(groups[a],groups[c])
    if(pos)collisions.push([labels[a]+'/'+labels[c],pos])
 }
 return collisions
}
