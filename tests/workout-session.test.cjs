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
    const sessionId=state.sessions.r.id
    store.getState().toggleSet('one',1);state=store.getState()
    assert.equal(state.completed.one[1],true);assert.equal(state.sessions.r.finished,true)
    tick=20000;store.getState().sessionAction('r','reopen')
    store.getState().toggleSet('one',1);state=store.getState()
    assert.equal(state.setRecords.one[1],null);assert.equal(state.sessions.r.finished,false);assert.equal(state.sessions.r.id,sessionId)
    store.getState().resetRoutineMarks('r');state=store.getState()
    assert.equal(state.setRecords.one,undefined);assert.equal(state.sessions.r,undefined);assert.equal(state.weightsKg.one,30)
  } finally {Date.now=now}
})

test('manual finish from running or paused preserves partial metrics and excludes time before reopen',()=>{
  const progress={done:1,complete:false}
  let s=w.transitionSession(undefined,'start',{done:0,complete:false},1000,'session-a')
  s=w.sessionRest(s,11000,5000)
  s=w.transitionSession(s,'finish',progress,8000)
  assert.equal(s.finished,true);assert.equal(s.endedAt,8000);assert.equal(s.id,'session-a')
  assert.equal(w.elapsed(s,20000),7000);assert.equal(w.restElapsed(s,20000),3000)
  assert.equal(s.restUntil,null);assert.equal(s.restSince,null)
  assert.equal(w.transitionSession(s,'resume',progress,12000),s)
  assert.equal(w.transitionSession(s,'pause',progress,12000),s)
  assert.equal(w.transitionSession(s,'finish',progress,12000),s)
  s=w.transitionSession(s,'reopen',progress,18000)
  assert.equal(s.id,'session-a');assert.equal(s.endedAt,null)
  assert.equal(w.elapsed(s,23000),12000);assert.equal(w.restElapsed(s,23000),3000)
  s=w.transitionSession(s,'pause',progress,23000)
  s=w.transitionSession(s,'finish',progress,30000)
  assert.equal(w.elapsed(s,40000),12000)
})
test('legacy complete and partial progress do not fabricate elapsed time',()=>{
  assert.equal(w.sessionIsFinished(undefined,true),true)
  const reopened=w.transitionSession(undefined,'reopen',{done:2,complete:true},1000,'legacy')
  assert.equal(reopened.partial,true);assert.equal(reopened.finished,false)
  assert.equal(w.sessionIsFinished(reopened,true),false)
  const finished=w.transitionSession(undefined,'finish',{done:1,complete:false},2000,'legacy-partial')
  assert.equal(finished.partial,true);assert.equal(finished.elapsedMs,0);assert.equal(finished.finished,true)
  assert.equal(w.transitionSession(undefined,'finish',{done:0,complete:false},1000),undefined)
})
test('store finalizes before 100%, blocks edits, reopens same session and creates new identity on reset',()=>{
  const store=load('store').useAppStore
  const now=Date.now;let tick=1000;Date.now=()=>tick
  try{
    store.getState().importData({...base,routines:[{id:'r',name:'R',entries:[{id:'one',exerciseId:'e',sets:2}]}],completed:{},weightsKg:{one:20}})
    store.getState().sessionAction('r','start')
    tick=4000;store.getState().toggleSet('one',0)
    tick=8000;store.getState().sessionAction('r','finish')
    let s=store.getState();const sessionId=s.sessions.r.id
    assert.ok(sessionId);assert.equal(s.sessions.r.finished,true)
    assert.equal(w.workoutSummary(s.routines[0],s).reps,12)
    store.getState().toggleSet('one',1);store.getState().setActualReps('one',0,9)
    s=store.getState();assert.deepEqual(s.completed.one,[true,false]);assert.equal(s.setRecords.one[0].reps,12)
    tick=18000;store.getState().sessionAction('r','reopen')
    tick=23000;store.getState().toggleSet('one',1)
    s=store.getState();assert.equal(s.sessions.r.finished,true);assert.equal(s.sessions.r.id,sessionId)
    assert.equal(w.elapsed(s.sessions.r,30000),12000)
    tick=30000;store.getState().sessionAction('r','reopen')
    store.getState().setActualReps('one',1,10)
    s=store.getState();assert.equal(s.sessions.r.finished,false);assert.equal(s.setRecords.one[1].reps,10)
    tick=31000;store.getState().sessionAction('r','finish')
    assert.equal(store.getState().sessions.r.finished,true)
    store.getState().resetRoutineMarks('r');store.getState().sessionAction('r','start')
    s=store.getState();assert.notEqual(s.sessions.r.id,sessionId);assert.equal(s.sessions.r.elapsedMs,0)
    assert.equal(s.weightsKg.one,20);assert.equal(s.completed.one,undefined)
  }finally{Date.now=now}
})
test('clock visibility is optional in v2 backups and validates false distinctly from missing',()=>{
  const data=w.migrateWorkoutData(base)
  const s={...settings,showSessionClock:false}
  assert.equal(m.parseBackup(m.createBackup(data,s)).settings.showSessionClock,false)
  assert.equal(m.parseBackup(m.createBackup(data,settings)).settings.showSessionClock,undefined)
  assert.throws(()=>m.parseBackup(m.createBackup(data,{...s,showSessionClock:'false'})),/preferencias/)
})

test('resetting a finalized session leaves routine idle until explicitly starting or marking a series',()=>{
  const store=load('store').useAppStore
  const now=Date.now;let tick=1000;Date.now=()=>tick
  try{
    store.getState().importData({...base,routines:[{id:'r',name:'R',entries:[{id:'one',exerciseId:'e',sets:2}]}],completed:{},weightsKg:{one:20}})
    store.getState().sessionAction('r','start')
    tick=4000;store.getState().toggleSet('one',0)
    tick=8000;store.getState().sessionAction('r','finish')
    const oldId=store.getState().sessions.r.id
    store.getState().resetRoutineMarks('r')
    tick=18000
    let s=store.getState()
    assert.equal(s.sessions.r,undefined)
    assert.equal(s.completed.one,undefined)
    assert.equal(s.setRecords.one,undefined)
    assert.equal(s.weightsKg.one,20)
    assert.equal(w.sessionIsFinished(s.sessions.r,false),false)
    store.getState().toggleSet('one',0)
    s=store.getState()
    assert.notEqual(s.sessions.r.id,oldId)
    assert.equal(s.sessions.r.runningSince,18000)
    assert.equal(s.sessions.r.elapsedMs,0)
    assert.equal(s.completed.one[0],true)
  }finally{Date.now=now}
})

test('summary displays both units from the original mass, in preferred order',()=>{
  const {formatSummaryMass}=load('summaryMass')
  const {KG_PER_LB}=load('config')
  assert.deepEqual(formatSummaryMass(30*KG_PER_LB,'lb'),{primary:'30 lb',secondary:'13.6 kg'})
  assert.deepEqual(formatSummaryMass(30*KG_PER_LB,'kg'),{primary:'13.6 kg',secondary:'30 lb'})
  assert.deepEqual(formatSummaryMass(0,'kg'),{primary:'0 kg',secondary:'0 lb'})
  assert.deepEqual(formatSummaryMass(3000*KG_PER_LB,'lb'),{primary:(3000).toLocaleString('es-MX')+' lb',secondary:(3000*KG_PER_LB).toLocaleString('es-MX',{maximumFractionDigits:1})+' kg'})
})

test('shared exercise weight is per routine entry, persisted in backups and does not rewrite recorded sets',()=>{
  const store=load('store').useAppStore
  const first={id:'first',exerciseId:'e',sets:2},second={id:'second',exerciseId:'e',sets:2}
  store.getState().importData({...base,routines:[{id:'r',name:'R',entries:[first]},{id:'s',name:'S',entries:[second]}],completed:{},weightsKg:{first:10,second:20},setRecords:{},sessions:{}})
  store.getState().setWeightKg('first',15)
  store.getState().toggleSet('first',0)
  store.getState().setWeightKg('first',25)
  const state=store.getState()
  assert.equal(state.weightsKg.first,25)
  assert.equal(state.weightsKg.second,20)
  assert.equal(state.setRecords.first[0].weightKg,15)
  const {exercises,routines,completed,weightsKg,setRecords,sessions,mode,accent}=state
  const restored=m.parseBackup(m.createBackup({exercises,routines,completed,weightsKg,setRecords,sessions,mode,accent},settings)).data
  assert.equal(restored.weightsKg.first,25)
  assert.equal(restored.setRecords.first[0].weightKg,15)
  store.getState().setWeightKg('first',null)
  assert.equal(store.getState().weightsKg.first,undefined)
  assert.equal(store.getState().weightsKg.second,20)
})

test('summary separates estimated and confirmed reps, timed work and additional bodyweight load',()=>{
  const reps={type:'reps',count:10,perSide:false}
  const entries=[{id:'a',exerciseId:'e',sets:3,target:reps,kind:'strength'},{id:'b',exerciseId:'u',sets:2,target:reps,kind:'bodyweight'},{id:'c',exerciseId:'t',sets:2,target:{type:'time',seconds:60},kind:'cardio'},{id:'d',exerciseId:'a',sets:1,target:reps,kind:'warmup'}]
  const [a,b,c,d]=entries
  const records={a:[w.makeSetRecord(a,20,'Remo'),w.changeReps(w.makeSetRecord(a,25,'Remo'),8),w.makeSetRecord(a,undefined,'Remo')],b:[w.makeSetRecord(b,5,'Peso corporal'),w.makeSetRecord(b,undefined,'Peso corporal')],c:[w.makeSetRecord(c,undefined,'Cardio'),w.makeSetRecord(c,undefined,'Cardio')],d:[w.makeSetRecord(d,5,'Aprox.')]}
  const sum=w.workoutSummary({id:'r',name:'R',entries},{completed:{a:[true,true,true],b:[true,true],c:[true,false],d:[true]},setRecords:records})
  assert.equal(sum.reps,58);assert.equal(sum.confirmedReps,8);assert.equal(sum.estimatedReps,50)
  assert.equal(sum.strengthKg,450);assert.equal(sum.bodyweightKg,50);assert.equal(sum.warmupKg,50)
  assert.equal(sum.strengthSets,3);assert.equal(sum.bodyweightSets,2);assert.equal(sum.strengthVolumeSets,3)
  assert.equal(sum.strengthMissingLoad,1);assert.equal(sum.unknownLoad,1)
  assert.equal(sum.exercises[0].estimatedReps,20);assert.equal(sum.exercises[0].confirmedReps,8)
  assert.equal(sum.exercises[0].missingLoad,1);assert.equal(sum.exercises[1].missingLoad,0)
  assert.equal(sum.exercises[2].timedSeconds,60);assert.equal(sum.exercises[2].missingLoad,0);assert.equal(sum.exercises[2].repSets,0)
  assert.equal(sum.timedSeconds,60)
})
test('summary preserves recorded zero reps, zero load and legacy missing marks',()=>{
  const entry={id:'a',exerciseId:'e',sets:3,target:{type:'reps',count:12,perSide:true},kind:'strength'}
  const sum=w.workoutSummary({id:'r',name:'R',entries:[entry]},{completed:{a:[true,true,true]},setRecords:{a:[w.changeReps(w.makeSetRecord(entry,0,'Remo'),0),w.makeSetRecord(entry,2,'Remo')]}})
  assert.equal(sum.exercises[0].repSets,2);assert.equal(sum.estimatedReps,24);assert.equal(sum.confirmedReps,0)
  assert.equal(sum.strengthVolumeSets,2);assert.equal(sum.strengthKg,48);assert.equal(sum.unknownSets,1)
})
