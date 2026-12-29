import assert from 'node:assert/strict'
import {achievements,facilities,facilityCosts,raiseFacility,readRefuge,refugeBonuses,resetFacilities,
  settleRefuge,unlockedPressure} from '../src/refuge.ts'

const report=(extra={})=>({
  state:'dead',tour:false,kills:25,actions:11,record:5,counters:1,fullDraws:2,boxes:0,discoveries:[],...extra
})
const fresh=readRefuge()
assert.deepEqual(fresh,{crystals:0,ranks:[0,0,0,0,0],codex:[],achievements:[],highestClear:0})
assert.notEqual(fresh.ranks,readRefuge().ranks)
assert.deepEqual(readRefuge({crystals:-5,ranks:[1,null,7,3],codex:[7,7,3,15,-1,'2'],
  achievements:['chain','bad','chain'],highestClear:3}),
{crystals:0,ranks:[1,0,0,3,0],codex:[3,7],achievements:['chain'],highestClear:0})
assert.deepEqual(readRefuge({effects:.5,best:210,victories:2}),fresh)
assert.deepEqual(refugeBonuses(fresh),{hp:0,dashRate:0,rerolls:0,artCooldown:1,force:0})
assert.equal(unlockedPressure(fresh),0)
console.log('空档和旧偏好以零进度开局，格式化坏值与重复图鉴')

assert.equal(raiseFacility(fresh,0),fresh)
assert.equal(resetFacilities(fresh),fresh)
const partial=readRefuge({crystals:10,codex:[1,4],achievements:['clear'],highestClear:0})
const upgraded=raiseFacility(partial,1)
assert.equal(upgraded.crystals,6)
assert.deepEqual(upgraded.ranks,[0,1,0,0,0])
assert.equal(raiseFacility(upgraded,1),upgraded)
assert.deepEqual(resetFacilities(upgraded),partial)
assert.deepEqual(partial.ranks,[0,0,0,0,0])
const total=facilityCosts.reduce((sum,cost)=>sum+cost,0)*facilities.length
let invested=readRefuge({crystals:total})
for(const {id} of facilities){
  for(const cost of facilityCosts){
    const before=invested
    invested=raiseFacility(invested,id)
    assert.equal(before.crystals-invested.crystals,cost)
  }
  assert.equal(raiseFacility(invested,id),invested)
}
assert.deepEqual(invested.ranks,[3,3,3,3,3])
assert.equal(invested.crystals,0)
assert.deepEqual(refugeBonuses(invested),{hp:18,dashRate:.18,rerolls:3,artCooldown:.88,force:.09})
assert.deepEqual(resetFacilities(invested),readRefuge({crystals:total}))
console.log('设施按 4/7/11 消费并限制三阶，全部重排原额退还，存档原对象不改动')

const rich={kills:300,record:70,counters:8,fullDraws:9,boxes:3,discoveries:[0,1,2,3,4,5,6,7,8]}
const noMove=[
  [report({...rich,state:'clear',tour:true}),0],
  [report({...rich,state:'active'}),0],
  [report({...rich,actions:0}),0],
  [report({...rich,kills:0}),0],
  [report({...rich,state:'clear'}),1],
  [report({...rich,state:'clear'}),2],
  [report({...rich,state:'clear'}),-1]
]
for(const [run,pressure] of noMove){
  assert.deepEqual(settleRefuge(fresh,run,pressure),
    {refuge:fresh,earned:0,combat:0,clear:0,achievements:[],newKinds:[]})
  assert.equal(settleRefuge(fresh,run,pressure).refuge,fresh)
}
const loss=settleRefuge(fresh,report({kills:9,boxes:3}),0)
assert.equal(loss.refuge,fresh)
assert.equal(loss.earned,0)
for(const [kills,boxes,earned] of [[10,0,1],[39,0,1],[40,0,2],[70,0,3],[160,2,8],[300,3,11],[1000,5,11]]){
  const result=settleRefuge(fresh,report({kills,boxes}),0)
  assert.equal(result.combat,earned)
  assert.equal(result.refuge.crystals,earned)
}
console.log('巡游、放弃、待机及越级无收入，击破与空投收益有上限')

const first=settleRefuge(fresh,report({kills:70,record:30,counters:5,fullDraws:5,
  discoveries:new Set([0,2,7,15])}),0)
assert.deepEqual(first.achievements,['chain','forms'])
assert.deepEqual(first.newKinds,[0,2,7])
assert.equal(first.earned,11)
const repeat=settleRefuge(first.refuge,report({kills:70,record:30,counters:5,fullDraws:5,discoveries:[0,2,7]}),0)
assert.deepEqual(repeat.achievements,[])
assert.deepEqual(repeat.newKinds,[])
assert.equal(repeat.earned,3)
const catalog=settleRefuge(repeat.refuge,report({kills:2,discoveries:[1,3,4,5,6,8]}),0)
assert.equal(catalog.combat,0)
assert.deepEqual(catalog.achievements,['codex'])
assert.equal(catalog.earned,5)
assert.deepEqual(catalog.refuge.codex,[0,1,2,3,4,5,6,7,8])
assert.deepEqual(readRefuge(JSON.parse(JSON.stringify(catalog.refuge))),catalog.refuge)
const winch=settleRefuge(catalog.refuge,report({kills:1,discoveries:[9]}),0)
assert.deepEqual(winch.newKinds,[9])
assert.equal(winch.refuge.codex.length,10)
const extended=settleRefuge(winch.refuge,report({kills:5,discoveries:[10,11,12,13,14]}),0)
assert.equal(extended.refuge.codex.length,15)
assert.deepEqual(readRefuge(JSON.parse(JSON.stringify(extended.refuge))),extended.refuge)
assert.equal(winch.earned,0)
assert.deepEqual(winch.achievements,[])
assert.deepEqual(readRefuge(JSON.parse(JSON.stringify(winch.refuge))),winch.refuge)
assert.deepEqual(settleRefuge(fresh,report({kills:10,discoveries:winch.refuge.codex}),0).achievements,['codex'])
assert.deepEqual(achievements.map(a=>a.reward),[5,4,4,5])
console.log('图鉴跨局去重，成就满足时只发一次，普通战斗收益按每局独立计算')

const win=report({state:'clear',kills:190,boxes:2})
const clear0=settleRefuge(fresh,win,0)
assert.equal(clear0.clear,8)
assert.equal(clear0.earned,22)
assert.deepEqual(clear0.achievements,['clear'])
assert.equal(clear0.refuge.highestClear,0)
assert.equal(unlockedPressure(clear0.refuge),1)
const repeated0=settleRefuge(clear0.refuge,win,0)
assert.equal(repeated0.earned,17)
assert.equal(unlockedPressure(repeated0.refuge),1)
const afterLoss=settleRefuge(clear0.refuge,report(),1)
assert.equal(unlockedPressure(afterLoss.refuge),1)
assert.equal(settleRefuge(afterLoss.refuge,win,2).refuge,afterLoss.refuge)
const clear1=settleRefuge(afterLoss.refuge,win,1)
assert.equal(clear1.clear,11)
assert.equal(clear1.refuge.highestClear,1)
assert.equal(unlockedPressure(clear1.refuge),2)
const clear2=settleRefuge(clear1.refuge,win,2)
assert.equal(clear2.clear,14)
assert.equal(clear2.refuge.highestClear,2)
assert.equal(unlockedPressure(clear2.refuge),2)
assert.equal(settleRefuge(clear2.refuge,win,0).refuge.highestClear,2)
console.log('只靠对应潮压通关开放下一阶，低压重打和高压失败不改变纪录')
