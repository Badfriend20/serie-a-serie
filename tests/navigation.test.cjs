const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const ts=require('typescript')
const source=fs.readFileSync(path.join(__dirname,'../src/navigation.ts'),'utf8')
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
const mod={exports:{}}
new Function('module','exports',compiled)(mod,mod.exports)
const {rootRoute,parentRoute,routeDepth,routeKey,planNavigation,ancestry,readNavigationEntry,HISTORY_KEY}=mod.exports
const routines={page:'routines'}
const blocks={page:'routines',routineId:'r',section:'blocks'}
const edit={...blocks,detail:{kind:'block',id:'b'}}
const exercises={page:'routines',routineId:'r',section:'exercises'}
test('block editor returns exactly one level at a time until training',()=>{
  assert.deepEqual(ancestry(edit),[rootRoute,routines,blocks,edit])
  assert.deepEqual(parentRoute(edit),blocks)
  assert.deepEqual(parentRoute(blocks),routines)
  assert.deepEqual(parentRoute(routines),rootRoute)
  assert.equal(parentRoute(rootRoute),null)
  for(const route of ancestry(edit))assert.equal(routeDepth(route),ancestry(route).length-1)
  assert.deepEqual(planNavigation(edit,blocks),{back:1,replace:null,push:[]})
  assert.deepEqual(planNavigation(blocks,routines),{back:1,replace:null,push:[]})
  assert.deepEqual(planNavigation(routines,rootRoute),{back:1,replace:null,push:[]})
})
test('main tabs and routine sub-tabs replace siblings without growing a back stack',()=>{
  assert.deepEqual(planNavigation({page:'settings'},{page:'exercises'}),{back:0,replace:{page:'exercises'},push:[]})
  assert.deepEqual(planNavigation(exercises,blocks),{back:0,replace:blocks,push:[]})
  assert.deepEqual(planNavigation(edit,exercises),{back:2,replace:null,push:[exercises]})
  assert.deepEqual(planNavigation(edit,{page:'settings'}),{back:3,replace:null,push:[{page:'settings'}]})
  assert.deepEqual(planNavigation(edit,rootRoute),{back:3,replace:null,push:[]})
  assert.deepEqual(planNavigation(rootRoute,edit),{back:0,replace:null,push:[routines,blocks,edit]})
})
test('inline panels, catalog editor and new routine use a single additional level',()=>{
  const entry={...exercises,detail:{kind:'entry',id:'entry'}}
  const add={...exercises,detail:{kind:'add'}}
  assert.deepEqual(parentRoute(entry),exercises)
  assert.deepEqual(planNavigation(entry,add),{back:0,replace:add,push:[]})
  assert.deepEqual(parentRoute({page:'exercises',editId:'e'}),{page:'exercises'})
  assert.deepEqual(parentRoute({page:'routines',creating:true}),routines)
  assert.deepEqual(planNavigation({page:'routines',creating:true},exercises),{back:0,replace:exercises,push:[]})
  assert.equal(routeKey({page:'routines',routineId:'r'}),routeKey(exercises))
  assert.deepEqual(planNavigation(exercises,exercises),{back:0,replace:null,push:[]})
})
test('history state is namespaced and validates the exit guard and nested route',()=>{
  const state=(route,guard=false,guarded=false)=>({[HISTORY_KEY]:{version:1,route,guard,guarded}})
  assert.equal(readNavigationEntry(null),null)
  assert.equal(readNavigationEntry({route:edit}),null)
  assert.equal(readNavigationEntry(state(edit,true)),null)
  assert.equal(readNavigationEntry(state({...edit,section:'settings'})),null)
  assert.equal(readNavigationEntry(state({...edit,detail:{kind:'block'}})),null)
  assert.equal(readNavigationEntry(state(rootRoute,true)).guard,true)
  assert.equal(readNavigationEntry(state(rootRoute,false,true)).guarded,true)
  assert.deepEqual(readNavigationEntry(state(edit,false,true)).route,edit)
})

test('training focus is a child of the training root and Back minimizes it',()=>{
  const {focusedTrainingRoute:focus,isTrainingFocus,trainingReturnRoute}=mod.exports
  assert.equal(isTrainingFocus(focus),true)
  assert.equal(isTrainingFocus(rootRoute),false)
  assert.equal(parentRoute(focus),rootRoute)
  assert.equal(routeDepth(focus),1)
  assert.deepEqual(ancestry(focus),[rootRoute,focus])
  assert.deepEqual(planNavigation(rootRoute,focus),{back:0,replace:null,push:[focus]})
  assert.deepEqual(planNavigation(focus,rootRoute),{back:1,replace:null,push:[]})
  assert.deepEqual(planNavigation(focus,routines),{back:0,replace:routines,push:[]})
  assert.deepEqual(planNavigation(routines,trainingReturnRoute(true)),{back:0,replace:focus,push:[]})
  assert.equal(trainingReturnRoute(false),rootRoute)
  const state=(route,guard=false)=>({[HISTORY_KEY]:{version:1,route,guard}})
  assert.equal(readNavigationEntry(state(focus,true)),null)
  assert.deepEqual(readNavigationEntry(state(focus)).route,focus)
  assert.equal(readNavigationEntry(state({page:'training',focused:'yes'})),null)
})
