uniform sampler2D road,surface;
uniform sampler2D sky,ocean;
uniform vec2 shift;
uniform vec2 hero;
uniform vec2 viewSize;
uniform float sunX,skySpan;
uniform float clockTime,dusk,redfront,storm;
uniform vec4 lights[10];
uniform vec3 hues[10];
uniform vec3 districtLight;
uniform vec4 feet[9];
uniform float rush;
uniform vec2 motion;
uniform float zoneIds[9];
uniform vec2 zoneCentre;
varying vec3 pos;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float smoothNoise(vec2 v){
  vec2 cell=floor(v),f=fract(v);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),mix(hash(cell+vec2(0,1)),hash(cell+vec2(1,1)),f.x),f.y);
}
float painted(vec2 p,float y,float w){
  return 1.-smoothstep(w,w+1.1,abs(p.y-y));
}
void main(){
  float delta=hero.y-pos.z;
  if(delta>832.)discard;
  vec2 p=floor(pos.xz/1.83)*1.83;
  vec2 local=mod(p+vec2(1008.,752.),vec2(2016.,1504.))-vec2(1008.,752.);
  vec2 id=clamp(floor(p/vec2(2016.,1504.)+.5)-zoneCentre+1.,0.,2.);
  float style=zoneIds[int(id.x+id.y*3.)];
  float sector=1.-smoothstep(.68,1.,max(abs(local.x)/1008.,abs(local.y)/752.));
  vec2 sc=gl_FragCoord.xy/viewSize;
  vec2 uv=vec2(p.x,-p.y)/1140.+.5;
  vec3 tile=texture2D(road,uv).rgb;
  // Four different materials converge on the same asphalt crossroads.
  bool orchard=style==3.||style==4.;
  bool sea=style==7.||style==1.;
  bool brick=style==2.||style==5.;
  vec2 atlasOffset=orchard?vec2(.0,.5):sea?vec2(.5,0.):brick?vec2(.0):vec2(.5);
  vec2 flowUV=vec2(p.x,-p.y)/(orchard?667.:sea?917.:brick?527.:886.);
  if(sea)flowUV.x+=.008*sin(p.y*.027+clockTime*.85);
  vec2 face=.5-abs(fract(flowUV*.5+.25)-.5);
  vec3 mat=texture2D(surface,atlasOffset+.004+face*.984).rgb;
  float special=sector*step(.5,style);
  if(sea)special*=smoothstep(91.,378.,abs(local.x)+abs(local.y)*.59);
  tile=mix(tile,mat*(orchard?1.17:brick?1.22:sea?1.18:1.),special);
  float textureN=tile.b;
  float fine=hash(p*.2);
  float rust=smoothNoise(p*.038)*.72+fine*.28;
  float wear=smoothstep(.21,.67,rust+textureN*.21);
  float edge=abs(local.y);
  float seam=abs(mod(p.x+117.,746.)-373.);
  float crack=step(seam,6.);
  float band=step(abs(mod(p.y+77.,156.)-78.),1.2);
  vec3 base=tile*vec3(.70,.79,.98)+vec3(.025,.014,.031);
  float lanes=painted(vec2(p.x,edge),187.,4.5)*step(89.,mod(p.x+3.,227.));
  float rim=painted(vec2(p.x,edge),445.,7.)*.88;
  float center=painted(vec2(p.x,edge),10.,3.3);
  float caution=step(466.,edge)*step(edge,515.)*step(.51,fract((p.x+p.y*.7)/55.));
  float shade=1.-.21*smoothstep(339.,650.,edge);
  float border=1.-smoothstep(424.,744.,edge);
  float side=abs(local.x);
  float crossing=smoothstep(165.,243.,side);
  float plain=1.-smoothstep(.0,.83,style);
  float mainRoad=max(plain,step(7.5,style));
  float asphalt=mix(1.,mainRoad,sector)*border;
  lanes*=crossing*asphalt;
  rim*=asphalt*crossing;
  center*=asphalt*crossing;
  caution*=asphalt*crossing;
  base=mix(base,vec3(.53,.53,.48),wear*lanes*.63);
  base=mix(base,vec3(.71,.46,.22),(.55*center+rim+.74*caution)*wear);
  // Faded directional road paint in the emergency lanes.
  float x=mod(p.x+330.,1160.)-580.,y=abs(edge-321.);
  float arrow=step(-115.,x)*step(x,20.)*step(y,10.)+
    step(abs(x-30.+y*1.21),13.)*step(y,43.);
  base=mix(base,vec3(.66,.59,.47),min(arrow,1.)*wear*.5*asphalt);
  // Uninterrupted cross streets, storm drains and distinct district paving.
  vec2 cell=abs(fract((p+vec2(57.,0.))/vec2(103.,79.))-.5);
  float tileLine=1.-smoothstep(.473,.50,max(cell.x,cell.y));
  float stone=special*(sea?.11:orchard?.0:.22);
  base=mix(base,vec3(.116,.119,.179)+tile*.414+districtLight*(.018+.072*smoothNoise(floor(p/vec2(103.,79.)))),stone*.85);
  base*=1.-stone*.34*(1.-tileLine);
  float curbs=step(189.,side)*step(side,194.)*step(90.,edge)*step(21.,mod(p.y,93.));
  float drain=step(abs(edge-361.),9.)*step(143.,side);
  base=mix(base,vec3(.451,.476,.467),curbs*wear*.51);
  base=mix(base,vec3(.031,.043,.082)+.093*step(6.,mod(p.x,11.)),drain*.92);
  float city=step(1.5,style)*step(style,2.5)+step(5.5,style)*step(style,6.5);
  float stripes=step(abs(edge-284.),53.)*step(side,155.)*step(15.,mod(local.x,34.));
  base=mix(base,vec3(.71,.615,.54),stripes*wear*city*sector*.59);
  float line=1.-smoothstep(2.8,5.8,abs(length(local)-142.));
  float pad=step(7.51,style)*sector;
  float landing=step(abs(side-44.),12.)*step(edge,68.)+step(edge,9.)*step(side,53.);
  base=mix(base,vec3(.66,.526,.38),clamp(line+landing,0.,1.)*wear*pad*.7);
  float rails=step(4.51,style)*step(style,5.49)*sector;
  float track=abs(abs(edge-243.)-41.);
  base*=1.-.54*rails*step(track,16.);
  base+=rails*step(track,4.)*vec3(.235,.187,.188);
  float beacon=step(3.,mod(p.y,45.))*step(side,12.)*step(167.,edge)*step(edge,475.);
  base+=beacon*districtLight*.062;
  base=mix(base,base*vec3(.62,.77,.95),.68*(1.-border));
  float joining=1.-special;
  base*=1.-(crack*.56+band*.146)*joining;
  base+=vec3(.137,.127,.16)*step(abs(seam-7.),1.3)*joining;
  base+=vec3(.18,.18,.20)*step(seam,2.2)*step(7.,mod(p.y,17.))*joining;
  float water=smoothstep(.38,.61,.53*smoothNoise(p*vec2(.008,.018))+.23*smoothNoise(p*.043)+textureN*.42);
  if(sea)water=mix(water,1.,special);
  if(orchard)water*=1.-.76*special;
  // Leaking salt and iron stain the low side of each road. Keep the
  // walking corridor quieter than the pavement near the barricades.
  float wash=smoothstep(.48,.73,rust*.6+textureN*.37+edge*.00083);
  base=mix(base,base*vec3(1.31,.817,.67)+vec3(.112,.041,.003),wash*.61*(1.-water));
  float rip=hash(floor(p*vec2(.055,.44))+floor(clockTime*7.)*.17);
  float flow=smoothNoise(vec2(p.x*.018,p.y*.27-clockTime*1.4));
  float drift=(rip+flow-1.)*(.025+water*.12);
  float axis=sc.x-sunX+drift;
  vec3 warm=mix(vec3(1.,.33,.10),mix(vec3(.085,.66,.97),vec3(1.,.055,.132),redfront),dusk);
  vec3 skylight=texture2D(sky,vec2(.288+axis*.87,clamp(.58-sc.y*.46+drift,.0,.75))).rgb;
  vec3 c=base*shade*.83*mix(vec3(1.),vec3(.48,.69,.93)+vec3(.21,.36,.39)*storm,dusk);
  skylight=mix(skylight,warm*skylight.r*.66,dusk);
  if(dusk>.4){
    vec2 skyUV=vec2(.47+((sc.x-.5)*1.093+(shift.x+.169)*.31)*skySpan+drift*.4,
                    .79-.38*sc.y+drift);
    vec3 echo=texture2D(ocean,skyUV).rgb;
    echo=mix(echo,echo.bgr*vec3(1.49,.42,.79),redfront*.89);
    skylight=mix(skylight,echo*1.17,smoothstep(.4,.85,dusk)*water);
  }
  c+=mix(vec3(.096,.062,.044),skylight*.42,.52)*(.38+.62*sc.y)*(.61+water*.56);
  c+=warm*(.49*exp(-abs(axis)*20.)+.138*exp(-abs(axis)*6.))*(.18+.8*water)*(rip*.54+flow*.76)*(.66+sc.y*.47);
  c+=mix(vec3(.9,.57,.31),warm,dusk)*step(.897,rip)*step(.44,water)*exp(-abs(axis)*31.)*.47;
  c+=vec3(.05,.17,.44)*exp(-abs(axis-.31)*13.)*dusk*(.47+water+storm)*flow;
  c+=vec3(.37,.016,.084)*dusk*(.3+.7*water)*flow*exp(-abs(axis+.37)*12.);
  c*=1.-smoothstep(.4,.74,abs(sc.x-.5))*.21;
  // Low pools of moving, coloured light. Heroes and weapons have independent irradiance.
  vec2 radius=(p-hero)*vec2(.87,1.03);
  float lamp=exp(-dot(radius,radius)/22130.);
  // Soften the sharpest asphalt reflection behind the raised blade.
  float matte=exp(-dot(radius+vec2(0.,83.),radius+vec2(0.,83.))/33890.);
  float runway=exp(-dot(radius,radius)/106800.);
  c=mix(c,vec3(.063,.076,.136),matte*.32+runway*.075);
  c+=vec3(.082,.171,.226)*lamp*(.72+textureN);
  for(int j=0;j<10;j++){
    vec2 dist=p-lights[j].xy;
    float radiusL=max(lights[j].z,1.);
    float spec=1.-smoothstep(0.,radiusL,length(dist));
    float streak=exp((-abs(dist.x+drift*191.)*8.-abs(dist.y)*.77)/radiusL);
    c+=hues[j]*lights[j].w*(spec*spec*.48+streak*water*.49)*(.54+textureN)*(1.-.39*matte-.24*runway);
  }
  float ambient=.0,shadeTrail=.0;
  for(int i=0;i<9;i++){
    if(feet[i].w<.5)break;
    vec2 distanceL=p-feet[i].xy;
    float castDistance=abs(distanceL.x-distanceL.y*.54);
    float shadowEdge=feet[i].z+feet[i].w*.62;
    shadeTrail+=step(0.,distanceL.y)*(1.-smoothstep(shadowEdge-13.,shadowEdge+37.,castDistance))*(1.-smoothstep(35.,256.,distanceL.y));
    distanceL.x=max(abs(distanceL.x)-feet[i].z,0.);
    distanceL.y*=1.28;
    float core=1.-smoothstep(0.,max(1.,feet[i].w),length(distanceL));
    ambient+=core;
  }
  c*=1.-min(.77,ambient*.69+shadeTrail*(.29-.16*dusk));
  c*=1.-.32*matte;
  // Keep highlight detail in the reflections when the entire pack is cut.
  c=min(c,vec3(.59))+(1.-exp(-max(c-.59,0.)*2.75))*.31;
  // Moving sole light and wake are in world coordinates, including turns.
  vec2 driftV=motion;
  float run=dot(hero-p,driftV),crossD=dot(hero-p,vec2(-driftV.y,driftV.x));
  float wake=exp(-abs(abs(crossD)-7.-max(0.,run)*.165)*.16)*smoothstep(0.,26.,run)*(1.-smoothstep(26.,147.,run));
  c+=vec3(.20,.49,.70)*wake*rush*(.29+water);
  float bridge=1.-smoothstep(58.,166.,abs(local.y+650.));
  c*=1.-bridge*.22;
  float shadeFar=smoothstep(370.,748.,delta);
  c*=1.-.52*shadeFar;
  c+=mix(vec3(.101,.034,.046),districtLight*.063,dusk)*shadeFar;
  c+=districtLight*(.031+water*.045)*sector;
  c*=1.-.55*smoothstep(288.,631.,-delta);
  gl_FragColor=vec4(c,1.-smoothstep(510.,814.,delta));
}
