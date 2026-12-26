import type {Action} from './shared.ts'

// At a reversal, turn on the side that lets the cutting edge continue
// outside the body. The running recovery unwinds along the opposite arc.
export const slideLeadRate=10
export function slideArc(delta:number){
  return delta< -2.17?delta+2*Math.PI:delta
}

// These slots follow the three weapon schools. Unlocking a branch costs
// neither a level nor a mod slot, and never replaces the base moves.
export const practiceGoals=[27,15,24]
export const schoolPractice=['下斩、滑斩、上挑 +1，回旋 +3','拔刀命中 +1，满蓄命中 +3','滑步斩命中 +3，折返命中 +1']
export const branches=[
  {move:'plunge',school:0,name:'落星',color:'#ff9079',tag:'连斩 · 追击',
    command:'回旋命中 → 再按连斩',tip:'跃起斩落，腾空避伤。命中后震散附近敌弹、击倒敌人，削去首领两层护甲。'},
  {move:'wheel',school:0,name:'千瓣绯旋',color:'#ff719f',tag:'连斩 · 控场',
    command:'回旋命中 → 再按连斩',tip:'花轮卷回敌人。首击命中后短暂护身，收刀再斩内圈，削去一层护甲。'},
  {move:'cross',school:1,name:'交错斩',color:'#ffd183',tag:'拔刀 · 补刀',
    command:'满蓄命中 → 再按连斩',tip:'瞄准后交叉挥出两道剑气。交点承受两次伤害，第二刀能削去一层护甲。'},
  {move:'sun',school:1,name:'贯日',color:'#ffb555',tag:'拔刀 · 破甲',
    command:'金光后继续蓄力至白焰 → 松手',tip:'蓄力上限延长 0.36 秒。白焰拔刀贯穿远处敌阵，一击击碎首领全部护甲。'},
  {move:'pierce',school:2,name:'穿云',color:'#75f0ff',tag:'滑斩 · 突进',
    command:'滑步斩命中 → 再按连斩',tip:'向新方向刺穿敌阵，冲破沿途子弹。削去一层护甲，保留冲刺次数和折返点。'},
  {move:'tether',school:2,name:'绯线折返',color:'#c8abff',tag:'滑斩 · 折返',
    command:'冲刺 → 滑步斩命中 → 折返',tip:'让折返路径化为宽刃，返回时切开沿途敌人，抵达印记后再斩一圈。'}
] as const
export type Evolution=typeof branches[number]['move']
export const finishMoves={
  plunge:{duration:.454,step:138,contact:.58,reach:218,power:175},
  wheel:{duration:.52,step:0,contact:.36,reach:306,power:68},
  cross:{duration:.367,step:47,contact:.41,reach:193,power:107},
  pierce:{duration:.321,step:241,contact:.53,reach:112,power:147}
} as const
export type Finisher=keyof typeof finishMoves
export const isFinisher=(a:Action):a is Finisher=>a==='plunge'||a==='wheel'||a==='cross'||a==='pierce'
export const branchFor=(move:Evolution)=>branches.find(a=>a.move===move)!
