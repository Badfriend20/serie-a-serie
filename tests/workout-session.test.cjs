const { test }=require('node:test')
const assert=require('node:assert/strict')
const ts=require('typescript')
const fs=require('node:fs')
const path=require('node:path')
const cache={}
function load(name){
  if(cache[name])return cache[name].exports
  const mod={exports:{}};cache[name]=mod
  const source=fs.readFileSync(path.join(__dirname,'../src',name+'.ts'),'utf8')
  const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
  new Function('require','module','exports',outputText)(n=>n.startsWith('./')?load(n.slice(2)):require(n),mod,mod.exports)
  return mod.exports
}
const w=load('workout')
const m=load('model')
const base={exercises:[{id:'e',name:'Remo · 8-12 rep · descanso 90 s'},{id:'u',name:'Sentadilla búlgara · 8-10 por pierna'},{id:'t',name:'Plancha · 20-40 s'},{id:'a',name:'Aprox. press de pecho · 50-60% carga · 10 rep'}],routines:[{id:'r',name:'Rutina',entries:[{id:'one',exerciseId:'e',sets:2},{id:'two',exerciseId:'u',sets:1},{id:'three',exerciseId:'t',sets:1},{id:'four',exerciseId:'a',sets:1}],grouped:true,blocks:[{id:'b',name:'Bloque',entryIds:['one','two'],restMode:'round'}]}],completed:{one:[true,false]},weightsKg:{one:20,two:10,four:5},mode:'dark',accent:'violet'}
const settings={timerEnabled:true,weightUnit:'lb',restAlerts:true,compact:true}
test('migration uses upper rep target, distinguishes timed and unilateral exercises, preserves old data',()=>{
  const d=w.migrateWorkoutData(base)
  assert.deepEqual(d.routines[0].entries[0].target,{type:'reps',count:12,perSide:false})
  assert.deepEqual(d.routines[0].entries[1].target,{type:'reps',count:10,perSide:true})
  assert.deepEqual(d.routines[0].entries[2].target,{type:'time',seconds:40})
  assert.equal(d.routines[0].entries[3].kind,'warmup')
  assert.deepEqual(d.completed,base.completed)
  assert.deepEqual(d.weightsKg,base.weightsKg)
  assert.deepEqual(d.routines[0].blocks,base.routines[0].blocks)
  assert.deepEqual(d.setRecords,{})
  assert.deepEqual(w.migrateWorkoutData(d),d)
})
test('migration reads fixed repetitions, minutes and legacy qualifiers without treating load or rest as reps',()=>{
  assert.deepEqual(w.inferTarget('Aprox. búlgara sin mancuernas · 6 rep por pierna'),{type:'reps',count:6,perSide:true})
  assert.deepEqual(w.inferTarget('Cardio · 25-35 min · intensidad moderada'),{type:'time',seconds:2100})
  assert.deepEqual(w.inferTarget('Calentamiento · elíptica · 3 min muy suave'),{type:'time',seconds:180})
  assert.equal(w.inferTarget('Press · 50-60% carga · descanso 90 s'),null)
  assert.equal(w.cleanExerciseName('Remo · 8-12 rep · descanso 90 s'),'Remo · descanso 90 s')
  assert.equal(w.cleanExerciseName('Calentamiento · 3 min muy suave'),'Calentamiento · muy suave')
  const d=w.migrateWorkoutData({...base,routines:[{...base.routines[0],entries:[{...base.routines[0].entries[0],target:null}]}]})
  assert.equal(d.routines[0].entries[0].target,null)
})
test('volume uses completed-set snapshots, not planned sets or current weight; separates warmups and unilateral convention',()=>{
  const d=w.migrateWorkoutData(base),r=d.routines[0],entries=r.entries
  const records={one:[w.makeSetRecord(entries[0],20,'Remo'),w.changeReps(w.makeSetRecord(entries[0],30,'Remo'),10)],
    two:[w.makeSetRecord({...entries[1],loadMultiplier:2},10,'Bulgara')],
    three:[w.makeSetRecord(entries[2],undefined,'Plancha')],four:[w.makeSetRecord(entries[3],5,'Aprox.')]}
  const sum=w.workoutSummary(r,{completed:{one:[true,true],two:[true],three:[true],four:[true]},setRecords:records})
  assert.equal(sum.strengthKg,240+300+400)
  assert.equal(sum.warmupKg,50)
  assert.equal(sum.reps,52)
  assert.equal(sum.assumedSets,3)
  assert.equal(sum.timedSeconds,40)
  const partial=w.workoutSummary(r,{completed:{one:[true,false],two:[true]},setRecords:{one:records.one}})
  assert.equal(partial.strengthKg,240);assert.equal(partial.unknownSets,1)
})
test('session pause, resume and rest deadline count elapsed time without double counting',()=>{
  let s=w.newSession(1000)
  s=w.sessionRest(s,11000,6000)
  assert.equal(w.elapsed(s,8000),7000);assert.equal(w.restElapsed(s,8000),2000)
  s=w.pauseSession(s,8000)
  assert.equal(w.elapsed(s,10000),7000);assert.equal(w.restElapsed(s,10000),2000)
  s=w.resumeSession(s,10000)
  s=w.sessionRest(s,null,13000)
  assert.equal(w.restElapsed(s,16000),3000)
  s=w.pauseSession(s,16000,true)
  assert.equal(w.elapsed(s,30000),13000);assert.equal(w.formatDuration(w.elapsed(s,30000)),'00:00:13')
  assert.equal(s.finished,true)
})
test('old and new JSON round-trip with records, session and compact preference; rejects invalid records',()=>{
  const d=m.parseBackup(m.createBackup(base,settings)).data
  const entry=d.routines[0].entries[0]
  const newData={...d,setRecords:{one:[w.makeSetRecord(entry,20,'Remo'),null]},sessions:{r:w.pauseSession(w.newSession(1000),4000)}}
  const parsed=m.parseBackup(m.createBackup(newData,settings))
  assert.deepEqual(parsed.data,newData);assert.equal(parsed.settings.compact,true)
  assert.throws(()=>m.parseBackup(m.createBackup({...newData,setRecords:{one:[null,w.makeSetRecord(entry,20,'Remo')]}},settings)),/Registros/)
  assert.throws(()=>m.parseBackup(m.createBackup(newData,{...settings,compact:'yes'})),/preferencias/)
})
test('store marks a set, snapshots the load, corrects reps, finishes and resets the session independently of saved weights',()=>{
  const storage=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}})
  const store=load('store').useAppStore
  const now=Date.now
  let tick=1000
  Date.now=()=>tick
  try {
    store.getState().importData({...base,routines:[{id:'r',name:'R',entries:[{id:'one',exerciseId:'e',sets:2}]}],completed:{},weightsKg:{one:20}})
    store.getState().sessionAction('r','start')
    tick=4000;store.getState().toggleSet('one',0)
    store.getState().setWeightKg('one',30)
    store.getState().setActualReps('one',0,11)
    tick=9000;store.getState().toggleSet('one',1)
    let state=store.getState()
    assert.equal(state.setRecords.one[0].weightKg,20);assert.equal(state.setRecords.one[0].reps,11)
    assert.equal(state.setRecords.one[1].weightKg,30)
    assert.equal(state.sessions.r.finished,true);assert.equal(w.elapsed(state.sessions.r,20000),8000)
    store.getState().toggleSet('one',1);state=store.getState()
    assert.equal(state.setRecords.one[1],null);assert.equal(state.sessions.r.finished,false)
    store.getState().resetRoutineMarks('r');state=store.getState()
    assert.equal(state.setRecords.one,undefined);assert.equal(state.sessions.r,undefined);assert.equal(state.weightsKg.one,30)
  } finally {Date.now=now}
})
