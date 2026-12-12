const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const path = require('node:path')
const cache = {}
function load(name) {
  if (cache[name]) return cache[name].exports
  const mod = { exports:{} }; cache[name]=mod
  const source = fs.readFileSync(path.join(__dirname,'../src',name+'.ts'),'utf8')
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
  new Function('require','module','exports',outputText)(name=>load(name.replace('./','')),mod,mod.exports)
  return mod.exports
}
const { emptyTimer, restoreTimer, remainingTime, startTimer, pauseTimer, resumeTimer, adjustTimer } = load('restTimerState')
const { getRoundStates, getSuggestedSet, entryDone } = load('trainingPresentation')
const { createBackup, parseBackup, emptyData } = load('model')
const a={id:'a',exerciseId:'A',sets:3}
const b={id:'b',exerciseId:'B',sets:2}
const c={id:'c',exerciseId:'C',sets:2}
const routine={id:'r',name:'Routine',entries:[a,b,c],grouped:true,blocks:[{id:'g',name:'Block',entryIds:['a','b'],restMode:'round'}]}
test('rest countdown preserves deadline, pause, duration and resumes after refresh',()=>{
  const start=startTimer(emptyTimer('r',true),90,1000)
  assert.equal(remainingTime(start,31000),60)
  const paused=pauseTimer(start,31000)
  assert.equal(remainingTime(paused,91000),60)
  const restored=restoreTimer(JSON.parse(JSON.stringify(paused)),'r',true,120000)
  assert.deepEqual(restored,paused)
  const resumed=resumeTimer(restored,120000)
  assert.equal(remainingTime(resumed,150000),30)
  assert.equal(resumed.duration,90)
  assert.equal(remainingTime(resumed,180000),0)
})
test('quick controls support paused and running rest, clamp and finish',()=>{
  const start=startTimer(emptyTimer('r',true),90,1000)
  const plus=adjustTimer(start,15,31000)
  assert.equal(remainingTime(plus,31000),75)
  assert.equal(plus.duration,105)
  const paused=adjustTimer(pauseTimer(plus,31000),-15,50000)
  assert.equal(remainingTime(paused,99000),60)
  assert.equal(paused.duration,90)
  const end=adjustTimer(paused,-90,100000)
  assert.equal(end.pausedSeconds,null)
  assert.equal(remainingTime(end,100000),0)
  assert.equal(remainingTime(adjustTimer(start,1000,1000),1000),600)
})
test('rest restoration handles old records, expired timers, disabled timers and routine switches',()=>{
  assert.equal(remainingTime(restoreTimer({routineId:'r',enabled:true,endsAt:91000},'r',true,31000),31000),60)
  assert.equal(restoreTimer({routineId:'r',endsAt:91000},'r',true,120000).endsAt,null)
  assert.equal(restoreTimer({routineId:'r',pausedSeconds:20},'s',true,0).pausedSeconds,null)
  assert.equal(restoreTimer({routineId:'r',pausedSeconds:20},'r',false,0).pausedSeconds,null)
  assert.equal(restoreTimer({routineId:'r',pausedSeconds:-20},'r',true,0).pausedSeconds,null)
})
test('round presentation handles uneven sets and out-of-order marks',()=>{
  const rounds=getRoundStates([a,b],{a:[true,true,false],b:[true,false]})
  assert.deepEqual(rounds.map(r=>r.complete),[true,false,false])
  assert.deepEqual(rounds[1].missing.map(e=>e.id),['b'])
  assert.deepEqual(rounds[2].missing.map(e=>e.id),['a'])
  assert.equal(entryDone(a,{a:[true,false,true,true]}),2)
})
test('suggested exercise follows last touched group without enforcing order',()=>{
  const next=getSuggestedSet(routine,{a:[true],b:[false]},'a')
  assert.equal(next.entry.id,'b');assert.equal(next.index,0)
  assert.equal(getSuggestedSet(routine,{},'c').entry.id,'c')
  assert.equal(getSuggestedSet({...routine,grouped:false},{a:[true]},'a').index,1)
  assert.equal(getSuggestedSet(routine,{a:[true,true,true],b:[true,true],c:[true,true]}),null)
})
test('new optional preferences round trip and legacy backups remain valid',()=>{
  const base={timerEnabled:true,weightUnit:'lb',restAlerts:false}
  const settings={...base,haptics:true,collapseCompleted:false}
  assert.deepEqual(parseBackup(createBackup(emptyData,settings)).settings,settings)
  assert.deepEqual(parseBackup(createBackup(emptyData,base)).settings,base)
  assert.throws(()=>parseBackup(createBackup(emptyData,{...base,haptics:'yes'})),/preferencias/)
})

const {estimateTrainingDuration,formatTrainingEstimate}=load('trainingDuration')
const repEntry=(id,sets,count,restSeconds=90,perSide=false)=>({id,exerciseId:id,sets,restSeconds,target:{type:'reps',count,perSide}})
const durationRoutine=(entries,block)=>({id:'duration',name:'Duration',entries,...(block?{grouped:true,blocks:[block]}:{})})
test('duration includes time targets, bilateral work, default rest and no final rest',()=>{
  const a={...repEntry('a',1,10),restSeconds:undefined,target:{type:'time',seconds:300}}
  const b=repEntry('b',2,10,60,true)
  assert.deepEqual(estimateTrainingDuration(durationRoutine([a,b])),{minSeconds:570,maxSeconds:570})
})
test('duration follows block rounds, each, none and uneven sets',()=>{
  const entries=[repEntry('a',2,10),repEntry('b',1,10)]
  const block={id:'g',name:'Block',entryIds:['a','b'],restMode:'round',restSeconds:75}
  const r=durationRoutine(entries,block)
  assert.deepEqual(estimateTrainingDuration(r),{minSeconds:185,maxSeconds:205})
  assert.deepEqual(estimateTrainingDuration({...r,grouped:false}),{minSeconds:270,maxSeconds:270})
  assert.deepEqual(estimateTrainingDuration(durationRoutine(entries,{...block,restMode:'each'})),{minSeconds:270,maxSeconds:270})
  assert.deepEqual(estimateTrainingDuration(durationRoutine(entries,{...block,restMode:'none'})),{minSeconds:130,maxSeconds:170})
})
test('remaining estimate handles partial rounds, active rest and completion',()=>{
  const r=durationRoutine([repEntry('a',2,10),repEntry('b',2,10)],{id:'g',name:'Block',entryIds:['a','b'],restMode:'round',restSeconds:75})
  assert.deepEqual(estimateTrainingDuration(r,{a:[true,false],b:[true,false]},30),{minSeconds:110,maxSeconds:130})
  assert.deepEqual(estimateTrainingDuration(r,{a:[true,true],b:[true,true]},90),{minSeconds:0,maxSeconds:0})
  assert.equal(formatTrainingEstimate({minSeconds:110,maxSeconds:130}),'~2–3 min')
})
test('duration preference round trips, rejects invalid values and remains optional',()=>{
  const settings={timerEnabled:true,weightUnit:'lb',restAlerts:false}
  for(const value of [true,false])assert.deepEqual(parseBackup(createBackup(emptyData,{...settings,showEstimatedDuration:value})).settings,{...settings,showEstimatedDuration:value})
  assert.deepEqual(parseBackup(createBackup(emptyData,settings)).settings,settings)
  assert.throws(()=>parseBackup(createBackup(emptyData,{...settings,showEstimatedDuration:'yes'})),/preferencias/)
})

test('rest presentation preference preserves compact or focus through backup without requiring a migration',()=>{
  const settings={timerEnabled:true,weightUnit:'lb',restAlerts:false}
  for(const value of [true,false])assert.deepEqual(parseBackup(createBackup(emptyData,{...settings,expandRestTimer:value})).settings,{...settings,expandRestTimer:value})
  assert.deepEqual(parseBackup(createBackup(emptyData,settings)).settings,settings)
  assert.throws(()=>parseBackup(createBackup(emptyData,{...settings,expandRestTimer:'yes'})),/preferencias/)
})
