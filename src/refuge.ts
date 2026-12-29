import {foeDefs} from './combat.ts'
import type {Run} from './run.ts'

export type Pressure=0|1|2
export type FacilityId=0|1|2|3|4
type Rank=0|1|2|3
type Ranks=[Rank,Rank,Rank,Rank,Rank]
export const facilityCosts=[4,7,11] as const
export const facilities=[
  {id:0,name:'耐久',tip:'出发时增加生命上限，并补满增加的生命。',sign:'+',unit:' 点起始生命',values:[0,6,12,18]},
  {id:1,name:'身法',tip:'提高自然恢复冲刺充能的速度。',sign:'+',unit:'% 冲刺回复速度',values:[0,6,12,18]},
  {id:2,name:'补给',tip:'每局多带几次改装重抽。',sign:'+',unit:' 次重抽',values:[0,1,2,3]},
  {id:3,name:'共鸣',tip:'缩短已选战技的冷却。',sign:'−',unit:'% 战技冷却',values:[0,4,8,12]},
  {id:4,name:'攻势',tip:'提高开局的伤害倍率。',sign:'+',unit:'% 伤害',values:[0,3,6,9]}
] as const
export const achievements=[
  {id:'clear',name:'破晓撤离',tip:'首次撤离成功。',reward:5},
  {id:'chain',name:'一气断潮',tip:'单局连破达到 30。',reward:4},
  {id:'forms',name:'刀势交织',tip:'同局完成 5 次满蓄拔刀和 5 次命中的滑步斩。',reward:4},
  {id:'codex',name:'潮下全录',tip:'收录 9 种不同的异体。',reward:5}
] as const
export type AchievementId=typeof achievements[number]['id']
export interface Refuge{
  crystals:number
  ranks:Ranks
  codex:number[]
  achievements:AchievementId[]
  highestClear:Pressure
}
export type RefugeReport=Pick<Run,'state'|'tour'|'kills'|'record'|'counters'|'fullDraws'|'boxes'>&{
  bossSlain?:boolean
  actions:number
  discoveries:Iterable<number>
}
export interface Settlement{
  refuge:Refuge
  earned:number
  combat:number
  clear:number
  achievements:AchievementId[]
  newKinds:number[]
}

const kinds=(source:Iterable<number>)=>[...new Set(source)]
  .filter(i=>Number.isInteger(i)&&i>=0&&i<foeDefs.length).sort((a,b)=>a-b)
function rank(v:unknown):Rank{return v===1||v===2||v===3?v:0}
export function readRefuge(raw?:unknown):Refuge{
  const x=raw&&typeof raw==='object'?raw as Partial<Refuge>:{}
  const levels=Array.isArray(x.ranks)?x.ranks:[]
  return {
    crystals:typeof x.crystals==='number'&&Number.isSafeInteger(x.crystals)?Math.max(0,x.crystals):0,
    ranks:[rank(levels[0]),rank(levels[1]),rank(levels[2]),rank(levels[3]),rank(levels[4])],
    codex:kinds(Array.isArray(x.codex)?x.codex:[]),
    achievements:achievements.filter(a=>Array.isArray(x.achievements)&&x.achievements.includes(a.id)).map(a=>a.id),
    highestClear:x.highestClear===1||x.highestClear===2?x.highestClear:0
  }
}
export function unlockedPressure(refuge:Refuge):Pressure{
  return refuge.achievements.includes('clear')?Math.min(2,refuge.highestClear+1) as Pressure:0
}
export function refugeBonuses(refuge:Refuge){
  const [life,dash,reroll,art,power]=refuge.ranks
  return {
    hp:facilities[0].values[life],
    dashRate:facilities[1].values[dash]/100,
    rerolls:facilities[2].values[reroll],
    artCooldown:1-facilities[3].values[art]/100,
    force:facilities[4].values[power]/100
  }
}
export function raiseFacility(refuge:Refuge,id:FacilityId):Refuge{
  const old=refuge.ranks[id]
  if(old===3||refuge.crystals<facilityCosts[old])return refuge
  const ranks:Ranks=[...refuge.ranks]
  ranks[id]=(old+1) as Rank
  return {...refuge,ranks,crystals:refuge.crystals-facilityCosts[old]}
}
export function resetFacilities(refuge:Refuge):Refuge{
  const refund=refuge.ranks.reduce<number>((sum,level)=>sum+facilityCosts.slice(0,level).reduce((total,cost)=>total+cost,0),0)
  return refund?{...refuge,ranks:[0,0,0,0,0],crystals:refuge.crystals+refund}:refuge
}
export function settleRefuge(refuge:Refuge,report:RefugeReport,pressure:Pressure):Settlement{
  const won=report.state==='clear'
  if(report.tour||(!won&&report.state!=='dead')||report.actions<=0||report.kills<=0||
    (pressure!==0&&pressure!==1&&pressure!==2)||pressure>unlockedPressure(refuge))
    return {refuge,earned:0,combat:0,clear:0,achievements:[],newKinds:[]}
  const newKinds=kinds(report.discoveries).filter(i=>!refuge.codex.includes(i))
  const codex=kinds([...refuge.codex,...newKinds])
  const met=[won,report.record>=30,report.counters>=5&&report.fullDraws>=5,codex.length>=9]
  const unlocked=achievements.filter((a,i)=>met[i]&&!refuge.achievements.includes(a.id))
  const awards=unlocked.map(a=>a.id)
  const combat=report.kills>=10?Math.min(8,1+Math.floor((report.kills-10)/30))+Math.min(3,report.boxes):0
  const clear=won?8+pressure*3+(report.bossSlain?6:0):0
  const earned=combat+clear+unlocked.reduce((sum,a)=>sum+a.reward,0)
  return {
    refuge:earned||newKinds.length?{...refuge,codex,achievements:[...refuge.achievements,...awards],
      crystals:refuge.crystals+earned,highestClear:won?Math.max(refuge.highestClear,pressure) as Pressure:refuge.highestClear}:refuge,
    earned,combat,clear,achievements:awards,newKinds
  }
}
