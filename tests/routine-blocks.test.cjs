const { test } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const path = require('node:path')
const cache = {}
function load(name) {
  if (cache[name]) return cache[name].exports
  const module = { exports: {} }
  cache[name] = module
  const source = fs.readFileSync(path.join(__dirname, '../src', name + '.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  new Function('require', 'module', 'exports', outputText)(name => load(name.replace('./', '')), module, module.exports)
  return module.exports
}
const { getTrainingGroups, getRestAfterSet, getRoutineProgress, parseBackup, createBackup, pruneBlocks, saveRoutineBlock } = load('model')
const a = { id: 'a', exerciseId: 'A', sets: 3, restSeconds: 120 }
const b = { id: 'b', exerciseId: 'B', sets: 2 }
const c = { id: 'c', exerciseId: 'C', sets: 2 }
const routine = { id: 'r', name: 'Rutina', grouped: true, entries: [a, c, b],
  blocks: [{ id: 'g', name: 'Bloque', entryIds: ['a', 'b'], restMode: 'round', restSeconds: 60 }] }
test('groups preserve entry IDs and individual mode preserves the original order', () => {
  assert.deepEqual(getTrainingGroups(routine).map(group => group.entries.map(entry => entry.id)), [['a','b'],['c']])
  assert.deepEqual(getTrainingGroups(routine, false).map(group => group.entries.map(entry => entry.id)), [['a'],['c'],['b']])
  assert.deepEqual(getRoutineProgress(routine, { a: [true] }), getRoutineProgress({ ...routine, grouped: false }, { a: [true] }))
})
test('round mode waits for all applicable members, including unequal set counts', () => {
  assert.equal(getRestAfterSet(routine, a, 0, { a: [true] }), null)
  assert.equal(getRestAfterSet(routine, b, 0, { a: [true], b: [true] }), 60)
  assert.equal(getRestAfterSet(routine, a, 2, { a: [true,true,true], b: [true,true] }), 60)
  assert.equal(getRestAfterSet(routine, c, 1, { a: [true,true,true], b: [true,true], c: [true,true] }), null)
})
test('individual, each, none and one-member blocks', () => {
  assert.equal(getRestAfterSet({ ...routine, grouped: false }, a, 0, { a: [true] }), 120)
  assert.equal(getRestAfterSet({ ...routine, blocks: [{ ...routine.blocks[0], restMode: 'each' }] }, a, 0, { a: [true] }), 120)
  assert.equal(getRestAfterSet({ ...routine, blocks: [{ ...routine.blocks[0], restMode: 'none' }] }, a, 0, { a: [true] }), null)
  assert.equal(getRestAfterSet(pruneBlocks({ ...routine, entries: [a,c] }), a, 0, { a: [true] }), 120)
})
test('backup round trip and legacy backups preserve marks, weights and optional groups', () => {
  const data = { exercises: ['A','B','C'].map(id => ({ id, name: id })), routines: [routine],
    completed: { a: [true,false,false] }, weightsKg: { a: 20 }, mode: 'dark', accent: 'mint' }
  const settings = { timerEnabled: true, weightUnit: 'lb', restAlerts: true }
  const backup = createBackup(data, settings)
  const migrated=load('workout').migrateWorkoutData(data)
  assert.deepEqual(parseBackup(backup).data,migrated)
  const { blocks, grouped, ...legacyRoutine } = routine
  assert.deepEqual(parseBackup(createBackup({ ...data, routines: [legacyRoutine] }, settings)).data.routines, load('workout').migrateWorkoutData({...data,routines:[legacyRoutine]}).routines)
  assert.throws(() => parseBackup(createBackup({ ...data, routines: [{ ...routine, blocks: [{ ...routine.blocks[0], entryIds: ['a','a'] }] }] }, settings)))
})

test('visual editor creates a block atomically, preserves individual order and existing entries', () => {
  const base = { ...routine, blocks: [], grouped: false }
  const next = saveRoutineBlock(base, 'new', { name: '  Pecho y espalda ', entryIds: ['b','a'], restMode: 'round', restSeconds: 90 })
  assert.equal(next.entries, base.entries)
  assert.equal(next.grouped, false)
  assert.deepEqual(next.blocks, [{ id:'new', name:'Pecho y espalda', entryIds:['a','b'], restMode:'round', restSeconds:90 }])
  assert.deepEqual(getTrainingGroups(next, true).map(group => group.entries.map(entry => entry.id)), [['a','b'],['c']])
})
test('visual editor rejects invalid or conflicting membership without partial writes', () => {
  const draft = { name:'New', entryIds:['a','c'], restMode:'round' }
  assert.equal(saveRoutineBlock(routine, 'new', draft), routine)
  const base = { ...routine, blocks: [] }
  for (const entryIds of [['a'], ['a','a'], ['a','missing']]) {
    assert.equal(saveRoutineBlock(base, 'new', { ...draft, entryIds }), base)
  }
  assert.equal(saveRoutineBlock(base, 'new', { ...draft, restSeconds: 0 }), base)
})
test('editing membership keeps the block ID, permits incomplete existing blocks and retains entry IDs', () => {
  const next = saveRoutineBlock(routine, 'g', { name:'Edited', entryIds:['b','c'], restMode:'each' })
  assert.equal(next.entries, routine.entries)
  assert.equal(next.blocks[0].id, 'g')
  assert.deepEqual(next.blocks[0].entryIds, ['c','b'])
  const incomplete = saveRoutineBlock(next, 'g', { name:'Edited', entryIds:['b'], restMode:'none' })
  assert.equal(getRestAfterSet(incomplete, b, 0, { b:[true] }), 90)
  assert.deepEqual(incomplete.entries, routine.entries)
})

test('editing a block keeps its own checked entries and excludes members of other blocks',()=>{
  const {getBlockSelection}=load('model')
  const d={id:'d',exerciseId:'D',sets:2}
  const sample={...routine,entries:[a,b,c,d],blocks:[...routine.blocks,{id:'other',name:'Otro',entryIds:['c'],restMode:'each'}]}
  const editing=getBlockSelection(sample,'g')
  assert.deepEqual(editing.available.map(e=>e.id),['a','b','d'])
  assert.deepEqual(editing.initialSelected,['a','b'])
  assert.deepEqual(getBlockSelection(sample).available.map(e=>e.id),['d'])
  assert.deepEqual(getBlockSelection({...sample,blocks:[{...sample.blocks[0],entryIds:['a','missing','b']}]},'g').initialSelected,['a','b'])
  assert.deepEqual(sample.blocks[0].entryIds,['a','b'])
})
