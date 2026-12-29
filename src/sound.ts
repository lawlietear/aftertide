import regions from '../sound/foley.json' with {type:'json'}
import foley from '../sound/foley.flac?url'
import {urls} from './assets.ts'
import {clamp,rangeRandom} from './shared.ts'
import type {Cue} from './combat.ts'

// Wind, contact and fracture are separate one-shots on the effects bus.
export class Mix {
  ctx?:AudioContext
  output?:DynamicsCompressorNode
  private effects!:GainNode
  private music!:GainNode
  private duck!:GainNode
  private track?:AudioBufferSourceNode
  private noise!:AudioBuffer
  private bank:Record<string,AudioBuffer>={}
  // Download beside the images. Playback and decoding still begin on input.
  private samples?:Promise<ArrayBuffer|undefined>=fetch(foley,{priority:'high'})
    .then(r=>r.ok?r.arrayBuffer():undefined).catch(()=>undefined)
  private played:Record<string,number>={}
  private variation=rangeRandom(81225)
  private lastSole=0
  private name=''
  private paused=false
  private reduced=false
  muted=false
  level=.44
  musicLevel=.34
  async init(){
    if(this.ctx){await this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
    const out=this.output=ctx.createDynamicsCompressor()
    out.threshold.value=-10;out.ratio.value=6;out.knee.value=5;out.attack.value=.003;out.release.value=.11
    out.connect(ctx.destination)
    this.effects=ctx.createGain();this.music=ctx.createGain()
    this.duck=ctx.createGain()
    this.effects.connect(out);this.music.connect(this.duck);this.duck.connect(out)
    this.effects.gain.value=0;this.music.gain.value=0
    const rand=rangeRandom(5586)
    this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*1.5),ctx.sampleRate)
    const buf=this.noise.getChannelData(0)
    for(let i=0;i<buf.length;i++)buf[i]=rand()*2-1
    this.volume()
    await ctx.resume()
    await Promise.all(['foley','wake','reaper'].map(async key=>{
      const data=key==='foley'?await this.samples:undefined
      if(key==='foley')this.samples=undefined
      const bytes=data??await (await fetch(key==='foley'?foley:urls[key],{priority:key==='reaper'?'low':'auto'})).arrayBuffer()
      this.bank[key]=await ctx.decodeAudioData(bytes)
      if(this.name===key)this.play(key)
    }))
  }
  play(name:string){
    if(name===this.name&&this.track)return
    this.name=name
    if(this.track){this.track.stop();this.track=undefined}
    if(!name||!this.ctx||!this.bank[name])return
    const ch=this.track=this.ctx.createBufferSource()
    ch.buffer=this.bank[name];ch.loop=true;ch.connect(this.music);ch.start()
  }
  volume(){
    if(!this.ctx)return
    const on=!this.muted&&!this.paused
    this.effects.gain.setTargetAtTime(on?this.level:0,this.ctx.currentTime,.018)
    this.music.gain.setTargetAtTime(on?this.musicLevel*(this.reduced?.32:1):0,this.ctx.currentTime,.08)
  }
  screen(paused:boolean,reduced:boolean){
    this.paused=paused;this.reduced=reduced;this.volume()
  }
  footfall(side:number,pace:number,wet:number){
    if(!this.ctx||this.muted||!this.bank.foley||!this.pass('step',.108))return
    const soft=this.ctx.currentTime-(this.played.impact??-1)<.26
    const left=side<0
    const i=(left?0:1)+(this.lastSole<2?2:0)
    if(!left)this.lastSole=i
    const gain=(soft?.035:.113)*(1-.17*pace)
    this.sample((['step1','step2','step3','step4'] as const)[i],gain,1.13+pace*.16,side*.16)
    if(wet>.34&&left)this.sample('spray',gain*wet*.42,1.92,side*.18,.013,.23,.055)
  }
  private pass(kind:string,interval:number){
    const t=this.ctx!.currentTime
    if((this.played[kind]??-2)>t-interval)return false
    this.played[kind]=t;return true
  }
  private layer(type:OscillatorType|'dust',from:number,to:number,amp:number,duration:number,pan=0,delay=0,attack=.003,drift=0,q=.89){
    const c=this.ctx
    if(!c||this.muted||c.state==='closed')return
    const t=c.currentTime+delay,env=c.createGain(),st=c.createStereoPanner()
    let source:AudioBufferSourceNode|OscillatorNode
    if(type==='dust'){
      source=c.createBufferSource()
      source.buffer=this.noise
      const filter=c.createBiquadFilter()
      filter.type='bandpass'
      filter.Q.value=q
      filter.frequency.setValueAtTime(from,t);filter.frequency.exponentialRampToValueAtTime(to,t+duration)
      source.connect(filter);filter.connect(env)
    }else{
      source=c.createOscillator();source.type=type
      source.frequency.setValueAtTime(from,t);source.frequency.exponentialRampToValueAtTime(to,t+duration)
      source.connect(env)
    }
    env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(amp,t+attack)
    env.gain.exponentialRampToValueAtTime(.0001,t+duration)
    st.pan.setValueAtTime(clamp(pan,-.88,.88),t)
    if(drift)st.pan.linearRampToValueAtTime(clamp(pan+drift,-.95,.95),t+duration*.62)
    env.connect(st);st.connect(this.effects)
    source.onended=()=>{source.disconnect();env.disconnect();st.disconnect()}
    if(type==='dust')(source as AudioBufferSourceNode).start(t,this.variation()*.42)
    else source.start(t)
    source.stop(t+duration+.01)
  }
  tap(){
    this.layer('dust',4800,1540,.23,.07)
    this.layer('sine',950,640,.089,.069)
  }
  private sample(id:keyof typeof regions,amp:number,speed:number,pan:number,delay=0,travel=0,trim=0){
    const ctx=this.ctx!,bank=this.bank.foley
    if(!bank)return
    const at=ctx.currentTime+delay
    const [start,length]=regions[id]
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pos=ctx.createStereoPanner()
    source.buffer=bank
    source.playbackRate.value=speed*(.965+.07*this.variation())
    pos.pan.setValueAtTime(clamp(pan,-.88,.88),at)
    if(travel)pos.pan.linearRampToValueAtTime(clamp(pan+travel,-.88,.88),at+.14)
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(amp,at+.0017)
    source.connect(gain);gain.connect(pos);pos.connect(this.effects)
    source.start(at,start+trim,length-trim)
    source.onended=()=>{source.disconnect();gain.disconnect();pos.disconnect()}
  }
  private space(depth:number,hold:number){
    const t=this.ctx!.currentTime
    const gain=this.duck.gain
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(depth,t,.009)
    gain.setTargetAtTime(1,t+hold,.072)
  }
  private contact(e:Cue,px:number,count:number){
    const pan=clamp((e.x-px)/494,-.63,.63),kind=e.variant??0
    const main=e.form!==undefined||e.source==='return'||e.source==='dash'
    if(!main){
      if(e.source!=='ult'&&this.pass('aux',.16))this.sample('tear',.18,1.39,pan)
      return
    }
    if(!this.pass('impact',e.source==='dash'?.083:.047))return
    if(e.guarded){
      this.sample('hilt',.57,1.41,pan)
      this.sample('grit',.28,1.26,pan,.012,-pan*.7)
      this.sample('spark',.18,1.12,pan,.018)
      return
    }
    const lift=e.form===1,spin=e.form===2,draw=e.form===3,dash=e.source==='dash'
    const heavy=e.heavy||spin,armor=kind===3||kind===4||kind===6||kind===9||kind===13
    const pitch=[1.09,.98,1.2,.89,.78,1.23,.97,.8,1.16,.84,1.24,1.05,1.28,.79,1.32][kind]
    const group=clamp((count-1)*.31)
    // A single leading edge, a close low impact and the material giving
    // way. Take the strongest target for the body of a multi-hit stroke.
    const edge=dash?'snap':lift?'tear':spin?'sever':draw?'slice':this.variation()<.43?'snap':'slice'
    this.sample(edge,draw?.39:lift?.58:heavy?.74:.61,pitch*(lift?1.23:spin?.82:1),pan,0,0,lift?.028:0)
    const core=heavy?'pound':lift||dash?'tap':'body'
    this.sample(core,draw?.44:heavy?.83:lift?.55:.62,heavy?.91:lift?1.32:1.15,pan*.66,.003)
    if(armor||e.critical){
      if(spin||draw)this.sample('crush',.4,pitch*1.03,pan,.006)
      this.sample(lift?'fleck':'grit',lift?.42:heavy?.48:.27,pitch*(lift?1.31:1),pan,.013,-pan*.44)
    }
    if(e.critical||group>.55)this.sample('shatter',.29+group*.13,heavy?.92:1.21,pan,.035,-pan*.71)
    if(group)this.sample('tear',.34*group,.84,-pan,.023)
    this.layer('sine',heavy?124:164,heavy?44:66,heavy?.24:.13,heavy?.23:.115,pan*.27,.004,.004)
    if(heavy||group>.4)this.space(.46,.118)
  }
  consume(events:Cue[],px:number){
    if(!this.ctx||this.muted)return
    let best:Cue|undefined,rank=0,count=0
    for(const e of events){
      const pan=clamp((e.x-px)/460,-.8,.8)
      switch(e.name){
        case 'hit':{
          if(e.form!==undefined||e.source==='dash'||e.source==='return')count++
          const score=(e.form!==undefined||e.source==='return'||e.source==='dash'?10000:0)+(e.value??0)
          if(score>rank){best=e;rank=score}
          break
        }
        case 'art':{
          const side=Math.cos(e.angle)
          if(e.heavy){this.sample('spark',.36,1.53,pan);this.sample('spark',.23,1.11,-pan,.052)}
          if(e.variant===0){
            for(let j=-1;j<=1;j++)this.sample('wisp',.39,1.04+j*.19,side*.25+j*.19,(j+1)*.033,.46*side)
            this.sample('whip',.39,1.42,.57*side,.27,-.69*side)
          }else if(e.variant===1)this.sample('scrape',.31,1.41,pan)
          else if(e.variant===2){
            this.sample('whisper',.21,1.17,pan)
            this.sample('ice',.69,1.08,side*.32,.176)
          }else if(e.variant===3)this.sample('arc',.63,1.24,pan,0,side*.38)
          else if(e.variant===4)this.sample('whisper',.35,.76,pan)
          else{
            this.sample('hilt',.59,1.19,pan)
            this.sample('crush',.46,.97,pan)
            this.sample('spark',.34,1.32,pan,.035)
          }
          break
        }
        case 'link':
          if(e.variant===1){
            const end=Math.cos(e.angle)*.5
            this.sample('sever',.48,1.21,end,0,-2*end)
            this.sample('spark',.38,1.11,-end,.034)
          }else if(e.variant===0)this.sample('whisper',.4,1.38,pan)
          else if((e.value??0)>=6)this.sample('spark',.28,1.54,pan)
          break
        case 'finish':{
          const side=Math.cos(e.angle)
          if(e.move==='plunge'){
            if(!e.value){this.sample('spray',.29,1.08,pan);break}
            this.sample('pound',.81,.79,pan)
            this.sample('split',.45,.81,pan,.032)
            this.sample('shatter',.44,.87,pan,.039)
          }else if(e.move==='wheel'){
            this.sample('sweep',.46,e.variant?1.09:1.28,side*.52,0,-.95*side,.197)
            if(e.variant&&e.value)this.sample('slice',.63,.83,pan)
          }else if(e.move==='cross')this.sample(e.value?e.variant?'tear':'sever':'whip',e.value?.68:.4,e.variant?.82:1.22,-side*.39,0,side*.78)
          else if(e.move==='pierce')this.sample('arc',.54,1.67,-side*.53,0,side*.95)
          else if(e.move==='sun')this.sample('spark',.45,.77,pan,.03)
          else this.sample('whip',.75,.86,pan,.009)
          if(e.value)this.space(.5,.12)
          break
        }
        case 'sight':
          if(this.pass('sight',.27))this.sample('spark',.19,1.45,pan)
          break
        case 'pincer':
          if(this.pass('claw',.19)){
            this.sample('snap',.34,.76,pan)
            if(e.variant===13)this.sample('slam',.43,.82,pan,.014)
          }
          break
        case 'abyss':
          this.sample('arc',.34,.67,pan)
          break
        case 'awaken':case 'evolve':
          this.sample('ice',.38,.81,pan)
          this.sample('hilt',.35,1.21,pan,.07)
          break
        case 'explode':
          if((e.variant===-1||e.variant===4)&&this.pass('boom',.122)){
            this.layer('dust',424,81,.71,.57,pan)
            this.layer('sine',131,33,.52,.37,pan)
          }
          break
        case 'draw':{
          const side=Math.cos(e.angle)
          if(e.form===2)this.sample('sweep',.62,1.37,-.42*side,0,.79*side,.221)
          else if(e.form===1)this.sample('whip',.48,1.25,-.25*side,0,.62*side,.016)
          else this.sample('wisp',.69,.82,-.23*side,0,.5*side)
          break
        }
        case 'drift':{
          if(!this.pass('skid',.24))break
          const side=Math.cos(e.angle)*.42
          this.layer('dust',2840,375,.49,.26,side,.003,.022,-side*1.77,1.3)
          this.sample('wisp',.25,.66,side,.005,-side*1.6)
          this.sample('spray',.29,1.38,side,0,-side*1.8)
          break
        }
        case 'load':
          this.sample('scrape',.38,.91,pan)
          break
        case 'charged':
          if(e.move==='sun')this.sample('ice',.51,1.5,pan,0,0,.082)
          else this.sample('hilt',.54,1.43,pan)
          break
        case 'cleave':{
          const side=Math.cos(e.angle)
          this.sample('sweep',.56,1.64,-.38*side,0,.83*side,.187)
          if(e.heavy&&e.value){
            this.sample('slam',.82,.74,pan,0,.12,.022)
            this.space(.34,.146)
          }
          break
        }
        case 'vortex':
          for(const side of [-1,1]){
            this.sample('sweep',.5,side>0?1.42:1.19,side*.8,0,-side*.94,.12)
            this.layer('dust',2139,412,.42,.34,side*.42,.093,.03,-side*.52)
          }
          break
        case 'riposte':
          this.sample('whip',.53,1.12,-.4*Math.cos(e.angle),0,.86*Math.cos(e.angle),.027)
          if(e.value)this.sample('hilt',.27,1.37,pan,.023)
          break
        case 'dash':case 'back':{
          const d=Math.cos(e.angle)
          if(e.source==='player'){
            this.sample(e.name==='back'?'whip':'sweep',.59,e.name==='back'?.94:1.49,-.31*d,0,.74*d,e.name==='back'?0:.134)
            if(e.name==='back')this.sample('wisp',.45,1.33,.34*d,.052)
          }else if(this.pass('enemy',.16))this.sample('wisp',.36,.63,pan)
          break
        }
        case 'wall':case 'land':{
          const wall=e.name==='wall'
          if(!wall&&!(e.variant??0)||!this.pass('fall',.16))break
          const large=(e.variant??0)>=3
          this.sample('tap',wall?.39:large?.29:.11,large?.85:1.28,pan)
          if(wall||large)this.sample('grit',wall?.22:.11,1.24,pan,.015,.041,.021)
          break
        }
        case 'morph':
          this.sample('abyss',.79,.77,pan)
          this.sample('split',.57,.65,pan,.11)
          this.space(.31,.52)
          break
        case 'burst':
          if(this.pass('urchin',.09)){
            this.sample('pound',.54,.98,pan)
            this.sample('shatter',.55,e.source==='urchin'?1.22:.92,pan,.033)
          }
          break
        case 'rift':
          this.sample('arc',.81,.75,pan)
          this.sample('sever',.71,.82,pan,.048)
          this.space(.43,.173)
          break
        case 'cable':
          this.sample('snap',.64,1.16,pan)
          this.sample('sever',.51,1.05,pan,.017,-pan)
          this.sample('hilt',.47,1.34,-pan,.084)
          this.space(.24,.111)
          break
        case 'break':
          this.sample('split',.71,.79,pan)
          this.sample('shatter',.68,.73,pan,.019)
          this.sample('crush',.63,.63,pan,.038)
          this.space(.29,.19)
          break
        case 'evade':case 'reel':case 'zap':
          if(this.pass('zap',.092)){
            this.layer('triangle',1440,319,.041,.136,pan)
            this.layer('dust',5500,1404,.24,.143,pan)
          }
          break
        case 'damage':
          this.sample('crush',.8,.65,pan)
          this.layer('sine',101,36,.44,.33,pan)
          break
        case 'danger':case 'shot':
          // One short earcon per wind-up family. Do not schedule the
          // strike in advance, since a parry can still interrupt it.
          if(e.name==='danger'&&e.variant!==undefined&&e.variant>=10){
            if(Math.abs(px-e.x)>670||!this.pass('warn'+e.variant,.68)||!this.pass('pressure',.136))break
            if(e.variant===10){
              this.sample('wisp',.25,1.23,pan)
              if(e.value===14)this.sample('wisp',.21,1.49,pan,.104)
            }else if(e.variant===11){
              this.sample('grit',.24,1.18,pan)
              this.sample('tap',.27,1.41,pan,.086)
            }else if(e.variant===12){
              this.sample(e.value===16?'ice':'whisper',.21,e.value===16?.74:1.25,pan)
            }else if(e.variant===13){
              this.sample('scrape',.31,.74,pan)
              this.sample('hilt',.36,.83,pan,.073)
            }else this.sample('whisper',.29,1.68,pan,0,-pan*.36)
            break
          }
          if(e.name==='shot'&&e.variant===14){
            if(this.pass('scales',.35))this.sample('fleck',.29,1.61,pan,0,-pan)
            break
          }
          if(e.name==='danger'&&e.variant===9){
            this.sample('scrape',.26,.81,pan)
            this.sample('whisper',.2,1.27,pan,.23)
            break
          }
          if(e.name==='danger'&&e.variant===8){
            if(this.pass('swell',.45))this.sample('whisper',.44,1.21,pan)
            break
          }
          if(e.name==='danger'&&e.variant===7){
            if(this.pass('mother',2.38))this.sample('abyss',.37,.92,pan)
            break
          }
          if(e.name==='danger'&&e.variant===5){
            if(this.pass('whisper',.61))this.sample('whisper',.17,1.01,pan)
            break
          }
          if(this.pass('shot',.13)){
            this.layer('triangle',e.name==='shot'?1067:348,e.name==='shot'?94:768,.18,.206,pan)
            this.layer('dust',4606,483,.19,.166,pan)
          }
          break
        case 'ult':
          this.sample('hilt',.65,.84,0)
          this.sample('surge',.89,.95,0,.187)
          this.space(.39,.54)
          break
        case 'win':{
          this.sample('slam',.79,.71,pan)
          this.sample('split',.53,.8,pan,.086)
          this.sample('shatter',.52,.77,0,.134,pan*.43)
          this.sample('whisper',.26,.64,0,.69)
          this.sample('spark',.33,1.27,.1,1.19)
          this.sample('whip',.41,1.24,-.22,1.37,.61)
          this.sample('hilt',.46,.81,.13,1.98)
          this.space(.18,1.66)
          break
        }
        case 'storm':{
          const d=Math.cos(e.angle)
          const end=e.variant===4
          if(!events.some(cue=>cue.name==='hit'&&cue.source==='ult')){
            this.sample('sweep',.43,end?.91:1.17,-d*.41,0,d*.8)
            break
          }
          this.sample(end?'slam':e.variant!%2?'tear':'slice',end?.89:.48,end?.71:1.1-(e.variant??0)*.069,-d*.41,0,d*.8)
          if(end)this.sample('shatter',.6,.78,0,.052)
          else this.sample('body',.41,1.29-(e.variant??0)*.09,d*.14,.008)
          break
        }
        case 'boss':
          this.sample('roar',.78,.96,pan*.45,.02,-pan*.24)
          this.layer('sine',92,38,.29,.82)
          this.space(.49,.78)
          break
        case 'lost':
          this.layer('sawtooth',157,29,.29,1.36)
          this.layer('dust',1098,71,.85,1.36)
          this.layer('sine',125,45,.77,1.32)
          break
        case 'collect':
          if(this.pass('collect',.126))this.layer('sine',874,1422,.075,.107,pan)
          break
        case 'level':case 'loot':case 'ready':case 'heal':
          this.layer('dust',513,5781,.38,.47,pan,0,.11)
          this.layer('triangle',291,1147,.195,.39,pan,0,.065)
          this.layer('sine',1100,1650,.101,.225,pan,.121)
          break
      }
    }
    if(best)this.contact(best,px,count)
  }
}
