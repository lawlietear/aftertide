export {pose,atlas,type Pose} from './pose.ts'
const files=import.meta.glob<string>([
  '../art/actors.webp','../art/{quickdraw-pearl,techniques-moonrise,oaths,stillwater-moonrise}.webp','../art/logotype.webp','../art/relics.webp','../art/{evolutions,blueprints,lifepod}.webp',
  '../art/abyss-sky.webp','../art/wrecks.webp','../art/remnants.webp','../art/{insignia,parts,horizon,junk,panels,road,quays,relays,convoy,moonwater,surface}.webp',
  '../sound/{wake,reaper}.mp3'
],{query:'?url',eager:true,import:'default'})
export const urls:Record<string,string>={}
export const art:Record<string,HTMLImageElement>={}
export async function loadAssets(progress?:(completed:number,total:number)=>void){
  const entries=Object.entries(files)
  // These illustrations only appear on the school and upgrade cards.
  const card=(path:string)=>/\/(blueprints|lifepod|evolutions|techniques-moonrise|oaths|insignia)\.webp$/.test(path)
  const count=entries.filter(([path])=>!path.endsWith('.mp3')&&!card(path)).length
  const later:string[]=[]
  let loaded=0
  await Promise.all(entries.map(async ([path,url])=>{
    const name=path.split('/').pop()!.split('.')[0].replace(/-(pearl|moonrise)$/,'').replace(/^logotype$/,'logo')
    urls[name]=url
    if(!path.endsWith('.mp3')){
      if(card(path)){later.push(url);return}
      const img=new Image()
      if(name==='stillwater'||name==='logo')img.fetchPriority='high'
      img.src=url
      await img.decode()
      art[name]=img
      if(progress&&name==='stillwater')document.documentElement.style.setProperty('--stillwater','url("'+url+'")')
      progress?.(++loaded,count)
    }
  }))
  for(const url of later){
    const img=new Image()
    img.fetchPriority='low';img.src=url
  }
}

