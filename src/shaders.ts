export const quadVert=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
export const groundVert=`
varying vec3 pos;
void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}
`
export const skyVert=`
uniform float skyFloor;
varying vec2 vUv;
void main(){
  vUv=vec2(uv.x,mix(skyFloor,1.,uv.y));
  gl_Position=vec4(vUv*2.-1.,0.,1.);
}
`
export const skyFrag=`
uniform sampler2D sky,moon,ocean;
uniform vec2 shift;
uniform float skySpan;
uniform float clockTime,dusk,redfront,storm;
varying vec2 vUv;
float rand(float n){return fract(sin(n*83.29)*2373.41);}
float lightning(float y,float phase){
  float v=y*17.+phase;
  return mix(rand(floor(v)),rand(floor(v)+1.),fract(v))-.5;
}
void main(){
  float panorama=(vUv.x-.5)*skySpan;
  vec2 uv=vec2(.5+panorama*.799+shift.x,.831-(1.-vUv.y)*2.11+shift.y+(1.-skySpan)*.21);
  uv.x+=.079*tanh((uv.x-.289)*12.4);
  vec3 c=texture2D(sky,uv).rgb;
  float d=length((uv-vec2(.289,.604))*vec2(2.66,1.));
  c+=vec3(.26,.127,.04)*exp(-d*4.);
  c=mix(c,vec3(.19,.11,.19),(1.-smoothstep(-.13,.32,uv.y))*.68);
  float lum=dot(c,vec3(.42,.43,.15));
  vec3 cold=mix(vec3(.029,.038,.118),vec3(.028,.29,.483),smoothstep(.12,.79,lum));
  cold+=vec3(.089,.355,.443)*smoothstep(.53,1.,lum);
  cold=mix(cold,vec3(.48,.025,.098)+cold*vec3(.9,.6,.69),redfront*.78*smoothstep(.17,.87,lum));
  float line=step(.67,rand(floor(uv.x*372.)+143.*floor(uv.y*290.)))*step(.5,lum)*step(uv.y,.41);
  cold+=vec3(.87,.157,.024)*line;
  float ridge=uv.x-.392+.26*(uv.y-.6)+lightning(uv.y,floor(clockTime*.15))* .055
               +lightning(uv.y*4.,2.)*.019+lightning(uv.y*15.,0.)*.008;
  cold+=storm*vec3(.18,.54,.92)*(1.+7.*exp(-abs(ridge)*532.))*smoothstep(.41,.60,uv.y);
  vec3 harbour=texture2D(moon,vec2(.5+panorama*.82+shift.x,1.02-(1.-vUv.y)*3.37)).rgb;
  harbour=harbour*vec3(.92,.97,1.08)+vec3(.014,.027,.053);
  harbour=mix(harbour,harbour.bgr*vec3(1.35,.42,.66)+vec3(.103,.012,.047),redfront*.82);
  cold=mix(cold,harbour,.77);
  cold+=redfront*vec3(.12,.008,.035)*exp(-d*4.);
  // The eclipse and the distant leviathan travel more slowly than the
  // skyline. Brightening the pupil in place keeps it at its real depth.
  vec2 farUV=vec2(.47+panorama*1.093+(shift.x+.169)*.31*skySpan,
                  .987-(1.-vUv.y)*1.85+(shift.y-.119)*.39+(1.-skySpan)*(.16-(1.-vUv.y)*.76));
  float swell=.5+.5*sin(1.39*clockTime);
  farUV.y+=.009*swell*smoothstep(.41,.62,farUV.x);
  vec3 sea=texture2D(ocean,farUV).rgb;
  float behind=smoothstep(.14,.9,farUV.y);
  sea*=vec3(1.19,1.28,1.38)+.12*behind;
  float eye=length((farUV-vec2(.652,.797))*vec2(2.9,1.));
  float halo=length((farUV-vec2(.283,.801))*vec2(2.97,1.));
  vec3 scar=mix(vec3(.1,.67,.89),vec3(1.,.146,.105),redfront);
  sea=mix(sea,sea.bgr*vec3(1.62,.58,.88)+vec3(.053,.003,.032),redfront*.89);
  sea+=scar*exp(-halo*4.6)*.42;
  sea+=vec3(1.,.36,.104)*(.62+.48*swell)*(exp(-eye*45.)+.39*exp(-eye*10.));
  sea+=storm*vec3(.155,.37,.61)*(.83+4.*exp(-abs(ridge)*443.))*behind;
  cold=mix(cold,sea,smoothstep(.4,.92,dusk)*.95);
  float mist=exp(-abs(uv.y-.48)*5.6);
  float streak=pow(max(0.,sin(uv.x*42.+vUv.y*9.+clockTime*.18)+.2),3.);
  c=mix(c*.87+vec3(.052,.017,.001)*streak*mist,cold,dusk);
  gl_FragColor=vec4(c,1.);
}
`
export const setVert=`
attribute vec3 paint;
attribute vec2 flags;
varying vec2 vUv;
varying vec3 tone;
varying vec2 vFlags;
varying vec3 wp;
void main(){
  vUv=uv;tone=paint;vFlags=flags;
  wp=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`
export const setFrag=`
uniform sampler2D panels,junk,fleet,quays,relays,wrecks,remnants;
uniform vec2 hero;
uniform vec3 districtLight;
uniform float truck;
uniform vec2 viewSize;
uniform vec2 focus;
uniform float clockTime,dusk,redfront,storm;
varying vec2 vUv;
varying vec3 tone;
varying vec2 vFlags;
varying vec3 wp;
void main(){
  float delta=hero.y-wp.z;
  bool track=vFlags.y>7.5;
  bool reflection=vFlags.y< -1.;
  float fade=1.-smoothstep(588.,872.,delta);
  if(track)fade*=smoothstep(262.,503.,delta);
  if(fade<.008)discard;
  vec2 uv=gl_FragCoord.xy/viewSize;
  vec3 c=tone;
  if(vFlags.x>4.5){
    vec2 cell=(floor(vUv*vec2(516.,516.))+.5)/vec2(516.);
    float wave=sin(floor(wp.z/2.3)*1.72+clockTime*3.95+wp.x*.033);
    if(reflection)cell.x+=.008*wave;
    vec4 art=vFlags.x<5.5?texture2D(quays,cell):vFlags.x<6.5?texture2D(relays,cell):
             vFlags.x<7.5?texture2D(wrecks,cell):texture2D(remnants,cell);
    if(art.a<.61)discard;
    c=art.rgb*vec3(.84,.86,.96)+vec3(.022,.014,.046);
    float hot=smoothstep(.64,.94,max(art.r,art.b))*smoothstep(.19,.65,art.g);
    c+=art.rgb*hot*(.45+.24*dusk);
    if(vFlags.x>6.5){
      // Rust rims in the sunset. Salvage lights stay legible at night.
      float glint=smoothstep(.24,.7,max(art.r,art.b))*(1.-dusk);
      c+=art.rgb*vec3(.37,.159,.047)*glint;
      c+=art.rgb*vec3(.14,.33,.41)*dusk;
    }
    if(reflection){
      float v=fract(vUv.y*2.);
      fade*=.49*(1.-smoothstep(.0,.77,v))*(.68+.32*wave);
      c*=vec3(.84,.79,1.);
    }
  }
  else if(vFlags.x>.5 && vFlags.x<1.5)c*=texture2D(panels,vUv).rgb;
  else if(vFlags.x>3.5){
    float grit=fract(sin(dot(floor(wp.xz*.31),vec2(9.6,33.67)))*761.84);
    float lane=abs(mod(wp.z+669.+752.,1504.)-752.);
    c=vec3(.047,.049,.101)+vec3(.092,.073,.070)*grit;
    c+=vec3(.19,.085,.03)*step(58.,lane)*step(lane,63.);
    c+=vec3(.11,.117,.18)*step(lane,4.)*step(79.,mod(wp.x+33.,165.));
    float x=wp.x-truck;
    float headlight=min(abs(x-122.),min(abs(x+267.),abs(x+751.)));
    c+=vec3(.47,.149,.015)*exp(-headlight*.036)*(.56+.7*grit);
  }
  else if(vFlags.x>2.5){
    vec4 trim=texture2D(fleet,(floor(vUv*vec2(656.,732.))+.5)/vec2(656.,732.));
    if(trim.a<.51)discard;
    c=trim.rgb*vec3(.77,.81,.93);
    if(trim.r>.86&&trim.g>.53)c+=vec3(.56,.165,.012);
  }
  else if(vFlags.x>1.5){
    vec4 m=texture2D(junk,(floor(vUv*vec2(935.,624.))+.5)/vec2(935.,624.));
    if(m.a<.53)discard;
    c*=m.rgb*vec3(.81,.86,.96);
    c+=vec3(.035,.011,.048);
  }
  float depth=smoothstep(380.,1240.,delta);
  vec3 fog=mix(vec3(.59,.258,.226),vec3(.075,.16,.32)+redfront*vec3(.28,-.09,-.09),dusk);
  float glow=track?vFlags.y-8.:vFlags.y;
  if(glow>0.)c*=1.+glow*(.55+.22*sin(clockTime*4.));
  else{
    c*=mix(vec3(1.),vec3(.52+redfront*.29,.69-redfront*.16,.94),dusk);
    c+=dusk*vec3(.03,.02,.072)*depth+storm*c*vec3(.21,.36,.55);
    c+=.051*districtLight*vec3(.81,.74,.94);
  }
  c=mix(c,fog,depth*.75);
  if(delta<24. && wp.y>2.5){
    float near=smoothstep(-24.,38.,-delta);
    float veil=smoothstep(.105,.263,length((uv-focus)*vec2(1.66,1.)));
    fade*=mix(1.,(.18+.82*veil),near);
    fade*=1.-.79*near*smoothstep(.03,.48,uv.y);
    fade*=1.-.81*smoothstep(370.,610.,-delta);
  }
  if(fade<.023)discard;
  gl_FragColor=vec4(c,fade);
}
`
export const shadowVert=`
attribute vec4 rect;
attribute vec2 opacity;
varying vec2 vUv;
varying float power;
void main(){
 vUv=position.xy*2.;
 vec2 p=rect.xy+position.xy*rect.zw;
 p.x+=position.y*opacity.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.6,p.y,1.);
 power=opacity.x;
}
`
export const shadowFrag=`
varying vec2 vUv;
varying float power;
void main(){
 float d=dot(vUv,vUv);
 if(d>1.) discard;
 gl_FragColor=vec4(.013,.01,.045,power*(1.-smoothstep(.05,1.,d)));
}
`
export const unitVert=`
attribute vec4 placement,frame,params,region;
uniform vec4 sheet;
varying vec4 bounds;
varying vec2 vUv,vLocal;
varying vec4 data;
varying float hero;
void main(){
  vec4 view=viewMatrix*vec4(placement.x,0.,placement.y,1.);
  view.y+=placement.z*(params.w<0.?-.53:1.);
  vec2 b=(region.xy+uv*max(vec2(1.),region.zw-region.xy))/sheet.z;
  vec2 face=frame.w>.5?vec2(frame.z<0.?1.-uv.x:uv.x,uv.y):b;
  vec2 sprite=vec2(frame.z<0.?1.-face.x:face.x,face.y);
  vec2 local=(frame.w>.5?b:sprite)-vec2(.5,sheet.w);
  if(params.w<0.){
    local.y*=-.64;
    view.z-=local.y*placement.w*1.64-1.4;
  }
  view.xy+=local*placement.w;
  vUv=(frame.xy+face*sheet.z)/sheet.xy;
  bounds=(frame.xyxy+region)/sheet.xyxy;
  if(frame.w>.5)bounds.w=b.y;
  vLocal=sprite;
  hero=frame.w;
  data=params;
  gl_Position=projectionMatrix*view;
  // The foreground facades fade rather than cutting holes through the actors.
  gl_Position.z-=.007*gl_Position.w;
}
`
export const unitFrag=`
uniform sampler2D units,playerMap;
uniform highp sampler2DArray trails;
uniform vec4 actorRect,sheet;
varying vec4 bounds;
uniform float clockTime,blink;
uniform vec3 districtLight;
uniform vec3 impactLight;
varying vec2 vUv,vLocal;
varying vec4 data;
varying float hero;
// The alpha byte stores camera-space depth. Filtering it as coverage
// makes a far blade disappear and turns the outer transparent texels
// into black fringes. Resolve native material samples before the flash.
vec4 rinSample(vec2 p, vec2 span){
  if(span.x*float(textureSize(playerMap,0).x)<1.27)return texture2D(playerMap,p);
  vec2 q=.26*span;
  vec4 a=texture2D(playerMap,p-q);
  vec4 b=texture2D(playerMap,p+q);
  vec4 c=texture2D(playerMap,p+vec2(q.x,-q.y));
  vec4 d=texture2D(playerMap,p+vec2(-q.x,q.y));
  vec4 covered=step(vec4(.001),vec4(a.a,b.a,c.a,d.a));
  float n=dot(covered,vec4(1.));
  return vec4((a.rgb+b.rgb+c.rgb+d.rgb)/max(1.,n),step(1.5,n));
}
void main(){
 vec2 uv=vUv;
 vec2 span=fwidth(vLocal);
 if(data.w<0.)uv.x+=.00059*sin(floor(gl_FragCoord.y/2.)*4.94+clockTime*7.9);
 bool inside=all(greaterThanEqual(uv,bounds.xy))&&all(lessThan(uv,bounds.zw));
 if(!inside&&hero<.5)discard;
 vec4 col;
 if(hero>.5){
   if(hero<1.5){
     col=rinSample(vec2(vLocal.x,1.-vLocal.y),span);
   }else{
     float code=texture(trails,vec3(vLocal.x,1.-vLocal.y,hero-2.)).r;
     float accent=step(.999,code);
     col=vec4(accent,(1.-accent)*max(0.,code-1./255.),0.,code);
   }
   col.a=step(.001,col.a);
 }else col=texture2D(units,uv);
 if(col.a<.5)discard;
 float pixel=1./float(textureSize(playerMap,0).x);
 float opacity=data.w;
 if(data.w<0.){
   float groundY=hero>.5?bounds.w:vLocal.y;
   if(groundY<sheet.w)discard;
   opacity=-data.w*(1.-smoothstep(sheet.w,sheet.w+.38,groundY))*(.75+.20*cos(floor(gl_FragCoord.y)*3.31+clockTime*8.3));
   col.rgb=mix(col.rgb*.67,vec3(.025,.035,.089),.28);
 } else {
   if(data.z>0.&&data.y>-.9&&fract(gl_FragCoord.x*.431+gl_FragCoord.y*.671)>1.-data.z)discard;
   col.rgb*=hero>.5?vec3(.972,.976,.996):vec3(1.09,1.038,1.04);
   if(data.y>0.)col.rgb=mix(col.rgb,vec3(1.,.09,.023),data.y);
   if(data.y< -2.2){
     vec3 mist=mix(vec3(.54,.4,.72),vec3(.87,.86,1.),smoothstep(.18,.83,col.g));
     col.rgb=mix(mist,vec3(1.,.6,.63),step(.23,col.r-col.g));
   }else if(data.y<-.9){
     col.rgb=mix(mix(vec3(.55,.014,.138),vec3(.86,.951,1.),-data.y-1.),vec3(1.,.76,.67),step(.72,col.r));
   }
   else if(data.y<0.)col.rgb=mix(col.rgb,vec3(.2,.96,1.),-data.y);
   // A white flash must keep a dark plate edge and a readable core
   // when several targets overlap in the same hit-stop.
   float albedo=dot(col.rgb,vec3(.27,.61,.12));
   if(data.x<0.){
     // Keep a narrow light-facing outline and the mechanism's bright openings.
     vec2 dx=vec2(1.,0.)/vec2(textureSize(units,0)),dy=vec2(0.,1.)/vec2(textureSize(units,0));
     float lip=1.-step(.5,min(texture2D(units,uv-dx).a,texture2D(units,uv+dy).a));
     vec3 ink=mix(vec3(.062,.016,.092),vec3(.81,.027,.123),smoothstep(.18,.41,albedo));
     ink=mix(ink,vec3(1.,.91,.73),max(lip,smoothstep(.52,.77,albedo)));
     col.rgb=mix(col.rgb,ink,sqrt(-data.x));
   }else{
     float lift=hero>.5?data.x:data.x*mix(.27,1.,smoothstep(.06,.53,albedo));
     col.rgb=mix(col.rgb,vec3(1.,.96,.86),lift);
   }
   if(hero>.5&&hero<1.5){
     vec2 st=vec2(vLocal.x,1.-vLocal.y);
     float rim=1.-step(.001,min(texture2D(playerMap,st-vec2(0.,pixel)).a,texture2D(playerMap,st-vec2(pixel,0.)).a));
     // Let street colour and the dash pulse catch the outline. The
     // near-white face and hair retain their separate cel ramps.
     float paper=smoothstep(.54,.86,min(col.b,col.g));
     col.rgb+=vec3(.014,.01,.015)*(1.-paper)+blink*vec3(.21,.05,.081)*(1.-paper);
     col.rgb+=rim*(.058+.11*districtLight)+impactLight*(.013*(1.-paper)+.19*rim);
   }
   // Draw a contact silhouette only where a nearer enemy actually occludes Rin.
   if(hero<-.5){
     vec2 local=(gl_FragCoord.xy-actorRect.xy)/actorRect.zw+vec2(.5,sheet.w);
     if(all(greaterThanEqual(local,vec2(0.)))&&all(lessThan(local,vec2(1.)))){
       vec2 src=vec2(local.x,1.-local.y);
       vec4 under=rinSample(src,vec2(1.)/actorRect.zw);
       if(under.a>.001){
         vec2 px=vec2(pixel,0.),py=vec2(0.,pixel);
         float edge=step(.001,min(min(texture2D(playerMap,src+px).a,texture2D(playerMap,src-px).a),
                        min(texture2D(playerMap,src+py).a,texture2D(playerMap,src-py).a)));
         // Keep the hair, flower and skin distinguishable through the nearer
         // body. An ink contour separates them from both ice and orange steel.
         vec3 ink=vec3(.031,.024,.071);
         vec3 shade=mix(ink,under.rgb*vec3(1.03,1.,1.04)+vec3(.018,.013,.024),edge);
         col.rgb=mix(shade,col.rgb,edge*.095);
       }else{
         vec2 px=vec2(1.7*pixel,0.),py=vec2(0.,1.7*pixel);
         float rim=max(max(texture2D(playerMap,src+px).a,texture2D(playerMap,src-px).a),
                       max(texture2D(playerMap,src+py).a,texture2D(playerMap,src-py).a));
         if(rim>.001)col.rgb*=.54;
       }
     }
   }
 }
 gl_FragColor=vec4(col.rgb,opacity);
}
`
export const blurFrag=`
uniform sampler2D inputMap;
uniform vec2 axis;
uniform float threshold;
varying vec2 vUv;
vec3 sampleLight(vec2 uv){
 vec3 color=texture2D(inputMap,uv).rgb;
 if(threshold<.5)return color;
 float bright=max(max(color.r,color.g),color.b);
 return color*smoothstep(.62,.99,bright);
}
void main(){
 vec3 outC=sampleLight(vUv)*.227;
 outC+=(sampleLight(vUv-axis*1.38)+sampleLight(vUv+axis*1.38))*.316;
 outC+=(sampleLight(vUv-axis*3.23)+sampleLight(vUv+axis*3.23))*.0705;
 gl_FragColor=vec4(outC,1.);
}
`
export const compositeFrag=`
uniform sampler2D imageMap,bloom;
uniform float hurt,blast,fade,clockTime,dusk,redfront,storm;
uniform vec2 stepUV,focus;
varying vec2 vUv;
void main(){
 vec2 uv=vUv;
 vec3 base=texture2D(imageMap,uv).rgb;
 float coc=smoothstep(.31,.54,abs(uv.y-focus.y))*1.25+1.8*smoothstep(.82,1.,1.-uv.y);
 if(coc>.16){
  vec2 d=stepUV*coc;
  vec3 soft=texture2D(imageMap,uv+d).rgb+texture2D(imageMap,uv-d).rgb;
  soft+=texture2D(imageMap,uv+vec2(d.x,-d.y)).rgb+texture2D(imageMap,uv+vec2(-d.x,d.y)).rgb;
  base=mix(base,soft*.25,min(.66,coc*.45));
 }
 vec3 shine=texture2D(bloom,uv).rgb;
 vec2 dist=(uv-focus)*vec2(1.62,1.);
 float guard=smoothstep(.02,.143,length(dist));
 vec3 color=base+shine*vec3(.29,.30,.38)*(.28+.72*guard);
 float v=length((uv-.5)*vec2(1.31,1.17));
 color=(color-.38)*1.083+.38;
 color*=1.-.57*smoothstep(.42,.85,v);
 color+=vec3(.038,.02,.061)*smoothstep(.52,.8,v);
 color+=vec3(.82,.009,.051)*smoothstep(.24,.82,v)*hurt;
 color+=vec3(.108,.002,.016)*redfront*smoothstep(.45,.82,v)*(.65+.35*sin(clockTime*5.));
 color+=vec3(.008,.027,.057)*storm*dusk;
 color+=vec3(.49,.89,1.)*blast;
 color*=1.-fade;
 gl_FragColor=vec4(color,1.);
}
`

